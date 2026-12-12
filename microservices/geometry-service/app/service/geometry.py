import logging
from fastapi import APIRouter, HTTPException
from app.models.schemas import SpatialPlanRequest, SpatialPlanResponse
from app.chains.spatial_chain import run_spatial_planning

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/ms2", tags=["Geometry Planning"])

@router.post("/plan", response_model=SpatialPlanResponse)
async def plan_structure(request: SpatialPlanRequest):
    """Plan component positions, retrieve primitives, and run planner/evaluator loop."""
    try:
        return await run_spatial_planning(request)
    except Exception as error:
        logger.exception("Spatial planning failed")
        raise HTTPException(
            status_code=502,
            detail="Geometry planning failed during primitive retrieval or LLM planning.",
        ) from error
