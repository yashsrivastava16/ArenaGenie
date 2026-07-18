from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from ..services.translation import translate_text

router = APIRouter()

class TranslateRequest(BaseModel):
    text: str
    target_language: str  # e.g., "es" for Spanish

class TranslateResponse(BaseModel):
    translated_text: str

@router.post("/translate", response_model=TranslateResponse)
async def translate(req: TranslateRequest):
    try:
        translated = await translate_text(req.text, req.target_language)
        return TranslateResponse(translated_text=translated)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
