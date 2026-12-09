from fastapi import FastAPI
from fastapi.responses import JSONResponse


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


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8001,
        reload=True,
    )
