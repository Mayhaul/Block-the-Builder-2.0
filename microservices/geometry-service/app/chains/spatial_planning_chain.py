import json
import logging
import os
from typing import Any

from langchain_core.exceptions import OutputParserException
from langchain_core.messages import SystemMessage, HumanMessage
from pydantic import ValidationError

from app.models.llms import planner_llm, evaluator_llm, primitive_mapper_llm
from app.models.schemas import (
    ComponentInput,
    SpatialPlanRequest,
    SpatialLayout,
    SpatialLayoutComponent,
    EvaluationResult,
    PrimitiveMappingResponse,
    SpatialPlan,
    PlannedComponent,
    SpatialPlanResponse,
)
from app.prompts.spatial_planner import SPATIAL_PLANNER_SYSTEM_PROMPT
from app.prompts.spatial_evaluator import SPATIAL_EVALUATOR_SYSTEM_PROMPT
from app.prompts.primitive_mapper import PRIMITIVE_MAPPER_SYSTEM_PROMPT
from app.tools.primitive_retriever import retrieve_primitives

logger = logging.getLogger(__name__)

# Stage 1 and 2 have no primitive knowledge in their context.
planner = planner_llm.with_structured_output(SpatialLayout, method="json_mode")
evaluator = evaluator_llm.with_structured_output(EvaluationResult, method="json_mode")
primitive_mapper = primitive_mapper_llm.with_structured_output(
    PrimitiveMappingResponse, method="json_mode"
)
DEFAULT_MAX_ITERATIONS = int(os.getenv("GEOMETRY_MAX_ITERATIONS", "2"))


def _component_payload(component: ComponentInput) -> dict[str, Any]:
    return component.model_dump()


def _layout_integrity_issues(
    layout: SpatialLayout,
    components: list[ComponentInput],
) -> list[str]:
    issues: list[str] = []
    expected_ids = [component.component_id for component in components]
    actual_ids = [item.component_id for item in layout.components]

    missing = set(expected_ids) - set(actual_ids)
    unexpected = set(actual_ids) - set(expected_ids)
    duplicates = {item for item in actual_ids if actual_ids.count(item) > 1}

    if missing:
        issues.append(f"Layout omitted required component IDs: {sorted(missing)}.")
    if unexpected:
        issues.append(f"Layout introduced unknown component IDs: {sorted(unexpected)}.")
    if duplicates:
        issues.append(f"Layout contains duplicate component IDs: {sorted(duplicates)}.")
    return issues


def _complete_layout(layout: SpatialLayout, request: SpatialPlanRequest) -> SpatialLayout:
    names = {item.component_id: item.component_name for item in request.components}
    components = [
        item.model_copy(update={
            "name": item.name.strip() or names.get(item.component_id, item.component_id)
        })
        for item in layout.components
    ]
    if not components:
        return layout
    boxes = [item.bounding_box for item in components]
    required = {"min_x", "max_x", "min_y", "max_y", "min_z", "max_z"}
    if all(required.issubset(box) for box in boxes):
        overall_bounds = {
            "min_x": min(box["min_x"] for box in boxes),
            "max_x": max(box["max_x"] for box in boxes),
            "min_y": min(box["min_y"] for box in boxes),
            "max_y": max(box["max_y"] for box in boxes),
            "min_z": min(box["min_z"] for box in boxes),
            "max_z": max(box["max_z"] for box in boxes),
        }
    else:
        overall_bounds = layout.overall_bounds
    return layout.model_copy(update={"components": components, "overall_bounds": overall_bounds})


def _evaluator_requirements(request: SpatialPlanRequest) -> dict[str, Any]:
    return {
        "structure_name": request.structure_name,
        "structure_description": request.structure_description,
        "design_context": request.design_context,
        "coordinate_system": request.coordinate_system,
        "global_constraints": request.global_constraints,
        "components": [_component_payload(item) for item in request.components],
    }


def _schema_error(error: Exception) -> str:
    message = str(error).strip().replace("\n", " ")
    return f"{type(error).__name__}: {message[:1200]}"


