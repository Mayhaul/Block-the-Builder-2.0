import logging
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from app.service.geometry_routes import router as geometry_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="BTB Geometry Service",
    description="Spatial planning and Nucleation primitive retrieval for Block the Builder 2.0.",
    version="0.1.0",
)
app.include_router(geometry_router)


@app.get("/", tags=["Root"])
async def root():
    return {"service": "BTB Geometry Service", "status": "running", "version": app.version}


@app.get("/health", tags=["Health"])
async def health_check():
    return JSONResponse(
        status_code=200,
        content={"success": True, "service": "geometry-service", "status": "healthy"},
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8002, reload=True)
