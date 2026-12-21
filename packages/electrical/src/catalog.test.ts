import { FakePage, fakeKit, fakeTelemetry } from "@mark1russell7/room-view/testing";
import { SAMPLE_SCENE } from "@mark1russell7/room-view/sample";
import { mountScene } from "@mark1russell7/room-view/catalog";
import { describe, expect, it } from "vitest";
import { mountElectrical } from "./catalog.ts";
import { ELECTRICAL_SCHEMA } from "./layer.ts";
import { SAMPLE_ELECTRICAL_SCENE } from "./sample.ts";

const ROWS = { scenes: [SAMPLE_ELECTRICAL_SCENE] };

const settle = async (): Promise<void> => {
  for (let step = 0; step < 20; step += 1) await Promise.resolve();
};

/** This function mounts the electrical component in a fake page. The 3D model is not there, so the plan and the table show the layer. */
async function mounted(rows: unknown = ROWS, props?: Parameters<typeof mountElectrical>[1]["props"]) {
  const page = new FakePage();
  const host = page.host();
  const events: [string, unknown][] = [];
  const warnings: Record<string, string>[] = [];
  const { telemetry, log } = fakeTelemetry();
  const mount = mountElectrical(host as unknown as HTMLElement, {
    rows,
    props,
    emit: (event, payload) => events.push([event, payload]),
    logger: { warn: (_message, attributes) => warnings.push({ ...attributes }) },
    telemetry,
  });
  await settle();
  return { page, host, mount, events, warnings, log };
}

describe("mountElectrical", () => {
  it("draws each outlet as a circle on the plan, each feed as a line, and a row for each circuit in the table", async () => {
    const { host, warnings } = await mounted();
    const layer = SAMPLE_ELECTRICAL_SCENE.layers![ELECTRICAL_SCHEMA] as { outlets: unknown[]; feeds: unknown[]; circuits: unknown[] };
    expect(host.byTag("circle")).toHaveLength(layer.outlets.length);
    expect(host.byTag("line")).toHaveLength(layer.feeds.length);
    const marksTable = host.byTag("table").find((table) => table.byTag("caption")[0]?.textContent === "Marks")!;
    expect(marksTable.byTag("tbody")[0]!.byTag("tr")).toHaveLength(layer.outlets.length + layer.feeds.length + layer.circuits.length);
    expect(marksTable.textContent).toContain("Circuit Circuit B");
    expect(marksTable.textContent).toContain("W");
    expect(warnings.filter((each) => each["room_view.fault"] !== "no-webgl")).toEqual([]);
  });

  it("puts each outlet on the anchor of its wall, in the plan of the room", async () => {
    const { host } = await mounted();
    const south = host.byTag("circle").find((circle) => circle.getAttribute("data-record") === "electrical/1:south-1")!;
    expect(Number(south.getAttribute("cx"))).toBeCloseTo(2.4, 1);
    expect(Math.abs(Number(south.getAttribute("cy")))).toBeLessThan(0.3);
  });

  it("draws the levels of the circuits: circuit B is near its limit", async () => {
    const { host } = await mounted();
    const nook = host.byTag("circle").find((circle) => circle.getAttribute("data-record") === "electrical/1:nook-1")!;
    expect(nook.getAttribute("class")).toContain("rv-level-near");
    const south = host.byTag("circle").find((circle) => circle.getAttribute("data-record") === "electrical/1:south-1")!;
    expect(south.getAttribute("class")).toContain("rv-level-ok");
  });

  it("shows only the kinds of marks that the props name", async () => {
    const { host } = await mounted(ROWS, { kinds: ["outlet"] });
    expect(host.byTag("circle").length).toBeGreaterThan(0);
    expect(host.byTag("line")).toHaveLength(0);
  });

  it("changes the levels with the props of the limits", async () => {
    const { host } = await mounted(ROWS, { near: 0.99 });
    const nook = host.byTag("circle").find((circle) => circle.getAttribute("data-record") === "electrical/1:nook-1")!;
    expect(nook.getAttribute("class")).toContain("rv-level-ok");
  });

  it("gives the event pick with the kind of the mark and its id when a person chooses an outlet in the table", async () => {
    const { host, events } = await mounted();
    const button = host.byClass("rv-pick").find((each) => each.textContent.startsWith("Outlet nook-2,"))!;
    button.click();
    expect(events.at(-1)).toEqual(["pick", { record: "electrical/1:nook-2", kind: "outlet", id: "nook-2" }]);
  });

  it("gives a note and no fault for a scene with no electrical layer", async () => {
    const { host, warnings, events } = await mounted({ scenes: [SAMPLE_SCENE] });
    expect(host.byClass("rv-status")[0]?.textContent).toContain("no layer electrical/1");
    expect(host.byTag("circle")).toHaveLength(0);
    expect(warnings.filter((each) => each["room_view.fault"] !== "no-webgl")).toEqual([]);
    expect(events.filter(([name, payload]) => name === "error" && (payload as { code: string }).code !== "no-webgl")).toEqual([]);
  });

  it("gives an error record for a layer with a wrong form, and it keeps the room", async () => {
    const scene = { ...SAMPLE_SCENE, layers: { [ELECTRICAL_SCHEMA]: { schema: ELECTRICAL_SCHEMA, outlets: "none" } } };
    const { host, warnings, events } = await mounted({ scenes: [scene] });
    expect(warnings.some((each) => each["room_view.fault"] === "layer")).toBe(true);
    expect(events.some(([name, payload]) => name === "error" && (payload as { code: string }).code === "layer")).toBe(true);
    expect(host.byClass("rv-status")[0]?.getAttribute("data-kind")).toBe("error");
    expect(host.byTag("path").length).toBeGreaterThan(5);
  });

  it("gives a span and a metric for each render, with the name of the component", async () => {
    const { log, mount } = await mounted();
    expect(log.spans[0]?.attributes["room_view.component"]).toBe("electrical");
    expect(log.counts).toHaveLength(1);
    mount.update(ROWS, { kinds: ["circuit"] });
    expect(log.spans).toHaveLength(2);
    expect(log.times).toHaveLength(2);
  });

  it("shows the marks in the 3D model", async () => {
    const page = new FakePage();
    const host = page.host();
    const { kit, viewers } = fakeKit();
    mountScene(host as unknown as HTMLElement, { rows: ROWS }, { component: "electrical", label: "x", kit: () => Promise.resolve(kit), marks: () => [] });
    await settle();
    expect(viewers).toHaveLength(1);
  });

  it("removes each node and listener when it is destroyed", async () => {
    const { page, host, mount } = await mounted();
    mount.destroy();
    expect(host.children).toEqual([]);
    expect(page.state.listeners.size).toBe(0);
    expect(page.state.observers.size).toBe(0);
  });
});
