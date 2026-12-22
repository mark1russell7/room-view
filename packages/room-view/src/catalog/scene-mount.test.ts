import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { SAMPLE_SCENE } from "../sample.ts";
import { FakePage, type FakeElement } from "./fake-page.ts";
import { mountRoom, SCENE_METRICS, SCENE_RENDER_SPAN, mountScene, type SceneComponent, type SceneMounted, type SceneMountInput } from "../catalog.ts";
import { fakeKit, fakeTelemetry, type FakeViewer } from "./fake-viewer.ts";

const ROWS = { scenes: [SAMPLE_SCENE] };

/** This function waits for the work that a mount starts after its return, for example the load of the 3D model. */
const settle = async (): Promise<void> => {
  for (let step = 0; step < 5; step += 1) await Promise.resolve();
};

interface Setup {
  readonly page: FakePage;
  readonly host: FakeElement;
  readonly mount: SceneMounted;
  readonly events: [string, unknown][];
  readonly warnings: Record<string, string>[];
  readonly viewers: FakeViewer[];
  readonly kit: ReturnType<typeof fakeKit>;
  readonly status: () => string;
}

/** This function mounts the room component in a fake page with a fake 3D model. */
async function mounted(options: { webgl?: boolean; observer?: boolean; input?: Partial<SceneMountInput>; make?: Partial<SceneComponent> } = {}): Promise<Setup> {
  const page = new FakePage(options.observer ?? true);
  const host = page.host();
  const kit = fakeKit(options.webgl ?? true);
  const events: [string, unknown][] = [];
  const warnings: Record<string, string>[] = [];
  const mount = mountScene(
    host as unknown as HTMLElement,
    {
      rows: ROWS,
      theme: "light",
      emit: (event, payload) => events.push([event, payload]),
      logger: { warn: (_message, attributes) => warnings.push({ ...attributes }) },
      ...options.input,
    },
    { component: "room", label: "Room", kit: () => Promise.resolve(kit.kit), ...options.make },
  );
  await settle();
  return { page, host, mount, events, warnings, viewers: kit.viewers, kit, status: () => host.byClass("rv-status")[0]?.textContent ?? "" };
}

