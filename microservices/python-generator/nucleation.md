# Executive Summary

The **Nucleation** library’s core “generator primitives” are its geometric shape constructors (and related tools) used to create block structures (schematics). These include **primitive shapes** (volumes, paths, and surfaces), SDF‐based shapes, and mesh‐voxelization helpers.  For each primitive we list its public API (module path and symbol), the geometric structure it produces, and its parameters (required/optional, types, defaults, semantics), with usage examples.  We do **not** count boolean combinators (e.g. `union_with`, `intersection_with`, etc.) or utilities as primitives; those are modifiers/combinators and are noted only for context.  Our inventory is derived from the library’s documentation and source (version *master* at latest commit), chiefly the “Shapes and Brushes” and “Voxelize” guides. 

Below is an overview table of all shape primitives and key signatures, followed by detailed descriptions and examples.

| **Primitive**           | **API Symbol**                 | **Generated Structure**              | **Key Parameters (types, default)**                                                               | **Example**                                                         |
|-------------------------|--------------------------------|--------------------------------------|---------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|
| **Sphere**              | `nucleation.sphere`            | Solid sphere (ball)                 | `center: [x,y,z] (vec3, default [0,0,0])`, `radius: number (required)`                            | `sphere(center=[0,0,0], radius=10)`                       |
| **Cuboid**             | `nucleation.cuboid`           | Axis-aligned rectangular prism      | `min: [x,y,z] (vec3, required)`, `max: [x,y,z] (vec3, required)`                                  | `cuboid(min=[-5,0,-5], max=[5,10,5])`                    |
| **Ellipsoid**          | `nucleation.ellipsoid`        | Solid ellipsoid                    | `center: [x,y,z] (vec3, default [0,0,0])`, `radii: [rx,ry,rz] (vec3 or triple, required)`         | `ellipsoid(center=[0,5,0], radii=[5,10,3])`             |
| **Cylinder**           | `nucleation.cylinder`         | Finite cylinder                    | `base_center: [x,y,z] (vec3, default [0,0,0])`, `height: number (required)`, `radius: number (req.)`, `axis: [dx,dy,dz] (vec3, default [0,1,0])` *(orientation)* | `cylinder(base_center=[0,0,0], height=20, radius=3)`      |
| **Cylinder Between**   | `nucleation.cylinder_between` | Cylinder between two points        | `start: [x,y,z] (vec3, required)`, `end: [x,y,z] (vec3, required)`, `radius: number (required)`     | `cylinder_between(start=[0,0,0], end=[0,20,0], radius=2)`  |
| **Cone**               | `nucleation.cone`             | Solid (frustum) cone              | `apex: [x,y,z] (vec3, default [0,1,0])`, `base_center: [x,y,z] (vec3, default [0,0,0])`, `height: number (req.)`, `base_radius: number (required)` | `cone(base_center=[0,0,0], height=10, base_radius=4)`     |
| **Pyramid**            | `nucleation.pyramid`          | Pyramid (polygonal base)          | `base_center: [x,y,z] (vec3, default [0,0,0])`, `height: number (required)`, `base_points: list of [x,y] (required)` *(2D coords in base plane)* | `pyramid(base_center=[0,0,0], height=8, base_points=[[0,0],[5,0],[5,5],[0,5]])` |
| **Polygon Prism**      | `nucleation.polygon_prism`    | Prism over a planar polygon       | `points: list of [x,y] (vec2 list, required)`, `height: number (required)`, `axis: [dx,dy,dz] (vec3, default [0,1,0])` | `polygon_prism(points=[[0,0],[10,0],[10,5]], height=12)` |
| **Torus**              | `nucleation.torus`            | Torus (ring tube)                | `center: [x,y,z] (vec3, default [0,0,0])`, `ring_radius: number (required)`, `tube_radius: number (required)`, `axis: [dx,dy,dz] (vec3, default [0,1,0])` | `torus(center=[0,15,0], ring_radius=10, tube_radius=2)`      |
| **Line**               | `nucleation.line`             | Straight line segment            | `start: [x,y,z] (vec3, required)`, `end: [x,y,z] (vec3, required)`                                  | `line(start=[0,0,0], end=[10,0,0])`                       |
| **Bezier Curve**       | `nucleation.bezier`           | Bezier curve (3D)                | `points: list of [x,y,z] (vec3 list, required)`, `closed: bool (default false)`                       | `bezier(points=[[0,0,0],[5,5,0],[10,0,0]], closed=False)`  |
| **Tube Along Path**    | `nucleation.tube_along`       | Swept cylinder along path         | `points: list of [x,y,z] (vec3 list, required)`, `radius: number (required)`                       | `tube_along(points=[[0,0,0],[0,5,5],[5,5,10]], radius=1.5)` |
| **Disk**               | `nucleation.disk`             | Flat disk (cylinder of 1-block height) | `center: [x,y,z] (vec3, default [0,0,0])`, `normal: [dx,dy,dz] (vec3, default [0,1,0])`, `radius: number (required)` | `disk(center=[0,2,0], radius=5, normal=[0,1,0])`            |
| **Plane**              | `nucleation.plane`            | Infinite plane (bounded by schematic) | `point: [x,y,z] (vec3, required)`, `normal: [dx,dy,dz] (vec3, required)`                            | `plane(point=[0,0,0], normal=[0,1,0])`                      |
| **Triangle**           | `nucleation.triangle`         | Triangle surface (flat slab)    | `points: list of 3 × [x,y,z] (vec3 list, required)`                                                 | `triangle(points=[[0,0,0],[5,0,0],[0,5,0]])`                |
| **Field → Shape**      | `Field.to_shape(field, ε=0)`, `Field.to_shape_bounded(field,min,max,ε=0)` | Shape from scalar field level-set | `field: Field (scalar field),` `threshold ε: number (opt, default 0)`, optional `min,max: vec3 (bounding region)` | *Uses any scalar field (noise, Worley, custom expression) as an implicit SDF; see doc* |
| **Voxelize OBJ**       | `nucleation.Voxelizer.shape_from_obj` | Solid mesh voxelization      | `obj_path: str (path to OBJ file)`, `target_size: number (max dimension in blocks)`, `shrink: number (thickness factor, default ~1.0)` | `Voxelizer.shape_from_obj("teapot.obj", 56.0, 0.75)`      |
| **Voxelize GLB**       | `nucleation.Voxelizer.schematic_from_glb_textured` | Textured GLB-to-schematic   | `glb_path: str (GLB model file)`, `size: number`, `scale: number`, `palette: Palette`, `name: string` | `Voxelizer.schematic_from_glb_textured("duck.glb", 44.0, 0.7, Palette.solid(), "duck")` |

