import json

from langchain_core.output_parsers import PydanticOutputParser, StrOutputParser
from langchain_core.prompts import PromptTemplate

from app.models.llm import model
from app.models.schemas import GeometryPlanRequest, SpatialPlan
from app.vectorstore.store import get_relevant_tools


parser = PydanticOutputParser(pydantic_object=SpatialPlan)

prompt = PromptTemplate(
    template="""You are the geometry planner for Block the Builder.

Your task is to place the supplied structure components in 3D space and assign
one suitable Nucleation primitive to each component.

RULES:
1. Use only primitive APIs and parameter names supported by the retrieved
   Nucleation documentation below.
2. Every component must have exactly one primitive_call.
3. The primitive_call must contain the exact required parameters for that
   primitive. Do not invent primitive names or parameter names.
4. Primitive coordinates are LOCAL to that component. The component's
   position is the global translation applied to those local coordinates.
5. Place components so their positions and relationships form one coherent
   structure. Respect dimensions, anchors, dependencies and constraints.
6. Use relative_to only when it references another supplied component_id.
7. If the request supplies a materials list, select a suitable material for each component from that list and return it in the component material field. Do not invent a material outside that list.
8. Do not claim exact dimensions when the input does not provide them.
   Make reasonable geometric estimates only when necessary.
9. Do not use field-based or mesh-import tools. This request contains no
   scalar field or uploaded mesh asset.
10. Return only data matching the Pydantic output format. No markdown fences.

RETRIEVED NUCLEATION DOCUMENTATION:
{tool_context}

STRUCTURE REQUEST:
{request_json}

{format_instructions}
""",
    input_variables=["tool_context", "request_json"],
    partial_variables={"format_instructions": parser.get_format_instructions()},
)

raw_chain = prompt | model | StrOutputParser()


async def generate_spatial_plan(request: GeometryPlanRequest) -> SpatialPlan:
    retrieval_query = " ".join(
        [
            request.structure_name,
            request.structure_description,
            *[
                f"{component.component_name}: {component.description} "
                f"{component.geometry} {json.dumps(component.dimensions)}"
                for component in request.components
            ],
        ]
    )

    retrieved_docs = get_relevant_tools(retrieval_query, k=6)
    if not retrieved_docs:
        raise ValueError("No Nucleation tool documentation was retrieved.")

    result = await raw_chain.ainvoke(
        {
            "tool_context": "\n\n---\n\n".join(retrieved_docs),
            "request_json": request.model_dump_json(indent=2),
        }
    )

    # PydanticOutputParser validates the LLM response against SpatialPlan.
    return parser.parse(result)
