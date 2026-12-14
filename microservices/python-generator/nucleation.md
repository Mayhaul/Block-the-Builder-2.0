# Nucleation Geometry API Reference for BTB 2.0

This file is the shared geometry knowledge source used by MS2 retrieval and MS3 implementation.

## Important API version note

The Python generator uses the published `nucleation` Python package (0.9.2+). Its current public geometry API is based on `nucleation.Shape` static constructors, `nucleation.Brush`, `nucleation.BuildingTool`, `nucleation.Schematic`, and `nucleation.Curve3D`.

Do not call free functions such as `nucleation.sphere()`. Do not generate or execute Python source code. MS3 maps validated primitive data to the explicit `Shape` constructors below.

A schematic is created and filled like this:

```python
from nucleation import Brush, BuildingTool, Schematic, Shape

schematic = Schematic.create("structure")
shape = Shape.cuboid(-5, 0, -5, 5, 4, 5)
BuildingTool.fill(schematic, shape, Brush.solid("minecraft:stone_bricks"))
schematic.save_to_file("structure.schem")
```

## Coordinate contract

- X is East, Y is Up, Z is South.
- MS2 primitive coordinates are local to a component.
- MS2 returns a separate component `position` in global structure coordinates.
- MS3 adds that position exactly once to every local point/center/bound before constructing the Nucleation shape.
- Direction vectors such as an axis or normal are vectors, not positions. Never translate them.
- Nucleation constructors use schematic coordinates.

## Supported shape constructors

The signatures below are the current Python binding signatures. Parameters are positional in the binding. The argument names shown in the MS2 primitive schema are semantic names; MS3 performs the mapping.

| MS2 primitive | Nucleation Python API | Mapping |
|---|---|---|
| `sphere` | `Shape.sphere(cx, cy, cz, radius)` | center XYZ, radius |
| `cuboid` | `Shape.cuboid(min_x, min_y, min_z, max_x, max_y, max_z)` | min XYZ followed by max XYZ |
| `ellipsoid` | `Shape.ellipsoid(cx, cy, cz, rx, ry, rz)` | center XYZ, radii XYZ |
| `cylinder` | `Shape.cylinder(bx, by, bz, ax, ay, az, radius, height)` | base center, axis direction, radius, height |
| `cylinder_between` | `Shape.cylinder_between(x1, y1, z1, x2, y2, z2, radius)` | start XYZ, end XYZ, radius |
| `cone` | `Shape.cone(ax, ay, az, dx, dy, dz, radius, height)` | base center, axis direction, base radius, height |
| `pyramid` | `Shape.pyramid(bx, by, bz, half_w, half_d, height, ax, ay, az)` | base center, half width/depth derived from the supplied base polygon, height, axis |
| `polygon_prism` | `Shape.polygon_prism(polygon_json, y_min, y_max)` | JSON array of XZ polygon points and vertical bounds; extrusion is along Y |
| `torus` | `Shape.torus(cx, cy, cz, major_r, minor_r, ax, ay, az)` | center, ring radius, tube radius, axis |
| `line` | `Shape.line(x1, y1, z1, x2, y2, z2, thickness)` | start XYZ, end XYZ, thickness |
| `bezier` | `Shape.bezier(control_points, thickness, resolution)` | flat sequence of XYZ floats, thickness, resolution |
| `tube_along` | `Shape.tube_along(curve, radius)` | create `Curve3D.from_points(flat_xyz_coordinates, closed)`, then pass curve and radius |
| `disk` | `Shape.disk(cx, cy, cz, radius, nx, ny, nz, thickness)` | center, radius, normal, thickness |
| `plane` | `Shape.plane(ox, oy, oz, ux, uy, uz, vx, vy, vz, u_ext, v_ext, thickness)` | origin, two in-plane basis vectors, two extents, thickness |
| `triangle` | `Shape.triangle(ax, ay, az, bx, by, bz, cx, cy, cz, thickness)` | three XYZ vertices, thickness |

## Parameter constraints and implementation notes

- All radii, heights, extents, and thickness values must be positive.
- `cuboid` bounds are inclusive and min must not exceed max on any axis.
- Cylinder, cone, torus, disk, and plane direction/normal vectors must be non-zero.
- For `pyramid`, the current binding accepts a rectangular footprint using half-width and half-depth. MS3 derives those values from the min/max of the MS2 base polygon. The current API does not accept arbitrary pyramid polygon vertices.
- `polygon_prism` extrudes only along Y in the current binding. Its polygon points are XZ pairs.
- `bezier` expects a flat numeric coordinate buffer, not nested point objects or JSON text.
- `Curve3D.from_points` expects a flat numeric coordinate buffer and a closed boolean.
- A plane is finite in this binding. MS2 must provide `u_extent` and `v_extent`; it is not an infinite plane.
- The current `Shape.bezier` signature has no closed argument. Do not emit a `closed` option for the Bezier primitive.
- `Shape` constructors return shapes. They do not write blocks by themselves.

## Materials and schematic output

`Brush.solid(block_state)` creates a solid material brush. `BuildingTool.fill(schematic, shape, brush)` writes the selected material into every voxel belonging to the shape.

Use valid Minecraft block-state identifiers, for example:

- `minecraft:stone`
- `minecraft:stone_bricks`
- `minecraft:oak_planks`
- `minecraft:glass`

After all components have been filled, save the schematic with `schematic.save_to_file("output.schem")`. Verify that `schematic.block_count()` is greater than zero before upload.

## Authoritative API references

The constructor signatures and examples were checked against the Nucleation Python binding source and the current shapes-and-brushes example:

- `bindings/python/src/sub_modules/nucleation/Shape_binding.cpp`
- `bindings/python/src/include/Shape.hpp`
- `bindings/python/src/sub_modules/nucleation/Curve3D_binding.cpp`
- `examples/readme/shapes-brushes/shapes_brushes.py`

This file intentionally describes the current Python binding rather than older/free-function examples that do not match the published package.
