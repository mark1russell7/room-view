// The entry `/catalog`: the component record of the room viewer and its mount function, as data and code with no import of three.js.
// The mount draws the plan as SVG and a table of the data. It loads the 3D model with a dynamic import, only in a browser with WebGL 2.
import { mountScene, type SceneComponent, type SceneMounted, type SceneMountInput } from "./catalog/scene-mount.ts";

export { ROOM_RECORD } from "./catalog/record.ts";
export type { RecordModule, RecordSchema, SceneRecord } from "./catalog/record-type.ts";
export { ROOM_SHAPE } from "./catalog/shape.ts";
export { readScene, type SceneRead } from "./catalog/read.ts";
export { mountScene, type SceneComponent, type SceneFault, type SceneKit, type SceneMounted, type SceneMountInput, type ScenePicked, type SceneProps } from "./catalog/scene-mount.ts";
export {
  SCENE_ATTRIBUTES,
  SCENE_FAULT_MESSAGE,
  SCENE_METRICS,
  SCENE_RENDER_SPAN,
  SCENE_SCOPE,
  logFault,
  renderTelemetry,
  type SceneAttributes,
  type SceneLogger,
  type SceneRender,
  type SceneRenderCause,
  type SceneRenderFacts,
  type SceneTelemetry,
} from "./catalog/telemetry.ts";

/** What makes the room component from the scene mount: no layer, so no mark. */
const ROOM_COMPONENT: SceneComponent = { component: "room", label: "Room" };

/**
 * This function puts the room viewer in an element for a host of components. `ROOM_RECORD` names this function as the live component.
 * The host gives the rows (one scene) and the props, and it gets the events `pick` and `error`.
 * The colors follow the property `color-scheme` of the page. The element has a plan, a table of the objects and, in a browser with WebGL 2, the 3D model.
 */
export function mountRoom(element: HTMLElement, input: SceneMountInput): SceneMounted {
  return mountScene(element, input, ROOM_COMPONENT);
}
