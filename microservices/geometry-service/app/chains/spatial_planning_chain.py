import json
import logging
import os
from typing import Any

from langchain_core.messages import SystemMessage, HumanMessage
from langchain_core.runnables import RunnableLambda

from app.models.llms import planner_llm, evaluator_llm
from app.models.schemas import (
    ComponentInput,
    SpatialPlanRequest,
    SpatialPlan,
    EvaluationResult,
    SpatialPlanResponse,
)
from app.prompts.spatial_planner import SPATIAL_PLANNER_SYSTEM_PROMPT
from app.prompts.spatial_evaluator import SPATIAL_EVALUATOR_SYSTEM_PROMPT
from app.tools.primitive_retriever import retrieve_primitives

logger = logging.getLogger(__name__)

# GPT-OSS models on Groq support native JSON-schema structured outputs.
planner = planner_llm.with_structured_output(SpatialPlan, method="json_schema", strict=False)
evaluator = evaluator_llm.with_structured_output(EvaluationResult, method="json_schema", strict=False)
DEFAULT_MAX_ITERATIONS = int(os.getenv("GEOMETRY_MAX_ITERATIONS", "1"))


def _component_payload(component: ComponentInput) -> dict[str, Any]:
    return component.model_dump()


def _retrieve_for_components(payload: dict[str, Any]) -> dict[str, list[dict]]:
    """Retrieve once per component and reuse compact candidates across retries."""
    components: list[ComponentInput] = payload["components"]
    retrieval_k: int = min(payload["retrieval_k"], 1)
    results: dict[str, list[dict]] = {}
    for component in components:
        results[component.component_id] = retrieve_primitives(
            _component_payload(component), retrieval_k
        )
    return results


retrieval_runnable = RunnableLambda(_retrieve_for_components)


def _plan_integrity_issues(
    plan: SpatialPlan,
    components: list[ComponentInput],
    retrieved: dict[str, list[dict]],
) -> list[str]:
    issues: list[str] = []
    expected_ids = {component.component_id for component in components}
    actual_ids = [item.component_id for item in plan.components]

    missing = expected_ids - set(actual_ids)
    unexpected = set(actual_ids) - expected_ids
    duplicates = {item for item in actual_ids if actual_ids.count(item) > 1}

    if missing:
        issues.append(f"Plan omitted required component IDs: {sorted(missing)}.")
    if unexpected:
        issues.append(f"Plan introduced unknown component IDs: {sorted(unexpected)}.")
    if duplicates:
        issues.append(f"Plan contains duplicate component IDs: {sorted(duplicates)}.")

    for component in plan.components:
        allowed = {
            item["id"]
            for item in retrieved.get(component.component_id, [])
            if item.get("record_type") == "generator"
        }
        if not allowed:
            issues.append(
                f"No generator primitives were retrieved for component {component.component_id}."
            )
        if not component.selected_primitives:
            issues.append(
                f"Component {component.component_id} has no selected Nucleation primitive."
            )
        for primitive in component.selected_primitives:
            if primitive.primitive_id not in allowed:
                issues.append(
                    f"Component {component.component_id} selected primitive "
                    f"{primitive.primitive_id}, which was not retrieved for that component."
                )
    return issues


def _evaluator_requirements(
    request: SpatialPlanRequest,
    retrieved: dict[str, list[dict]],
) -> dict[str, Any]:
    """Give the evaluator grounding IDs, not full primitive documentation."""
    return {
        "structure_description": request.structure_description,
        "coordinate_system": request.coordinate_system,
        "global_constraints": request.global_constraints,
        "components": [
            {
                **component.model_dump(),
                "available_primitive_ids": [
                    item["id"] for item in retrieved.get(component.component_id, [])
                ],
            }
            for component in request.components
        ],
    }


async def run_spatial_planning(request: SpatialPlanRequest) -> SpatialPlanResponse:
    components_payload = [_component_payload(component) for component in request.components]
    retrieved = await retrieval_runnable.ainvoke({
        "components": request.components,
        "retrieval_k": request.retrieval_k,
    })

    planning_context = {
        "project_id": request.project_id,
        "structure_name": request.structure_name,
        "structure_description": request.structure_description,
        "design_context": (request.design_context[:500] if isinstance(request.design_context, str) else None),
        "coordinate_system": request.coordinate_system,
        "global_constraints": request.global_constraints,
        "components": components_payload,
        "retrieved_nucleation_primitives_by_component": retrieved,
    }
    evaluator_context = _evaluator_requirements(request, retrieved)

    max_iterations = max(1, min(request.max_iterations or DEFAULT_MAX_ITERATIONS, 2))
    previous_plan: SpatialPlan | None = None
    feedback: list[str] = []
    evaluation: EvaluationResult | None = None

    for iteration in range(1, max_iterations + 1):
        planner_payload = {
            **planning_context,
            "previous_plan": previous_plan.model_dump() if previous_plan else None,
            "evaluator_feedback": feedback,
            "iteration": iteration,
            "max_iterations": max_iterations,
        }
        plan = await planner.ainvoke([
            SystemMessage(content=SPATIAL_PLANNER_SYSTEM_PROMPT),
            HumanMessage(content=json.dumps(planner_payload, ensure_ascii=False)),
        ])

        integrity_issues = _plan_integrity_issues(plan, request.components, retrieved)
        evaluation_payload = {
            "original_requirements": evaluator_context,
            "candidate_plan": plan.model_dump(),
            "deterministic_integrity_issues": integrity_issues,
            "iteration": iteration,
        }
        evaluation = await evaluator.ainvoke([
            SystemMessage(content=SPATIAL_EVALUATOR_SYSTEM_PROMPT),
            HumanMessage(content=json.dumps(evaluation_payload, ensure_ascii=False)),
        ])

        if integrity_issues:
            evaluation = evaluation.model_copy(update={
                "approved": False,
                "issues": list(dict.fromkeys(evaluation.issues + integrity_issues)),
                "feedback": "\n".join(filter(None, [evaluation.feedback, *integrity_issues])),
            })

        logger.info(
            "Spatial planning iteration %s/%s | approved=%s | score=%s",
            iteration, max_iterations, evaluation.approved, evaluation.score,
        )
        if evaluation.approved:
            return SpatialPlanResponse(
                success=True,
                approved=True,
                iterations=iteration,
                plan=plan,
                evaluation=evaluation,
                retrieved_primitive_ids=sorted({
                    item["id"]
                    for items in retrieved.values()
                    for item in items
                }),
            )

        previous_plan = plan
        feedback = list(dict.fromkeys([*evaluation.issues, evaluation.feedback]))
        if not any(item.strip() for item in feedback):
            feedback = ["Revise the spatial plan and re-check all constraints."]

    assert previous_plan is not None and evaluation is not None
    return SpatialPlanResponse(
        success=False,
        approved=False,
        iterations=max_iterations,
        plan=previous_plan,
        evaluation=evaluation,
        retrieved_primitive_ids=sorted({
            item["id"]
            for items in retrieved.values()
            for item in items
        }),
    )
