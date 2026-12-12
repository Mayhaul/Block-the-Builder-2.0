from typing import Any
from pydantic import BaseModel, Field


class ComponentInput(BaseModel):
    component_id: str
    component_name: str
    description: str
    geometry: str = ""
    aliases: list[str] = Field(default_factory=list)
    dimensions: dict[str, float] = Field(default_factory=dict)
    local_origin: list[float] | None = None
    world_origin: list[float] | None = None
    orientation: str | None = None
    anchors: dict[str, list[float]] = Field(default_factory=dict)
    dependencies: list[str] = Field(default_factory=list)
    constraints: list[str] = Field(default_factory=list)


class SpatialPlanRequest(BaseModel):
    project_id: str | None = None
    structure_name: str | None = None
    structure_description: str
    design_context: str | dict[str, Any] | None = None
    coordinate_system: str = "Minecraft coordinates: X east-west, Y vertical, Z north-south."
    components: list[ComponentInput] = Field(min_length=1)
    global_constraints: list[str] = Field(default_factory=list)
    max_iterations: int = Field(default=4, ge=1, le=8)
    retrieval_k: int = Field(default=5, ge=1, le=12)


class PrimitiveSelection(BaseModel):
    primitive_id: str
    api: str
    purpose: str
    parameters: dict[str, Any]
    composition: str | None = None


class PlannedComponent(BaseModel):
    component_id: str
    name: str
    local_origin: list[float]
    world_origin: list[float]
    rotation_degrees: list[float] = Field(default_factory=lambda: [0, 0, 0])
    bounding_box: dict[str, list[float]]
    attachment_points: dict[str, list[float]] = Field(default_factory=dict)
    selected_primitives: list[PrimitiveSelection]
    placement_rationale: str


class SpatialPlan(BaseModel):
    coordinate_system: str = "Minecraft coordinates: X east-west, Y vertical, Z north-south."
    components: list[PlannedComponent]
    overall_bounds: dict[str, list[float]]
    layout_rationale: str


class EvaluationResult(BaseModel):
    approved: bool
    score: float = Field(ge=0, le=10)
    issues: list[str] = Field(default_factory=list)
    feedback: str
    component_ids_with_issues: list[str] = Field(default_factory=list)


class SpatialPlanResponse(BaseModel):
    success: bool
    approved: bool
    iterations: int
    plan: SpatialPlan
    evaluation: EvaluationResult
    retrieved_primitive_ids: list[str]
