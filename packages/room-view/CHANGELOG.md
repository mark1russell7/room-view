# @mark1russell7/room-view

## 0.7.9

### Patch Changes

- 2be16b6: `floorExposure` takes the signed area of a ring and the distance to a ring from `@mark1russell7/layout-contract`. The copies of the two functions are gone, and the results do not change. The dependency on `@mark1russell7/layout-contract` is `^0.13.4`.

## 0.7.8

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.7.7

### Patch Changes

- b251544: The package comes from a build with newer versions of the build tools. Its API does not change.

## 0.7.6

### Patch Changes

- 5632f54: Add the entry `/catalog` to each package: a component record and a mount function for the catalog of splay.
  `@mark1russell7/room-view/catalog` has `ROOM_RECORD`, `ROOM_SHAPE`, `mountRoom` and `mountScene`. `@mark1russell7/electrical/catalog` has `ELECTRICAL_RECORD` and `mountElectrical`.
  Each mount draws the plan as SVG and a table of the data. It loads the 3D model with a dynamic import, and it gives back the graphics memory when the element leaves the screen.
  Each render has a span and two metric points, and a wrong row gives a log record and an `error` event. Add the entry `/testing` to room-view, with a fake page for the tests of a component.
