from fastapi import APIRouter, Query, HTTPException
from ..services.stadium_graph import calculate_stadium_route

router = APIRouter()

@router.get("/route")
async def get_navigation_route(
    start: str = Query(..., description="Starting location/node ID"),
    end: str = Query(..., description="Destination location/node ID"),
    accessible: bool = Query(False, description="Whether accessible routes (elevators/ramps) are required")
):
    """Calculate the best route between two points inside the stadium."""
    try:
        route_info = await calculate_stadium_route(start, end, accessible_only=accessible)
        return route_info
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=404, detail=str(e))
