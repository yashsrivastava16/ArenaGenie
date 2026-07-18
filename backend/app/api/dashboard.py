from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from ..services.insights import generate_insights

router = APIRouter()

class InsightResponse(BaseModel):
    insight: str

@router.get("/insights", response_model=InsightResponse)
async def get_insights():
    """Return AI‑generated operational insights for organizers."""
    try:
        insight = await generate_insights()
        return InsightResponse(insight=insight)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
