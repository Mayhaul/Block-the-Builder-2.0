import asyncio
import json
import logging
import os
from typing import Any

from langchain_core.messages import SystemMessage, HumanMessage
from langchain_core.output_parsers import PydanticOutputParser
from langchain_core.runnables import RunnableLambda
from app.models.llms import planner_model, evaluator_model
from app.models.schemas import (
    ComponentInput, SpatialPlanningRequest, SpatialPlan, EvaluationResult,
    SpatialPlanningResponse,
)
from app.prompts.spatial_planner import SPATIAL_PLANNER_SYSTEM_PROMPT
from app.prompts.spatial_evaluator import SPATIAL_EVALUATOR_SYSTEM_PROMPT
from app.tools.primitive_retriever import retrieve_primitives

logger = logging.getLogger(__name__)

planner = planner_model.with_structured_output(SpatialPlan)
evaluator = evaluator_model.with_structured_output(EvaluationResult)
plan_parser = PydanticOutputParser(pydantic_object=SpatialPlan)
evaluation_parser = PydanticOutputParser(pydantic_object=EvaluationResult)
DEFAULT_MAX_ITERATIONS = int(os.getenv("GEOMETRY_MAX_ITERATIONS", "4"))
RETRIEVAL_K = int(os.getenv("GEOMETRY_PRIMITIVE_RETRIEVAL_K", "6"))


def _component_payload(component: ComponentInput) -> dict[str, Any]:
    return component.model_dump()


def _retrieve_for_components(components: list[ComponentInput]) -> dict[str, list[dict]]:
    # Retrieval is deliberately a normal function in the planning chain, not an
    # LLM-invented tool call. Each component gets its own grounded candidates.
    results: dict[str, list[dict]] = {}
    for component in components:
        results[component.component_id] = retrieve_primitives(
            _component_payload(component), RETRIEVAL_K
        )
    return results


# Custom retrieval runnable: component descriptions -> relevant Nucleation primitives.
retrieval_runnable = RunnableLambda(_retrieve_for_components)


def _plan_integrity_issues(
    plan: SpatialPlan,
    components: list[ComponentInput],
    retrieved: dict[str, list[dict]],
) -> list[str]:
    """Hard checks for omissions, duplicates, and primitive hallucinations."""
    issues: list[str] = []
    expected_ids = {component.component_id for component in components}
    actual_ids = [placement.component_id for placement in plan.placements]

    missing = expected_ids - set(actual_ids)
    unexpected = set(actual_ids) - expected_ids
    duplicates = {item for item in actual_ids if actual_ids.count(item) > 1}

    if missing:
        issues.append(f"Plan omitted required component IDs: {sorted(missing)}.")
    if unexpected:
        issues.append(f"Plan introduced unknown component IDs: {sorted(unexpected)}.")
    if duplicates:
        issues.append(f"Plan contains duplicate component IDs: {sorted(duplicates)}.")

    for placement in plan.placements:
        allowed = {item["id"] for item in retrieved.get(placement.component_id, []) if item.get("record_type") == "generator"}
        for primitive in placement.retrieved_primitives:
            if primitive.primitive_id not in allowed:
                issues.append(
                    f"Component {placement.component_id} selected primitive "
                    f"{primitive.primitive_id}, which was not retrieved for that component."
                )
    return issues


async def run_spatial_planning(request: SpatialPlanningRequest) -> SpatialPlanningResponse:
    components = [_component_payload(component) for component in request.components]
    # Retrieval runs as the first LangChain step. RunnableLambda.ainvoke
    # offloads this synchronous vector-store operation from the event loop.
    retrieved = await retrieval_runnable.ainvoke(request.components)

    planning_context = {
        "project_id": request.project_id,
        "structure_name": request.structure_name,
        "design_context": request.design_context,
        "coordinate_system": request.coordinate_system,
        "global_constraints": request.global_constraints,
        "components": components,
        "retrieved_nucleation_primitives_by_component": retrieved,
    }

    max_iterations = request.max_iterations or DEFAULT_MAX_ITERATIONS
    max_iterations = max(1, min(max_iterations, 6))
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
        plan_result = await planner.ainvoke([
            SystemMessage(content=SPATIAL_PLANNER_SYSTEM_PROMPT),
            HumanMessage(content=json.dumps(planner_payload, ensure_ascii=False)),
        ])
        # Structured model output is parsed again against the declared contract.
        plan = plan_parser.parse(plan_result.model_dump_json())

        integrity_issues = _plan_integrity_issues(plan, request.components, retrieved)
        evaluation_payload = {
            "original_requirements": planning_context,
            "candidate_plan": plan.model_dump(),
            "deterministic_integrity_issues": integrity_issues,
            "iteration": iteration,
        }
        evaluation_result = await evaluator.ainvoke([
            SystemMessage(content=SPATIAL_EVALUATOR_SYSTEM_PROMPT),
            HumanMessage(content=json.dumps(evaluation_payload, ensure_ascii=False)),
        ])
        evaluation = evaluation_parser.parse(evaluation_result.model_dump_json())

        # The evaluator is authoritative for spatial quality, but cannot overrule
        # hard contract violations detected by the service itself.
        if integrity_issues:
            evaluation = evaluation.model_copy(update={
                "approved": False,
                "critical_issues": list(dict.fromkeys(
                    evaluation.critical_issues + integrity_issues
                )),
                "feedback": list(dict.fromkeys(
                    evaluation.feedback + integrity_issues
                )),
            })

        logger.info(
            "Spatial planning iteration %s/%s | approved=%s | score=%s",
            iteration, max_iterations, evaluation.approved, evaluation.score,
        )
        if evaluation.approved:
            return SpatialPlanningResponse(
                success=True,
                project_id=request.project_id,
                status="approved",
                converged=True,
                iterations=iteration,
                plan=plan,
                evaluation=evaluation,
                retrieved_primitive_count=sum(len(items) for items in retrieved.values()),
            )

        previous_plan = plan
        feedback = evaluation.feedback + evaluation.critical_issues
        if not feedback:
            feedback = [evaluation.summary or "Revise the spatial plan and re-check all constraints."]

    # Never report agreement when the evaluator did not approve within the
    # bounded retry budget. The caller receives the latest plan and feedback.
    assert previous_plan is not None and evaluation is not None
    return SpatialPlanningResponse(
        success=False,
        project_id=request.project_id,
        status="needs_revision",
        converged=False,
        iterations=max_iterations,
        plan=previous_plan,
        evaluation=evaluation,
        retrieved_primitive_count=sum(len(items) for items in retrieved.values()),
    )
