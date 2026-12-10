from fastapi import FastAPI, HTTPException, Body
import logging
import httpx
import json
from fastapi.responses import JSONResponse
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage
from app.prompts.systemprompt import SYSTEM_PROMPT
from dotenv import load_dotenv
import os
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
async def chat(projectId: str, request: dict = Body(...)):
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

    context = [SystemMessage(content=SYSTEM_PROMPT)]

    async with httpx.AsyncClient(timeout=85.0) as client:
        try:
            response = await client.get(
                f"{express_messages_endpoint.rstrip('/')}/{projectId}"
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
                    }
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
                }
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
