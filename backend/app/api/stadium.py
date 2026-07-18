from fastapi import APIRouter

router = APIRouter()

@router.get("/info")
async def get_stadium_info():
    """Return static and dynamic information about the stadium."""
    return {
        "stadium_name": "MetLife Stadium",
        "location": "East Rutherford, NJ",
        "capacity": 82500,
        "gates": [
            {"id": "A", "name": "Gate A", "status": "open"},
            {"id": "B", "name": "Gate B", "status": "open"},
            {"id": "C", "name": "Gate C", "status": "open"},
            {"id": "D", "name": "Gate D", "status": "open"}
        ]
    }
