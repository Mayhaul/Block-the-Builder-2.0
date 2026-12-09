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

    context = [SystemMessage(content=SYSTEM_PROMPT)]

    express_messages_endpoint = os.getenv("EXPRESS_MESSAGES_API_ENDPOINT")
    express_save_message_endpoint = os.getenv("EXPRESS_SAVE_MESSAGE_ENDPOINT")
    internal_api_key = os.getenv("INTERNAL_SERVICE_API_KEY")

    if not express_messages_endpoint or not express_save_message_endpoint or not internal_api_key:
        raise HTTPException(status_code=500, detail="Chat service environment is not configured.")

    headers = {"x-internal-api-key": internal_api_key}

    async with httpx.AsyncClient(timeout=60.0) as client:
        # Express has already persisted the current user message. Exclude that
        # exact message from context because it is passed separately as query.
        response = await client.get(
            f"{express_messages_endpoint.rstrip('/')}/{projectId}",
            headers=headers
        )
        response.raise_for_status()
        messages = response.json()

        for message in messages["messages"]:
            if user_message_id and str(message.get("_id")) == str(user_message_id):
                continue

            if message["role"] == "user":
                context.append(HumanMessage(content=message["content"]))
            elif message["role"] == "assistant":
                context.append(AIMessage(content=message["content"]))

        result = await chain.ainvoke({
            "context": context,
            "query": user_message.strip()
        })

        if not isinstance(result, dict) or not isinstance(result.get("content"), str) or not result["content"].strip():
            raise HTTPException(status_code=502, detail="The LLM returned an invalid response.")

        # Send only the field required by the Message model to Express.
        save_response = await client.post(
            express_save_message_endpoint,
            json={
                "projectId": projectId,
                "content": result["content"].strip()
            },
            headers=headers
        )
        save_response.raise_for_status()
        saved_message = save_response.json()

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
