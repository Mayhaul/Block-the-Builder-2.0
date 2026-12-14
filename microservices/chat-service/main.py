from fastapi import FastAPI, HTTPException, Body
import logging
import httpx
import json
from fastapi.responses import JSONResponse
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage
from app.prompts.systemprompt import SYSTEM_PROMPT
from dotenv import load_dotenv
import os
import hmac
from fastapi import Header
from app.chains.chain import chain

load_dotenv()

logger = logging.getLogger(__name__)

def normalize_specification_dimensions(specification: dict) -> dict:
    """Ensure the specification always contains valid integer dimensions."""
    dimensions = specification.get("dimensions")
    if not isinstance(dimensions, dict):
        dimensions = {}

    normalized = {}
    for key in ("width", "height", "length"):
        value = dimensions.get(key, 0)

        # Unknown dimensions are represented by zero.
        if value is None or value == "":
            value = 0
        elif isinstance(value, bool):
            raise HTTPException(
                status_code=502,
                detail=f"The LLM returned an invalid {key} dimension."
            )
        elif isinstance(value, str):
            stripped = value.strip()
            if not stripped.isdigit():
                raise HTTPException(
                    status_code=502,
                    detail=f"The LLM returned an invalid {key} dimension."
                )
            value = int(stripped)
        elif isinstance(value, float):
            if not value.is_integer():
                raise HTTPException(
                    status_code=502,
                    detail=f"The LLM returned a non-integer {key} dimension."
                )
            value = int(value)
        elif not isinstance(value, int):
            raise HTTPException(
                status_code=502,
                detail=f"The LLM returned an invalid {key} dimension."
            )

        if value < 0 or (key == "height" and value > 384):
            limit_message = (
                "Minecraft Overworld build height is limited to 384 blocks."
                if key == "height"
                else "Dimensions must be non-negative integers."
            )
            raise HTTPException(
                status_code=502,
                detail=f"The LLM returned an invalid {key} dimension. {limit_message}"
            )
        normalized[key] = value

    specification["dimensions"] = normalized
    return specification


app = FastAPI(
    title="BTB Chat Service",
    description="Chat microservice for Block the Builder 2.0.",
    version="0.1.0",
)


@app.get("/", tags=["Root"])
async def root():
    return {
        "service": "BTB Chat Service",
        "status": "running",
        "version": app.version,
    }


@app.get("/health", tags=["Health"])
async def health_check():
    return JSONResponse(
        status_code=200,
        content={
            "success": True,
            "service": "chat-service",
            "status": "healthy",
        },
    )