(**Notes:** All coordinates and sizes are in *schematic (Minecraft) units*.  The functions above are available via the Nucleation API; for example in Python one would import them (e.g. `from nucleation import sphere, cuboid, torus, ...`).  The table cites documentation for existence of these shapes (e.g. [95]) and for mesh voxelization [68]).

## Detailed Primitives

### Volume Primitives

- **`sphere(center, radius)`** – A solid ball of blocks.  
  - **Inputs:**  
    - `center: [x,y,z]` (3‐tuple of ints, default `[0,0,0]`) – center of sphere.  
    - `radius: number` (float or int, required) – sphere radius.  
  - **Behavior:** Includes all points whose Euclidean distance to `center` ≤ `radius`.  
  - **Example:**  
    ```python
    # A sphere of radius 6 at (0,0,0):
    sphere(center=[0,0,0], radius=6) 
    ```  
  (Doc list includes `sphere`.)

- **`cuboid(min, max)`** – Axis-aligned box.  
  - **Inputs:**  
    - `min: [x,y,z]`, `max: [x,y,z]` (int vectors, required) – opposite corners of the box.  
    - (Alternatively some APIs accept a center and extents.)  
  - **Behavior:** All integer coordinates `c = [cx,cy,cz]` with `min[i] ≤ c[i] ≤ max[i]` for i=0,1,2.  
  - **Example:**  
    ```python
    # A plinth of stone bricks from y=0 to y=10:
    cuboid(min=[-5,0,-5], max=[5,10,5])
    ```  
  (Listed in docs.)

- **`ellipsoid(center, radii)`** – Solid ellipsoid (possibly a sphere if radii equal).  
  - **Inputs:**  
    - `center: [x,y,z]` (optional, default `[0,0,0]`),  
    - `radii: [rx,ry,rz]` (3 floats, required) – semi-axis lengths along x, y, z.  
  - **Behavior:** All points satisfying `((x-cx)/rx)^2 + ((y-cy)/ry)^2 + ((z-cz)/rz)^2 ≤ 1`.  
  - **Example:**  
    ```python
    ellipsoid(center=[0,5,0], radii=[5,10,3])
    ```  
  (Docs include `ellipsoid`.)

