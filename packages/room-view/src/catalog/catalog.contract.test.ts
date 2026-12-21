import { readdirSync, readFileSync } from "node:fs";
import { checkCatalog, checkRecord, checkRecordTests, rank, validate, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { SHAPES, checkShape, type Shape } from "@mark1russell7/splay/shapes";
import { describe, expect, it } from "vitest";
import * as entry from "../catalog.ts";
import { FakePage, fakeTelemetry } from "../testing.ts";

// The contract of the entry `/catalog`: one test over each record of the package. A package that gets a new part must get a record for it,
// or it must say in this file why the part has none. Then the test fails until a person looks at the part.

/** The shapes of splay with the shape `room` of this package. */
const SHAPE_LIST: readonly Shape[] = [...SHAPES, entry.ROOM_SHAPE as unknown as Shape];

/** Each record that the entry exports: the exports with a name that ends in `_RECORD`. */
const RECORDS: readonly ComponentRecord[] = Object.entries(entry)
  .filter(([name]) => name.endsWith("_RECORD"))
  .map(([, value]) => value as unknown as ComponentRecord);

/** The parts of the package that show something, and the record of each. Each part is an entry of `package.json`. */
const PART_RECORDS: Readonly<Record<string, string>> = { "./three": "diagram.room" };

/** The entries of the package with no record, and the reason of each. */
const NO_RECORD: Readonly<Record<string, string>> = {
  ".": "The root entry has the records of the room, and no picture.",
  "./schema": "It reads JSON with zod, and it has no picture.",
  "./sample": "It has sample data.",
  "./marks": "It gives marks as data. A component of an add-on draws them on the room.",
  "./import": "It reads a floor plan, and it has no picture.",
  "./catalog": "It is the entry of the records and of the mount functions.",
  "./testing": "It has the fakes for the tests of the components.",
  "./package.json": "It is the file of the package.",
};

const packageJson = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { exports: Record<string, unknown> };

describe("the records of the entry /catalog", () => {
  it("has at least one record, and each is a record that splay accepts", () => {
    expect(RECORDS.length).toBeGreaterThan(0);
    expect(checkCatalog(RECORDS, SHAPE_LIST)).toMatchObject({ tag: "ok" });
    for (const record of RECORDS) expect(checkRecord(record, SHAPE_LIST), record.id).toMatchObject({ tag: "ok" });
  });

  it("gives each record a part of the package, and each part with a picture a record", () => {
    const parts = Object.keys(packageJson.exports);
    const classified = new Set([...Object.keys(PART_RECORDS), ...Object.keys(NO_RECORD)]);
    expect(parts.filter((part) => !classified.has(part)), "Each entry of package.json needs a record in PART_RECORDS, or a reason in NO_RECORD.").toEqual([]);
    expect([...classified].filter((part) => !parts.includes(part)), "A part in this file is not an entry of package.json.").toEqual([]);
    const ids = RECORDS.map((record) => record.id);
    for (const [part, id] of Object.entries(PART_RECORDS)) expect(ids, `The part ${part} names a record that the entry does not export.`).toContain(id);
    for (const id of ids) expect(Object.values(PART_RECORDS), `The record ${id} has no part.`).toContain(id);
  });

  it("accepts the preview and each fit fixture, and names the field of each misfit fixture", () => {
    for (const record of RECORDS) {
      expect(checkRecordTests(record, SHAPE_LIST), record.id).toEqual([]);
      expect(validate([record], record.id, record.preview.props, record.preview.rows, SHAPE_LIST), record.id).toEqual([]);
      for (const fit of record.tests.fit) expect(validate([record], record.id, fit.props, fit.rows, SHAPE_LIST)).toEqual([]);
      expect(record.tests.misfit.length, `${record.id} needs a misfit fixture.`).toBeGreaterThan(0);
      for (const misfit of record.tests.misfit) {
        const problems = validate([record], record.id, misfit.props, misfit.rows, SHAPE_LIST);
        expect(problems.map((problem) => problem.pointer), `${record.id} ${misfit.field}`).toContain(misfit.field);
      }
    }
  });

  it("names a mount function that the entry exports, in a module below /shared/", () => {
    for (const record of RECORDS) {
      expect(record.module.href, record.id).toMatch(/^\/shared\/[a-z-]+\/catalog\.js$/);
      expect(typeof (entry as unknown as Record<string, unknown>)[record.module.export], `${record.id}: the export ${record.module.export}`).toBe("function");
    }
  });

  it("comes first for its preview rows and its words, and not for another shape", () => {
    for (const record of RECORDS) {
      expect(rank([record], { rows: record.preview.rows, words: record.fits[0]?.words ?? [] }, SHAPE_LIST).map((each) => each.id)).toEqual([record.id]);
      expect(rank([record], { shapes: ["categories"] }, SHAPE_LIST)).toEqual([]);
    }
  });

  it("has a preview that the shape of the record checks", () => {
    const shape = SHAPE_LIST.find((each) => each.id === "room")!;
    for (const record of RECORDS) expect(checkShape(shape, record.preview.rows)).toMatchObject({ tag: "ok" });
  });

  it("mounts its preview with no log record and no fault except the missing WebGL, with a span for each render, and destroy removes each node and listener", async () => {
    for (const record of RECORDS) {
      const page = new FakePage();
      const host = page.host();
      const { telemetry, log } = fakeTelemetry();
      const warnings: Record<string, string>[] = [];
      const mount = (entry as unknown as Record<string, (element: unknown, input: unknown) => { update(rows: unknown, props?: unknown): void; destroy(): void }>)[record.module.export]!(host, {
        props: record.preview.props,
        rows: record.preview.rows,
        emit: () => undefined,
        theme: "dark",
        logger: { warn: (_message: string, attributes: Record<string, string>) => warnings.push(attributes) },
        telemetry,
      });
      for (let step = 0; step < 20; step += 1) await Promise.resolve();
      expect(host.children.length, record.id).toBe(1);
      expect(log.spans.length, `${record.id} has a span for each render`).toBeGreaterThanOrEqual(1);
      expect(log.counts.length).toBe(log.spans.length);
      expect(log.times.length).toBe(log.spans.length);
      expect(warnings.filter((each) => each["room_view.fault"] !== "no-webgl"), record.id).toEqual([]);
      mount.update(record.preview.rows, record.preview.props);
      mount.destroy();
      expect(host.children, record.id).toEqual([]);
      expect(page.state.listeners.size, `${record.id} leaves a listener`).toBe(0);
      expect(page.state.observers.size, `${record.id} leaves an observer`).toBe(0);
    }
  });

  it("imports three.js and the 3D viewer only by a dynamic import", () => {
    const folder = new URL("./", import.meta.url);
    const files = [new URL("../catalog.ts", import.meta.url), ...readdirSync(folder).filter((name) => name.endsWith(".ts") && !/\.(test|fixture)\.ts$/.test(name) && !name.startsWith("fake-")).map((name) => new URL(name, folder))];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      // A static import is `import ... from "x"`, `export ... from "x"` or `import "x"`. A type import and a dynamic `import("x")` do not match.
      for (const match of text.matchAll(/\b(?:import|export)\b(?!\s+type\b)[^;"'(]*?\bfrom\s*"([^"]+)"|\bimport\s*"([^"]+)"/g)) {
        const from = match[1] ?? match[2] ?? "";
        const heavy = from === "three" || from.startsWith("three/") || from.includes("visuals/three") || /(^|\/)three\.ts$/.test(from) || from.includes("/viewer/");
        expect(heavy, `${file.pathname}: ${match[0]}`).toBe(false);
      }
    }
  });
});