describe("mountScene", () => {
  it("draws the plan as SVG and a table of the objects at once, with a name for a person who does not see the picture", async () => {
    const { host } = await mounted({ webgl: false });
    expect(host.byClass("rv")[0]?.getAttribute("aria-label")).toBe("Room");
    expect(host.byTag("svg")).toHaveLength(1);
    expect(host.byTag("path").length).toBeGreaterThan(5);
    const rows = host.byTag("tbody")[0]!.byTag("tr");
    expect(rows).toHaveLength(SAMPLE_SCENE.objects!.length);
    expect(host.byTag("caption")[0]?.textContent).toBe("Objects");
    expect(host.byClass("rv")[0]?.getAttribute("data-state")).toBe("ready");
  });

  it("shows the 3D model in place of the plan when the browser has WebGL 2", async () => {
    const { host, viewers, mount } = await mounted();
    expect(viewers).toHaveLength(1);
    expect(viewers[0]!.view).toBe("home");
    expect(host.byClass("rv-viewer-host")[0]?.getAttribute("hidden")).toBeNull();
    expect(host.byClass("rv-plan-host")[0]?.getAttribute("hidden")).toBe("");
    expect(host.byTag("button")[0]?.getAttribute("aria-pressed")).toBe("true");
    mount.destroy();
  });

  it("gives an error record, and keeps the plan and the table, when the browser has no WebGL 2", async () => {
    const { host, events, warnings, status, viewers } = await mounted({ webgl: false });
    expect(viewers).toEqual([]);
    expect(status()).toContain("no WebGL 2");
    expect(host.byClass("rv-status")[0]?.getAttribute("data-kind")).toBe("error");
    expect(events.filter(([name]) => name === "error")).toEqual([["error", { code: "no-webgl", message: status() }]]);
    expect(warnings).toEqual([{ "room_view.component": "room", "room_view.fault": "no-webgl", reason: status() }]);
    expect(host.byTag("svg")).toHaveLength(1);
    expect(host.byClass("rv-plan-host")[0]?.getAttribute("hidden")).toBeNull();
    expect(host.byTag("button")[0]?.getAttribute("disabled")).toBe("");
  });

  it("never loads the 3D model with the mode plan", async () => {
    let loads = 0;
    const { viewers, events } = await mounted({ input: { props: { mode: "plan" } }, make: { kit: () => { loads += 1; return Promise.resolve(undefined); } } });
    expect(loads).toBe(0);
    expect(viewers).toEqual([]);
    expect(events).toEqual([]);
  });

  it("gives the error record for a failed load of the 3D model", async () => {
    const { status, events } = await mounted({ make: { kit: () => Promise.resolve(undefined) } });
    expect(status()).toContain("no WebGL 2");
    expect(events[0]?.[0]).toBe("error");
  });

  it("stops the 3D model when the element leaves the screen, and starts it again when the element comes back", async () => {
    const { page, viewers } = await mounted();
    expect(viewers).toHaveLength(1);
    page.observers[0]!.hide();
    expect(viewers[0]!.disposed).toBe(true);
    page.observers[0]!.hide();
    await settle();
    expect(viewers).toHaveLength(1);
    page.observers[0]!.show();
    await settle();
    expect(viewers).toHaveLength(2);
    expect(viewers[1]!.disposed).toBe(false);
  });

  it("gives a log record, an error event and an empty state for a wrong row, and it does not throw", async () => {
    const { host, warnings, events, mount } = await mounted({ webgl: false, input: { rows: { scenes: [{ schema: "scene/2", room: "no" }] } } });
    expect(host.byClass("rv")[0]?.getAttribute("data-state")).toBe("fault");
    expect(warnings.some((each) => each["room_view.fault"] === "rows")).toBe(true);
    expect(events.some(([name, payload]) => name === "error" && (payload as { code: string }).code === "rows")).toBe(true);
    expect(host.byTag("svg")).toHaveLength(0);
    mount.update(ROWS);
    expect(host.byClass("rv")[0]?.getAttribute("data-state")).toBe("ready");
    expect(host.byTag("svg")).toHaveLength(1);
  });

  it("gives a fault for rows with no scene, with a level, and for rows that are not an object", async () => {
    for (const rows of [{ scenes: [] }, { other: 1 }, 5, { scenes: [{ schema: "level/2", name: "x" }] }]) {
      const { host, warnings } = await mounted({ webgl: false, input: { rows } });
      expect(host.byClass("rv")[0]?.getAttribute("data-state")).toBe("fault");
      expect(warnings.length).toBeGreaterThan(0);
    }
  });

  it("is empty and quiet with no rows", async () => {
    const { host, warnings, events } = await mounted({ webgl: false, input: { rows: null } });
    expect(host.byClass("rv")[0]?.getAttribute("data-state")).toBe("empty");
    expect(warnings).toEqual([]);
    expect(events).toEqual([]);
  });

  it("keeps the component and gives the error record when the drawing throws", async () => {
    const { host, warnings, events } = await mounted({ webgl: false, make: { marks: () => { throw new RangeError("a layer has a fault"); } } });
    expect(host.byClass("rv")[0]?.getAttribute("data-state")).toBe("fault");
    expect(warnings).toEqual([{ "room_view.component": "room", "room_view.fault": "draw", reason: "a layer has a fault" }]);
    expect(events).toEqual([["error", { code: "draw", message: "a layer has a fault" }]]);
  });

  it("gives the event pick when a person presses the button of an object, and shows the choice in the table, the plan and the model", async () => {
    const { host, events, viewers } = await mounted();
    const buttons = host.byClass("rv-pick");
    expect(buttons).toHaveLength(SAMPLE_SCENE.objects!.length);
    buttons[0]!.click();
    expect(events.at(-1)).toEqual(["pick", { record: "object:desk", kind: "object", id: "desk" }]);
    expect(host.byClass("rv-pick")[0]?.getAttribute("aria-pressed")).toBe("true");
    expect(host.byClass("is-selected").map((each) => each.getAttribute("data-record"))).toEqual(["object:desk"]);
    expect(viewers[0]!.selected).toBe("object:desk");
  });

  it("gives the event pick for a click on the plan", async () => {
    const { host, events } = await mounted({ webgl: false });
    host.byClass("rv-object")[0]!.click();
    expect(events.at(-1)?.[0]).toBe("pick");
    expect((events.at(-1)?.[1] as { kind: string }).kind).toBe("object");
  });

  it("gives the event pick for a record that a person chooses in the 3D model, and for no record", async () => {
    const { events, viewers, host } = await mounted();
    viewers[0]!.choose({ kind: "wall", source: "south", solid: "south-1" });
    expect(events.at(-1)).toEqual(["pick", { record: "wall:south", kind: "wall", id: "south" }]);
    viewers[0]!.choose({ kind: "glass", source: "window-east", solid: "w" });
    expect(events.at(-1)).toEqual(["pick", { record: "opening:window-east", kind: "opening", id: "window-east" }]);
    viewers[0]!.choose(undefined);
    expect(events.at(-1)).toEqual(["pick", { record: null, kind: null, id: null }]);
    expect(viewers[0]!.calls).not.toContain("select");
    expect(host.byClass("is-selected")).toEqual([]);
  });

  it("shows new rows in the 3D model, and moves the camera for a new view", async () => {
    const { mount, viewers, host } = await mounted();
    mount.update({ scenes: [{ ...SAMPLE_SCENE, objects: [] }] }, { view: "top" });
    expect(viewers).toHaveLength(1);
    expect(viewers[0]!.scene.objects).toEqual([]);
    expect(viewers[0]!.view).toBe("top");
    expect(host.byClass("rv-pick")).toHaveLength(0);
  });

  it("follows the color scheme of the page while it stays", async () => {
    const { page, host, viewers } = await mounted();
    expect(host.byClass("rv")[0]?.getAttribute("data-theme")).toBe("light");
    page.media.set(true);
    expect(host.byClass("rv")[0]?.getAttribute("data-theme")).toBe("dark");
    expect(viewers[0]!.calls).toContain("setTheme");
    page.media.set(false);
    expect(host.byClass("rv")[0]?.getAttribute("data-theme")).toBe("light");
  });

  it("switches from the 3D model to the plan with a button, and gives back the model", async () => {
    const { host, viewers } = await mounted();
    host.byTag("button")[1]!.click();
    expect(viewers[0]!.disposed).toBe(true);
    expect(host.byClass("rv-plan-host")[0]?.getAttribute("hidden")).toBeNull();
    expect(host.byTag("button")[1]?.getAttribute("aria-pressed")).toBe("true");
    host.byTag("button")[0]!.click();
    await settle();
    expect(viewers).toHaveLength(2);
  });

  it("works with a page that has no observer of the screen", async () => {
    const { viewers } = await mounted({ observer: false });
    expect(viewers).toHaveLength(1);
  });

  it("removes each node, each listener, each observer and the 3D model when it is destroyed", async () => {
    const { page, host, mount, viewers } = await mounted();
    expect(page.state.listeners.size).toBeGreaterThan(0);
    expect(page.state.observers.size).toBe(1);
    mount.destroy();
    expect(host.children).toEqual([]);
    expect(page.state.listeners.size).toBe(0);
    expect(page.state.observers.size).toBe(0);
    expect(viewers[0]!.disposed).toBe(true);
    mount.update({ scenes: [] });
    mount.destroy();
    expect(host.children).toEqual([]);
  });

  it("gives back a 3D model that finishes its load after the destroy", async () => {
    const page = new FakePage();
    const host = page.host();
    const { kit, viewers } = fakeKit();
    let release: () => void = () => undefined;
    const late = new Promise<void>((resolve) => (release = resolve));
    const mount = mountScene(host as unknown as HTMLElement, { rows: ROWS }, { component: "room", label: "Room", kit: () => late.then(() => kit) });
    mount.destroy();
    release();
    await settle();
    expect(viewers).toEqual([]);
    expect(host.children).toEqual([]);
    expect(page.state.listeners.size).toBe(0);
  });
});

