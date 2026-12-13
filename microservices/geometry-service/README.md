# BTB Geometry Service

The Geometry Service (MS2) receives a componentized structure from the Chat Service,
retrieves relevant Nucleation generators from the JSONL knowledge base, and runs an
LLM spatial-planning and independent-evaluation loop.

## Run locally

```bash
cd microservices/geometry-service
python -m venv .venv
# activate the environment
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload --port 8002
```

Configure both provider keys in `.env`:

- `GROQ_API_KEY` for LLM1 (spatial planner) and LLM2 (spatial evaluator).
- `GEMINI_API_KEY` for LLM3 (primitive mapper).

The application loads the persistent Chroma collection from
`app/tools/nucleation_primitives_vector_kb.jsonl` during retrieval. The local vector
database is stored in `vector_db/` by default and is ignored by Git.

## Internal API

`POST /ms2/plan` (also available as `POST /ms2/spatial-plan`)

Example request:

```json
{
  "project_id": "project-id",
  "structure_name": "Castle",
  "structure_description": "A compact medieval castle with a central keep and four corner towers.",
  "design_context": {
    "designSummary": "A compact medieval castle.",
    "confirmedRequirements": ["Four corner towers"]
  },
  "coordinate_system": "Minecraft XYZ coordinates; Y is vertical.",
  "global_constraints": ["Keep the complete structure within forty blocks wide."],
  "components": [
    {
      "component_id": "keep",
      "component_name": "central keep",
      "description": "Main rectangular stone tower, tallest part of the castle.",
      "geometry": "Solid rectangular tower with a flat roof.",
      "dimensions": {"width": 12, "height": 24, "depth": 12},
      "dependencies": ["foundation"]
    },
    {
      "component_id": "foundation",
      "component_name": "keep foundation",
      "description": "Wide stone base supporting the central keep.",
      "geometry": "Low rectangular cuboid.",
      "dimensions": {"width": 16, "height": 3, "depth": 16}
    }
  ],
  "max_iterations": 4,
  "retrieval_k": 5
}
```

Every component requires a stable `component_id`, `component_name`, and description.
The service retrieves generator records separately for each component. Only retrieved
generator IDs may be selected, and each component must have at least one selected
generator for the plan to pass deterministic integrity checks.

## Response behaviour

The response contains:

- `success` and `approved`: whether the evaluator accepted the spatial plan.
- `iterations`: how many planner/evaluator iterations were used.
- `plan`: component local/world origins, bounds, attachment points, and selected primitives.
- `evaluation`: score, issues, and feedback.
- `retrieved_primitive_ids`: generator IDs retrieved from the knowledge base.

A response with `approved: false` must not be treated as a valid spatial plan.

## LLM pipeline and configuration

The pipeline uses three models with two providers:

1. LLM1, the spatial planner, uses Groq. Configure it with
   `GEOMETRY_PLANNER_MODEL`.
2. LLM2, the spatial evaluator, uses Groq. Configure it with
   `GEOMETRY_EVALUATOR_MODEL`.
3. LLM3, the primitive mapper, uses Google Gemini. Configure it with
   `GEOMETRY_MAPPER_MODEL`.

The planner and evaluator run before primitive retrieval. If the evaluator rejects
the layout, the planner can revise it without retrieving primitives or invoking LLM3.
Only an approved layout proceeds to per-component vector retrieval and the Gemini
primitive-mapping call. This keeps the mapper's token usage separate from Groq's TPM.

The planner/evaluator loop is capped to avoid unbounded token use. The mapper may
select only generator IDs retrieved for the corresponding component.

This service only produces spatial plans and grounded primitive selections. It does
not yet execute Nucleation geometry or export a schematic.
