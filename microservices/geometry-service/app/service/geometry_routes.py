import logging

from fastapi import APIRouter, HTTPException
from app.models.schemas import SpatialPlanRequest, SpatialPlanResponse
from app.chains.spatial_planning_chain import run_spatial_planning

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/ms2", tags=["Geometry planning"])


@router.post("/plan", response_model=SpatialPlanResponse)
@router.post("/spatial-plan", response_model=SpatialPlanResponse, include_in_schema=False)
async def create_spatial_plan(request: SpatialPlanRequest):
    """Plan and evaluate component placement, then map approved components to Nucleation primitives.

    Primitive retrieval and mapping happen only after spatial approval. Called internally
    by the Chat Service after component decomposition.
    """
    try:
        return await run_spatial_planning(request)
    except FileNotFoundError as error:
        logger.exception("Geometry primitive knowledge base is unavailable")
        raise HTTPException(status_code=500, detail="Geometry primitive knowledge base is unavailable.") from error
    except Exception as error:
        # Pydantic ValidationError and LangChain OutputParserException are ValueErrors;
        # they indicate an upstream model/schema failure, not a missing knowledge base.
        logger.exception("Spatial planning failed")
        raise HTTPException(
            status_code=502,
            detail=f"Spatial planning failed: {type(error).__name__}: {error}",
        ) from error