# Rebuild request-scoped context, invoke the LLM, and delegate persistence to Express.
@app.post("/ms1/chat/{projectId}")
async def chat(projectId: str, request: dict = Body(...), x_internal_service_key: str | None = Header(default=None)):
    expected_key = os.getenv("INTERNAL_SERVICE_KEY", "")
    if not expected_key or not x_internal_service_key or not hmac.compare_digest(expected_key, x_internal_service_key):
        raise HTTPException(status_code=401, detail="Unauthorized internal service request.")
    user_message = request.get("content")
    user_message_id = request.get("messageId")

    if not isinstance(user_message, str) or not user_message.strip():
        raise HTTPException(status_code=400, detail="A user message is required.")

    if not isinstance(user_message_id, str) or not user_message_id.strip():
        raise HTTPException(status_code=400, detail="A persisted user message ID is required.")

    express_messages_endpoint = os.getenv("EXPRESS_MESSAGES_API_ENDPOINT")
    express_save_message_endpoint = os.getenv("EXPRESS_SAVE_MESSAGE_ENDPOINT")

    if not express_messages_endpoint or not express_save_message_endpoint:
        raise HTTPException(status_code=500, detail="Chat service environment is not configured.")

    express_save_specification_endpoint = os.getenv(
        "EXPRESS_SAVE_SPECIFICATION_ENDPOINT",
        f"{express_save_message_endpoint.rsplit('/', 1)[0]}/specifications"
    )

    internal_headers = {"x-internal-service-key": os.getenv("INTERNAL_SERVICE_KEY", "")}
    context = [SystemMessage(content=SYSTEM_PROMPT)]

    async with httpx.AsyncClient(timeout=85.0) as client:
        try:
            response = await client.get(
                f"{express_messages_endpoint.rstrip('/')}/{projectId}",
                headers=internal_headers
            )
            response.raise_for_status()
        except httpx.HTTPError as error:
            raise HTTPException(
                status_code=502,
                detail="Could not retrieve conversation history from Express."
            ) from error

        try:
            history_payload = response.json()
            messages = history_payload.get("messages")
            current_specification = history_payload.get("specification")
        except (ValueError, AttributeError) as error:
            raise HTTPException(
                status_code=502,
                detail="Express returned an invalid conversation response."
            ) from error

        if not isinstance(messages, list):
            raise HTTPException(
                status_code=502,
                detail="Express returned an invalid conversation response."
            )

        current_message_index = next(
            (
                index for index, message in enumerate(messages)
                if str(message.get("_id")) == user_message_id
                and message.get("role") == "user"
            ),
            None
        )

        if current_message_index is None:
            raise HTTPException(
                status_code=400,
                detail="The supplied user message was not found in this conversation."
            )

        current_message = messages[current_message_index]
        if current_message.get("content") != user_message.strip():
            raise HTTPException(
                status_code=400,
                detail="The supplied content does not match the persisted user message."
            )

        # The saved specification is explicit context, separate from chat history.
        context.append(SystemMessage(
            content="CURRENT SAVED SPECIFICATION (JSON):\n"
            + (str(current_specification) if current_specification else "null")
        ))

        # Only include messages preceding this request's user message.
        for message in messages[:current_message_index]:
            if message.get("role") == "user":
                context.append(HumanMessage(content=message["content"]))
            elif message.get("role") == "assistant":
                context.append(AIMessage(content=message["content"]))

        try:
            result = await chain.ainvoke({
                "context": context,
                "specification": json.dumps(current_specification or {}, ensure_ascii=False),
                "query": user_message.strip()
            })
        except Exception as error:
            logger.exception(
                "LLM CHAIN INVOCATION FAILED | project_id=%s",
                projectId
            )
            raise HTTPException(
                status_code=502,
                detail="The language model failed to generate a response."
            ) from error

        if (
            not isinstance(result, dict)
            or not isinstance(result.get("content"), str)
            or not result["content"].strip()
        ):
            raise HTTPException(status_code=502, detail="The LLM returned an invalid response.")

        if result.get("responseType") == "blueprint_ready":
            blueprint = result.get("blueprint")
            blueprint_components = blueprint.get("components") if isinstance(blueprint, dict) else None
            if not isinstance(blueprint_components, list) or not blueprint_components:
                raise HTTPException(
                    status_code=502,
                    detail="The model marked the design ready but returned no architectural components."
                )

            seen_component_ids = set()
            for index, component in enumerate(blueprint_components, start=1):
                if not isinstance(component, dict):
                    raise HTTPException(
                        status_code=502,
                        detail=f"Blueprint component {index} must be a detailed object."
                    )
                required_fields = ("component_id", "component_name", "description", "geometry")
                if any(
                    not isinstance(component.get(field), str) or not component[field].strip()
                    for field in required_fields
                ):
                    raise HTTPException(
                        status_code=502,
                        detail=f"Blueprint component {index} is missing required architectural fields."
                    )
                component_id = component["component_id"].strip()
                if component_id in seen_component_ids:
                    raise HTTPException(
                        status_code=502,
                        detail=f"The model returned duplicate blueprint component ID '{component_id}'."
                    )
                seen_component_ids.add(component_id)

        saved_specification = None
        if result.get("specificationUpdated") is True:
            specification = result.get("specification")
            if not isinstance(specification, dict):
                raise HTTPException(
                    status_code=502,
                    detail="The LLM marked the specification as updated but returned no specification object."
                )

            # Normalize model output before crossing the service boundary.
            # Missing/unknown dimensions become 0; invalid decimals and out-of-range
            # values are rejected rather than silently rounded or clamped.
            specification = normalize_specification_dimensions(specification)
            print("NORMALIZED SPECIFICATION DIMENSIONS:", specification["dimensions"])

            try:
                specification_response = await client.post(
                    express_save_specification_endpoint,
                    json={
                        "projectId": projectId,
                        "specification": specification
                    },
                    headers=internal_headers
                )
                specification_response.raise_for_status()
                specification_payload = specification_response.json()
                saved_specification = specification_payload.get("specification")
            except httpx.HTTPStatusError as error:
                print(
                    "EXPRESS SPECIFICATION SAVE FAILED:",
                    error.response.status_code,
                    error.response.text
                )
                raise HTTPException(
                    status_code=502,
                    detail="The specification could not be saved by Express."
                ) from error
            except httpx.RequestError as error:
                print("SPECIFICATION SAVE REQUEST ERROR:", repr(error))
                raise HTTPException(
                    status_code=502,
                    detail="Could not reach Express while saving the specification."
                ) from error
            except (ValueError, AttributeError) as error:
                print("INVALID EXPRESS SPECIFICATION RESPONSE:", repr(error))
                raise HTTPException(
                    status_code=502,
                    detail="Express returned an invalid specification-save response."
                ) from error

        # Express owns assistant-message persistence and assigns the assistant role.
        try:
            save_response = await client.post(
                express_save_message_endpoint,
                json={
                    "projectId": projectId,
                    "content": result["content"].strip(),
                    "llmResponse": result
                },
                headers=internal_headers
            )
            save_response.raise_for_status()
            saved_message = save_response.json()
        except (httpx.HTTPError, ValueError) as error:
            raise HTTPException(
                status_code=502,
                detail="The assistant response could not be saved by Express."
            ) from error

        if not isinstance(saved_message, dict) or not isinstance(saved_message.get("message"), dict):
            raise HTTPException(
                status_code=502,
                detail="Express returned an invalid saved-message response."
            )

    return {
        "success": True,
        "projectId": projectId,
        "assistantMessage": saved_message["message"],
        "llmResponse": result,
        "specification": saved_specification
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8001,
        reload=True,
    )