def _retrieve_component_primitives(
    request: SpatialPlanRequest,
) -> dict[str, list[dict]]:
    """Retrieve tools only after the spatial layout has passed evaluation."""
    results: dict[str, list[dict]] = {}
    for component in request.components:
        results[component.component_id] = retrieve_primitives(
            _component_payload(component),
            k=request.retrieval_k,
        )
    return results


async def _map_primitives(
    request: SpatialPlanRequest,
    layout: SpatialLayout,
    retrieved: dict[str, list[dict]],
) -> dict[str, list]:
    source_components = {item.component_id: item for item in request.components}
    retrieved_ids = {
        component_id: {record["id"] for record in records}
        for component_id, records in retrieved.items()
    }
    payload_components = []
    for placed in layout.components:
        source = source_components[placed.component_id]
        payload_components.append({
            "component": source.model_dump(),
            "approved_placement": placed.model_dump(),
            "retrieved_generator_primitives": retrieved.get(placed.component_id, []),
        })

    mapping = await primitive_mapper.ainvoke([
        SystemMessage(content=(
            PRIMITIVE_MAPPER_SYSTEM_PROMPT
            + "\n\nRequired JSON schema (follow exactly):\n"
            + json.dumps(PrimitiveMappingResponse.model_json_schema(), ensure_ascii=False)
        )),
        HumanMessage(content=json.dumps({
            "coordinate_system": layout.coordinate_system,
            "components": payload_components,
        }, ensure_ascii=False)),
    ])

    expected = {item.component_id for item in layout.components}
    actual = [item.component_id for item in mapping.components]
    if set(actual) != expected or len(actual) != len(expected):
        raise ValueError(
            "Primitive mapper component coverage mismatch. "
            f"Expected {sorted(expected)}, received {sorted(actual)}."
        )

    selections: dict[str, list] = {}
    for item in mapping.components:
        allowed = retrieved_ids.get(item.component_id, set())
        for primitive in item.selected_primitives:
            if primitive.primitive_id not in allowed:
                raise ValueError(
                    f"Primitive mapper selected un-retrieved primitive "
                    f"{primitive.primitive_id} for component {item.component_id}."
                )
        selections[item.component_id] = item.selected_primitives
    return selections


