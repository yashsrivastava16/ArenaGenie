from fastapi import APIRouter
from pydantic import BaseModel
from fastapi.responses import StreamingResponse
from ..agents.chat_agent import get_chat_graph

router = APIRouter()

class ChatRequest(BaseModel):
    message: str

@router.post("/stream", response_class=StreamingResponse)
async def chat_stream(request: ChatRequest):
    """Stream chat responses using Server‑Sent Events (SSE)."""
    chat_graph = await get_chat_graph()
    async def event_generator():
        async for chunk in chat_graph.astream({"input": request.message}):
            yield f"data: {chunk}\n\n"
    return StreamingResponse(event_generator(), media_type="text/event-stream")
