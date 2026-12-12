# Nucleation Geometry Primitive Knowledge Base

**Purpose:** Retrieval knowledge for an LLM that decomposes a Minecraft structure into components, retrieves suitable Nucleation geometry generators, and then assigns local and world coordinates to those components.

**Repository:** [`Schem-at/Nucleation`](https://github.com/Schem-at/Nucleation)  
**Snapshot inspected:** `master`, repository snapshot identified by commit `4828f85f8f4e11d3fff4965ff8210aaec2033ab7`  
**Primary interfaces:** `Shape`, `Field`, `Curve3D`, and `Voxelizer`  
**Units:** Minecraft schematic block coordinates unless otherwise stated.

---

## 1. How to use this knowledge base

This document intentionally repeats useful component names, synonyms, and geometry terms inside each primitive record. That makes individual sections useful as independent vector-store chunks.

### Recommended retrieval query

For each component, search with a description containing:

- component name and synonyms, for example `pillar`, `column`, `support`, `post`;
- desired geometry, for example `vertical round solid with flat top and bottom`;
- dimensions, for example `height 18 blocks, radius 2 blocks`;
- placement/orientation, for example `vertical, centered at x=20 z=-8`;
- structural role, for example `load-bearing support`, `roof trim`, `opening cutter`.

Retrieve multiple candidate records when a component needs a combination. Do not force a complex component into one primitive when a union, subtraction, intersection, transform, or SDF composition is more appropriate.

### Suggested component-planning output

Before generating coordinates, the planner should describe each component in a stable structure such as:

```json
{
  "component_id": "north_tower_main_shaft",
  "component_name": "tower shaft",
  "aliases": ["tower body", "vertical tower wall", "round tower core"],
  "geometry": "vertical hollow cylindrical volume",
  "dimensions": {"height": 28, "outer_radius": 5, "inner_radius": 3},
  "local_origin": [0, 0, 0],
  "world_origin": [32, 0, -16],
  "orientation": "vertical; local +Y is world +Y",
  "retrieved_primitives": ["Field.capped_cylinder", "Field.infinite_cylinder"],
  "composition": "subtract(inner_cutter, outer_solid)",
  "coordinate_strategy": "build around local origin, subtract the inner shaft, then translate to world_origin",
  "dependencies": ["tower_foundation", "tower_roof"]
}
```

The schema above is a suggested planning contract, not a Nucleation API object.

---

## 2. API and coordinate conventions

### 2.1 Two geometry systems

Nucleation exposes two complementary geometry systems.

**`Shape` constructors** create discrete, voxel-oriented geometric regions. Most accept explicit coordinates, endpoints, dimensions, or vectors. They are appropriate for direct block-scale geometry such as a wall, line, disk, beam, or extruded footprint.

**`Field` constructors** create implicit scalar fields, commonly signed distance fields (SDFs). The common SDF convention is:

- negative distance: inside the solid;
- zero: on the surface;
- positive distance: outside the solid.

A `Field` is useful when several pieces need to be blended, cut, repeated, warped, rounded, or procedurally deformed before conversion to a voxel `Shape`.

### 2.2 Coordinates and local frames

- Coordinates are `(x, y, z)`. Y is the vertical axis in the examples and documentation.
- `Shape` constructors that accept positions use those positions directly in schematic/world coordinates. For reusable components, it is usually easier for the planner to choose a component-local origin and offset all supplied coordinates relative to it.
- Most `Field` SDF primitives are centered at their local origin. Position them with `translate(x, y, z)` and orient them with `rotate(rx_degrees, ry_degrees, rz_degrees)`.
- `Field` primitives that explicitly accept endpoints or a plane normal/offset encode some of their placement in their parameters. They can still be translated or rotated afterward.
- Direction vectors and axes are normalized internally where required. Avoid zero-length direction/normal vectors; the library documents fallback orientations for zero-length vectors.
- Use floats for geometric dimensions and directions. Direct integer block bounds and polygon-prism Y bounds use integer coordinates.
- Be explicit about whether a dimension is a **radius**, **diameter**, **half-extent**, **half-height**, **full height**, or **thickness**. These are not interchangeable.

### 2.3 Turning a Field into a fillable Shape

- `field.to_shape()` converts a bounded field into a fillable `Shape`, inferring conservative finite bounds from the field graph.
- `field.to_shape_bounded(min_x, min_y, min_z, max_x, max_y, max_z)` converts it while explicitly restricting evaluation to the supplied integer bounds.
- Unbounded fields, such as an infinite plane or infinite cylinder, must be given explicit finite bounds before rasterization. A field can also be given explicit bounds with `.bounded(min_x, min_y, min_z, max_x, max_y, max_z)`.
- For an ordinary `Shape`, use `BuildingTool.fill(schematic, shape, brush)` to write blocks. A `Shape` chooses occupied coordinates; a `Brush` chooses the block material.

### 2.4 Verified API naming

The constructors in this snapshot are exposed as methods such as `Shape.sphere(...)` and `Field.capped_cylinder(...)`, not as module-level functions such as `nucleation.sphere(...)`. Python examples in the repository use `from nucleation import Shape, Field, ...`.

---

# 3. Direct voxel Shape constructors

These are the direct geometric `Shape` constructors listed in the Shapes and Brushes guide. The parameter order below follows the current bridge/generated API, not older examples or assumptions about a different release.

## SHAPE-01: Sphere

**Canonical API:** `Shape.sphere(cx, cy, cz, radius)`  
**Category:** Solid volume  
**Search terms:** sphere, ball, orb, round body, spherical mass, circular solid, dome base, planet, boulder.

**Use:** Creates a solid sphere centered at `(cx, cy, cz)`. The center coordinates are converted to block coordinates by truncation. Radius is a floating-point geometric radius.

**Parameters:**
- `cx: float` required. Center X; truncated to a block coordinate.
- `cy: float` required. Center Y; truncated to a block coordinate.
- `cz: float` required. Center Z; truncated to a block coordinate.
- `radius: float` required. Sphere radius in blocks.

**Possible components:** round tower caps, domes when combined with a cut/intersection, turret tops, spherical ornaments, lamps, decorative balls, boulders, tree foliage clusters, statue heads, planets, bubbles, rounded joints, and organic masses.

**Composition ideas:** Intersect with a `Field` or box to keep only a hemisphere or dome; subtract a smaller sphere to create a hollow shell; union several spheres to create clouds, foliage, or organic silhouettes.

**Placement guidance:** For a symmetric sphere, choose its center as the component origin. For repeated ornaments, retrieve the same primitive once and vary only the component center.

**Example:** `Shape.sphere(0, 10, 0, 5)`

---

## SHAPE-02: Cuboid

**Canonical API:** `Shape.cuboid(min_x, min_y, min_z, max_x, max_y, max_z)`  
**Category:** Solid volume  
**Search terms:** cuboid, rectangular prism, box, rectangular block, wall, floor, ceiling, slab, plinth, foundation, beam, lintel, solid rectangular mass.

**Use:** Creates an axis-aligned rectangular box between two corners. Bounds are inclusive.

**Parameters:**
- `min_x, min_y, min_z: int` required. Minimum corner.
- `max_x, max_y, max_z: int` required. Opposite maximum corner.

**Possible components:** foundations, walls, floors, ceilings, platforms, rectangular pillars, beams, lintels, parapets, steps, pedestals, simple roofs, retaining walls, room volumes, and rectangular building masses.

**Composition ideas:** Stack cuboids for layered walls or stepped foundations. Subtract a smaller cuboid to make a room, doorway, window, tunnel, niche, or hollow rectangular shell. Use several aligned cuboids for crossbeams and frames.

**Placement guidance:** Compute the two inclusive corners from the desired component dimensions. If the requested size is `width × height × depth`, confirm the library's inclusive bounds: a span from `min` to `max` contains `max - min + 1` integer coordinates.

**Example:** `Shape.cuboid(-5, 0, -4, 5, 8, 4)`

---

## SHAPE-03: Ellipsoid

**Canonical API:** `Shape.ellipsoid(cx, cy, cz, rx, ry, rz)`  
**Category:** Solid volume  
**Search terms:** ellipsoid, oval, egg shape, elongated sphere, oval dome, organic body, rounded boulder, capsule body, curved roof mass.

**Use:** Creates a solid ellipsoid centered at `(cx, cy, cz)`, with separate radii along X, Y, and Z.

**Parameters:**
- `cx, cy, cz: int` required. Center coordinates.
- `rx, ry, rz: float` required. Radius along X, Y, and Z respectively.

**Possible components:** oval domes, elongated halls, blimp bodies, submarine/ship hull masses, animal bodies, sculpted rocks, rounded roofs, arches with broad oval profiles, and organic terrain bulges.

**Composition ideas:** Subtract an ellipsoid from a larger ellipsoid to form a curved shell. Intersect with a cuboid to obtain a half-ellipsoid or clipped dome. Union with cylinders or cuboids for hybrid architecture.

**Placement guidance:** Use `rx`, `ry`, and `rz` to encode width, height, and depth independently. Do not treat them as full dimensions; they are radii.

**Example:** `Shape.ellipsoid(0, 8, 0, 8, 5, 4)`

---

## SHAPE-04: Cylinder

**Canonical API:** `Shape.cylinder(bx, by, bz, ax, ay, az, radius, height)`  
**Category:** Solid volume  
**Search terms:** cylinder, column, pillar, post, round tower, pipe body, silo, drum, round support, shaft, vertical support.

**Use:** Creates a finite cylinder from a base point along an axis/direction vector for the supplied height.

**Parameters:**
- `bx, by, bz: float` required. Base point.
- `ax, ay, az: float` required. Axis/direction vector; normalized internally where required.
- `radius: float` required. Cylinder radius.
- `height: float` required. Length along the axis.

**Possible components:** columns, pillars, round tower shafts, silos, chimneys, cylindrical tanks, vertical posts, round foundations, pipe segments, turrets, columns in colonnades, and cylindrical cores.

**Composition ideas:** Subtract an inner cylinder to create a hollow column or pipe. Union with disks or capped cylinders for capitals and bases. Use a second cylinder with a different axis for cross-pipes or horizontal supports.

**Placement guidance:** Supply the base point and direction vector, not an assumed top-center coordinate. For a vertical column, use an upward Y direction. Keep the axis vector non-zero.

**Example:** `Shape.cylinder(0, 0, 0, 0, 1, 0, 2.5, 16)`

---

## SHAPE-05: Cylinder Between Two Points

**Canonical API:** `Shape.cylinder_between(x1, y1, z1, x2, y2, z2, radius)`  
**Category:** Solid volume / segment primitive  
**Search terms:** cylinder between points, beam, branch, diagonal pillar, pipe, strut, rod, log, rail, connector, cable support, bridge member.

**Use:** Creates a cylinder spanning the segment between two endpoints. This is useful when both ends are already known in the component layout.

**Parameters:**
- `x1, y1, z1: float` required. Start point.
- `x2, y2, z2: float` required. End point.
- `radius: float` required. Radius around the segment.

**Possible components:** diagonal braces, beams between supports, tree branches, logs, bridge trusses, railings, pipes, rods, ribs, tent poles, structural struts, and connectors between separate modules.

**Composition ideas:** Use repeated cylinder segments to approximate branching structures. Connect component anchor points directly instead of manually calculating a direction vector and length. Union cylinders at joints when a continuous solid is desired.

**Placement guidance:** Best choice when the planner has two attachment coordinates. Ensure the endpoints differ; a zero-length segment is not a meaningful beam.

**Example:** `Shape.cylinder_between(0, 0, 0, 10, 6, 0, 1)`

---

## SHAPE-06: Cone

**Canonical API:** `Shape.cone(ax, ay, az, dx, dy, dz, radius, height)`  
**Category:** Solid volume  
**Search terms:** cone, tapered roof, spire, pointed tower, funnel, nozzle, spike, conical cap, turret roof, finial.

**Use:** Creates a cone with its apex at `(ax, ay, az)`, opening along direction `(dx, dy, dz)`. The `radius` is the base radius and `height` is the apex-to-base distance along the direction.

**Parameters:**
- `ax, ay, az: float` required. Apex point.
- `dx, dy, dz: float` required. Direction in which the cone opens from the apex toward its base; normalized internally where required.
- `radius: float` required. Base radius.
- `height: float` required. Cone height.

**Possible components:** pointed roofs, spires, tower peaks, minarets, roof turrets, funnels, megaphones, spikes, horns, tree tips, rocket noses, and decorative finials.

**Composition ideas:** Union a cone with a cylinder for a tower and roof. Stack cones with varying radii for tiered spires. Subtract a cone from a solid to create a tapered cavity or opening.

**Placement guidance:** The API uses the apex as the anchor, not the center of the base. Choose direction carefully. For a cone that points upward, define the apex at the high end and orient the opening direction downward.

**Example:** `Shape.cone(0, 12, 0, 0, -1, 0, 5, 10)`

---

## SHAPE-07: Torus

**Canonical API:** `Shape.torus(cx, cy, cz, major_r, minor_r, ax, ay, az)`  
**Category:** Curved solid volume  
**Search terms:** torus, donut, ring, circular tube, circular band, round loop, orbital ring, circular arch, decorative ring, annulus with tube thickness.

**Use:** Creates a torus centered at `(cx, cy, cz)`. `major_r` is the radius from the torus center to the center of the tube; `minor_r` is the tube radius. The final vector defines the torus axis.

**Parameters:**
- `cx, cy, cz: float` required. Center.
- `major_r: float` required. Major/ring radius.
- `minor_r: float` required. Minor/tube radius.
- `ax, ay, az: float` required. Torus axis/normal vector.

**Possible components:** circular architectural rings, decorative roof bands, halo ornaments, pipe loops, ring-shaped platforms, circular railings, orbital structures, round window surrounds, and donut-like sculpture forms.

**Composition ideas:** Use a torus as a trim ring around a tower or tank. Intersect with a half-space/box to make an arch segment. Union multiple tori to create interlocking rings or complex ornaments.

**Placement guidance:** The axis controls the plane of the ring. For a horizontal ring in the XZ plane, use a vertical Y axis. Keep `major_r` greater than `minor_r` for a clear central hole.

**Example:** `Shape.torus(0, 12, 0, 8, 1.5, 0, 1, 0)`

---

## SHAPE-08: Rectangular Pyramid

**Canonical API:** `Shape.pyramid(bx, by, bz, half_w, half_d, height, ax, ay, az)`  
**Category:** Solid volume  
**Search terms:** pyramid, square pyramid, rectangular pyramid, pointed roof, pyramid cap, monument, ziggurat peak, temple roof, tapered tower top.

**Use:** Creates a rectangular pyramid. The first position is the base center; `half_w` and `half_d` are base half-extents; `height` is the height; the final vector is the up-axis.

**Parameters:**
- `bx, by, bz: float` required. Base center.
- `half_w: float` required. Half-width of the rectangular base.
- `half_d: float` required. Half-depth of the rectangular base.
- `height: float` required. Height from base toward the apex.
- `ax, ay, az: float` required. Up-axis direction.

**Possible components:** pyramid roofs, pagoda/temple caps, monument tops, tower crowns, decorative pediments, pointed gazebos, and square-based spires.

**Composition ideas:** Stack pyramids on cuboid platforms. Use different half-width and half-depth values for a rectangular rather than square footprint. Repeat smaller pyramids on roof corners for ornaments.

**Placement guidance:** Unlike the earlier polygonal-pyramid description, this API constructor is specifically rectangular and takes half-extents, not an arbitrary list of base vertices.

**Example:** `Shape.pyramid(0, 10, 0, 6, 4, 8, 0, 1, 0)`

---

## SHAPE-09: Polygon Prism

**Canonical API:** `Shape.polygon_prism(polygon_json, y_min, y_max)`  
**Category:** Extruded solid volume  
**Search terms:** polygon prism, extruded footprint, building footprint, floorplan, plot, lake outline, concave polygon, custom plan shape, irregular wall footprint, city block.

**Use:** Creates a closed 2D polygon footprint and extrudes it between two Y levels. The polygon is a JSON array of `[x, z]` world-coordinate pairs. The ring closes implicitly; winding order does not matter; simple concave polygons are supported.

**Parameters:**
- `polygon_json: string` required. JSON-encoded array of at least three `[x, z]` coordinate pairs, for example `[[0,0],[12,0],[10,8],[3,10]]`.
- `y_min: int` required. Lower inclusive Y level.
- `y_max: int` required. Upper inclusive Y level.

**Possible components:** irregular building footprints, polygonal walls, floor slabs, platforms, courtyards, lake/pond volumes, roads with custom outlines, city plots, fortifications, concave room plans, and terrain footprint extrusions.

**Composition ideas:** Build a complex floorplan as one prism instead of many cuboids. Subtract smaller polygon prisms or cuboids for courtyards and openings. Stack prisms with changing footprints for tapered buildings.

**Placement guidance:** This constructor uses XZ polygon coordinates and Y extrusion bounds. It does not accept `[x,y]` points plus a height. Keep the JSON valid and supply at least three vertices.

**Example:** `Shape.polygon_prism('[[0,0],[12,0],[10,8],[3,10]]', 0, 6)`

---

## SHAPE-10: Disk

**Canonical API:** `Shape.disk(cx, cy, cz, radius, nx, ny, nz, thickness)`  
**Category:** Thin solid / surface volume  
**Search terms:** disk, circular plate, round slab, circular platform, hatch, medallion, coin, flat circular panel, circular floor plate.

**Use:** Creates a flat circular disk around a center point. The normal vector sets the disk plane, and `thickness` gives it volume.

**Parameters:**
- `cx, cy, cz: float` required. Center.
- `radius: float` required. Disk radius.
- `nx, ny, nz: float` required. Plane normal/direction vector.
- `thickness: float` required. Thickness of the disk.

**Possible components:** round platforms, floor plates, circular roof slabs, hatch covers, medallions, coins, round window panels, column capitals, decorative discs, and thin circular bases.

**Composition ideas:** Place a disk at the top or bottom of a cylinder to create a cap or base. Stack disks of different radii to form concentric trim or a tiered platform.

**Placement guidance:** Do not assume the disk has a default zero thickness or is a mathematically infinitely thin surface. Supply the normal and the intended thickness explicitly.

**Example:** `Shape.disk(0, 5, 0, 6, 0, 1, 0, 1)`

---

## SHAPE-11: Plane Patch

**Canonical API:** `Shape.plane(ox, oy, oz, ux, uy, uz, vx, vy, vz, u_ext, v_ext, thickness)`  
**Category:** Finite thin solid / surface patch  
**Search terms:** plane patch, flat panel, rectangular panel, wall panel, sloped panel, sheet, plate, planar surface, roof panel, facade panel.

**Use:** Creates a finite planar patch. `(ox, oy, oz)` is the origin; `u` and `v` are spanning vectors; `u_ext` and `v_ext` define extents along those vectors; `thickness` gives the patch volume.

**Parameters:**
- `ox, oy, oz: float` required. Patch origin.
- `ux, uy, uz: float` required. First spanning direction vector.
- `vx, vy, vz: float` required. Second spanning direction vector.
- `u_ext: float` required. Extent along U.
- `v_ext: float` required. Extent along V.
- `thickness: float` required. Patch thickness.

**Possible components:** sloped roof panels, diagonal facade sections, thin walls, shields, banners, ramps, glass-like panels, floor/ceiling panels, bridge decks, and architectural cladding.

**Composition ideas:** Join multiple patches to make a folded roof or angled facade. Use a plane patch as a structural panel attached to cuboid beams or cylinder supports.

**Placement guidance:** This is a finite patch, not an infinite plane. The spanning vectors should be independent and non-zero. The bounds are determined by both vectors and extents.

**Example:** `Shape.plane(0, 8, 0, 1, 0, 0, 0, 0, 1, 6, 4, 1)`

---

## SHAPE-12: Triangle

**Canonical API:** `Shape.triangle(ax, ay, az, bx, by, bz, cx, cy, cz, thickness)`  
**Category:** Thin solid / triangular surface  
**Search terms:** triangle, triangular panel, triangular wall, gable, truss plate, wedge face, sail, fin, triangular roof section.

**Use:** Creates a filled triangle between three 3D vertices and thickens it by the supplied thickness.

**Parameters:**
- `ax, ay, az: float` required. Vertex A.
- `bx, by, bz: float` required. Vertex B.
- `cx, cy, cz: float` required. Vertex C.
- `thickness: float` required. Thickness of the triangular solid.

**Possible components:** gable panels, triangular roof faces, truss plates, triangular fins, sails, decorative insets, triangular braces, and sloped facade panels.

**Composition ideas:** Combine two triangles for a diamond or quadrilateral panel; combine triangles and cuboids for a roof gable or truss. Use cylinder-between for the edges when a frame rather than a filled face is needed.

**Placement guidance:** Three non-collinear points are needed for a meaningful triangle.

**Example:** `Shape.triangle(0, 0, 0, 8, 0, 0, 0, 5, 0, 1)`

---

## SHAPE-13: Line Segment

**Canonical API:** `Shape.line(x1, y1, z1, x2, y2, z2, thickness)`  
**Category:** Thickened path / linear solid  
**Search terms:** line, rod, wire, railing, cable, trim line, narrow beam, path segment, straight support, guide line, pipe centerline.

**Use:** Creates a line segment between two points and thickens it by `thickness`. This is a volumetric line, not an abstract coordinate-only edge.

**Parameters:**
- `x1, y1, z1: float` required. Start point.
- `x2, y2, z2: float` required. End point.
- `thickness: float` required. Thickening amount.

**Possible components:** railings, rods, decorative trim, wires, cables, narrow beams, boundary lines, antennae, thin pipes, and straight edges of a frame.

**Composition ideas:** Use line segments for thin edges and cylinder-between for thicker round beams. Assemble multiple lines into a cage, rectangular frame, grid, or lattice.

**Placement guidance:** Prefer `line` for thin linear features; prefer `cylinder_between` when the component should look like a cylindrical beam/log/pipe.

**Example:** `Shape.line(0, 4, 0, 10, 4, 0, 0.5)`

---

## SHAPE-14: Bezier Curve

**Canonical API:** `Shape.bezier(control_points, thickness, resolution)`  
**Category:** Thickened curved path  
**Search terms:** Bezier, curve, spline, curved beam, arch path, curved railing, winding pipe, organic branch, smooth path, decorative curve.

**Use:** Builds a Bezier curve through 3D control points, thickens it, and samples it at the requested resolution.

**Parameters:**
- `control_points: sequence[float]` required. Flat sequence `[x0,y0,z0,x1,y1,z1,...]`; its length must be a non-zero multiple of 3.
- `thickness: float` required. Thickness of the resulting curved path.
- `resolution: uint32` required. Number of curve sampling steps.

**Possible components:** curved railings, sweeping arches, organic branches, decorative swashes, curved pipes, curved beams, tentacle-like forms, cable routes, and winding trim.

**Composition ideas:** Use one curve for the path and `tube_along` when a curve is already represented by `Curve3D`. Use multiple Bezier paths for a branching organic sculpture. Combine with spheres at junctions to smooth joints.

**Placement guidance:** Add each control point in triples. More resolution produces a more finely sampled curve but increases work. There is no `closed` argument on this `Shape.bezier` method; use `Curve3D.from_points(..., closed=True)` when a closed sampled path is required for `tube_along`.

**Example:** `Shape.bezier([0,0,0, 4,5,0, 8,5,4, 12,0,4], 1.0, 48)`

---

## SHAPE-15: Tube Along Curve

**Canonical API:** `Shape.tube_along(curve, radius)`  
**Category:** Thickened 3D path  
**Search terms:** tube along path, swept tube, tubular curve, curved pipe, curved branch, cable, vine, loop, knot, path extrusion.

**Use:** Thickens a sampled `Curve3D` into a parametric tube with the supplied radius.

**Parameters:**
- `curve: Curve3D` required. Create it with `Curve3D.from_points(coordinates, closed)`.
- `radius: float` required. Tube radius.

**Supporting curve constructor:** `Curve3D.from_points(coordinates, closed)` accepts flat `[x0,y0,z0,x1,y1,z1,...]` coordinates and a boolean `closed`. Coordinate count must be divisible by 3; oversized point sets and overflowing segment lengths are rejected.

**Possible components:** curved pipes, vines, cables, tree branches, tentacles, tubular bridges, circular loops, knots, handles, curved railings, and organic support members.

**Composition ideas:** Prefer this when the desired path is already sampled or computed algorithmically. Use a closed `Curve3D` for a continuous loop or knot. Use a Bezier curve when a small number of control points is easier to specify.

**Placement guidance:** Coordinates in the curve are explicit 3D points. Generate them relative to the component-local origin, then offset the curve points to the world position or transform them before curve creation.

**Example:**

```python
curve = Curve3D.from_points(
    [0,0,0, 0,5,3, 4,8,7, 8,8,10],
    closed=False,
)
tube = Shape.tube_along(curve, 1.25)
```

---

# 4. Signed Distance Field (Field) geometric primitives

The following are 21 analytic SDF geometry constructors. They are particularly useful when a component needs smooth blending, boolean carving, repeated patterns, surface deformation, or procedural composition. Unless a constructor includes explicit point/axis arguments, assume its local geometry is centered around the Field origin and position it with `.translate(...)`.

Every Field primitive below returns a `Field` (the bridge reports a fallible result for these constructors). After composing and bounding the field, convert it to a fillable shape with `.to_shape()` or `.to_shape_bounded(...)`.

## FIELD-01: Sphere

**Canonical API:** `Field.sphere(radius)`  
**Category:** SDF solid  
**Search terms:** SDF sphere, ball, orb, smooth sphere, spherical volume, round body.

**Use:** Creates a sphere centered at the local origin.

**Parameters:** `radius: float` required. Positive sphere radius.

**Possible components:** domes, balls, spherical ornaments, rounded tower tops, boulders, statue parts, cloud lobes, organic joints, and spherical cutters.

**Composition:** `.translate(x,y,z)`, `.shell(thickness)`, `.rounded(radius)`, CSG with boxes/cylinders, or `.smooth_union(...)` with adjacent organic forms.

**Example:** `Field.sphere(6).translate(0, 12, 0)`

---

## FIELD-02: Rounded Box

**Canonical API:** `Field.box_shape(half_x, half_y, half_z, rounding)`  
**Category:** SDF solid  
**Search terms:** box SDF, rounded box, rounded cuboid, beveled block, rounded rectangular mass, soft-edged building component.

**Use:** Creates a box centered at the local origin. `half_x`, `half_y`, and `half_z` are half-extents; `rounding` rounds the edges/corners.

**Parameters:**
- `half_x: float` required. Half-width on X.
- `half_y: float` required. Half-height on Y.
- `half_z: float` required. Half-depth on Z.
- `rounding: float` required. Edge-rounding radius; use `0` for a sharp box.

**Possible components:** rounded foundations, beveled walls, rounded pillars, soft-edged platforms, crates, architectural blocks, rounded door/window surrounds, and machinery housings.

**Composition:** Chamfer/smooth union with other fields for architectural joints; subtract smaller boxes for recesses or rooms.

**Example:** `Field.box_shape(6, 4, 3, 0.5).translate(0, 4, 0)`

---

## FIELD-03: Ellipsoid

**Canonical API:** `Field.ellipsoid(radius_x, radius_y, radius_z)`  
**Category:** SDF solid  
**Search terms:** SDF ellipsoid, oval, egg, stretched sphere, organic body, oval dome, rounded hull.

**Use:** Creates an origin-centered ellipsoid with independent radii.

**Parameters:** `radius_x`, `radius_y`, `radius_z: float` required. Positive semi-axis radii.

**Possible components:** domes, blimps, ship hulls, animal bodies, rounded roofs, terrain bulges, planets, boulders, and organic sculpture forms.

**Composition:** Shell, union, intersection, subtract, or displace with a noise Field.

**Example:** `Field.ellipsoid(9, 5, 7).translate(0, 8, 0)`

---

## FIELD-04: Torus

**Canonical API:** `Field.torus(major_radius, minor_radius)`  
**Category:** SDF ring solid  
**Search terms:** SDF torus, ring, donut, circular pipe, annular band, loop, circular trim.

**Use:** Creates an origin-centered torus in its default orientation.

**Parameters:**
- `major_radius: float` required. Radius from the center to the centerline of the tube.
- `minor_radius: float` required. Tube radius.

**Possible components:** circular rings, tower bands, circular arches when clipped, circular pipe loops, decorative halos, ring-shaped platforms, and orbital structures.

**Composition:** Rotate to orient its plane; translate into position; subtract a box or half-space to make a partial ring; repeat or union for linked rings.

**Example:** `Field.torus(10, 2).translate(0, 15, 0)`

---

## FIELD-05: Capped Torus

**Canonical API:** `Field.capped_torus(major_radius, minor_radius, cap_angle_degrees)`  
**Category:** SDF partial ring solid  
**Search terms:** capped torus, partial ring, ring segment, curved arch, arc, crescent, open circular band.

**Use:** Creates a torus-like ring segment limited by an angular cap.

**Parameters:**
- `major_radius: float` required. Major/ring radius.
- `minor_radius: float` required. Tube radius.
- `cap_angle_degrees: float` required. Angular extent/cap angle in degrees.

**Possible components:** arch segments, curved brackets, partial circular trim, crescent ornaments, open ring supports, horseshoe-shaped details, and arc-shaped roof ribs.

**Composition:** Pair with vertical supports to make an arch; rotate and translate to align with the opening; use repeated segments for a segmented circular frame.

**Example:** `Field.capped_torus(8, 1.5, 120)`

---

## FIELD-06: Link

**Canonical API:** `Field.link(major_radius, minor_radius, half_length)`  
**Category:** SDF link solid  
**Search terms:** link, chain link, elongated torus, oblong loop, interlocking ring, chain segment, oval ring.

**Use:** Creates an elongated ring/link-like solid, useful as a geometric chain link.

**Parameters:**
- `major_radius: float` required. Radius of the curved loop portion.
- `minor_radius: float` required. Tube radius.
- `half_length: float` required. Half-length of the elongated straight section/overall link axis parameter.

**Possible components:** chain links, oval rings, linked ornaments, chainmail pieces, elongated handles, loop connectors, and interlocking decorative structures.

**Composition:** Rotate alternating links by 90 degrees and offset them to make a chain. Use CSG or repeats for a chainmail-like pattern.

**Example:** `Field.link(3.0, 0.7, 2.0)`

---

## FIELD-07: Capsule

**Canonical API:** `Field.capsule(ax, ay, az, bx, by, bz, radius)`  
**Category:** SDF rounded segment solid  
**Search terms:** capsule, pill shape, rounded cylinder, rod with hemispherical ends, rounded beam, rounded post, short rounded support.

**Use:** Creates a cylinder-like segment with rounded ends between two endpoints.

**Parameters:**
- `ax, ay, az: float` required. First endpoint.
- `bx, by, bz: float` required. Second endpoint.
- `radius: float` required. Capsule radius.

**Possible components:** rounded beams, rods, handles, organic branches, posts, stylized limbs, rounded railings, soft-looking supports, and short connectors.

**Composition:** Use instead of a sharp-ended cylinder when rounded caps are desired. Union capsules for branching organic forms.

**Example:** `Field.capsule(0, 0, 0, 0, 12, 0, 1.5)`

---

## FIELD-08: Round Cone

**Canonical API:** `Field.round_cone(ax, ay, az, bx, by, bz, r1, r2)`  
**Category:** SDF tapered segment solid  
**Search terms:** round cone, tapered capsule, frustum with rounded ends, tapered branch, tapered pillar, tree trunk, organic cone beam.

**Use:** Creates a tapered rounded cone between two endpoints, with a radius at each end.

**Parameters:**
- `ax, ay, az: float` required. First endpoint.
- `bx, by, bz: float` required. Second endpoint.
- `r1: float` required. Radius at first endpoint.
- `r2: float` required. Radius at second endpoint.

**Possible components:** tapered tree trunks, branches, tapered columns, organic supports, nozzles, horns, stalactites, stalagmites, and rounded structural transitions.

**Composition:** Chain several round cones for tapering branches or trunks. Blend into spheres at joints with smooth union.

**Example:** `Field.round_cone(0, 0, 0, 0, 14, 0, 2.5, 0.8)`

---

## FIELD-09: Solid Angle

**Canonical API:** `Field.solid_angle(radius, angle_degrees)`  
**Category:** SDF angular/conical solid  
**Search terms:** solid angle, cone sector, angular cone, cone-shaped region, wedge, radial sector, pointed volume.

**Use:** Creates an angular/cone-like SDF region defined by a radius and opening angle.

**Parameters:**
- `radius: float` required. Radial size.
- `angle_degrees: float` required. Angular opening in degrees.

**Possible components:** tapered wedges, cone sectors, spotlight-like geometric volumes, radial slices, stylized horns, and angular decorative forms.

**Composition:** Intersect with another solid to trim the cone sector; rotate around Y or another axis to orient it; use as a subtractive cutter for wedge-shaped openings.

**Example:** `Field.solid_angle(12, 35)`

---

## FIELD-10: Cut Sphere

**Canonical API:** `Field.cut_sphere(radius, height)`  
**Category:** SDF clipped sphere  
**Search terms:** cut sphere, spherical cap, dome, hemisphere, clipped ball, bowl exterior, dome roof, curved cap.

**Use:** Creates a sphere clipped by a planar cut controlled by `height`.

**Parameters:**
- `radius: float` required. Parent sphere radius.
- `height: float` required. Cut-plane height parameter.

**Possible components:** domes, hemispherical roofs, spherical caps, rounded roof ends, observatory domes, bowl exteriors, and clipped sphere decorations.

**Composition:** Shell for a hollow dome; subtract a smaller cut sphere for a layered dome; add a cuboid base or torus trim.

**Example:** `Field.cut_sphere(10, 0)`

---

## FIELD-11: Cut Hollow Sphere

**Canonical API:** `Field.cut_hollow_sphere(radius, height, thickness)`  
**Category:** SDF hollow clipped sphere  
**Search terms:** cut hollow sphere, hollow dome, bowl, spherical shell, open hemisphere, shell roof, bowl cavity, dome shell.

**Use:** Creates a hollow sphere section clipped by a plane, with a specified shell thickness.

**Parameters:**
- `radius: float` required. Outer sphere radius.
- `height: float` required. Cut-plane height parameter.
- `thickness: float` required. Wall/shell thickness.

**Possible components:** hollow domes, bowls, observatory shells, shell roofs, helmet forms, rounded alcoves, spherical lantern housings, and curved roof shells.

**Composition:** Union with a torus or cylinder rim; subtract an opening or window; translate above a tower base.

**Example:** `Field.cut_hollow_sphere(12, 0, 1.0)`

---

## FIELD-12: Capped Cylinder

**Canonical API:** `Field.capped_cylinder(radius, half_height)`  
**Category:** SDF solid volume  
**Search terms:** capped cylinder, cylinder, pillar, column, round tower, silo, drum, tank, vertical shaft, round foundation, pipe outer wall.

**Use:** Creates a finite cylinder centered around the local origin with flat caps.

**Parameters:**
- `radius: float` required. Cylinder radius.
- `half_height: float` required. Half of the cylinder's full height. Full height is approximately `2 * half_height`.

**Possible components:** round columns, tower shafts, silo bodies, water tanks, cylindrical foundations, turrets, drums, short pillars, and structural supports.

**Composition:** Subtract a smaller capped cylinder or infinite cylinder for a hollow shaft; union a torus/disk for rim/cap detailing; use polar repetition for colonnades.

**Example:** `Field.capped_cylinder(3, 10).translate(0, 10, 0)`

---

## FIELD-13: Infinite Cylinder

**Canonical API:** `Field.infinite_cylinder(radius)`  
**Category:** Unbounded SDF primitive / cutter  
**Search terms:** infinite cylinder, cylindrical hole, shaft cutter, bore, circular tunnel, vertical hole, pipe void, cylindrical subtraction.

**Use:** Creates an unbounded cylinder around its default axis. It is most useful as a cutter or when an explicit finite evaluation bound is supplied.

**Parameters:** `radius: float` required. Cylinder radius.

**Possible components:** cylindrical tunnels, vertical shafts, pipe interiors, bore holes, round door/window openings, circular wells, and column hollows.

**Composition:** Subtract from a finite solid to carve a hole. Supply explicit finite bounds for conversion to voxels; an infinite primitive cannot produce an infinite schematic.

**Example:** `Field.capped_cylinder(6, 12).subtract(Field.infinite_cylinder(2))`

---

## FIELD-14: Capped Cone

**Canonical API:** `Field.capped_cone(half_height, bottom_radius, top_radius)`  
**Category:** SDF frustum solid  
**Search terms:** capped cone, cone frustum, truncated cone, tapered tower, roof frustum, pedestal, lampshade, funnel, tapered pillar.

**Use:** Creates a finite truncated cone with a flat top and bottom.

**Parameters:**
- `half_height: float` required. Half the total height.
- `bottom_radius: float` required. Radius at the lower end.
- `top_radius: float` required. Radius at the upper end.

**Possible components:** tapered tower sections, truncated-cone roofs, pedestals, lampshades, funnels, tapered pillars, industrial hoppers, and roof transitions.

**Composition:** Stack frustums to create tiered towers. Union a cone or sphere at the top; subtract a smaller capped cone to make a hollow shell.

**Example:** `Field.capped_cone(6, 7, 3).translate(0, 6, 0)`

---

## FIELD-15: Plane

**Canonical API:** `Field.plane(normal_x, normal_y, normal_z, offset)`  
**Category:** Unbounded SDF surface/half-space  
**Search terms:** plane, flat ground, wall plane, half-space, clipping plane, ground cutter, water level, horizontal reference surface, infinite flat surface.

**Use:** Creates a plane using a normal vector and scalar offset. It is unbounded and must be bounded before voxel conversion.

**Parameters:**
- `normal_x, normal_y, normal_z: float` required. Plane normal.
- `offset: float` required. Plane offset along the normal.

**Possible components:** ground or water-level boundaries, planar cuts, flat roofs, large terrain clipping surfaces, wall cutters, and half-space masks.

**Composition:** Intersect with a bounded solid to clip it; subtract to cut away one side; use as a height/level boundary. Always attach finite bounds before `to_shape` if the plane remains unbounded.

**Example:** `Field.plane(0, 1, 0, 0).bounded(-20, -2, -20, 20, 30, 20)`

---

## FIELD-16: Octahedron

**Canonical API:** `Field.octahedron(size)`  
**Category:** SDF polyhedron solid  
**Search terms:** octahedron, diamond, crystal, gem, pointed polyhedron, eight-sided crystal, angular ornament.

**Use:** Creates an origin-centered octahedron.

**Parameters:** `size: float` required. Overall octahedron size parameter.

**Possible components:** crystals, gems, diamond ornaments, beacon cores, pointed decorations, stylized minerals, and angular sculpture components.

**Composition:** Repeat or union many octahedra for crystal clusters; elongate or scale for varied crystal forms; intersect with cuboids to clip faces.

**Example:** `Field.octahedron(8).translate(0, 10, 0)`

---

## FIELD-17: Hexagonal Prism

**Canonical API:** `Field.hex_prism(radius, half_height)`  
**Category:** SDF prism solid  
**Search terms:** hex prism, hexagonal prism, hexagonal column, six-sided pillar, bolt head, honeycomb cell, hexagonal tower.

**Use:** Creates a finite hexagonal prism centered at the local origin.

**Parameters:**
- `radius: float` required. Hexagon radius/size.
- `half_height: float` required. Half of the full prism height.

**Possible components:** hexagonal pillars, honeycomb cells, columns, hexagonal tower shafts, decorative bases, bolt/nut-like forms, and modular hexagonal platforms.

**Composition:** Repeat on an XZ grid to create honeycomb walls or flooring. Stack with different radii to make tiered hexagonal towers.

**Example:** `Field.hex_prism(4, 8).translate(0, 8, 0)`

---

## FIELD-18: Super Prism

**Canonical API:** `Field.super_prism(half_x, half_y, half_z, exponent)`  
**Category:** SDF superelliptic prism solid  
**Search terms:** super prism, superellipsoid box, superellipse, soft polygonal box, rounded/angular block, stylized rectangular mass, rounded rectangular prism.

**Use:** Creates a box-like superelliptic volume. `exponent` controls how the shape transitions between rounded and more angular/square-like profiles.

**Parameters:**
- `half_x, half_y, half_z: float` required. Half-extents on each axis.
- `exponent: float` required. Super-shape exponent.

**Possible components:** stylized building masses, rounded-square towers, sci-fi structures, broad columns, beveled blocks, organic rectangular machinery, and non-standard architectural forms.

**Composition:** Apply `.rounded(...)`, transforms, CSG, or repetition. Tune the exponent deliberately; it changes the profile rather than simply changing the size.

**Example:** `Field.super_prism(5, 8, 5, 4)`

---

## FIELD-19: Box Frame

**Canonical API:** `Field.box_frame(half_x, half_y, half_z, thickness)`  
**Category:** SDF frame/shell solid  
**Search terms:** box frame, rectangular frame, window frame, door frame, hollow box edge, cuboid outline, square frame, structural frame.

**Use:** Creates the edge/frame structure of a box, controlled by half-extents and frame thickness.

**Parameters:**
- `half_x, half_y, half_z: float` required. Half-extents of the outer box.
- `thickness: float` required. Frame thickness.

**Possible components:** window frames, door frames, rectangular structural frames, hollow box outlines, machinery frames, display frames, architectural borders, and open lattice supports.

**Composition:** Combine with glass/panel geometry or subtract/intersect to create openings. Repeat frame modules for facade systems.

**Example:** `Field.box_frame(5, 7, 1, 0.8).translate(0, 7, 0)`

---

## FIELD-20: Infinite Cone

**Canonical API:** `Field.infinite_cone(angle_degrees)`  
**Category:** Unbounded SDF cone  
**Search terms:** infinite cone, cone cutter, cone field, tapered half-space, conical opening, cone-shaped mask, radial wedge cutter.

**Use:** Creates an unbounded cone controlled by an opening angle. Use it mainly for clipping, subtraction, or as part of a bounded SDF composition.

**Parameters:** `angle_degrees: float` required. Cone opening angle in degrees.

**Possible components:** conical cutters, tapered openings, cone-shaped masks, funnel-like cuts, radial architecture, and stylized cone volumes.

**Composition:** Intersect with a finite solid or subtract from a bounded field; always set finite bounds before voxelization if the composed result remains unbounded.

**Example:** `Field.infinite_cone(25).bounded(-12, 0, -12, 12, 24, 12)`

---

## FIELD-21: Square Pyramid

**Canonical API:** `Field.square_pyramid(half_base, height)`  
**Category:** SDF pyramid solid  
**Search terms:** square pyramid, pyramid roof, pointed square tower, pyramid cap, monument, ziggurat top, temple roof.

**Use:** Creates an origin-centered square pyramid.

**Parameters:**
- `half_base: float` required. Half-width of the square base.
- `height: float` required. Pyramid height.

**Possible components:** pyramid roofs, monument caps, temple peaks, ziggurat tiers, pointed tower tops, decorative pyramids, and stylized mountain peaks.

**Composition:** Stack pyramids or union with a cuboid base. Intersect with a larger field to trim its apex or edges.

**Example:** `Field.square_pyramid(6, 9).translate(0, 9, 0)`

---

# 5. Procedural field generators

These are not additional analytic solid primitives by themselves. They generate scalar fields that can alter geometry, form terrain, define masks, or supply material data. Combine them with an SDF primitive or expression, then convert the result to a shape.

## FIELD-GEN-01: Heightmap

**Canonical API:** `Field.heightmap(base_y, height_field)`  
**Category:** Procedural terrain field  
**Search terms:** terrain, heightmap, hills, mountains, ground surface, landscape, island, rolling terrain, elevation field, topography.

**Use:** Creates a terrain-like field that is solid where `y <= base_y + height(x, 0, z)`. The `height_field` supplies the height variation across XZ.

**Parameters:**
- `base_y: float` required. Base elevation.
- `height_field: Field` required. Scalar field evaluated over XZ to obtain terrain elevation variation.

**Possible components:** terrain blocks, hills, mountains, islands, plateaus, rolling landscapes, raised embankments, and natural ground surfaces.

**Composition:** Use Perlin/FBM noise as the height field. Combine with other fields to carve lakes, caves, cliffs, or coastlines. Add procedural materials based on height and slope.

**Example:** `terrain = Field.heightmap(0, Field.perlin_fbm2(0.04, 42, 4))`

---

## FIELD-GEN-02: Value Noise 2D and 3D

**Canonical APIs:**
- `Field.value_noise2(frequency, seed)`
- `Field.value_noise3(frequency, seed)`

**Category:** Procedural scalar field  
**Search terms:** value noise, procedural noise, terrain variation, roughness, organic surface, cloud field, random smooth pattern.

**Use:** Generates deterministic smooth value noise in 2D or 3D. The 2D version is useful for XZ terrain patterns; the 3D version varies through the full volume.

**Parameters:**
- `frequency: float` required. Spatial frequency; higher values create more frequent/smaller features.
- `seed: int` required. Deterministic noise seed.

**Possible geometry uses:** uneven terrain, surface displacement, rough boulders, organic bulges, cave variation, and irregular material masks.

**Composition:** `.displace(field, amplitude)` to deform an SDF; `Field.heightmap` for terrain; arithmetic and thresholding for masks. Value noise is a field source, not itself a filled solid.

---

## FIELD-GEN-03: Perlin Noise 2D and 3D

**Canonical APIs:**
- `Field.perlin2(frequency, seed)`
- `Field.perlin3(frequency, seed)`

**Category:** Procedural scalar field  
**Search terms:** Perlin noise, smooth procedural terrain, elevation, organic deformation, noise field, natural texture.

**Use:** Generates deterministic gradient noise in 2D or 3D. 2D is useful for ground elevation; 3D is useful for volume deformation and spatial masks.

**Parameters:**
- `frequency: float` required. Spatial frequency.
- `seed: int` required. Deterministic seed.

**Possible geometry uses:** rolling hills, ridges and valleys, rock deformation, organic forms, cave-wall irregularities, and natural-looking surfaces.

**Composition:** Use as a `heightmap` input or with `.displace(...)` / `.displace_noise(...)` on an SDF. Use `.remap`, `.smoothstep`, `.clamp`, or arithmetic to create masks.

---

## FIELD-GEN-04: General FBM 2D and 3D

**Canonical APIs:**
- `Field.fbm2(basis, frequency, seed, octaves, lacunarity, gain, ridged)`
- `Field.fbm3(basis, frequency, seed, octaves, lacunarity, gain, ridged)`

**Category:** Multi-octave procedural scalar field  
**Search terms:** FBM, fractal Brownian motion, layered noise, multi-scale terrain, mountain noise, ridged noise, natural detail, procedural roughness.

**Use:** Combines multiple noise octaves at increasing frequencies. The `basis` selects `FieldNoiseBasis.ValueNoise` or `FieldNoiseBasis.Perlin`.

**Parameters:**
- `basis: FieldNoiseBasis` required. `ValueNoise` or `Perlin`.
- `frequency: float` required. Starting spatial frequency.
- `seed: int` required. Deterministic seed.
- `octaves: uint32` required. Number of noise layers.
- `lacunarity: float` required. Frequency multiplier between octaves.
- `gain: float` required. Amplitude multiplier between octaves.
- `ridged: bool` required. Whether to use ridged shaping.

**Possible geometry uses:** mountain ranges, rugged cliffs, multiscale terrain, detailed rock surfaces, cave systems, organic sculptures, and procedural erosion-like displacement.

**Composition:** Use 2D FBM for heightmaps and 3D FBM for SDF displacement or full-volume masks. Use ridged mode for sharp ridgelines and veins.

---

## FIELD-GEN-05: Convenience FBM Constructors

**Canonical APIs:**
- `Field.value_fbm3(frequency, seed, octaves)`
- `Field.perlin_fbm3(frequency, seed, octaves)`
- `Field.ridged_fbm3(frequency, seed, octaves)`
- `Field.perlin_fbm2(frequency, seed, octaves)`

**Category:** Convenience procedural scalar field generators  
**Search terms:** value FBM, Perlin FBM, ridged FBM, fractal terrain, layered noise, 2D FBM, 3D FBM.

**Use:** Preconfigured FBM variants that avoid passing every general FBM option.

**Parameters for each:**
- `frequency: float` required. Starting noise frequency.
- `seed: int` required. Deterministic seed.
- `octaves: uint32` required. Number of layers.

**Variants:**
- `value_fbm3`: 3D Value Noise FBM.
- `perlin_fbm3`: 3D Perlin FBM.
- `ridged_fbm3`: 3D ridged Perlin FBM, useful for mountain spines and veins.
- `perlin_fbm2`: 2D Perlin FBM, useful for XZ heightmaps.

**Possible geometry uses:** natural terrain, mountains, rock surfaces, clouds/volume masks, displaced organic shapes, and height variation.

**Example:** `Field.value_fbm3(0.13, 73, 3)`

---

## FIELD-GEN-06: Cellular / Worley Noise

**Canonical API:** `Field.cells(frequency, seed, jitter, mode, threshold)`  
**Category:** Procedural cellular scalar field  
**Search terms:** Worley noise, Voronoi cells, cellular pattern, cracks, stone cells, rock segmentation, crystal pattern, procedural cell borders.

**Use:** Generates a 3D cellular/Worley field. The mode selects what cell feature is returned.

**Parameters:**
- `frequency: float` required. Cell density/spatial frequency.
- `seed: int` required. Deterministic seed.
- `jitter: float` required. Amount of seed-point displacement within cells.
- `mode: FieldCellMode` required. One of `F1`, `F2`, `F2MinusF1`, or `CellValue`.
- `threshold: float` required. Threshold parameter for the selected cellular mode.

**Modes:**
- `F1`: nearest seed distance.
- `F2`: second-nearest seed distance.
- `F2MinusF1`: difference between the nearest and second-nearest distances; useful for cell borders/cracks.
- `CellValue`: constant pseudo-random value for each cell.

**Possible geometry uses:** cracked rock, cellular stone, Voronoi cavities, segmented armor, crystal-like partitions, organic plates, and irregular material boundaries.

**Composition:** Use `F2MinusF1` to isolate cell boundaries; use `CellValue` for per-cell color/material variation; combine a cellular mask with a bounded SDF to retain only the desired region.

---

## FIELD-GEN-07: Custom Expression Field

**Canonical API:** `Field.expr(source)`  
**Category:** Custom procedural scalar field  
**Search terms:** custom field, SDF expression, implicit surface, gyroid, fractal, mathematical shape, procedural equation, custom geometry mask.

**Use:** Compiles a sandboxed infix expression into a scalar field. The expression can use position variables `p`, `x`, `y`, `z`, math functions, noise, primitive intrinsics, local variables, conditionals, and statically bounded loops.

**Parameters:**
- `source: string` required. Sandboxed expression returning a scalar.

**Possible geometry uses:** gyroids, fractals, wave surfaces, twisted lattices, custom architectural profiles, mathematical sculptures, parametric masks, and geometry that has no direct built-in primitive.

**Composition:** Compose the expression with other `Field` values, apply `.bounded(...)`, transform it, or pass it through `.to_shape()` / `.to_shape_bounded(...)` when the resulting field represents an occupied region.

**Example (conceptual):** `Field.expr("sin(x)*cos(y) + sin(y)*cos(z) + sin(z)*cos(x)")`

---

# 6. Mesh and existing-model generators

These entry points let the planner use externally authored geometry rather than approximating every part from analytic primitives.

## VOXEL-01: OBJ Mesh to Shape

**Canonical API:** `Voxelizer.shape_from_obj(text, target_size, shell)`  
**Category:** Imported mesh geometry  
**Search terms:** OBJ model, imported 3D model, custom prop, character, statue, vehicle, animal, furniture, complex organic mesh, voxelize OBJ.

**Use:** Parses Wavefront OBJ text and voxelizes it into a fillable `Shape`. Polygon faces are fan-triangulated; negative indices are supported; materials are ignored.

**Parameters:**
- `text: string` required. OBJ file contents as UTF-8 text, not a file path.
- `target_size: float` required. Positive target size in voxels; the model's largest dimension is fitted to this value.
- `shell: float` required. Shell behavior/thickness. `0` uses parity fill only; positive values include voxels near the surface to rescue thin walls; negative values request a surface-only skin whose thickness is the absolute value.

**Possible components:** detailed statues, animals, vehicles, furniture, weapons/props, complex ornaments, machinery, sculptures, and any custom part already authored as an OBJ mesh.

**Placement guidance:** The source mesh is fitted to the target size, centered on X/Z, and rests with its base at Y=0. If the part must attach to another component, account for that anchor convention when calculating world placement.

**Example:** `mesh_shape = Voxelizer.shape_from_obj(obj_text, 56.0, 0.75)`

---

## VOXEL-02: GLB Mesh to Shape

**Canonical API:** `Voxelizer.shape_from_glb(data, target_size, shell)`  
**Category:** Imported mesh geometry  
**Search terms:** GLB, binary glTF, imported 3D model, textured asset geometry, custom prop, model voxelization, complex mesh shape.

**Use:** Parses binary GLB bytes and voxelizes the model into a fillable `Shape`. The model is fitted so its largest dimension equals `target_size`, centered on X/Z, and its base rests at Y=0.

**Parameters:**
- `data: bytes` required. Binary GLB file contents, not a path string.
- `target_size: float` required. Must be positive; largest fitted model dimension in blocks.
- `shell: float` required. Same parity/shell behavior as `shape_from_obj`: zero for parity fill, positive for near-surface inclusion, negative for surface-only skin.

**Possible components:** complex statues, creatures, vehicles, architectural ornaments, furniture, machinery, decorative objects, and imported shapes whose geometry is impractical to recreate from primitives.

**Placement guidance:** The output is a `Shape`, so it can be combined with other shapes and filled with a chosen brush. Respect the automatic centering and base-at-Y=0 convention when computing attachment coordinates.

**Example:** `mesh_shape = Voxelizer.shape_from_glb(glb_bytes, 64.0, 0.8)`

---

## VOXEL-03: Textured GLB Directly to Schematic

**Canonical API:** `Voxelizer.schematic_from_glb_textured(data, target_size, shell, palette, name)`  
**Category:** Textured model import; returns a complete schematic, not a Shape  
**Search terms:** textured GLB import, textured model voxelization, preserve model colors, character asset, colored prop, textured 3D model to blocks.

**Use:** Converts a GLB directly into a schematic. Every solid voxel is assigned the palette block closest to the nearest surface texture color; interior voxels inherit nearest-surface color; untextured samples use mid-gray.

**Parameters:**
- `data: bytes` required. Binary GLB file contents.
- `target_size: float` required. Positive largest-axis target dimension in blocks.
- `shell: float` required. Same shell semantics as the other mesh imports.
- `palette: Palette` required. Block palette used to map texture colors to blocks.
- `name: string` required. Output schematic name.

**Possible components:** highly detailed colored characters, textured statues, vehicles, animals, props, and imported decorative assets.

**Important limitation:** This method returns a complete `Schematic`, not a composable `Shape`. Use `shape_from_glb` when the component must participate in the planner's geometry CSG/composition stage. Use this direct method when preserving the source model's texture-to-block appearance is more important than composability.

**Example:** `schematic = Voxelizer.schematic_from_glb_textured(glb_bytes, 44.0, 0.7, Palette.solid(), "duck")`

---

## VOXEL-04: Load and Reuse a Voxel Model

**Canonical APIs:**
- `Voxelizer.load_glb(data)`
- `Voxelizer.load_obj(text)`
- `VoxelModel.plan_json(options_json)`
- `VoxelModel.to_schematic(options_json, palette, name)`

**Category:** Model-loading workflow, not a single Shape primitive  
**Search terms:** reusable imported model, size planning, axis-specific model scale, voxelization plan, mesh preview, model import.

**Use:** Parses a GLB/OBJ model once, inspects output dimensions and volume before allocation, and converts it with configurable options. Options include target size, target axis (`longest`, `x`, `y`, or `z`), hollow mode, optional lighting, and optional untextured block.

**Parameters:**
- `load_glb(data)`: binary GLB bytes.
- `load_obj(text)`: UTF-8 OBJ text.
- `plan_json(options_json)`: JSON object containing import options.
- `to_schematic(options_json, palette, name)`: same options plus palette and schematic name.

**Possible components:** imported landscape sections, models with a required height/width/depth, textured props, or large models that need preflight sizing before import.

**Important limitation:** This configured model workflow returns a schematic from `to_schematic`, rather than a fillable `Shape`. It is mainly useful for preflight and direct model conversion.

---

## FIELD-IMPORT-01: Existing Schematic to Field

**Canonical API:** `Field.from_schematic(schematic, pad)`  
**Category:** Existing geometry conversion  
**Search terms:** schematic to SDF, convert existing build, remix schematic geometry, smooth existing structure, reuse schematic as field.

**Use:** Converts an existing Minecraft schematic into a smooth, composable 3D signed distance field using an exact 3D Euclidean Distance Transform.

**Parameters:**
- `schematic: Schematic` required. Existing schematic.
- `pad: uint32` required. Padding around the converted geometry.

**Possible component uses:** remodel an existing tower or building section, smooth/round a block-built prop, subtract an opening from an imported schematic-derived form, or combine an existing build with new SDF parts.

---

## FIELD-IMPORT-02: GLB/OBJ Mesh to Field

**Canonical APIs:**
- `Field.from_glb_bytes(bytes, max_dim, pad)`
- `Field.from_obj_str(obj_text, max_dim, pad)`

**Category:** Imported geometry as composable SDF  
**Search terms:** mesh to SDF, mesh remodelling, smooth imported mesh, imported shape with boolean operations, OBJ/GLB field.

**Use:** Converts a GLB byte array or OBJ string into a composable SDF fitted to `max_dim` along its longest axis.

**Parameters:**
- `bytes` or `obj_text`: source model data.
- `max_dim: uint32` required. Largest dimension in blocks.
- `pad: uint32` required. Padding around the converted model.

**Possible component uses:** import a complex mesh, then smooth-union it with a pedestal, carve details with other SDFs, apply procedural displacement, or use it as a CSG component.

---

# 7. Composition and geometry modifiers

These are not standalone generator primitives. They operate on existing `Shape` or `Field` values and are essential for constructing complex architectural components from retrieved primitives.

## 7.1 Shape-level boolean and shell operations

- `shape.union_with(other)`: keeps coordinates inside either shape. Use to join separate solids such as a pillar and capital, or a wall and lintel.
- `shape.intersection_with(other)`: keeps only the overlap. Use to clip a dome, trim a roof, or constrain a component to a bounding volume.
- `shape.difference_with(other)`: subtracts the other shape from this one. Use to cut doors, windows, shafts, room interiors, and tunnels.
- `shape.hollow(thickness)`: creates a hollowed copy with the supplied wall thickness. Use for shells and hollow props.

## 7.2 Field CSG operations

- `union_with(other)` / `union`: combine two fields into one solid.
- `intersection_with(other)` / `intersection`: keep their overlap.
- `subtract(other)`: subtract one field from another.
- `xor_with(other)`: symmetric difference.
- `smooth_union(other, radius)`: blend two solids into a smooth transition.
- `smooth_subtract(other, radius)`: smooth subtraction.
- `smooth_intersection(other, radius)`: smooth intersection.
- `chamfer_union(other, radius)`, `chamfer_subtract(other, radius)`, `chamfer_intersection(other, radius)`: bevel-like 45-degree joins/cuts.
- `steps_union(other, radius, steps)`: terraced/stair-stepped union.

## 7.3 Field surface modifiers

- `rounded(radius)`: round/offset the shape surface.
- `shell(thickness)`: convert a solid into a shell of a given thickness.
- `elongate(half_x, half_y, half_z)`: elongate the field along selected axes.
- `displace(offset_field, amplitude)`: perturb the SDF using another field.
- `displace_noise(amplitude, frequency, seed, octaves)`: noise-driven displacement.

## 7.4 Field transforms and repetition

- `translate(x, y, z)`: move the component in space.
- `rotate(rx_degrees, ry_degrees, rz_degrees)`: rotate the component.
- `scale(factor)` and `scale_xyz(sx, sy, sz)`: scale uniformly or per axis.
- `mirror(axis)` / `mirror_plane(nx, ny, nz, offset)`: reflect geometry.
- `repeat_infinite(spacing_x, spacing_y, spacing_z)`: repeat at regular spacing, unbounded until clipped.
- `repeat_counted(spacing_x, spacing_y, spacing_z, count_x, count_y, count_z)`: repeat a finite grid of copies.
- `repeat_polar(count)`: repeat radially around the Y axis.
- `repeat_points(offsets)`: repeat at explicit point offsets.
- `twist(amount)`, `bend(amount)`, `warp(...)`, `warp_noise(...)`: non-linear domain deformations.
- `bounded(min_x, min_y, min_z, max_x, max_y, max_z)`: attach explicit finite bounds.

These operations are especially useful for stairs, colonnades, crenellations, repetitive windows, roof ribs, honeycomb systems, curved towers, twisted spires, and organic shapes.

---

# 8. Component-to-primitive retrieval map

This section is deliberately synonym-heavy for vector retrieval. Retrieve more than one primitive for components whose construction involves a base shape, an opening/cutter, and surface details.

## Round pillar / column / vertical post

**Recommended:** `Shape.cylinder`, `Field.capped_cylinder`, `Field.capsule`, `Shape.disk`, `Field.box_shape`.  
**Why:** cylinder/capped-cylinder creates the shaft; disk adds base/capital plates; capsule is appropriate when rounded ends are desired.  
**Coordinate plan:** choose a shaft centerline and height; add base and top disks/capitals relative to the same axis.

## Hollow tower / silo / cylindrical room

**Recommended:** `Field.capped_cylinder` minus `Field.infinite_cylinder` or a second `Field.capped_cylinder`; alternatively compose `Shape.cylinder` shapes with hollowing.  
**Why:** outer solid defines the wall envelope; inner cylinder defines the shaft/room cavity.  
**Coordinate plan:** keep inner and outer axes identical and concentric; use the radius difference as wall thickness; bound the final field to the tower dimensions.

## Rectangular wall / room / building block

**Recommended:** `Shape.cuboid`, `Shape.polygon_prism`, `Field.box_shape`, `Field.box_frame`.  
**Why:** cuboid is simplest for axis-aligned walls; polygon prism handles irregular/concave floorplans; box frame makes rectangular outlines; box_shape provides rounded edges.  
**Coordinate plan:** define a floorplan first; walls can be extruded from the footprint or assembled from cuboids. Door/window voids can be subtracted after the main volume is created.

## Door / doorway / rectangular opening

**Recommended:** `Shape.cuboid` or `Field.box_shape` as the opening cutter; `Shape.cuboid` / `Shape.line` / `Field.box_frame` as frame components.  
**Why:** a rectangular cutter is easy to dimension; frame pieces are jambs plus lintel or a box-frame SDF.  
**Coordinate plan:** set the opening width and height; place the cutter through the wall depth; retain the remaining wall; add frame trim around the opening.

## Window / window surround / circular window

**Recommended:** rectangular opening: `Field.box_frame` and `Field.box_shape`; circular opening: `Field.torus`, `Field.capped_cylinder`, `Shape.disk`; panel: `Shape.plane` or `Shape.disk`.  
**Why:** frame and opening can be generated independently; panel material is a separate fill concern.  
**Coordinate plan:** define the wall plane and opening center; orient the panel and frame to the wall normal.

## Arch / arched doorway / curved opening

**Recommended:** `Field.capped_torus`, `Field.cut_sphere`, `Field.torus` clipped by a box/plane, `Shape.bezier`, or `Shape.tube_along`; supports from `Shape.cuboid` or `Shape.cylinder_between`.  
**Why:** capped torus or clipped torus gives a clean circular arch; Bezier/tube is better for a custom non-circular curve.  
**Coordinate plan:** set the arch span and rise first; place the two supports at the span endpoints; align the arch plane to the wall.

## Dome / observatory roof / rounded roof cap

**Recommended:** `Field.cut_sphere`, `Field.cut_hollow_sphere`, `Shape.ellipsoid`, `Field.ellipsoid`, `Field.sphere`.  
**Why:** cut sphere gives a clipped cap; cut hollow sphere gives a pre-hollowed shell; ellipsoid controls width/depth/height.  
**Coordinate plan:** align the dome center with the building center; base the cut height on the roof spring line; subtract openings if needed.

## Pointed roof / spire / minaret / tower peak

**Recommended:** `Shape.cone`, `Shape.pyramid`, `Field.capped_cone`, `Field.square_pyramid`, `Field.infinite_cone`, `Field.solid_angle`.  
**Why:** cone gives a circular point; pyramid gives a rectangular/square point; capped cone creates a truncated taper.  
**Coordinate plan:** match roof base dimensions to the supporting tower footprint; build the lower base first and orient the taper up.

## Sloped roof / gable / roof panel

**Recommended:** `Shape.triangle`, `Shape.plane`, `Shape.pyramid`, `Field.capped_cone`, `Field.box_shape`.  
**Why:** triangle for a gable face, plane patch for a finite sloped panel, pyramid for a pointed roof, capped cone for a circular frustum roof.  
**Coordinate plan:** derive roof vertices from the building footprint and ridge line; avoid guessing the roof angle independently of the building width and rise.

## Bridge / beam / truss / diagonal support

**Recommended:** `Shape.cylinder_between`, `Shape.line`, `Shape.cuboid`, `Shape.triangle`, `Field.capsule`, `Field.round_cone`.  
**Why:** endpoints already known -> cylinder_between; thin edges -> line; rectangular deck -> cuboid; triangulated web members -> triangle or line/cylinder segments.  
**Coordinate plan:** create support anchor points first, then connect endpoints. Derive beam radius/thickness from structural scale.

## Pipe / curved tube / railing / cable

**Recommended:** `Shape.cylinder_between`, `Shape.line`, `Shape.bezier`, `Shape.tube_along`, `Field.capsule`, `Field.torus`.  
**Why:** straight sections use cylinder_between; curved routes use Bezier or a sampled Curve3D plus tube_along; loops use torus.  
**Coordinate plan:** define the path centerline before selecting thickness; use a consistent radius across segments unless the component is deliberately tapered.

## Tree / branch / root / vine

**Recommended:** `Shape.cylinder_between`, `Field.round_cone`, `Field.capsule`, `Shape.tube_along`, `Shape.sphere`, `Field.ellipsoid`.  
**Why:** branch segments are endpoint-based; round cones taper; tubes support curved vines; spheres/ellipsoids create foliage clusters.  
**Coordinate plan:** recursively create branch endpoints; decrease radius and length with depth; attach foliage around terminal points.

## Crystal / gem / angular ornament

**Recommended:** `Field.octahedron`, `Field.hex_prism`, `Field.square_pyramid`, `Shape.pyramid`, `Shape.triangle`.  
**Why:** octahedron for diamond-like crystals; hex prism for six-sided mineral columns; pyramids for pointed tips; triangles for custom facets.  
**Coordinate plan:** build a local crystal axis; vary scale and rotation across clustered crystals.

## Circular platform / ring / roof trim

**Recommended:** `Shape.disk`, `Shape.torus`, `Field.torus`, `Field.capped_torus`, `Field.capped_cylinder`.  
**Why:** disk for a solid plate, torus for a tubular ring, capped cylinder for a thick flat-topped cylinder.  
**Coordinate plan:** share the same center and vertical axis; layer radii and heights to create concentric detail.

## Stairs / stepped plinth / ziggurat

**Recommended:** stacked `Shape.cuboid` objects or repeated `Field.box_shape` / `Field.square_pyramid` with offsets; `Field.steps_union` is a compositional modifier.  
**Why:** block stair profiles are usually easiest as repeated cuboids; implicit steps can use stepped CSG.  
**Coordinate plan:** determine tread depth, riser height, and number of steps; place each step from a common baseline.

## Mountain / island / cliff / cave / terrain

**Recommended:** `Field.heightmap`, `Field.value_fbm3`, `Field.perlin_fbm2`, `Field.fbm2`, `Field.fbm3`, `Field.cells`, `Field.ellipsoid`, `Field.box_shape`, `Field.plane`.  
**Why:** heightmap/noise builds elevation; SDFs supply cliffs and volumes; cellular noise creates cracks/cavities.  
**Coordinate plan:** define terrain bounds and base elevation; set noise scale according to feature size; combine with bounded cutters for caves and lakes.

## Complex imported prop / statue / character / vehicle

**Recommended:** `Voxelizer.shape_from_glb`, `Voxelizer.shape_from_obj`, or `Voxelizer.schematic_from_glb_textured`.  
**Why:** detailed authored meshes are more reliable than an oversized chain of simple primitives. Use the Shape-returning variants when boolean composition is required; use the textured direct-schematic method when retaining source texture appearance matters.  
**Coordinate plan:** account for automatic fit-to-largest-dimension, X/Z centering, and base-at-Y=0 placement.

---

# 9. Suggested decomposition and coordinate-generation strategy

1. **Decompose the user request into components.** Example: a castle contains foundation, outer wall, corner towers, gatehouse, archway, parapet, roof, windows, and decorative trim.
2. **Assign a component-local coordinate frame.** Prefer an origin that simplifies symmetry: center of a circular tower, center of a room footprint, base center of a column, or center of a repeated ornament.
3. **Retrieve candidate primitives by geometry and function.** Retrieve at least one primary solid and relevant cutters/details. A query for `arched window opening in a thick wall` should retrieve arch primitives, rectangular wall cutters, and frame primitives rather than only `window` as a keyword.
4. **Choose the simplest representation.** Use direct `Shape` constructors for block-scale explicit geometry; use `Field` when smooth CSG, procedural deformation, repetition, or SDF blending is beneficial; use mesh voxelization for complex authored meshes.
5. **Generate local geometry before world placement.** Keep a component's pieces in one local frame. Once dimensions and internal alignment are correct, translate/rotate into the parent structure's frame.
6. **Generate attachment points explicitly.** Store endpoints for beams, branch joints, bridge supports, arch spring points, and column centers. `cylinder_between` and `capsule` can then consume these anchors directly.
7. **Compose, then bound.** Apply unions, subtractions, intersections, hollowing, SDF modifiers, and explicit bounds before voxelization. Any unbounded Field must receive finite bounds.
8. **Check overlaps and precedence.** The order of fills matters when distinct Shapes overlap. For a single composite shape, use CSG to make intended joins/holes explicit.
9. **Separate geometry from materials.** Primitive retrieval should choose the geometry. A later brush/palette/material stage should decide stone, wood, glass, foliage, texture, or color.
10. **Validate dimensions and connections.** Check the final bounding box, ensure openings pass through the intended wall depth, ensure beams meet supports, and ensure no component extends outside the parent structure's bounds.

---

# 10. Source references and confidence notes

The API names and parameter signatures in this document were checked against the current repository's bridge definitions and generated Python C++ headers, with examples and feature guides used for behavioral confirmation.

- Shapes and Brushes guide: https://github.com/Schem-at/Nucleation/blob/4828f85f8f4e11d3fff4965ff8210aaec2033ab7/docs/features/shapes-and-brushes.md
- Shape bridge (constructor documentation and validation): https://github.com/Schem-at/Nucleation/blob/4828f85f8f4e11d3fff4965ff8210aaec2033ab7/src/bridge/building.rs
- Generated Shape API signatures: https://github.com/Schem-at/Nucleation/blob/4828f85f8f4e11d3fff4965ff8210aaec2033ab7/bindings/python/src/include/Shape.d.hpp
- Field bridge (SDF and noise constructors): https://github.com/Schem-at/Nucleation/blob/4828f85f8f4e11d3fff4965ff8210aaec2033ab7/src/bridge/sdf.rs
- Generated Field API signatures: https://github.com/Schem-at/Nucleation/blob/4828f85f8f4e11d3fff4965ff8210aaec2033ab7/bindings/python/src/include/Field.d.hpp
- SDF and Fields guide: https://github.com/Schem-at/Nucleation/blob/4828f85f8f4e11d3fff4965ff8210aaec2033ab7/docs/features/sdf-and-fields.md
- Voxelizer bridge: https://github.com/Schem-at/Nucleation/blob/4828f85f8f4e11d3fff4965ff8210aaec2033ab7/src/bridge/voxelize.rs
- Voxelizing 3D models guide: https://github.com/Schem-at/Nucleation/blob/4828f85f8f4e11d3fff4965ff8210aaec2033ab7/docs/features/voxelize.md
- Verified shape examples: https://github.com/Schem-at/Nucleation/blob/4828f85f8f4e11d3fff4965ff8210aaec2033ab7/examples/readme/shapes-brushes/shapes_brushes.py
- Gallery examples: https://github.com/Schem-at/Nucleation/blob/4828f85f8f4e11d3fff4965ff8210aaec2033ab7/docs/gallery.md

**Confidence:** Constructor names, positional parameters, and major semantics are source-confirmed for the inspected snapshot. Component suggestions and the recommended retrieval/decomposition strategy are design guidance derived from those primitives, not official Nucleation component presets. Where the bridge does not define a default value, this document treats the parameter as required and does not invent a default.

**Version note:** Nucleation has evolved. Re-check the bridge/header signatures when upgrading the dependency. In particular, do not reuse older assumptions that `polygon_prism` takes a list of 2D points plus a height, that `plane` is an infinite Shape constructor, that `disk`/`triangle`/`line` have no thickness parameter, or that OBJ/GLB import methods accept file paths. The current API described here differs from those assumptions.
