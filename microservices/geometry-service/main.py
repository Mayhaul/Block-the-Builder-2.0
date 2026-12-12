from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from app.service.geometry import router as geometry_router
from app.tools.primitive_vector_store import get_collection

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load the JSONL knowledge base and persist its vector index before serving.
    get_collection()
    yield

app = FastAPI(
    title="BTB Geometry Service",
    description="Spatial planning and Nucleation primitive retrieval for BTB 2.0.",
    version="0.1.0",
    lifespan=lifespan,
)
app.include_router(geometry_router)

@app.get("/", tags=["Root"])
async def root():
    return {"service": "BTB Geometry Service", "status": "running", "version": app.version}

@app.get("/health", tags=["Health"])
async def health_check():
    return JSONResponse(status_code=200, content={
        "success": True, "service": "geometry-service", "status": "healthy"
    })

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8002, reload=True)
