import type { Mark } from "./mark.ts";
import { solidRecord } from "../check.ts";
import { planShapes } from "../plan.ts";
import type { Scene } from "../room.ts";
import { listen, num, svg, type Off } from "./dom.ts";

/** The drawing of the plan of a scene as SVG, with the way to select a record in it. */
export interface PlanDrawing {
  /** The element `svg`. It has a size of its own through its `viewBox`, and it fills its container. */
  readonly element: SVGElement;
  /** The count of the solids that the drawing has. */
  readonly solids: number;
  /** The count of the marks that the drawing has: the points and the links. */
  readonly marks: number;
  /** This function marks one record as selected, or no record. The class `is-selected` shows it. */
  select(record: string | undefined): void;
  /** This function removes each listener of the drawing. */
  dispose(): void;
}

/** The radius of the circle of a point mark, in meters. */
const POINT_RADIUS = 0.1;

/** The free space around the plan, in meters. */
const PADDING = 0.3;

/** This function gives the path data of a ring: the points in the plan, as `M x y L x y Z`. */
function ringPath(ring: readonly (readonly [number, number])[]): string {
  return `${ring.map(([x, y], index) => `${index === 0 ? "M" : "L"}${num(x)} ${num(y)}`).join(" ")} Z`;
}

/** This function gives the name of a record for a person: the name of a placed object, or the kind and the id. */
function nameOfRecord(scene: Scene, kind: string, source: string): string {
  if (kind === "object") {
    const object = scene.objects?.find((each) => each.id === source);
    if (object !== undefined) return object.name ?? object.id;
  }
  return `${kind} ${source}`;
}

/**
 * This function draws the plan of a scene as SVG, from above, with north at the top. The unit is the meter.
 * Each solid is a path. Each point mark is a circle and each link mark is a line, in the color of its level.
 * `onPick` gets the record name of a path, a circle or a line when a person clicks it.
 *
 * The y axis of the plan points up, and the y axis of SVG points down. Thus the drawing has one group that flips the y axis.
 */
export function drawPlan(doc: Document, scene: Scene, marks: readonly Mark[], label: string, onPick: (record: string) => void): PlanDrawing {
  const shapes = planShapes(scene);
  const flipped = svg(doc, "g", { transform: "scale(1,-1)" });
  const offs: Off[] = [];
  const byRecord = new Map<string, SVGElement[]>();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const include = (x: number, y: number): void => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  const add = (record: string, element: SVGElement): void => {
    byRecord.set(record, [...(byRecord.get(record) ?? []), element]);
    offs.push(listen(element, "click", () => onPick(record)));
    flipped.append(element);
  };

  for (const shape of shapes) {
    for (const [x, y] of shape.ring) include(x, y);
    const record = solidRecord(shape.kind, shape.source);
    add(record, svg(doc, "path", { d: ringPath(shape.ring), class: `rv-solid rv-${shape.kind}`, "data-record": record }, svg(doc, "title", {}, nameOfRecord(scene, shape.kind, shape.source))));
  }
  let drawn = 0;
  for (const mark of marks) {
    if (mark.type === "point") {
      const { x, y } = mark.frame.at;
      include(x - POINT_RADIUS, y - POINT_RADIUS);
      include(x + POINT_RADIUS, y + POINT_RADIUS);
      add(mark.record, svg(doc, "circle", { cx: num(x), cy: num(y), r: num(POINT_RADIUS), class: `rv-mark rv-level-${mark.level}`, "data-record": mark.record }, svg(doc, "title", {}, mark.label)));
      drawn += 1;
    } else if (mark.type === "link") {
      const { from, to } = mark;
      include(from.at.x, from.at.y);
      include(to.at.x, to.at.y);
      add(mark.record, svg(doc, "line", { x1: num(from.at.x), y1: num(from.at.y), x2: num(to.at.x), y2: num(to.at.y), class: `rv-link rv-level-${mark.level}`, "data-record": mark.record }, svg(doc, "title", {}, mark.label)));
      drawn += 1;
    }
  }

  const found = Number.isFinite(minX);
  const box = found ? `${num(minX - PADDING)} ${num(-maxY - PADDING)} ${num(maxX - minX + 2 * PADDING)} ${num(maxY - minY + 2 * PADDING)}` : "0 0 1 1";
  const element = svg(doc, "svg", { class: "rv-plan", viewBox: box, role: "img", "aria-label": `Plan of ${label}`, preserveAspectRatio: "xMidYMid meet" }, flipped);
  return {
    element,
    solids: shapes.length,
    marks: drawn,
    select(record): void {
      for (const [name, elements] of byRecord) {
        for (const each of elements) {
          const base = (each.getAttribute("class") ?? "").split(" ").filter((part) => part !== "" && part !== "is-selected");
          each.setAttribute("class", (name === record ? [...base, "is-selected"] : base).join(" "));
        }
      }
    },
    dispose(): void {
      for (const off of offs.splice(0)) off();
    },
  };
}