async def run_spatial_planning(request: SpatialPlanRequest) -> SpatialPlanResponse:
    max_iterations = max(1, min(
        request.max_iterations or DEFAULT_MAX_ITERATIONS, 2
    ))
    previous_layout: SpatialLayout | None = None
    feedback: list[str] = []
    evaluation: EvaluationResult | None = None
    last_planner_error: str | None = None

    # PHASE 1: spatial placement and iterative review. No primitive retrieval occurs here.
    for iteration in range(1, max_iterations + 1):
        planner_payload = {
            **_evaluator_requirements(request),
            "previous_layout": previous_layout.model_dump() if previous_layout else None,
            "evaluator_feedback": feedback,
            "iteration": iteration,
            "max_iterations": max_iterations,
        }
        try:
            layout = await planner.ainvoke([
                SystemMessage(content=(
                    SPATIAL_PLANNER_SYSTEM_PROMPT
                    + "\n\nRequired JSON schema (follow exactly):\n"
                    + json.dumps(SpatialLayout.model_json_schema(), ensure_ascii=False)
                )),
                HumanMessage(content=json.dumps(planner_payload, ensure_ascii=False)),
            ])
            layout = _complete_layout(layout, request)
            last_planner_error = None
        except (OutputParserException, ValidationError, ValueError, TypeError) as error:
            last_planner_error = _schema_error(error)
            logger.warning(
                "Spatial planner returned invalid layout | project_id=%s | iteration=%s/%s | error=%s",
                request.project_id, iteration, max_iterations, last_planner_error,
            )
            feedback = [
                "Your previous response did not match the SpatialLayout schema.",
                last_planner_error,
                "Return a complete spatial layout matching the exact schema.",
            ]
            continue

        integrity_issues = _layout_integrity_issues(layout, request.components)
        try:
            evaluation = await evaluator.ainvoke([
                SystemMessage(content=(
                    SPATIAL_EVALUATOR_SYSTEM_PROMPT
                    + "\n\nRequired JSON schema (follow exactly):\n"
                    + json.dumps(EvaluationResult.model_json_schema(), ensure_ascii=False)
                )),
                HumanMessage(content=json.dumps({
                    "original_requirements": _evaluator_requirements(request),
                    "candidate_layout": layout.model_dump(),
                    "deterministic_integrity_issues": integrity_issues,
                    "iteration": iteration,
                }, ensure_ascii=False)),
            ])
        except (OutputParserException, ValidationError, ValueError, TypeError) as error:
            evaluation_error = _schema_error(error)
            logger.warning(
                "Spatial evaluator returned invalid EvaluationResult | project_id=%s | iteration=%s/%s | error=%s",
                request.project_id, iteration, max_iterations, evaluation_error,
            )
            evaluation = EvaluationResult(
                approved=False,
                score=0,
                issues=[f"Evaluator schema failure: {evaluation_error}"],
                feedback="Re-evaluate the spatial layout using the required EvaluationResult schema.",
            )
            previous_layout = layout
            feedback = [*evaluation.issues, evaluation.feedback]
            continue

        if integrity_issues:
            evaluation = evaluation.model_copy(update={
                "approved": False,
                "issues": list(dict.fromkeys(evaluation.issues + integrity_issues)),
                "feedback": "\n".join(filter(None, [evaluation.feedback, *integrity_issues])),
            })

        logger.info(
            "Spatial evaluation iteration %s/%s | project_id=%s | approved=%s | score=%s",
            iteration, max_iterations, request.project_id, evaluation.approved, evaluation.score,
        )
        if evaluation.approved:
            break

        previous_layout = layout
        feedback = list(dict.fromkeys([*evaluation.issues, evaluation.feedback]))
        if not any(item.strip() for item in feedback):
            feedback = ["Revise the spatial layout and re-check all constraints."]

    if previous_layout is None and (evaluation is None or not evaluation.approved):
        detail = last_planner_error or "The planner did not produce a valid SpatialLayout."
        raise RuntimeError(
            f"Spatial planner exhausted {max_iterations} iteration(s) without a valid layout: {detail}"
        )

    if evaluation is None:
        raise RuntimeError("Spatial evaluation did not produce a result.")

    # A rejected layout is returned for inspection; do not spend tokens on primitive mapping.
    if not evaluation.approved:
        rejected_layout = previous_layout
        if rejected_layout is None:
            raise RuntimeError("No spatial layout is available after evaluation.")
        return SpatialPlanResponse(
            success=False,
            approved=False,
            iterations=max_iterations,
            plan=SpatialPlan(
                coordinate_system=rejected_layout.coordinate_system,
                components=[
                    PlannedComponent(**item.model_dump(), selected_primitives=[])
                    for item in rejected_layout.components
                ],
                overall_bounds=rejected_layout.overall_bounds,
                layout_rationale=rejected_layout.layout_rationale,
            ),
            evaluation=evaluation,
            retrieved_primitive_ids=[],
        )

    # PHASE 2: only an approved layout reaches the vector store and primitive mapper.
    approved_layout = layout
    retrieved = _retrieve_component_primitives(request)
    if any(not records for records in retrieved.values()):
        missing = sorted(key for key, records in retrieved.items() if not records)
        raise ValueError(f"No Nucleation generator primitives retrieved for components: {missing}")

    selections = await _map_primitives(request, approved_layout, retrieved)
    final_components = [
        PlannedComponent(
            **item.model_dump(),
            selected_primitives=selections[item.component_id],
        )
        for item in approved_layout.components
    ]
    final_plan = SpatialPlan(
        coordinate_system=approved_layout.coordinate_system,
        components=final_components,
        overall_bounds=approved_layout.overall_bounds,
        layout_rationale=approved_layout.layout_rationale,
    )
    retrieved_ids = sorted({
        record["id"] for records in retrieved.values() for record in records
    })
    return SpatialPlanResponse(
        success=True,
        approved=True,
        iterations=iteration,
        plan=final_plan,
        evaluation=evaluation,
        retrieved_primitive_ids=retrieved_ids,
    )
