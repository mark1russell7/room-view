import type { Mark } from "./mark.ts";
import type { RoomViewer, ViewName } from "../three.ts";
import { parseRecordName, solidRecord } from "../check.ts";
import type { AddOn } from "../layers.ts";
import type { Scene } from "../room.ts";
import { SCENE_CSS } from "./css.ts";
import { html, listen, type Off } from "./dom.ts";
import { drawPlan, type PlanDrawing } from "./plan-svg.ts";
import { readScene } from "./read.ts";
import { drawTables, marksTable, objectsTable, type TableView } from "./table.ts";
import { logFault, renderTelemetry, type SceneLogger, type SceneRenderCause, type SceneRenderFacts, type SceneTelemetry } from "./telemetry.ts";

/** The props of a room component in a page document. Each prop is optional, and the record of the component has their JSON Schema. */
export interface SceneProps {
  /** The name of the picture for a person who does not see it. */
  readonly label?: string | undefined;
  /** The first view of the 3D model: `home` looks into the room from a corner, and `top` looks down. */
  readonly view?: ViewName | undefined;
  /** With `plan`, the component shows the plan and does not load the 3D model. With `auto`, it shows the 3D model when the browser has WebGL 2. */
  readonly mode?: "auto" | "plan" | undefined;
  /** The kinds of marks to show, for a component with marks. With no list, the component shows each kind. */
  readonly kinds?: readonly string[] | undefined;
  /** The part of the rating of a breaker that a continuous load can use, for the electrical component. */
  readonly continuousLoad?: number | undefined;
  /** The part of a limit from which a circuit has the level `near`, for the electrical component. */
  readonly near?: number | undefined;
}

/** The payload of the event `pick`: the record that a person chose, or only nulls when a person chose no record. */
export interface ScenePicked {
  /** The name of the record, for example `object:desk` or `electrical/1:nook-2`. */
  readonly record: string | null;
  /** The kind of the record: `floor`, `wall`, `opening` or `object` for a solid, and the kind of the mark for a mark, for example `outlet`. */
  readonly kind: string | null;
  /** The `id` of the record in the scene. */
  readonly id: string | null;
}

/** The payload of the event `error`: a fault of the component with its code and its words. */
export interface SceneFault {
  /** The code of the fault: `rows`, `draw`, `layer` or `no-webgl`. */
  readonly code: "rows" | "draw" | "layer" | "no-webgl";
  /** The fault in plain words. */
  readonly message: string;
}

/** The input of a mount: the props and the rows of a block of a page, the function for the events, and the page services. */
export interface SceneMountInput {
  readonly props?: SceneProps | null | undefined;
  /** The rows: data of the shape `room`, with one scene. */
  readonly rows?: unknown;
  /** This function gets each event: `pick` and `error`. */
  readonly emit?: ((event: string, payload?: unknown) => void) | undefined;
  /** The color scheme of the page at the mount. The component follows a change of the scheme while it stays. */
  readonly theme?: "light" | "dark" | undefined;
  /** The logger of the faults. With no logger, a fault gets no log record. */
  readonly logger?: SceneLogger | undefined;
  /** The tracer and the meter of the page, for a span and the metrics of each render. */
  readonly telemetry?: SceneTelemetry | undefined;
}

/** A room component in the element of a host. */
export interface SceneMounted {
  /** This function shows new rows and new props. A prop that the new props do not have gets its default again. */
  update(rows: unknown, props?: SceneProps | null): void;
  /** This function removes the component: its nodes, its listeners, its observers and the 3D viewer with its graphics memory. */
  destroy(): void;
}

/** The part of the entry `/three` that the component needs. The component loads it one time, and only in a browser with WebGL 2. */
export interface SceneKit {
  readonly createRoomViewer: typeof import("../three.ts").createRoomViewer;
  readonly LIGHT_THEME: import("../three.ts").ViewerTheme;
  readonly DARK_THEME: import("../three.ts").ViewerTheme;
}