describe("the table and the plan of any objects", () => {
  it("has one row in the table and one solid in the plan for each placed object, and destroy leaves nothing", async () => {
    const object = fc.record({ kind: fc.constantFrom("desk", "sofa", "rack"), x: fc.integer({ min: 1, max: 50 }).map((n) => n / 10), y: fc.integer({ min: 1, max: 40 }).map((n) => n / 10) });
    await fc.assert(
      fc.property(fc.array(object, { maxLength: 8 }), (list) => {
        const objects = list.map((each, index) => ({ id: `o${String(index)}`, kind: each.kind, size: [0.4, 0.4, 0.4] as const, at: [each.x, each.y] as const }));
        const page = new FakePage();
        const host = page.host();
        const mount = mountScene(host as unknown as HTMLElement, { rows: { scenes: [{ ...SAMPLE_SCENE, objects }] } }, { component: "room", label: "Room", kit: () => Promise.resolve(undefined), marks: () => [] });
        const rows = host.byTag("tbody")[0]?.byTag("tr").length ?? 0;
        expect(rows).toBe(objects.length);
        expect(host.byClass("rv-object")).toHaveLength(objects.length);
        mount.destroy();
        expect(host.children).toEqual([]);
        expect(page.state.listeners.size).toBe(0);
      }),
      { seed: 20261221, numRuns: 40 },
    );
  });
});

