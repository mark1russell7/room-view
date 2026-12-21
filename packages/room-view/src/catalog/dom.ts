// The small DOM helpers of the room components. They use only `createElement`, `createElementNS`, `setAttribute`, `append` and `remove`,
// so a test with a small fake page runs them in Node.js.

/** The name space of the elements of SVG. */
export const SVG_NS = "http://www.w3.org/2000/svg";

/** The attributes of an element: a text for each name. An attribute with the value `undefined` is not set. */
export type Attributes = Readonly<Record<string, string | undefined>>;

/** A child of an element: an element or a text. */
export type Child = Element | string;

/** This function makes an HTML element with attributes and children. */
export function html(doc: Document, tag: string, attributes: Attributes = {}, ...children: readonly Child[]): HTMLElement {
  const element = doc.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) if (value !== undefined) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/** This function makes an SVG element with attributes and children. */
export function svg(doc: Document, tag: string, attributes: Attributes = {}, ...children: readonly Child[]): SVGElement {
  const element = doc.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) if (value !== undefined) element.setAttribute(name, value);
  element.append(...children);
  return element as SVGElement;
}

/** This function formats a number for an attribute of SVG: at most 4 decimals, with no exponent and no `-0`. */
export function num(value: number): string {
  const text = value.toFixed(4).replace(/\.?0+$/, "");
  return text === "-0" || text === "" ? "0" : text;
}

/** A function that removes a listener. */
export type Off = () => void;

/** This function adds a listener to a target, and it gives the function that removes the listener again. */
export function listen(target: EventTarget, type: string, listener: (event: Event) => void): Off {
  target.addEventListener(type, listener);
  return () => target.removeEventListener(type, listener);
}
