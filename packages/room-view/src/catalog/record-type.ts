/** A JSON Schema as data. The component record keeps the JSON Schema of its props and of the payload of each event. */
export type RecordSchema = Readonly<Record<string, unknown>>;

/** The address of the module of a component: a path under `/shared/`, and the name of the export of the mount function. */
export interface RecordModule {
  readonly href: string;
  readonly export: string;
}

/**
 * A component record of the catalog of splay, as this package writes it. It is plain data with no function.
 * The type is the same as `ComponentRecord` of `@mark1russell7/splay/catalog`: the tests of this package assign each record to that type.
 * This package keeps its own copy of the type. A published package of splay has no mount types yet, and a library does not depend on it.
 */
export interface SceneRecord {
  readonly id: string;
  readonly version: string;
  readonly kind: "diagram";
  readonly places: readonly string[];
  readonly title: string;
  readonly hint: string;
  readonly icon: readonly string[];
  readonly layer: string;
  readonly order: number;
  readonly accepts: readonly { readonly shape: string; readonly min?: number; readonly max?: number }[];
  readonly props: RecordSchema;
  readonly actions: readonly { readonly event: string; readonly payload: RecordSchema; readonly says: string }[];
  readonly module: RecordModule;
  readonly fits: readonly { readonly words: readonly string[]; readonly weight: number }[];
  readonly preview: { readonly props?: unknown; readonly rows?: unknown };
  readonly tests: {
    readonly fit: readonly { readonly props?: unknown; readonly rows?: unknown }[];
    readonly misfit: readonly { readonly props?: unknown; readonly rows?: unknown; readonly field: string }[];
  };
}
