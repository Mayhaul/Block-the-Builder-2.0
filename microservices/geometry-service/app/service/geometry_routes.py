import logging
import os

from fastapi import APIRouter, Header, HTTPException
from app.models.schemas import SpatialPlanRequest, SpatialPlanResponse
from app.chains.spatial_planning_chain import run_spatial_planning

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/ms2", tags=["Geometry planning"])


@router.post("/plan", response_model=SpatialPlanResponse)
@router.post("/spatial-plan", response_model=SpatialPlanResponse, include_in_schema=False)
async def create_spatial_plan(
    request: SpatialPlanRequest,
    x_internal_service_key: str | None = Header(default=None),
):
    """Plan relative component placement and select grounded Nucleation primitives.

    Called internally by the Chat Service after component decomposition.
    Configure INTERNAL_SERVICE_KEY on both services to enable shared-key auth.
    """
    expected_key = os.getenv("INTERNAL_SERVICE_KEY")
    if expected_key and x_internal_service_key != expected_key:
        raise HTTPException(status_code=401, detail="Invalid internal service credentials.")

    try:
        return await run_spatial_planning(request)
    except (ValueError, FileNotFoundError) as error:
        logger.exception("Geometry planning knowledge-base failure")
        raise HTTPException(status_code=500, detail="Geometry knowledge base is unavailable.") from error
    except Exception as error:
        logger.exception("Spatial planning failed")
        raise HTTPException(status_code=502, detail="Spatial planning could not be completed.") from error
