from fastapi import WebSocket
from typing import List
import asyncio
import json

class ConnectionManager:
    """Manages active WebSocket connections for broadcasting real-time updates."""
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def send_personal_message(self, message: str, websocket: WebSocket):
        await websocket.send_text(message)

    async def broadcast(self, message: str):
        # Create a copy of list to avoid issues with connection lists changing during iteration
        connections = list(self.active_connections)
        for connection in connections:
            try:
                await connection.send_text(message)
            except Exception:
                # Connection might be closed, we'll clean up on disconnect exception or client cleanup
                if connection in self.active_connections:
                    self.active_connections.remove(connection)

manager = ConnectionManager()

async def start_crowd_broadcast_loop():
    """Background task to broadcast crowd heatmap data to all clients once every 5 seconds."""
    from .insights import fetch_crowd_data
    while True:
        try:
            if manager.active_connections:
                crowd = await fetch_crowd_data()
                await manager.broadcast(json.dumps(crowd))
        except Exception:
            pass
        await asyncio.sleep(5)
