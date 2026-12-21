import { SCENE_SCHEMA, type Scene } from "../room.ts";
import type { AddOn } from "../layers.ts";
import { readRecord } from "../schema.ts";

/** The result of the read of the rows of a component: the scene, or the faults of the rows. */
export type SceneRead = { readonly ok: true; readonly scene: Scene } | { readonly ok: false; readonly errors: readonly string[] };

/** This function tells if a value is a JSON object. */
const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * This function reads the rows of a room component: the data of the shape `room`, with one scene in its part `scenes`.
 * The scene has the format scene/2 or room/2, or the format of version 1 of one of them. A room becomes a scene with no object.
 * `addOns` read the old records of version 1, as `readRecord` tells.
 */
export function readScene(rows: unknown, addOns: readonly AddOn<unknown>[] = []): SceneRead {
  if (!isRecord(rows)) return { ok: false, errors: ["The rows are not an object with the part \"scenes\"."] };
  const scenes = rows["scenes"];
  if (!Array.isArray(scenes)) return { ok: false, errors: ["The rows have no part \"scenes\"."] };
  if (scenes.length !== 1) return { ok: false, errors: [`The part "scenes" has ${String(scenes.length)} rows, and it needs one.`] };
  const read = readRecord(scenes[0], addOns);
  if (!read.ok) return { ok: false, errors: read.errors };
  if (read.kind === "scene") return { ok: true, scene: read.record };
  if (read.kind === "room") return { ok: true, scene: { schema: SCENE_SCHEMA, room: read.record } };
  return { ok: false, errors: [`The row is a ${read.kind}, and the component needs a scene or a room.`] };
}
