from fastapi import FastAPI, HTTPException, Body
import httpx
from fastapi.responses import JSONResponse
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage
from app.prompts.systemprompt import SYSTEM_PROMPT
from dotenv import load_dotenv
import os
from app.chains.chain import chain

load_dotenv()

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


# Rebuild request-scoped conversation context, invoke the LLM,
# and ask Express to persist the assistant message.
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
            messages = response.json().get("messages")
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

        # The current user message must already exist in this project's history.
        # It is passed separately as query, so it must not also enter the context.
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

        # Only include messages before this user message. This prevents a
        # concurrent, later message from leaking into an earlier request's context.
        for message in messages[:current_message_index]:
            if message.get("role") == "user":
                context.append(HumanMessage(content=message["content"]))
            elif message.get("role") == "assistant":
                context.append(AIMessage(content=message["content"]))

        try:
            result = await chain.ainvoke({
                "context": context,
                "query": user_message.strip()
            })
        except Exception as error:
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

        # Express owns persistence and assigns the assistant role itself.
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
        "llmResponse": result
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8001,
        reload=True,
    )
