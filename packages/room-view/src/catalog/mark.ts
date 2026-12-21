import type { AddOnMarks } from "../marks.ts";

/**
 * A mark of a layer, as `@mark1russell7/visuals/marks` defines it. The type comes from the entry `/marks` of this package.
 * Thus the code of the catalog has no import of the visuals package.
 */
export type Mark = ReturnType<AddOnMarks<unknown>["marks"]>[number];
