from langchain_core.prompts import ChatPromptTemplate
from app.models.llms import planner_llm, evaluator_llm
from app.models.schemas import SpatialPlan, EvaluationResult
from app.prompts.spatial_planner import SPATIAL_PLANNER_SYSTEM_PROMPT
from app.prompts.spatial_evaluator import SPATIAL_EVALUATOR_SYSTEM_PROMPT
from app.tools.primitive_vector_store import retrieve_primitives

planner = planner_llm.with_structured_output(SpatialPlan)
evaluator = evaluator_llm.with_structured_output(EvaluationResult)

planner_prompt = ChatPromptTemplate.from_messages([
    ("system", SPATIAL_PLANNER_SYSTEM_PROMPT),
    ("human", """STRUCTURE: {structure_description}
COMPONENTS: {components}
GLOBAL CONSTRAINTS: {global_constraints}
RETRIEVED PRIMITIVE RECORDS: {primitive_context}
PREVIOUS PLAN: {previous_plan}
EVALUATOR FEEDBACK: {feedback}
Return the complete spatial plan."""),
])
evaluator_prompt = ChatPromptTemplate.from_messages([
    ("system", SPATIAL_EVALUATOR_SYSTEM_PROMPT),
    ("human", """STRUCTURE: {structure_description}
COMPONENTS: {components}
GLOBAL CONSTRAINTS: {global_constraints}
RETRIEVED PRIMITIVE RECORDS: {primitive_context}
PROPOSED PLAN: {plan}
Return your independent evaluation."""),
])

def _retrieve_for_components(components, k):
    context, ids = {}, set()
    for component in components:
        records = retrieve_primitives(component, k)
        context[component["component_id"]] = records
        ids.update(record["id"] for record in records)
    return context, sorted(ids)

async def run_spatial_planning(request):
    components = [item.model_dump() for item in request.components]
    primitive_context, retrieved_ids = _retrieve_for_components(
        components, request.retrieval_k
    )
    previous_plan, feedback = "", ""
    plan = evaluation = None

    for iteration in range(1, request.max_iterations + 1):
        plan = await (planner_prompt | planner).ainvoke({
            "structure_description": request.structure_description,
            "components": components,
            "global_constraints": request.global_constraints,
            "primitive_context": primitive_context,
            "previous_plan": previous_plan,
            "feedback": feedback,
        })
        evaluation = await (evaluator_prompt | evaluator).ainvoke({
            "structure_description": request.structure_description,
            "components": components,
            "global_constraints": request.global_constraints,
            "primitive_context": primitive_context,
            "plan": plan.model_dump(),
        })
        if evaluation.approved:
            return {
                "success": True, "approved": True, "iterations": iteration,
                "plan": plan.model_dump(), "evaluation": evaluation.model_dump(),
                "retrieved_primitive_ids": retrieved_ids,
            }
        previous_plan = plan.model_dump_json()
        feedback = evaluation.model_dump_json()

    # Bounded loop prevents runaway token/cost usage. Caller can retry with
    # a higher max_iterations or revised constraints when the evaluator rejects.
    return {
        "success": True, "approved": False, "iterations": request.max_iterations,
        "plan": plan.model_dump(), "evaluation": evaluation.model_dump(),
        "retrieved_primitive_ids": retrieved_ids,
    }
