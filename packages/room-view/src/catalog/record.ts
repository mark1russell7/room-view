import { SAMPLE_SCENE } from "../sample.ts";
import type { SceneRecord } from "./record-type.ts";

/** The JSON Schema of the props of the room component. */
const ROOM_PROPS: SceneRecord["props"] = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  additionalProperties: false,
  properties: {
    label: { type: "string", minLength: 1, description: "The name of the picture for a person who does not see it." },
    view: { enum: ["home", "top"], description: "The first view of the 3D model: home looks into the room from a corner, and top looks down." },
    mode: { enum: ["auto", "plan"], description: "With plan, the component shows only the plan and never loads the 3D model. The default is auto." },
  },
};

/**
 * The component record of the room viewer, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `room` of this package: one scene with its placed objects and its layers. `ROOM_SHAPE` is that shape.
 * The host serves the files of `build/` of this package below `/shared/room-view/`. A host with a different address changes `module.href`.
 */
export const ROOM_RECORD: SceneRecord = {
  id: "diagram.room",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Room",
  hint: "A room with its walls, openings and placed objects, as a 3D model, a plan and a table. A person selects an object.",
  icon: ["M4 4h16v16H4z", "M4 12h8v8", "M12 4v4", "M16 12h4"],
  layer: "diagram",
  order: 60,
  accepts: [{ shape: "room", min: 1, max: 1 }],
  props: ROOM_PROPS,
  actions: [
    {
      event: "pick",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["record", "kind", "id"],
        properties: { record: { type: ["string", "null"] }, kind: { type: ["string", "null"] }, id: { type: ["string", "null"] } },
      },
      says: "A person chose a floor, a wall, an opening or a placed object, or chose nothing.",
    },
    {
      event: "error",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["code", "message"],
        properties: { code: { enum: ["rows", "draw", "layer", "no-webgl"] }, message: { type: "string" } },
      },
      says: "The component cannot draw its rows or its 3D model. The plan and the table stay when they can.",
    },
  ],
  module: { href: "/shared/room-view/catalog.js", export: "mountRoom" },
  fits: [
    { words: ["room", "floor", "plan", "walls", "layout"], weight: 3 },
    { words: ["apartment", "furniture", "desk", "rack", "3d", "dollhouse"], weight: 2 },
  ],
  preview: { props: { label: "The sample room", view: "home" }, rows: { scenes: [SAMPLE_SCENE] } },
  tests: {
    fit: [
      { props: {}, rows: { scenes: [SAMPLE_SCENE] } },
      { props: { mode: "plan", view: "top", label: "Plan" }, rows: { scenes: [{ ...SAMPLE_SCENE, objects: [] }] } },
    ],
    misfit: [
      { props: {}, rows: { scenes: [{ name: "No format name" }] }, field: "/rows/scenes/0/schema" },
      { props: {}, rows: { scenes: [] }, field: "/rows/scenes" },
      { props: { view: "side" }, rows: { scenes: [SAMPLE_SCENE] }, field: "/props/view" },
      { props: { label: "" }, rows: { scenes: [SAMPLE_SCENE] }, field: "/props/label" },
      { props: { colour: "red" }, rows: { scenes: [SAMPLE_SCENE] }, field: "/props/colour" },
    ],
  },
};
