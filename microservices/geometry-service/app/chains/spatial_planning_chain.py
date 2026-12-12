import json
import logging
import os
from typing import Any

from langchain_core.messages import SystemMessage, HumanMessage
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
DEFAULT_MAX_ITERATIONS = int(os.getenv("GEOMETRY_MAX_ITERATIONS", "4"))
RETRIEVAL_K = int(os.getenv("GEOMETRY_PRIMITIVE_RETRIEVAL_K", "6"))


def _component_payload(component: ComponentInput) -> dict[str, Any]:
    return component.model_dump()


def _retrieve_for_components(components: list[ComponentInput]) -> dict[str, list[dict]]:
    # Retrieval is deliberately a normal function in the planning chain, not an
    # LLM-invented tool call. Each component gets its own grounded candidates.
    results: dict[str, list[dict]] = {}
    for component in components:
        payload = _component_payload(component)
        results[component.component_id] = retrieve_primitives(payload, RETRIEVAL_K)
    return results


async def run_spatial_planning(request: SpatialPlanningRequest) -> SpatialPlanningResponse:
    components = [_component_payload(component) for component in request.components]
    retrieved = _retrieve_for_components(request.components)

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
        plan = await planner.ainvoke([
            SystemMessage(content=SPATIAL_PLANNER_SYSTEM_PROMPT),
            HumanMessage(content=json.dumps(planner_payload, ensure_ascii=False)),
        ])

        # Evaluator receives both original requirements and the exact candidate plan.
        evaluation_payload = {
            "original_requirements": planning_context,
            "candidate_plan": plan.model_dump(),
            "iteration": iteration,
        }
        evaluation = await evaluator.ainvoke([
            SystemMessage(content=SPATIAL_EVALUATOR_SYSTEM_PROMPT),
            HumanMessage(content=json.dumps(evaluation_payload, ensure_ascii=False)),
        ])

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

    # Do not falsely claim agreement if the evaluator did not approve before the
    # bounded iteration budget was exhausted. Return the best/latest plan explicitly.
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
