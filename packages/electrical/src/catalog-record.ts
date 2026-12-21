import type { SceneRecord } from "@mark1russell7/room-view/catalog";
import { SAMPLE_ELECTRICAL_SCENE } from "./sample.ts";

/** The JSON Schema of the props of the electrical component. */
const ELECTRICAL_PROPS: SceneRecord["props"] = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  additionalProperties: false,
  properties: {
    label: { type: "string", minLength: 1, description: "The name of the picture for a person who does not see it." },
    view: { enum: ["home", "top"], description: "The first view of the 3D model: home looks into the room from a corner, and top looks down." },
    mode: { enum: ["auto", "plan"], description: "With plan, the component shows only the plan and never loads the 3D model. The default is auto." },
    kinds: {
      type: "array",
      uniqueItems: true,
      items: { enum: ["outlet", "feed", "circuit"] },
      description: "The kinds of marks to show. With no list, the component shows each kind.",
    },
    continuousLoad: { type: "number", exclusiveMinimum: 0, maximum: 1, description: "The part of the rating of a breaker that a continuous load can use. The default is 0.8." },
    near: { type: "number", exclusiveMinimum: 0, maximum: 1, description: "The part of a limit from which a circuit has the level near. The default is 0.8." },
  },
};

/**
 * The component record of the electrical layer, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `room` of `@mark1russell7/room-view/catalog`: one scene with its layers.
 * The component draws the layer `electrical/1` of the scene. The outlets sit on the anchors of the room.
 * A feed goes from an outlet to its placed object. Each circuit shows its load against its limit.
 * The host serves the files of `build/` of this package below `/shared/electrical/`. A host with a different address changes `module.href`.
 */
export const ELECTRICAL_RECORD: SceneRecord = {
  id: "diagram.room-electrical",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Room electrical layer",
  hint: "The outlets, feeds and circuits of a room on its anchors, with the load of each circuit against its limit.",
  icon: ["M4 4h16v16H4z", "M13 6l-5 7h4l-1 5 5-7h-4z"],
  layer: "diagram",
  order: 61,
  accepts: [{ shape: "room", min: 1, max: 1 }],
  props: ELECTRICAL_PROPS,
  actions: [
    {
      event: "pick",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["record", "kind", "id"],
        properties: { record: { type: ["string", "null"] }, kind: { type: ["string", "null"] }, id: { type: ["string", "null"] } },
      },
      says: "A person chose an outlet, a feed, a circuit or a placed object, or chose nothing.",
    },
    {
      event: "error",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["code", "message"],
        properties: { code: { enum: ["rows", "draw", "layer", "no-webgl"] }, message: { type: "string" } },
      },
      says: "The component cannot draw its rows, its layer or its 3D model. The plan and the table stay when they can.",
    },
  ],
  module: { href: "/shared/electrical/catalog.js", export: "mountElectrical" },
  fits: [
    { words: ["electrical", "outlet", "circuit", "breaker", "load"], weight: 3 },
    { words: ["power", "watts", "amps", "feed", "homelab"], weight: 2 },
  ],
  preview: { props: { label: "The sample room with its circuits", kinds: ["outlet", "circuit"] }, rows: { scenes: [SAMPLE_ELECTRICAL_SCENE] } },
  tests: {
    fit: [
      { props: {}, rows: { scenes: [SAMPLE_ELECTRICAL_SCENE] } },
      { props: { kinds: ["feed"], near: 0.9, continuousLoad: 0.8, mode: "plan" }, rows: { scenes: [SAMPLE_ELECTRICAL_SCENE] } },
    ],
    misfit: [
      { props: {}, rows: { scenes: [{ name: "No format name" }] }, field: "/rows/scenes/0/schema" },
      { props: { kinds: ["pipe"] }, rows: { scenes: [SAMPLE_ELECTRICAL_SCENE] }, field: "/props/kinds/0" },
      { props: { near: 0 }, rows: { scenes: [SAMPLE_ELECTRICAL_SCENE] }, field: "/props/near" },
      { props: { continuousLoad: 1.5 }, rows: { scenes: [SAMPLE_ELECTRICAL_SCENE] }, field: "/props/continuousLoad" },
      { props: { colour: "red" }, rows: { scenes: [SAMPLE_ELECTRICAL_SCENE] }, field: "/props/colour" },
    ],
  },
};