describe("the telemetry of a render", () => {
  it("records one span and one point of each metric for each render, with no value of the data", async () => {
    const { telemetry, log } = fakeTelemetry();
    const { mount } = await mounted({ webgl: false, input: { telemetry } });
    expect(log.spans).toHaveLength(1);
    expect(log.spans[0]).toMatchObject({ name: SCENE_RENDER_SPAN, ended: true, attributes: { "room_view.component": "room", "room_view.cause": "create", "room_view.state": "ready" } });
    expect(log.spans[0]!.attributes["room_view.marks"]).toBeGreaterThan(0);
    expect(log.counts).toMatchObject([{ name: SCENE_METRICS.renders, value: 1 }]);
    expect(log.times).toHaveLength(1);
    expect(log.times[0]!.name).toBe(SCENE_METRICS.duration);
    expect(log.times[0]!.value).toBeGreaterThanOrEqual(0);
    mount.update({ scenes: [{ ...SAMPLE_SCENE, objects: [] }] });
    expect(log.spans.map((span) => span.attributes["room_view.cause"])).toEqual(["create", "data"]);
    expect(JSON.stringify(log)).not.toContain("Sample");
  });

  it("records the exception of a render that throws, with the type of the error, and the component stays", async () => {
    const { telemetry, log } = fakeTelemetry();
    await mounted({ webgl: false, input: { telemetry }, make: { marks: () => { throw new RangeError("bad layer"); } } });
    expect(log.spans[0]).toMatchObject({ status: 2, exceptions: ["RangeError: bad layer"], ended: true });
    expect(log.spans[0]!.attributes["error.type"]).toBe("RangeError");
    expect(log.counts[0]!.attributes).toMatchObject({ "error.type": "RangeError" });
  });

  it("records a render for a change of the view and for a change of the screen", async () => {
    const { telemetry, log } = fakeTelemetry();
    const { page, host } = await mounted({ input: { telemetry } });
    host.byTag("button")[1]!.click();
    page.observers[0]!.hide();
    expect(log.spans.map((span) => span.attributes["room_view.cause"])).toEqual(["create", "view", "visible"]);
    page.observers[0]!.show();
    expect(log.spans.at(-1)!.attributes["room_view.cause"]).toBe("visible");
  });

  it("does not stop a render when the tracer throws", async () => {
    const { host } = await mounted({
      webgl: false,
      input: {
        telemetry: {
          tracer: {
            startSpan: () => {
              throw new Error("tracer down");
            },
          },
        },
      },
    });
    expect(host.byClass("rv")[0]?.getAttribute("data-state")).toBe("ready");
  });
});

describe("mountRoom", () => {
  it("draws the plan and the table with no 3D model in a page with no WebGL", async () => {
    const page = new FakePage();
    const host = page.host();
    const events: unknown[] = [];
    const mount = mountRoom(host as unknown as HTMLElement, { rows: ROWS, emit: (event) => events.push(event) });
    await settle();
    // Node has no `import` problem here: the entry `/three` loads, and the viewer finds no canvas, so it gives the error record.
    expect(host.byTag("svg")).toHaveLength(1);
    mount.destroy();
    expect(host.children).toEqual([]);
  });
});
