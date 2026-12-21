/**
 * The telemetry and the log of a component mount: one span and two metric points for each render, and one record for each wrong row.
 * The types fit an OpenTelemetry tracer, meter and logger, so a host passes its own and this module imports no package.
 * With no tracer and no meter, a render records nothing.
 */

/** The scope of the tracer, the meter and the logger of the components of this package. */
export const SCENE_SCOPE = "@mark1russell7/room-view/catalog";

/** The name of the span of one render. The component is an attribute, so the name has a low cardinality. */
export const SCENE_RENDER_SPAN = "room_view.render";

/** The names of the metrics of the renders. */
export const SCENE_METRICS = {
  /** The count of the renders, by component, cause, state and type of error. */
  renders: "room_view.renders",
  /** The time of one render in seconds, by component, cause, state and type of error. */
  duration: "room_view.render.duration",
} as const;

/** The names of the attributes of the span, the metric points and the log records. */
export const SCENE_ATTRIBUTES = {
  /** The component: `room` or `electrical`. */
  component: "room_view.component",
  /** The cause of the render: `create`, `data`, `theme`, `view` or `visible`. */
  cause: "room_view.cause",
  /** The state after the render: `ready`, `empty` or `fault`. */
  state: "room_view.state",
  /** The count of the solids and the marks that the render shows. Only the span has it. */
  marks: "room_view.marks",
  /** The code of the fault of a log record. */
  code: "room_view.fault",
  /** The type of the error of a render that throws. */
  error: "error.type",
} as const;

/** The cause of a render. */
export type SceneRenderCause = "create" | "data" | "theme" | "view" | "visible";

/** The attributes of a span, a metric point or a log record. */
export type SceneAttributes = Readonly<Record<string, string | number>>;

/** The part of an OpenTelemetry span that a component uses. */
export interface SceneSpan {
  setAttributes(attributes: SceneAttributes): unknown;
  setStatus(status: { readonly code: number; readonly message?: string }): unknown;
  recordException(exception: Error | string): unknown;
  end(): void;
}

/** The part of an OpenTelemetry tracer that a component uses. */
export interface SceneTracer {
  startSpan(name: string, options?: { readonly attributes?: SceneAttributes }): SceneSpan;
}

/** The part of an OpenTelemetry counter that a component uses. */
export interface SceneCounter {
  add(value: number, attributes?: SceneAttributes): void;
}

/** The part of an OpenTelemetry histogram that a component uses. */
export interface SceneHistogram {
  record(value: number, attributes?: SceneAttributes): void;
}

/** The description of a metric. */
export interface SceneMetricOptions {
  readonly unit?: string;
  readonly description?: string;
  readonly advice?: { readonly explicitBucketBoundaries?: number[] };
}

/** The part of an OpenTelemetry meter that a component uses. */
export interface SceneMeter {
  createCounter(name: string, options?: SceneMetricOptions): SceneCounter;
  createHistogram(name: string, options?: SceneMetricOptions): SceneHistogram;
}

/** The tracer and the meter of a page. */
export interface SceneTelemetry {
  readonly tracer?: SceneTracer | undefined;
  readonly meter?: SceneMeter | undefined;
}

/** The logger of a component. The logger of `diagnostics` of `@mark1russell7/otel-ts/log` fits this type. */
export interface SceneLogger {
  /** This function records one warning with its attributes. It does not throw. */
  warn(message: string, attributes: Readonly<Record<string, string>>): void;
}

/** The facts of a render that the mount gives at its end. */
export interface SceneRenderFacts {
  readonly state: "ready" | "empty" | "fault";
  readonly marks: number;
}

/** This function records one render around `run`. An error of `run` goes to the caller after its record. */
export type SceneRender = (cause: SceneRenderCause, run: () => SceneRenderFacts) => void;

/** The code of the status of a span with an error, as `SpanStatusCode.ERROR` of OpenTelemetry. */
const STATUS_ERROR = 2;

