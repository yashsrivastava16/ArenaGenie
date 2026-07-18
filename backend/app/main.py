from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import asyncio
import os
import google.generativeai as genai
from .settings import settings
from .services.websocket_manager import start_crowd_broadcast_loop
from .api import chat, translate, stadium, navigation, dashboard, heatmap

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Configure Gemini once globally
    if settings.GEMINI_API_KEY:
        genai.configure(api_key=settings.GEMINI_API_KEY)
    
    # Start the background task for broadcasting crowd data
    broadcast_task = asyncio.create_task(start_crowd_broadcast_loop())
    yield
    # Clean up the background task
    broadcast_task.cancel()
    try:
        await broadcast_task
    except asyncio.CancelledError:
        pass

app = FastAPI(title="ArenaGenie Backend", version="0.1.0", lifespan=lifespan)

# Secure CORS config
allowed_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
env_origins = os.getenv("ALLOWED_ORIGINS")
if env_origins:
    allowed_origins.extend([o.strip() for o in env_origins.split(",") if o.strip()])

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(chat.router, prefix="/chat", tags=["Chat"])
app.include_router(translate.router, prefix="/translate", tags=["Translate"])
app.include_router(stadium.router, prefix="/stadium", tags=["Stadium"])
app.include_router(navigation.router, prefix="/navigation", tags=["Navigation"])
app.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
app.include_router(heatmap.router, prefix="/heatmap", tags=["Heatmap"])

# Health check endpoint
@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok"}
