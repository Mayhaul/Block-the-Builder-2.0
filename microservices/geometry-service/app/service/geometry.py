import logging
import os
from fastapi import APIRouter, Header, HTTPException
from app.models.schemas import SpatialPlanRequest, SpatialPlanResponse
from app.chains.spatial_chain import run_spatial_planning

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/ms2", tags=["Geometry Planning"])

@router.post("/plan", response_model=SpatialPlanResponse)
async def plan_structure(
    request: SpatialPlanRequest,
    x_internal_service_key: str | None = Header(default=None),
):
    """Called by Chat Service to spatially arrange components and select primitives."""
    expected_key = os.getenv("INTERNAL_SERVICE_KEY")
    if expected_key and x_internal_service_key != expected_key:
        raise HTTPException(status_code=401, detail="Invalid internal service credentials.")
    try:
        return await run_spatial_planning(request)
    except Exception as error:
        logger.exception("Spatial planning failed")
        raise HTTPException(
            status_code=502,
            detail="Geometry planning failed during primitive retrieval or LLM planning.",
        ) from error
