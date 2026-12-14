from typing import Annotated, Literal, Union

from pydantic import BaseModel, ConfigDict, Field, model_validator


Vector3 = tuple[float, float, float]
Point2 = tuple[float, float]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class SphereArgs(StrictModel):
    primitive: Literal["sphere"]
    radius: float = Field(gt=0)
    center: Vector3 = (0, 0, 0)


class CuboidArgs(StrictModel):
    primitive: Literal["cuboid"]
    min: Vector3
    max: Vector3

    @model_validator(mode="after")
    def validate_bounds(self):
        if any(low > high for low, high in zip(self.min, self.max)):
            raise ValueError("cuboid min coordinates must not exceed max coordinates")
        return self


class EllipsoidArgs(StrictModel):
    primitive: Literal["ellipsoid"]
    radii: Vector3
    center: Vector3 = (0, 0, 0)

    @model_validator(mode="after")
    def validate_radii(self):
        if any(radius <= 0 for radius in self.radii):
            raise ValueError("ellipsoid radii must all be positive")
        return self


class CylinderArgs(StrictModel):
    primitive: Literal["cylinder"]
    height: float = Field(gt=0)
    radius: float = Field(gt=0)
    base_center: Vector3 = (0, 0, 0)
    axis: Vector3 = (0, 1, 0)


class CylinderBetweenArgs(StrictModel):
    primitive: Literal["cylinder_between"]
    start: Vector3
    end: Vector3
    radius: float = Field(gt=0)


class ConeArgs(StrictModel):
    primitive: Literal["cone"]
    height: float = Field(gt=0)
    base_radius: float = Field(gt=0)
    base_center: Vector3 = (0, 0, 0)
    apex: Vector3 | None = None


class PyramidArgs(StrictModel):
    primitive: Literal["pyramid"]
    height: float = Field(gt=0)
    base_points: list[Point2] = Field(min_length=3)
    base_center: Vector3 = (0, 0, 0)


class PolygonPrismArgs(StrictModel):
    primitive: Literal["polygon_prism"]
    points: list[Point2] = Field(min_length=3)
    height: float = Field(gt=0)


class TorusArgs(StrictModel):
    primitive: Literal["torus"]
    ring_radius: float = Field(gt=0)
    tube_radius: float = Field(gt=0)
    center: Vector3 = (0, 0, 0)
    axis: Vector3 = (0, 1, 0)


class LineArgs(StrictModel):
    primitive: Literal["line"]
    start: Vector3
    end: Vector3
    thickness: float = Field(default=1, gt=0)


class BezierArgs(StrictModel):
    primitive: Literal["bezier"]
    points: list[Vector3] = Field(min_length=2)
    thickness: float = Field(default=1, gt=0)
    resolution: int = Field(default=32, ge=2, le=512)


class TubeAlongArgs(StrictModel):
    primitive: Literal["tube_along"]
    points: list[Vector3] = Field(min_length=2)
    radius: float = Field(gt=0)


class DiskArgs(StrictModel):
    primitive: Literal["disk"]
    radius: float = Field(gt=0)
    center: Vector3 = (0, 0, 0)
    normal: Vector3 = (0, 1, 0)
    thickness: float = Field(default=1, gt=0)


class PlaneArgs(StrictModel):
    primitive: Literal["plane"]
    point: Vector3
    normal: Vector3
    u_extent: float = Field(default=32, gt=0)
    v_extent: float = Field(default=32, gt=0)
    thickness: float = Field(default=1, gt=0)


class TriangleArgs(StrictModel):
    primitive: Literal["triangle"]
    points: tuple[Vector3, Vector3, Vector3]
    thickness: float = Field(default=1, gt=0)


PrimitiveCall = Annotated[
    Union[
        SphereArgs,
        CuboidArgs,
        EllipsoidArgs,
        CylinderArgs,
        CylinderBetweenArgs,
        ConeArgs,
        PyramidArgs,
        PolygonPrismArgs,
        TorusArgs,
        LineArgs,
        BezierArgs,
        TubeAlongArgs,
        DiskArgs,
        PlaneArgs,
        TriangleArgs,
    ],
    Field(discriminator="primitive"),
]


class ComponentInput(StrictModel):
    component_id: str
    component_name: str
    description: str = ""
    geometry: str = ""
    aliases: list[str] = Field(default_factory=list)
    dimensions: dict[str, float] = Field(default_factory=dict)
    anchors: dict[str, object] = Field(default_factory=dict)
    dependencies: list[str] = Field(default_factory=list)
    constraints: list[str] = Field(default_factory=list)


class GeometryPlanRequest(StrictModel):
    project_id: str
    structure_name: str = "Minecraft structure"
    structure_description: str
    design_context: dict | str = Field(default_factory=dict)
    specification: dict = Field(default_factory=dict)
    components: list[ComponentInput] = Field(min_length=1)
    global_constraints: list[str] = Field(default_factory=list)
    materials: list[str] = Field(default_factory=list)


class PlannedComponent(StrictModel):
    component_id: str
    component_name: str
    material: str | None = None
    primitive_call: PrimitiveCall
    # Translation of the primitive's local coordinates into structure coordinates.
    position: Vector3
    relative_to: str | None = None
    placement_relation: str = Field(
        description="How this component is positioned relative to the referenced component or structure."
    )


class SpatialPlan(StrictModel):
    structure_name: str
    coordinate_system: str = (
        "Minecraft coordinates: +X east, +Y up, +Z south. "
        "Primitive parameters are local to each component; position is its global translation."
    )
    components: list[PlannedComponent] = Field(min_length=1)
    global_notes: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_component_plan(self):
        component_ids = [component.component_id for component in self.components]
        if len(component_ids) != len(set(component_ids)):
            raise ValueError("Spatial plan cannot contain duplicate component IDs.")

        known_ids = set(component_ids)
        for component in self.components:
            if component.relative_to is not None and component.relative_to not in known_ids:
                raise ValueError(
                    f"Component '{component.component_id}' references unknown relative_to "
                    f"component '{component.relative_to}'."
                )
            if not component.component_name.strip():
                raise ValueError("Every planned component must have a name.")
            if not component.placement_relation.strip():
                raise ValueError(
                    f"Component '{component.component_id}' must describe its placement relation."
                )
        return self


class GeometryPlanResponse(StrictModel):
    success: Literal[True] = True
    project_id: str
    plan: SpatialPlan