/** What makes one component from the scene mount: its name, its add-ons, the marks of its layers and the loader of the 3D model. */
export interface SceneComponent {
  /** The name of the component, for the telemetry and the log: `room` or `electrical`. */
  readonly component: string;
  /** The name of the picture when the props have none. */
  readonly label: string;
  /** The add-ons that read the old records of the rows. */
  readonly addOns?: readonly AddOn<unknown>[] | undefined;
  /** This function gives the marks of the layers of a scene, in the space of the scene. With no function, the component has no mark. */
  readonly marks?: ((scene: Scene, props: SceneProps) => readonly Mark[]) | undefined;
  /**
   * This function gives a note about the layers of a scene, for example a missing layer. The note goes to the status line.
   * A note with `fault` set is an error record: it also goes to the logger and to the event `error`.
   */
  readonly note?: ((scene: Scene) => { readonly text: string; readonly fault: boolean } | undefined) | undefined;
  /** This function loads the 3D model. The default is the dynamic import of the entry `/three`. It gives `undefined` when the import fails. */
  readonly kit?: (() => Promise<SceneKit | undefined>) | undefined;
}

/** This function loads the entry `/three` one time. The code of three.js loads only here, so a page with no WebGL does not load it. */
const loadKit = (): Promise<SceneKit | undefined> => import("../three.ts").then((kit) => kit, () => undefined);

/** The words of the status line. */
const NO_WEBGL = "This browser has no WebGL 2. The plan and the table show the room.";

/** This function gives the record of a pick of the viewer or of the plan, as the payload of the event `pick`. */
function pickedOf(record: string | undefined, marks: readonly Mark[]): ScenePicked {
  if (record === undefined) return { record: null, kind: null, id: null };
  const mark = marks.find((each) => each.record === record);
  const parsed = parseRecordName(record);
  return { record, kind: mark?.kind ?? parsed?.kind ?? null, id: parsed?.id ?? null };
}

/** This function gives the width test of the dark scheme of a page, or `undefined` when the page has no such test. */
function darkQuery(doc: Document): MediaQueryList | undefined {
  return doc.defaultView?.matchMedia?.("(prefers-color-scheme: dark)");
}

/** This function gives the observer of the screen of an element, or `undefined` when the page has none. */
function screenObserver(doc: Document, onChange: (visible: boolean) => void): { observe(element: Element): void; disconnect(): void } | undefined {
  const Observer = (doc.defaultView as (Window & typeof globalThis) | null)?.IntersectionObserver ?? (globalThis as { IntersectionObserver?: typeof IntersectionObserver }).IntersectionObserver;
  if (Observer === undefined) return undefined;
  return new Observer((entries) => {
    const last = entries[entries.length - 1];
    if (last !== undefined) onChange(last.isIntersecting);
  });
}

/**
 * This function puts a room component in an element for a host of components. The room components of this package are made with it.
 *
 * The component draws the plan as SVG and a table of the data at once. Thus a host with no WebGL still has a picture and a text.
 * Then it loads the 3D model, and it shows the model in place of the plan when the browser has WebGL 2.
 * A browser with no WebGL 2 gets an error record. The status line says it, the logger gets a record and the host gets the event `error`.
 * The 3D model stops and gives back its graphics memory when the element leaves the screen. It comes back with the element.
 *
 * A row that the component cannot read gives the same error record and an empty picture. The component does not throw.
 * Each render has a span and two metric points, as `renderTelemetry` tells.
 */