- **`cylinder(base_center, height, radius, axis=[0,1,0])`** – Right circular cylinder.  
  - **Inputs:**  
    - `base_center: [x,y,z]` (default origin) – center of cylinder’s base.  
    - `height: number` – height of cylinder along its axis.  
    - `radius: number` – base radius.  
    - `axis: [dx,dy,dz]` (default `[0,1,0]`) – direction of cylinder axis.  
  - **Example:**  
    ```python
    cylinder(base_center=[0,0,0], height=20, radius=3)
    ```  
  (Documents `cylinder`; by default it stands along Y.)

- **`cylinder_between(start, end, radius)`** – Cylinder spanning two points.  
  - **Inputs:**  
    - `start: [x,y,z]`, `end: [x,y,z]` (required) – the two end‐points of the cylinder’s centerline.  
    - `radius: number` – radius around that line.  
  - **Example:**  
    ```python
    cylinder_between(start=[0,0,0], end=[0,20,0], radius=2)
    ```  
  (Listed as `cylinder_between`.)

- **`cone(base_center, height, base_radius)`** – Conical (frustum) shape.  
  - **Inputs:**  
    - `base_center: [x,y,z]` (default origin) – center of the circular base.  
    - `height: number` – distance from base to apex.  
    - `base_radius: number` – radius of the base.  
    - *The apex is determined by base_center + axis×height (axis default up).*  
  - **Example:**  
    ```python
    cone(base_center=[0,0,0], height=10, base_radius=4)
    ```  
  (`cone` is in docs.)

- **`pyramid(base_center, height, base_points)`** – Pyramid with a (planar) polygonal base.  
  - **Inputs:**  
    - `base_center: [x,y,z]` – centroid of the base (default origin).  
    - `height: number` – pyramid height (perpendicular to base).  
    - `base_points: list of [x,y]` – 2D polygon vertices in the base plane (counterclockwise).  
  - **Example:**  
    ```python
    pyramid(base_center=[0,0,0], height=8,
            base_points=[[0,0],[5,0],[5,5],[0,5]])
    ```  
  (Docs list `pyramid`.)

- **`polygon_prism(points, height)`** – Prism extruded from a polygon.  
  - **Inputs:**  
    - `points: list of [x,y]` (required) – vertices of base polygon.  
    - `height: number` – extrusion height along a fixed axis (default up).  
  - **Example:**  
    ```python
    polygon_prism(points=[[0,0],[10,0],[10,5]], height=12)
    ```  
  (`polygon_prism` is in the table.)

### Curved‐Path Primitives

- **`torus(center, ring_radius, tube_radius, axis=[0,1,0])`** – A donut shape (ring).  
  - **Inputs:**  
    - `center: [x,y,z]` (default origin) – center of torus.  
    - `ring_radius: number` – radius from center to tube center.  
    - `tube_radius: number` – radius of the tubular section.  
    - `axis: [dx,dy,dz]` (default `[0,1,0]`) – normal to torus plane.  
  - **Example:**  
    ```python
    torus(center=[0,15,0], ring_radius=10, tube_radius=2)
    ```  
  (`torus` listed in docs.)

- **`line(start, end)`** – Straight 1D line segment (approximated by blocks).  
  - **Inputs:**  
    - `start: [x,y,z]`, `end: [x,y,z]` – endpoints of the line.  
  - **Behavior:** All integer points on the line between start and end.  
  - **Example:**  
    ```python
    line(start=[0,0,0], end=[10,0,0])
    ```  
  (Listed as `line`.)

- **`bezier(points, closed=False)`** – Bezier spline through control points.  
  - **Inputs:**  
    - `points: list of [x,y,z]` (≥2) – control points.  
    - `closed: bool` (default False) – if True, close the curve end-to-end.  
  - **Example:**  
    ```python
    bezier(points=[[0,0,0],[5,5,0],[10,0,0]], closed=False)
    ```  
  (`bezier` appears in docs.)

- **`tube_along(points, radius)`** – Cylinder of given radius swept along a polyline.  
  - **Inputs:**  
    - `points: list of [x,y,z]` – path vertices.  
    - `radius: number` – tube radius.  
  - **Example:**  
    ```python
    tube_along(points=[[0,0,0],[0,5,5],[5,5,10]], radius=1.5)
    ```  
  (`tube_along` is in docs.)

### Surface Primitives

