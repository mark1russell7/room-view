// The fake page of the tests of the room components. It is in the entry `/testing`, so an add-on tests its component with it.
// It has the part of the DOM that the components use, and it counts the listeners and the observers, so a test sees what `destroy` leaves.

/** The record of a page: its live listeners, its observers and its media queries. */
export interface FakePageState {
  /** The listeners that stay on a target. A listener leaves the set when a component removes it. */
  readonly listeners: Set<string>;
  /** The observers of the screen that a component made and did not disconnect. */
  readonly observers: Set<FakeObserver>;
}

let counter = 0;

/** A target that counts its listeners in the state of its page. */
class Tracked extends EventTarget {
  private readonly kept = new Map<EventListenerOrEventListenerObject, string>();
  protected readonly state: FakePageState;
  constructor(state: FakePageState) {
    super();
    this.state = state;
  }
  override addEventListener(type: string, listener: EventListenerOrEventListenerObject | null): void {
    if (listener === null) return;
    counter += 1;
    const key = `${String(counter)}:${type}`;
    this.kept.set(listener, key);
    this.state.listeners.add(key);
    super.addEventListener(type, listener);
  }
  override removeEventListener(type: string, listener: EventListenerOrEventListenerObject | null): void {
    if (listener === null) return;
    const key = this.kept.get(listener);
    if (key !== undefined) this.state.listeners.delete(key);
    this.kept.delete(listener);
    super.removeEventListener(type, listener);
  }
}

/** An element of the fake page. It has no layout. */
export class FakeElement extends Tracked {
  readonly attributes: Map<string, string> = new Map();
  children: (FakeElement | string)[] = [];
  parent: FakeElement | undefined;
  readonly ownerDocument: FakePage;
  readonly tagName: string;
  constructor(page: FakePage, tagName: string) {
    super(page.state);
    this.ownerDocument = page;
    this.tagName = tagName;
  }
  get textContent(): string {
    return this.children.map((child) => (typeof child === "string" ? child : child.textContent)).join("");
  }
  set textContent(text: string) {
    this.replaceChildren(...(text === "" ? [] : [text]));
  }
  append(...items: (FakeElement | string)[]): void {
    for (const item of items) if (typeof item !== "string") item.parent = this;
    this.children.push(...items);
  }
  replaceChildren(...items: (FakeElement | string)[]): void {
    for (const child of this.children) if (typeof child !== "string") child.parent = undefined;
    this.children = [];
    this.append(...items);
  }
  remove(): void {
    if (this.parent !== undefined) this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = undefined;
  }
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }
  /** This function gives each element below this element, in the order of the page, that a test accepts. */
  find(test: (element: FakeElement) => boolean): FakeElement[] {
    const below = this.children.filter((child): child is FakeElement => typeof child !== "string");
    return below.flatMap((child) => [...(test(child) ? [child] : []), ...child.find(test)]);
  }
  /** This function gives each element below this element with a tag name. */
  byTag(tag: string): FakeElement[] {
    return this.find((element) => element.tagName === tag);
  }
  /** This function gives each element below this element that has a class. */
  byClass(name: string): FakeElement[] {
    return this.find((element) => (element.getAttribute("class") ?? "").split(" ").includes(name));
  }
  /** This function gives the count of the elements below this element, with the element itself. */
  count(): number {
    return 1 + this.children.reduce((sum, child) => sum + (typeof child === "string" ? 0 : child.count()), 0);
  }
  click(): void {
    this.dispatchEvent(new Event("click"));
  }
}

/** A media query list of the fake page. A test changes `matches` with `set`. */
export class FakeMedia extends Tracked {
  matches = false;
  /** This function changes `matches` and tells the listeners. */
  set(matches: boolean): void {
    this.matches = matches;
    this.dispatchEvent(new Event("change"));
  }
}

/** An observer of the screen of the fake page. A test starts `show` and `hide`. */
export class FakeObserver {
  readonly targets: object[] = [];
  private readonly state: FakePageState;
  private readonly callback: (entries: { readonly isIntersecting: boolean }[]) => void;
  constructor(state: FakePageState, callback: (entries: { readonly isIntersecting: boolean }[]) => void) {
    this.state = state;
    this.callback = callback;
    state.observers.add(this);
  }
  observe(target: object): void {
    this.targets.push(target);
  }
  disconnect(): void {
    this.state.observers.delete(this);
  }
  show(): void {
    this.callback([{ isIntersecting: true }]);
  }
  hide(): void {
    this.callback([{ isIntersecting: false }]);
  }
}

/** A page for a test: it makes elements, and it has the window with the media query and the observer. */
export class FakePage {
  readonly state: FakePageState = { listeners: new Set(), observers: new Set() };
  readonly media: FakeMedia = new FakeMedia(this.state);
  /** The observers that components made, in the order of their making. */
  readonly observers: FakeObserver[] = [];
  readonly defaultView: object;
  /** With `observer` false, the window has no `IntersectionObserver`, as an old browser. */
  constructor(observer = true) {
    const view: Record<string, unknown> = { matchMedia: (): FakeMedia => this.media };
    if (observer) {
      const { state, observers } = this;
      view["IntersectionObserver"] = function (callback: (entries: { readonly isIntersecting: boolean }[]) => void): FakeObserver {
        const made = new FakeObserver(state, callback);
        observers.push(made);
        return made;
      };
    }
    this.defaultView = view;
  }
  createElement(tag: string): FakeElement {
    return new FakeElement(this, tag);
  }
  createElementNS(_space: string, tag: string): FakeElement {
    return new FakeElement(this, tag);
  }
  /** This function makes the element that a host gives to a mount. */
  host(): FakeElement {
    return this.createElement("div");
  }
}
