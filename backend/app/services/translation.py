import google.generativeai as genai
from ..settings import settings
import asyncio

async def translate_text(text: str, target_language: str) -> str:
    """Translate *text* into *target_language* using Gemini.
    The function runs the synchronous Gemini call in an executor to avoid blocking the event loop.
    """
    prompt = f"Translate the following text to {target_language} (language code). Preserve meaning and style.\n\n{text}"
    # Run blocking call in thread pool
    loop = asyncio.get_event_loop()
    response = await loop.run_in_executor(None, lambda: genai.GenerativeModel(settings.LLM_MODEL).generate_content(prompt))
    return response.text.strip()
