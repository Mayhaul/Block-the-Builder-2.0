from fastapi import FastAPI
import httpx
from fastapi.responses import JSONResponse
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage
from app.prompts.systemprompt import SYSTEM_PROMPT
from dotenv import load_dotenv
import os
from app.models.chatbot import model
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

# Manage context- Descision 7. and invoke the LLM with the memory
@app.post("/ms1/chat/{projectId}")
async def chat(projectId: str, userMessage: str):

    context = [SystemMessage(content=SYSTEM_PROMPT)]

    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{os.getenv('EXPRESS_MESSAGES_API_ENDPOINT')}/{projectId}"
        )
        response.raise_for_status()
        messages = response.json()

    for message in messages["messages"]:
        if message["role"] == "user":
            context.append(HumanMessage(content=message["content"]))

        elif message["role"] == "assistant":
            context.append(AIMessage(content=message["content"]))

    result = await chain.ainvoke({'context': context, 'query': userMessage})

    return JSONResponse(
        status_code=200,
        content={
            "projectId": projectId,
            "context": [msg.model_dump() for msg in context]
        }
    )



if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8001,
        reload=True,
    )