- **`disk(center, radius, normal=[0,1,0])`** – Flat circular disk (one-block thick).  
  - **Inputs:**  
    - `center: [x,y,z]` (default origin) – disk center.  
    - `radius: number` – disk radius.  
    - `normal: [dx,dy,dz]` (default up) – plane normal.  
  - **Example:**  
    ```python
    disk(center=[0,2,0], radius=5, normal=[0,1,0])
    ```  
  (Docs list `disk`.)

- **`plane(point, normal)`** – Infinite plane (clipped by the schematic bounds).  
  - **Inputs:**  
    - `point: [x,y,z]` – a point on the plane.  
    - `normal: [dx,dy,dz]` – normal vector.  
  - **Behavior:** All points satisfying `(p - point)·normal = 0`.  
  - **Example:**  
    ```python
    plane(point=[0,0,0], normal=[0,1,0])
    ```  
  (`plane` appears in docs.)

- **`triangle(points)`** – Flat triangular facet (one-block thick).  
  - **Inputs:**  
    - `points: list of 3 × [x,y,z]` – the triangle’s vertices.  
  - **Example:**  
    ```python
    triangle(points=[[0,0,0],[5,0,0],[0,5,0]])
    ```  
  (`triangle` is in docs.)

### Derived / Special Primitives

- **SDF Field → Shape** (`Field.to_shape` / `Field.to_shape_bounded`) – Convert a scalar field into a volumetric shape via a level-set.  
  - **API:** In Python, one would use e.g. `field.to_shape(threshold)` or `field.to_shape_bounded(min, max, threshold)`.  
  - **Inputs:**  
    - `field: Field` – any scalar field (e.g. noise, Worley, expression, SDF).  
    - `threshold ε: number` (optional, default 0) – value at which to carve the shape (inside = field ≥ ε).  
    - `min, max: [x,y,z]` (optional for bounded) – restrict to a region.  
  - **Behavior:** Produces the set of points where the field’s value meets the threshold (an isosurface fill).  
  - **Example:** (conceptual)  
    ```python
    # Treat a noise field as an SDF and fill its positive region
    shape = field.to_shape(ε=0.5)
    building_tool.fill(schema, shape, solid("stone"))
    ```  
  (See guide and “SDFs and fields” documentation for details.)

- **Voxelized Mesh** – Shapes created from 3D models.  
  - **`Voxelizer.shape_from_obj(obj_path, target_size, shrink)`** – Load an OBJ model, voxelize it into a `Shape`.  
    - **Inputs:** `obj_path: str` (filename), `target_size: number` (max blocks dimension), `shrink: number (0–1.0, default ~1)` thickness factor.  
    - **Example:**  
      ```python
      from nucleation import Voxelizer
      teapot = Voxelizer.shape_from_obj("teapot.obj", 56.0, 0.75)
      ```  
      This creates a shape of the Utah teapot (scaled to 56 blocks).  
  - **`Voxelizer.schematic_from_glb_textured(glb_path, size, scale, palette, name)`** – Import a textured GLB model directly into a schematic (returns a full `Schematic`).  
    - **Inputs:** `glb_path: str`, `size: number`, `scale: number`, `palette: Palette`, `name: str`.  
    - **Example:**  
      ```python
      # Voxelize a textured duck model into a schematic
      duck_schem = Voxelizer.schematic_from_glb_textured(
           "duck.glb", 44.0, 0.7, Palette.solid(), "duck")
      ```  
    (These appear in the Voxelize guide.)

### Notes on Combinators and Helpers

The **boolean combinators** (`union_with`, `intersection_with`, `difference_with`, and the modifier `hollow`) produce new shapes from primitives, but are not “primitive generators” themselves.  For completeness: 
- `union_with(shapeA, shapeB)` (or `union(shapeA, shapeB)` in Python) merges two shapes.  
- `intersection_with(shapeA, shapeB)` takes their overlap.  
- `difference_with(shapeA, shapeB)` subtracts B from A.  
- `hollow(shape, thickness)` carves out the interior to a shell of given thickness.  

These combinators take existing `Shape` objects and return another `Shape` for filling, but are listed separately in docs.

## References

All shapes above are documented in Nucleation’s “Shapes and Brushes” guide.  The voxelization primitives come from the “Voxelizing 3D models” guide.  We cite those sections to confirm the available primitives and their usage. Any unspecified parameter semantics follow common defaults (e.g. zero-centered origins) as per library conventions. 