export function mountScene(element: HTMLElement, input: SceneMountInput, make: SceneComponent): SceneMounted {
  const doc = element.ownerDocument;
  const offs: Off[] = [];
  const marksOf = (scene: Scene, props: SceneProps): readonly Mark[] => make.marks?.(scene, props) ?? [];
  const record = renderTelemetry(make.component, input.telemetry);
  const emit = (event: string, payload?: unknown): void => {
    try {
      input.emit?.(event, payload);
    } catch (error) {
      logFault(input.logger, make.component, "emit", error instanceof Error ? error.message : String(error));
    }
  };

  let props: SceneProps = input.props ?? {};
  let rows: unknown = input.rows;
  let theme: "light" | "dark" = input.theme ?? "light";
  let destroyed = false;
  let scene: Scene | undefined;
  let marks: readonly Mark[] = [];
  let selected: string | undefined;
  let onScreen = true;
  /** The state of the 3D model: `unknown` until the first try, `ready` when the model works, `none` when the browser cannot show it. */
  let webgl: "unknown" | "ready" | "none" = "unknown";
  let loading = false;
  let kit: SceneKit | undefined;
  let viewer: RoomViewer | undefined;
  let plan: PlanDrawing | undefined;
  let tables: TableView | undefined;
  let shown: "plan" | "3d" = "plan";
  let want3d = (props.mode ?? "auto") !== "plan";
  let lastView: ViewName = props.view ?? "home";

  const root = html(doc, "div", { class: "rv", role: "group", "data-component": make.component, "data-theme": theme, "data-state": "empty", "aria-label": props.label ?? make.label });
  const bar = html(doc, "div", { class: "rv-bar", role: "toolbar", "aria-label": "View" });
  const button3d = html(doc, "button", { type: "button", "aria-pressed": "false" }, "3D model");
  const buttonPlan = html(doc, "button", { type: "button", "aria-pressed": "true" }, "Plan");
  bar.append(button3d, buttonPlan);
  const stage = html(doc, "div", { class: "rv-stage" });
  const planHost = html(doc, "div", { class: "rv-plan-host" });
  const viewerHost = html(doc, "div", { class: "rv-viewer-host", hidden: "" });
  stage.append(planHost, viewerHost);
  const status = html(doc, "p", { class: "rv-status", role: "status" });
  const data = html(doc, "details", { class: "rv-data" }, html(doc, "summary", {}, "Table of the data"));
  root.append(html(doc, "style", {}, SCENE_CSS), bar, stage, status, data);
  element.append(root);

  const say = (text: string, kind: "note" | "error"): void => {
    status.textContent = text;
    status.setAttribute("data-kind", kind);
  };

  /** This function gives the error record of a fault: the status line, the log record and the event. */
  const fault = (code: SceneFault["code"], message: string): void => {
    say(message, "error");
    logFault(input.logger, make.component, code, message);
    emit("error", { code, message } satisfies SceneFault);
  };

  const showButtons = (): void => {
    button3d.setAttribute("aria-pressed", String(want3d && webgl !== "none"));
    buttonPlan.setAttribute("aria-pressed", String(!(want3d && webgl !== "none")));
    if (webgl === "none") button3d.setAttribute("disabled", "");
    else button3d.removeAttribute("disabled");
  };

  const showStage = (): void => {
    shown = viewer !== undefined ? "3d" : "plan";
    if (shown === "3d") {
      planHost.setAttribute("hidden", "");
      viewerHost.removeAttribute("hidden");
    } else {
      viewerHost.setAttribute("hidden", "");
      planHost.removeAttribute("hidden");
    }
    showButtons();
  };

  const select = (name: string | undefined, fromViewer = false): void => {
    selected = name;
    plan?.select(name);
    tables?.select(name);
    if (!fromViewer) viewer?.select(name);
    emit("pick", pickedOf(name, marks));
  };

  const disposeViewer = (): void => {
    viewer?.dispose();
    viewer = undefined;
    showStage();
  };

  /** This function makes the viewer, or gives the error record when the browser cannot show it. */
  const makeViewer = (loaded: SceneKit): void => {
    if (scene === undefined) return;
    const made = loaded.createRoomViewer(viewerHost, {
      scene,
      marks,
      theme: theme === "dark" ? loaded.DARK_THEME : loaded.LIGHT_THEME,
      label: props.label ?? make.label,
      onSelect: (pick, mark) => select(mark !== undefined ? mark.record : pick === undefined ? undefined : solidRecord(pick.kind, pick.source), true),
    });
    if (made === undefined) {
      webgl = "none";
      showButtons();
      fault("no-webgl", NO_WEBGL);
      return;
    }
    webgl = "ready";
    viewer = made;
    made.setView(props.view ?? "home");
    if (selected !== undefined) made.select(selected);
    showStage();
  };

  /** This function makes the viewer match what the component needs: a viewer exists when the model is wanted, possible and on the screen. */
  const sync = (): void => {
    if (destroyed) return;
    const needed = want3d && webgl !== "none" && onScreen && scene !== undefined;
    if (!needed) {
      if (viewer !== undefined) disposeViewer();
      showButtons();
      return;
    }
    if (viewer !== undefined || loading) return;
    if (kit !== undefined) {
      makeViewer(kit);
      return;
    }
    loading = true;
    (make.kit ?? loadKit)()
      .then((loaded) => {
        loading = false;
        if (destroyed) return;
        if (loaded === undefined) {
          webgl = "none";
          showButtons();
          fault("no-webgl", NO_WEBGL);
          return;
        }
        kit = loaded;
        sync();
      })
      .catch(() => {
        loading = false;
        webgl = "none";
        if (!destroyed) fault("no-webgl", NO_WEBGL);
      });
  };

  /** This function reads the rows and draws the plan and the tables. It gives the facts of the render. */
  const draw = (): SceneRenderFacts => {
    plan?.dispose();
    tables?.dispose();
    plan = undefined;
    tables = undefined;
    planHost.replaceChildren();
    data.replaceChildren(html(doc, "summary", {}, "Table of the data"));
    scene = undefined;
    marks = [];
    if (rows === null || rows === undefined) {
      say("", "note");
      root.setAttribute("data-state", "empty");
      return { state: "empty", marks: 0 };
    }
    const read = readScene(rows, make.addOns);
    if (!read.ok) {
      for (const error of read.errors) logFault(input.logger, make.component, "rows", error);
      say(read.errors.join(" "), "error");
      emit("error", { code: "rows", message: read.errors.join(" ") } satisfies SceneFault);
      root.setAttribute("data-state", "fault");
      return { state: "fault", marks: 0 };
    }
    scene = read.scene;
    marks = marksOf(read.scene, props);
    plan = drawPlan(doc, read.scene, marks, props.label ?? make.label, (name) => select(name));
    planHost.append(plan.element);
    tables = drawTables(doc, [objectsTable(read.scene), marksTable(marks)], (name) => select(name));
    data.append(tables.element);
    plan.select(selected);
    tables.select(selected);
    const note = make.note?.(read.scene);
    if (note === undefined) say("", "note");
    else if (note.fault) fault("layer", note.text);
    else say(note.text, "note");
    const empty = plan.solids === 0;
    root.setAttribute("data-state", empty ? "empty" : "ready");
    return { state: empty ? "empty" : "ready", marks: plan.solids + plan.marks };
  };

  /** This function starts one render with its telemetry. A draw that throws gives the error record, and the component stays. */
  const render = (cause: SceneRenderCause): void => {
    try {
      record(cause, draw);
    } catch (error) {
      scene = undefined;
      marks = [];
      root.setAttribute("data-state", "fault");
      fault("draw", error instanceof Error ? error.message : String(error));
    }
    if (viewer !== undefined && scene !== undefined) {
      viewer.setScene(scene, marks);
      if ((props.view ?? "home") !== lastView) viewer.setView(props.view ?? "home");
    }
    lastView = props.view ?? "home";
    sync();
  };

  const pressed = (to3d: boolean): void => {
    want3d = to3d;
    if (to3d && webgl === "none") return;
    record("view", () => ({ state: root.getAttribute("data-state") === "ready" ? "ready" : "empty", marks: 0 }));
    sync();
    showStage();
  };
  offs.push(listen(button3d, "click", () => pressed(true)));
  offs.push(listen(buttonPlan, "click", () => pressed(false)));

  const dark = darkQuery(doc);
  if (dark !== undefined) {
    const onScheme = (): void => {
      if (destroyed) return;
      theme = dark.matches ? "dark" : "light";
      root.setAttribute("data-theme", theme);
      if (kit !== undefined) viewer?.setTheme(theme === "dark" ? kit.DARK_THEME : kit.LIGHT_THEME);
    };
    offs.push(listen(dark, "change", onScheme));
  }

  const observer = screenObserver(doc, (visible) => {
    if (destroyed || visible === onScreen) return;
    onScreen = visible;
    record("visible", () => ({ state: root.getAttribute("data-state") === "ready" ? "ready" : "empty", marks: 0 }));
    sync();
  });
  observer?.observe(root);

  render("create");

  return {
    update(nextRows, nextProps): void {
      if (destroyed) return;
      rows = nextRows;
      props = nextProps ?? {};
      root.setAttribute("aria-label", props.label ?? make.label);
      want3d = (props.mode ?? "auto") !== "plan";
      render("data");
    },
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      observer?.disconnect();
      for (const off of offs.splice(0)) off();
      plan?.dispose();
      tables?.dispose();
      viewer?.dispose();
      viewer = undefined;
      root.remove();
    },
  };
}
