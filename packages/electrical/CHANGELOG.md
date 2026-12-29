# @mark1russell7/electrical

## 0.4.16

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).
- Updated dependencies
  - @mark1russell7/room-view@0.7.8

## 0.4.15

### Patch Changes

- 20da3bd: The range of each package of this repository in `dependencies` is a caret range (`^`), and not one exact version. An app that installs two packages of this repository can then get one copy of a shared package.

## 0.4.14

### Patch Changes

- b251544: The package comes from a build with newer versions of the build tools. Its API does not change.
- Updated dependencies [b251544]
  - @mark1russell7/room-view@0.7.7

## 0.4.13

### Patch Changes

- 5632f54: Add the entry `/catalog` to each package: a component record and a mount function for the catalog of splay.
  `@mark1russell7/room-view/catalog` has `ROOM_RECORD`, `ROOM_SHAPE`, `mountRoom` and `mountScene`. `@mark1russell7/electrical/catalog` has `ELECTRICAL_RECORD` and `mountElectrical`.
  Each mount draws the plan as SVG and a table of the data. It loads the 3D model with a dynamic import, and it gives back the graphics memory when the element leaves the screen.
  Each render has a span and two metric points, and a wrong row gives a log record and an `error` event. Add the entry `/testing` to room-view, with a fake page for the tests of a component.
- Updated dependencies [5632f54]
  - @mark1russell7/room-view@0.7.6