def _component_list_from_blueprint(blueprint: dict, specification: dict) -> list[dict]:
    """
    Convert the approved semantic blueprint into the strict MS2 component contract.

    Do not fall back to specification.components: that field is intentionally a
    lightweight list of labels for the editor, not a geometry-ready blueprint.
    """
    raw_components = blueprint.get("components")
    if not isinstance(raw_components, list) or not raw_components:
        raise HTTPException(
            status_code=400,
            detail="The blueprint must contain a non-empty components array of detailed component objects."
        )

    components = []
    component_ids = set()

    for index, details in enumerate(raw_components, start=1):
        if not isinstance(details, dict):
            raise HTTPException(
                status_code=400,
                detail=f"Blueprint component {index} must be an object, not a name string."
            )

        name = str(
            details.get("component_name")
            or details.get("name")
            or details.get("title")
            or ""
        ).strip()
        description = str(details.get("description") or details.get("purpose") or "").strip()
        geometry = str(details.get("geometry") or details.get("shape") or "").strip()
        component_id = str(details.get("component_id") or details.get("id") or "").strip()

        if not name or not description or not geometry or not component_id:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Blueprint component {index} is incomplete. "
                    "Every component requires component_id, component_name, description, and geometry."
                )
            )
        if component_id in component_ids:
            raise HTTPException(
                status_code=400,
                detail=f"Blueprint contains duplicate component_id '{component_id}'."
            )
        component_ids.add(component_id)

        dimensions = details.get("dimensions", {})
        if not isinstance(dimensions, dict):
            raise HTTPException(
                status_code=400,
                detail=f"Dimensions for blueprint component '{component_id}' must be an object."
            )

        normalized_dimensions = {}
        for key, value in dimensions.items():
            if key not in {"width", "height", "length", "radius", "diameter", "depth"}:
                continue
            if isinstance(value, bool) or not isinstance(value, (int, float)) or value < 0:
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid {key} for blueprint component '{component_id}'. Dimensions must be positive numbers."
                )
            if value > 0:
                normalized_dimensions[key] = value

        components.append({
            "component_id": component_id,
            "component_name": name,
            "description": description,
            "geometry": geometry,
            "aliases": details.get("aliases") if isinstance(details.get("aliases"), list) else [],
            "dimensions": normalized_dimensions,
            "anchors": details.get("anchors") if isinstance(details.get("anchors"), dict) else {},
            "dependencies": details.get("dependencies") if isinstance(details.get("dependencies"), list) else [],
            "constraints": details.get("constraints") if isinstance(details.get("constraints"), list) else [],
        })

    return components


