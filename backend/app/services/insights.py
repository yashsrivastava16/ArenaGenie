import os
import json
import asyncio
from typing import List, Dict
import redis.asyncio as redis
from ..settings import settings
import google.generativeai as genai

async def fetch_crowd_data() -> List[Dict]:
    """Fetch current crowd density data from Redis.
    Expected Redis keys: `crowd:{node_id}` with integer count.
    Returns a list of dicts: [{"node_id": str, "count": int}, ...]
    """
    try:
        r = redis.from_url(settings.REDIS_URL)
        # Timeout the connection check quickly
        keys = await r.keys("crowd:*")
        data = []
        for key in keys:
            count = await r.get(key)
            try:
                count_int = int(count)
            except (TypeError, ValueError):
                count_int = 0
            node_id = key.decode("utf-8").split(":", 1)[1] if isinstance(key, bytes) else key.split(":", 1)[1]
            data.append({"node_id": node_id, "count": count_int})
        await r.close()
        
        if not data:
            return get_simulated_crowd_data()
        return data
    except Exception:
        # Fallback to simulated data if Redis is down or unavailable
        return get_simulated_crowd_data()

def get_simulated_crowd_data() -> List[Dict]:
    return [
        {"node_id": "gate_a", "count": 12400},
        {"node_id": "gate_b", "count": 4200},
        {"node_id": "gate_c", "count": 2100},
        {"node_id": "gate_d", "count": 8600},
        {"node_id": "restroom_section_102", "count": 120},
        {"node_id": "restroom_section_210", "count": 15},
        {"node_id": "food_concourse_east", "count": 350},
        {"node_id": "food_concourse_west", "count": 80},
        {"node_id": "section_100", "count": 450},
        {"node_id": "section_102", "count": 920},
        {"node_id": "section_204", "count": 180},
        {"node_id": "section_215", "count": 310}
    ]

async def generate_insights() -> str:
    """Generate operational insights using Gemini based on current crowd data.
    The prompt asks Gemini to summarize hotspots, suggest actions, and forecast.
    """
    crowd = await fetch_crowd_data()
    crowd_json = json.dumps(crowd, indent=2)
    prompt = (
        "You are an AI assistant for stadium organizers. Analyze the following crowd density data (node IDs with current attendee counts) and provide a concise operational insight summary."
        " Highlight any hotspots (nodes with counts > 80th percentile), suggest actions (e.g., open extra gates, deploy staff), and give a brief forecast for the next 15 minutes."
        f"\n\nCrowd Data:\n{crowd_json}\n\nInsight:"
    )
    model = genai.GenerativeModel(settings.LLM_MODEL)
    response = model.generate_content(prompt)
    return response.text.strip()
