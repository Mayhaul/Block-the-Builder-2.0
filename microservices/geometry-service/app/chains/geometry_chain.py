import json

from langchain_core.output_parsers import PydanticOutputParser, StrOutputParser
from langchain_core.prompts import PromptTemplate

from app.models.llm import model
from app.models.schemas import GeometryPlanRequest, SpatialPlan
from app.vectorstore.store import get_vector_store


parser = PydanticOutputParser(pydantic_object=SpatialPlan)

prompt = PromptTemplate(
    template="""You are the architectural geometry planner for Block the Builder.

Convert the supplied semantic blueprint into a coherent Minecraft structure. This is an architectural construction task, not a primitive-matching exercise.

NON-NEGOTIABLE RULES:
1. Return exactly one PlannedComponent for EVERY supplied component_id, exactly once. Never omit, merge, rename, or invent components.
2. A component is a part of the building, NOT the entire building. Never use one giant cuboid/sphere to represent a complete structure.
3. Choose the most suitable retrieved Nucleation primitive for each component. Use only the retrieved API documentation and exact parameter names.
4. Primitive coordinates are LOCAL to the component. `position` is the component's global translation. Do not bake the global position into primitive coordinates.
5. Place components in a consistent coordinate system: +X east, +Y up, +Z south. Respect overall dimensions, component dimensions, anchors, dependencies, and constraints.
6. Components that depend on another part must be placed relative to it. `relative_to` must be a supplied component_id or null.
7. Preserve negative space. Doorways, windows, courtyards, arches, interior rooms, and hollow sections must not be filled by a single solid primitive. Represent surrounding structural pieces separately.
8. Use architectural geometry: cylindrical/conical forms for round towers and turret roofs; polygon_prism or cuboid for wall sections and footprints; pyramid/cone for pointed roofs; lines/tubes for beams and trim; smaller components for battlements and details. Select based on actual geometry, not this example list.
9. For long walls, use separate wall segments with appropriate thickness and openings. Do not cover doors/windows with a full wall primitive.
10. Avoid accidental overlap. Intentional intersections (for example, a tower joining a wall) are allowed and should be mentioned in placement_relation.
11. Use a component-specific material from the supplied materials list. If the list is empty, choose a sensible Minecraft block state. Always use valid minecraft namespace identifiers.
12. Keep all dimensions and primitive parameters proportional to the supplied design. Do not create enormous default extents. Do not use default 32-block planes unless explicitly required.
13. Every primitive parameter must be supported by the retrieved documentation. Never invent tool names or arguments.
14. Return only data matching the Pydantic output format. No markdown fences or prose.

ARCHITECTURAL DESIGN GUIDANCE:
- Build from the ground up: foundation/base, primary structural mass, vertical features, roofline, openings, then details.
- Preserve the requested silhouette. A castle must visibly read as a castle from above and from the side: distinguish towers from connecting walls, keep, gatehouse, roofs, and battlements.
- A house should have separate foundation, walls, roof sections, entrance, and openings where requested.
- Do not turn every component into a cuboid. Select primitives based on its geometry.
- When a component description implies a hollow form, plan its shell as multiple thin parts or ring-like geometry where supported. Never fill its whole bounding volume.
- Place components with deliberate spacing and alignment. Use symmetry when the design calls for it.
- Keep the structure within its specified dimensions when those are non-zero.

RETRIEVED NUCLEATION DOCUMENTATION:
{tool_context}

STRUCTURE REQUEST (authoritative component list and constraints):
{request_json}

{format_instructions}
""",
    input_variables=["tool_context", "request_json"],
    partial_variables={"format_instructions": parser.get_format_instructions()},
)

raw_chain = prompt | model | StrOutputParser()


async def generate_spatial_plan(request: GeometryPlanRequest) -> SpatialPlan:
    component_documents: list[list[str]] = []
    vector_store = get_vector_store()
    for component in request.components:
        query = " ".join(
            filter(None, [
                component.component_name,
                component.description,
                component.geometry,
                json.dumps(component.dimensions),
                "Nucleation Minecraft geometry primitive shape API",
            ])
        )
        component_documents.append([
            document.page_content
            for document in vector_store.similarity_search(query, k=2)
        ])

    # Round-robin the ranked results so every architectural component gets
    # relevant API context before any one component consumes the prompt budget.
    planned_docs: list[str] = []
    seen_docs: set[str] = set()
    for rank in range(2):
        for documents in component_documents:
            if rank < len(documents):
                document = documents[rank]
                if document not in seen_docs and len(planned_docs) < 12:
                    seen_docs.add(document)
                    planned_docs.append(document)

    if not planned_docs:
        raise ValueError("No Nucleation tool documentation was retrieved.")

    result = await raw_chain.ainvoke({
        "tool_context": "\n\n---\n\n".join(planned_docs),
        "request_json": request.model_dump_json(indent=2),
    })

    plan = parser.parse(result)

    expected_ids = [component.component_id for component in request.components]
    actual_ids = [component.component_id for component in plan.components]

    if len(actual_ids) != len(set(actual_ids)):
        raise ValueError("MS2 returned duplicate component IDs.")
    if set(actual_ids) != set(expected_ids):
        missing = sorted(set(expected_ids) - set(actual_ids))
        unexpected = sorted(set(actual_ids) - set(expected_ids))
        raise ValueError(
            f"MS2 component coverage mismatch. Missing={missing}; unexpected={unexpected}"
        )

    # Keep the final order deterministic and identical to the approved blueprint.
    by_id = {component.component_id: component for component in plan.components}
    plan.components = [by_id[component_id] for component_id in expected_ids]

    return plan