@app.post("/ms1/generate")
async def generate_from_approved_blueprint(request: dict = Body(...), x_internal_service_key: str | None = Header(default=None)):
    """Receive an approved design from Express and delegate MS2 then MS3."""
    expected_key = os.getenv("INTERNAL_SERVICE_KEY", "")
    if not expected_key or not x_internal_service_key or not hmac.compare_digest(expected_key, x_internal_service_key):
        raise HTTPException(status_code=401, detail="Unauthorized internal service request.")
    project_id = request.get("projectId")
    specification = request.get("specification")
    blueprint = request.get("blueprint")
    design_context = request.get("designContext") or {}

    if not isinstance(project_id, str) or not project_id.strip():
        raise HTTPException(status_code=400, detail="A project ID is required.")
    if not isinstance(specification, dict):
        raise HTTPException(status_code=400, detail="A saved specification is required.")
    if not isinstance(blueprint, dict):
        raise HTTPException(status_code=400, detail="A generation-ready blueprint is required.")
    if not isinstance(design_context, (dict, str)):
        raise HTTPException(status_code=400, detail="Design context must be an object or string.")

    components = _component_list_from_blueprint(blueprint, specification)
    dimensions = specification.get("dimensions") or {}
    if not isinstance(dimensions, dict):
        dimensions = {}

    design_summary = (
        design_context.get("designSummary", "")
        if isinstance(design_context, dict)
        else str(design_context)
    )
    structure_description = str(
        blueprint.get("description")
        or blueprint.get("summary")
        or blueprint.get("designSummary")
        or design_summary
        or specification.get("instructions")
        or f"{specification.get('style', 'Custom')} {specification.get('type', 'Minecraft structure')}."
    )

    global_constraints = []
    if isinstance(design_context, dict):
        for key in ("constraints", "confirmedRequirements"):
            values = design_context.get(key, [])
            if isinstance(values, list):
                global_constraints.extend(str(value) for value in values if value)
    known_dimensions = {
        key: dimensions.get(key)
        for key in ("width", "height", "length")
        if isinstance(dimensions.get(key), int) and not isinstance(dimensions.get(key), bool) and dimensions.get(key) > 0
    }
    if known_dimensions:
        global_constraints.append(
            "Overall structure dimensions in blocks: "
            + ", ".join(f"{key}={value}" for key, value in known_dimensions.items())
            + ". Treat unspecified dimensions as unknown."
        )
    if specification.get("instructions"):
        global_constraints.append(str(specification["instructions"]))
    if specification.get("materials"):
        global_constraints.append(
            "Preferred materials: " + ", ".join(map(str, specification["materials"]))
        )

    geometry_service_url = os.getenv("GEOMETRY_SERVICE_URL", "http://localhost:8002").rstrip("/")
    geometry_request = {
        "project_id": project_id,
        "structure_name": specification.get("name") or specification.get("type"),
        "structure_description": structure_description,
        "design_context": {
            "designContext": design_context,
            "blueprint": blueprint,
        },
        "specification": specification,
        "components": components,
        "global_constraints": global_constraints,
        "materials": specification.get("materials", []) if isinstance(specification.get("materials"), list) else [],
    }

    try:
        async with httpx.AsyncClient(timeout=210.0) as client:
            response = await client.post(
                f"{geometry_service_url}/ms2/plan",
                json=geometry_request,
                headers={"x-internal-service-key": os.getenv("INTERNAL_SERVICE_KEY", "")},
            )
            response.raise_for_status()
            result = response.json()
    except httpx.HTTPStatusError as error:
        logger.exception("Geometry service rejected the approved blueprint.")
        raise HTTPException(
            status_code=502,
            detail=f"Geometry service returned HTTP {error.response.status_code}."
        ) from error
    except httpx.RequestError as error:
        logger.exception("Could not reach geometry service.")
        raise HTTPException(
            status_code=502,
            detail="Could not reach the Geometry Microservice. Check GEOMETRY_SERVICE_URL."
        ) from error

    if not isinstance(result, dict) or not isinstance(result.get("plan"), dict):
        raise HTTPException(status_code=502, detail="Geometry service returned an invalid spatial plan.")

    job_id = request.get("jobId")
    if not isinstance(job_id, str) or not job_id.strip():
        raise HTTPException(status_code=400, detail="A generation job ID is required.")

    generator_url = os.getenv("PYTHON_GENERATOR_URL", "http://localhost:8003").rstrip("/")
    raw_materials = specification.get("materials") or []
    default_material = "minecraft:stone"
    if raw_materials and isinstance(raw_materials[0], str):
        material = raw_materials[0].strip().lower().replace(" ", "_")
        if material:
            default_material = material if ":" in material else f"minecraft:{material}"

    generation_request = {
        "project_id": project_id,
        "job_id": job_id,
        "structure_name": str(specification.get("name") or specification.get("type") or "Minecraft structure"),
        "structure_description": structure_description,
        "plan": result["plan"],
        "generation_settings": {
            "dimensions": dimensions,
            "complexity": specification.get("complexity", "Medium"),
            "output_format": "schem",
        },
        "materials": {},
        "default_material": default_material,
    }

    try:
        async with httpx.AsyncClient(timeout=480.0) as client:
            generated = await client.post(
                f"{generator_url}/ms3/generate",
                json=generation_request,
                headers={"x-internal-service-key": os.getenv("INTERNAL_SERVICE_KEY", "")},
            )
            generated.raise_for_status()
            artifact_result = generated.json()
    except httpx.HTTPStatusError as error:
        logger.exception("Python Generator rejected spatial plan.")
        raise HTTPException(status_code=502, detail=f"Python Generator returned HTTP {error.response.status_code}.") from error
    except httpx.RequestError as error:
        logger.exception("Could not reach Python Generator.")
        raise HTTPException(status_code=502, detail="Could not reach the Python Generator Service. Check PYTHON_GENERATOR_URL.") from error

    artifact = artifact_result.get("artifact") if isinstance(artifact_result, dict) else None
    if not isinstance(artifact_result, dict) or artifact_result.get("success") is not True or artifact_result.get("generation_status") != "completed":
        raise HTTPException(status_code=502, detail="Python Generator did not report a completed generation.")
    if not isinstance(artifact, dict) or not artifact.get("secureUrl") or not artifact.get("publicId"):
        raise HTTPException(status_code=502, detail="Python Generator returned an invalid Cloudinary artifact reference.")

    return {
        "success": True,
        "projectId": project_id,
        "result": {
            **result,
            "artifact": artifact,
            "generation": {
                "success": True,
                "job_id": job_id,
            },
        },
    }
