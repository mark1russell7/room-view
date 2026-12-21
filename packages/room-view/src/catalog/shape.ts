/**
 * The data shape `room`: one scene record of the core, with its placed objects and its layers.
 * The shape is plain data in the format of the shapes of `@mark1russell7/splay/shapes`.
 * A host that checks the rows of a room component gives the shape to the check, in a list with the shapes of splay.
 */
export const ROOM_SHAPE = {
  id: "room",
  title: "Room",
  description: "One room with its placed objects and the layers of its add-ons, as a record of the format scene/2 or room/2.",
  parts: [
    {
      name: "scenes",
      description: "The scene. The row keeps each field of the record: the room, the objects and the layers.",
      minRows: 1,
      maxRows: 1,
      fields: [
        {
          name: "schema",
          kind: "text",
          role: "label",
          description: "The name of the format of the record, for example scene/2.",
        },
      ],
    },
  ],
} as const;
