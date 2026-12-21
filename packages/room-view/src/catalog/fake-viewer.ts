import type { Mark } from "./mark.ts";
import type { Scene } from "../room.ts";
import { DARK_THEME, LIGHT_THEME } from "../viewer/theme.ts";
import type { RoomViewer, RoomViewerOptions, ViewerPick, ViewName } from "../three.ts";
import type { SceneKit } from "./scene-mount.ts";

// A fake 3D model for the tests of the room components. It makes no canvas and loads no three.js.

/** A viewer that records each call. */
export interface FakeViewer extends RoomViewer {
  readonly options: RoomViewerOptions;
  readonly calls: string[];
  disposed: boolean;
  scene: Scene;
  marks: readonly Mark[] | undefined;
  view: ViewName | undefined;
  selected: string | undefined;
  /** This function acts as a person who chooses a record with the pointer. */
  choose(pick: ViewerPick | undefined, mark?: Mark): void;
}

/** The kit and its viewers. With `webgl` false, `createRoomViewer` gives `undefined`, as a browser with no WebGL 2. */
export function fakeKit(webgl = true): { readonly kit: SceneKit; readonly viewers: FakeViewer[] } {
  const viewers: FakeViewer[] = [];
  const kit: SceneKit = {
    LIGHT_THEME,
    DARK_THEME,
    createRoomViewer: (_container, options) => {
      if (!webgl) return undefined;
      const viewer: FakeViewer = {
        options,
        calls: [],
        disposed: false,
        scene: options.scene,
        marks: options.marks,
        view: undefined,
        selected: undefined,
        canvas: {} as HTMLCanvasElement,
        setScene(scene, marks): void {
          viewer.calls.push("setScene");
          viewer.scene = scene;
          viewer.marks = marks;
        },
        setTheme(): void {
          viewer.calls.push("setTheme");
        },
        setView(view): void {
          viewer.calls.push("setView");
          viewer.view = view;
        },
        highlight(): void {
          viewer.calls.push("highlight");
        },
        select(record): void {
          viewer.calls.push("select");
          viewer.selected = typeof record === "string" ? record : undefined;
        },
        showMarks(): void {
          viewer.calls.push("showMarks");
        },
        dispose(): void {
          viewer.calls.push("dispose");
          viewer.disposed = true;
        },
        choose(pick, mark): void {
          if (mark === undefined) options.onSelect?.(pick);
          else options.onSelect?.(pick, mark);
        },
      };
      viewers.push(viewer);
      return viewer;
    },
  };
  return { kit, viewers };
}

/** The telemetry of a test: the spans and the metric points that a component records. */
export interface TelemetryLog {
  readonly spans: { readonly name: string; readonly attributes: Record<string, string | number>; ended: boolean; status: number | undefined; exceptions: string[] }[];
  readonly counts: { readonly name: string; readonly value: number; readonly attributes: Record<string, string | number> | undefined }[];
  readonly times: { readonly name: string; readonly value: number; readonly attributes: Record<string, string | number> | undefined }[];
}

/** This function makes a tracer and a meter that write to a log, in the shape of OpenTelemetry. */
export function fakeTelemetry(): { readonly telemetry: import("./telemetry.ts").SceneTelemetry; readonly log: TelemetryLog } {
  const log: TelemetryLog = { spans: [], counts: [], times: [] };
  return {
    log,
    telemetry: {
      tracer: {
        startSpan(name, options) {
          const span = { name, attributes: { ...options?.attributes }, ended: false, status: undefined as number | undefined, exceptions: [] as string[] };
          log.spans.push(span);
          return {
            setAttributes: (attributes) => void Object.assign(span.attributes, attributes),
            setStatus: (status) => void (span.status = status.code),
            recordException: (exception) => void span.exceptions.push(String(exception)),
            end: () => void (span.ended = true),
          };
        },
      },
      meter: {
        createCounter: (name) => ({ add: (value, attributes) => void log.counts.push({ name, value, attributes }) }),
        createHistogram: (name) => ({ record: (value, attributes) => void log.times.push({ name, value, attributes }) }),
      },
    },
  };
}
