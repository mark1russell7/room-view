// The entry `/catalog`: the component record of the electrical layer and its mount function, with no import of three.js.
// The mount is the scene mount of `@mark1russell7/room-view/catalog` with the marks of the electrical add-on on the anchors of the room.
import type { AddOn } from "@mark1russell7/room-view";
import { layerMarks } from "@mark1russell7/room-view/marks";
import { mountScene, readScene, type SceneComponent, type SceneMounted, type SceneMountInput, type SceneProps } from "@mark1russell7/room-view/catalog";
import { electricalAddOnMarks } from "./marks.ts";
import { electricalAddOn } from "./add-on.ts";
import { ELECTRICAL_SCHEMA } from "./layer.ts";
import type { LoadOptions } from "./states.ts";

export { ELECTRICAL_RECORD } from "./catalog-record.ts";

/** This function gives the options of the limits from the props of the component. A prop that the host leaves out keeps its default. */
function optionsOf(props: SceneProps): LoadOptions {
  return { continuousLoad: props.continuousLoad, near: props.near };
}

/** What makes the electrical component from the scene mount: the add-on that reads the layer, and the marks on the anchors of the room. */
const ELECTRICAL_COMPONENT: SceneComponent = {
  component: "electrical",
  label: "Electrical layer of the room",
  addOns: [electricalAddOn() as AddOn<unknown>],
  marks(scene, props) {
    const options = optionsOf(props);
    const marks = layerMarks(scene, [electricalAddOn(options) as AddOn<unknown>], [electricalAddOnMarks(options) as Parameters<typeof layerMarks>[2][number]]);
    const kinds = props.kinds;
    return kinds === undefined ? marks : marks.filter((mark) => kinds.includes(mark.kind));
  },
  note(scene) {
    const layers = scene.layers ?? {};
    if (!Object.hasOwn(layers, ELECTRICAL_SCHEMA)) return { text: `The scene has no layer ${ELECTRICAL_SCHEMA}, so the room shows no outlet.`, fault: false };
    const read = electricalAddOn().parse(layers[ELECTRICAL_SCHEMA]);
    return read.ok ? undefined : { text: `The layer ${ELECTRICAL_SCHEMA} has a fault: ${read.errors[0] ?? "its form is wrong"}`, fault: true };
  },
};

/**
 * This function puts the electrical layer of a room in an element for a host of components. `ELECTRICAL_RECORD` names this function as the live component.
 * The host gives the rows (one scene with the layer `electrical/1`) and the props, and it gets the events `pick` and `error`.
 * The element has a plan with the outlets, the feeds and the circuits, and a table of them.
 * A browser with WebGL 2 also shows the 3D model with the same marks.
 */
export function mountElectrical(element: HTMLElement, input: SceneMountInput): SceneMounted {
  return mountScene(element, input, ELECTRICAL_COMPONENT);
}

export { readScene };