/** The limits of the buckets of the time of a render, in seconds: from 0.1 ms to 1 s. */
const RENDER_BUCKETS = [0.0001, 0.0005, 0.001, 0.0025, 0.005, 0.01, 0.0167, 0.025, 0.05, 0.1, 0.25, 0.5, 1];

/** This function starts `step`, and an error of the telemetry does not stop the component. */
function safe<T>(step: () => T): T | undefined {
  try {
    return step();
  } catch {
    return undefined;
  }
}

/** The instruments of a meter. A meter gets its instruments one time. */
const made = new WeakMap<SceneMeter, { readonly renders: SceneCounter; readonly duration: SceneHistogram }>();

function instrumentsOf(meter: SceneMeter): { readonly renders: SceneCounter; readonly duration: SceneHistogram } {
  let instruments = made.get(meter);
  if (instruments === undefined) {
    instruments = {
      renders: meter.createCounter(SCENE_METRICS.renders, { unit: "{render}", description: "The renders of the room components, by component, cause, state and type of error" }),
      duration: meter.createHistogram(SCENE_METRICS.duration, {
        unit: "s",
        description: "The time of one render of a room component, by component, cause, state and type of error",
        advice: { explicitBucketBoundaries: RENDER_BUCKETS },
      }),
    };
    made.set(meter, instruments);
  }
  return instruments;
}

/** This function gives the low-cardinality type of an error: the name of an `Error`, or `_OTHER`. */
const errorType = (error: unknown): string => (error instanceof Error ? error.name : "_OTHER");

/**
 * This function gives the function that records each render of one component. `component` is `room` or `electrical`.
 * Each render gets one span and one point of each metric. The span has the count of the solids and the marks.
 * No signal has a name or a value of the data.
 */
export function renderTelemetry(component: string, telemetry: SceneTelemetry | undefined): SceneRender {
  const { tracer, meter } = telemetry ?? {};
  if (tracer === undefined && meter === undefined) return (_cause, run) => void run();
  const instruments = meter === undefined ? undefined : safe(() => instrumentsOf(meter));
  return (cause, run) => {
    const start: SceneAttributes = { [SCENE_ATTRIBUTES.component]: component, [SCENE_ATTRIBUTES.cause]: cause };
    const span = safe(() => tracer?.startSpan(SCENE_RENDER_SPAN, { attributes: start }));
    const started = performance.now();
    let point: SceneAttributes = start;
    try {
      const facts = run();
      point = { ...start, [SCENE_ATTRIBUTES.state]: facts.state };
      safe(() => span?.setAttributes({ [SCENE_ATTRIBUTES.state]: facts.state, [SCENE_ATTRIBUTES.marks]: facts.marks }));
    } catch (error) {
      point = { ...start, [SCENE_ATTRIBUTES.error]: errorType(error) };
      safe(() => {
        span?.recordException(error instanceof Error ? error : String(error));
        span?.setStatus({ code: STATUS_ERROR, message: error instanceof Error ? error.message : String(error) });
        span?.setAttributes({ [SCENE_ATTRIBUTES.error]: errorType(error) });
      });
      throw error;
    } finally {
      const seconds = (performance.now() - started) / 1000;
      safe(() => instruments?.renders.add(1, point));
      safe(() => instruments?.duration.record(seconds, point));
      safe(() => span?.end());
    }
  };
}

/** The body of the log record of a row that the component cannot draw. */
export const SCENE_FAULT_MESSAGE = "The room component cannot draw its rows.";

/** This function logs one fault to a logger, and an error of the logger does not stop the component. */
export function logFault(logger: SceneLogger | undefined, component: string, code: string, reason: string): void {
  safe(() => logger?.warn(SCENE_FAULT_MESSAGE, { [SCENE_ATTRIBUTES.component]: component, [SCENE_ATTRIBUTES.code]: code, reason }));
}
