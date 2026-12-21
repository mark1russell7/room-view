import type { Mark } from "./mark.ts";
import { recordName } from "../check.ts";
import type { Scene } from "../room.ts";
import { html, listen, type Off } from "./dom.ts";

/** One row of a table of the data: the cells, and the record that a button of the first cell selects. */
export interface TableRow {
  /** The record name that the button of the first cell selects. A row with no record has a text and no button. */
  readonly record?: string | undefined;
  readonly cells: readonly string[];
}

/** A table of the data of a component, for a person who does not see the picture. */
export interface DataTable {
  readonly caption: string;
  readonly head: readonly string[];
  readonly rows: readonly TableRow[];
}

/** This function formats a length: at most 2 decimals. */
const length = (value: number): string => String(Math.round(value * 100) / 100);

/** This function gives the table of the placed objects of a scene: the name, the kind, the size and the place of each. */
export function objectsTable(scene: Scene): DataTable {
  const unit = scene.room.unit;
  return {
    caption: "Objects",
    head: ["Name", "Kind", `Size (${unit})`, `Place (${unit})`],
    rows: (scene.objects ?? []).map((object) => ({
      record: recordName("object", object.id),
      cells: [object.name ?? object.id, object.kind, object.size.map(length).join(" × "), object.at.map(length).join(", ")],
    })),
  };
}

/** This function gives the table of the marks of the layers: the label, the kind, the level and the value of each. */
export function marksTable(marks: readonly Mark[]): DataTable {
  return {
    caption: "Marks",
    head: ["Mark", "Kind", "Level", "Value"],
    rows: marks.map((mark) => ({
      record: mark.record,
      cells: [mark.label, mark.kind, mark.level, mark.type === "meter" ? `${length(mark.value)}${mark.limit === undefined ? "" : ` of ${length(mark.limit)}`} ${mark.unit ?? ""}`.trimEnd() : ""],
    })),
  };
}

/** The table of data as elements, with the buttons that select a record. */
export interface TableView {
  readonly element: HTMLElement;
  select(record: string | undefined): void;
  dispose(): void;
}

/**
 * This function makes the elements of some tables. The first cell of a row with a record is a button that selects the record.
 * Thus a person with a keyboard picks an object or a mark without the pointer. Each table has a caption for a screen reader.
 */
export function drawTables(doc: Document, tables: readonly DataTable[], onPick: (record: string) => void): TableView {
  const offs: Off[] = [];
  const buttons = new Map<string, HTMLElement[]>();
  const wrapper = html(doc, "div", { class: "rv-scroll" });
  for (const table of tables) {
    if (table.rows.length === 0) continue;
    const body = html(doc, "tbody");
    for (const row of table.rows) {
      const [first = "", ...rest] = row.cells;
      let lead: HTMLElement | string = first;
      if (row.record !== undefined) {
        const record = row.record;
        const button = html(doc, "button", { type: "button", class: "rv-pick", "aria-pressed": "false" }, first);
        offs.push(listen(button, "click", () => onPick(record)));
        buttons.set(record, [...(buttons.get(record) ?? []), button]);
        lead = button;
      }
      body.append(html(doc, "tr", {}, html(doc, "th", { scope: "row" }, lead), ...rest.map((cell) => html(doc, "td", {}, cell))));
    }
    wrapper.append(html(doc, "table", {}, html(doc, "caption", {}, table.caption), html(doc, "thead", {}, html(doc, "tr", {}, ...table.head.map((name) => html(doc, "th", { scope: "col" }, name)))), body));
  }
  return {
    element: wrapper,
    select(record): void {
      for (const [name, list] of buttons) for (const button of list) button.setAttribute("aria-pressed", name === record ? "true" : "false");
    },
    dispose(): void {
      for (const off of offs.splice(0)) off();
    },
  };
}
