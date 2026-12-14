import logging
import hmac
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import JSONResponse

from app.chains.geometry_chain import generate_spatial_plan
from app.models.schemas import GeometryPlanRequest, GeometryPlanResponse
from app.vectorstore.store import ingest_nucleation_tools


logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    count = ingest_nucleation_tools()
    logger.info("Nucleation vector store ready | chunks=%s", count)
    yield


app = FastAPI(
    title="BTB Geometry Service",
    description="Retrieval-grounded spatial planning using Nucleation primitives.",
    version="0.1.0",
    lifespan=lifespan,
)


@app.get("/")
async def root():
    return {
        "service": "geometry-service",
        "status": "running",
        "version": app.version,
    }


@app.get("/health")
async def health_check():
    return JSONResponse(
        status_code=200,
        content={"success": True, "service": "geometry-service", "status": "healthy"},
    )


@app.post("/ms2/plan", response_model=GeometryPlanResponse)
async def create_spatial_plan(request: GeometryPlanRequest, x_internal_service_key: str | None = Header(default=None)):
    expected_key = os.getenv("INTERNAL_SERVICE_KEY", "")
    if not expected_key or not x_internal_service_key or not hmac.compare_digest(expected_key, x_internal_service_key):
        raise HTTPException(status_code=401, detail="Unauthorized internal service request.")
    try:
        plan = await generate_spatial_plan(request)
        return GeometryPlanResponse(
            project_id=request.project_id,
            plan=plan,
        )
    except Exception as error:
        logger.exception("Spatial planning failed | project_id=%s", request.project_id)
        raise HTTPException(
            status_code=502,
            detail="The geometry model failed to produce a valid spatial plan.",
        ) from error


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8002, reload=True)
