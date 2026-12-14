from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from core.rate_limit import enforce_ai_limit
from database import get_db
from schemas import AIChatRequest, AICompareRequest, AIRecommendRequest
from services.ai_orchestrator import ai_orchestrator

router = APIRouter(prefix="/ai", tags=["AI & Intelligence"], dependencies=[Depends(enforce_ai_limit)])


@router.post("/chat")
def ai_chat(data: AIChatRequest):
    history = [m.model_dump() for m in data.history]
    return ai_orchestrator.chat(message=data.message, history=history, context=data.context)


@router.post("/recommend")
def ai_recommend(data: AIRecommendRequest, db: Session = Depends(get_db)):
    rooms = ai_orchestrator.recommend_rooms(budget_max=data.budget_max, guests=data.guests, db=db)
    return {"recommendations": rooms}


@router.post("/compare")
def ai_compare(data: AICompareRequest, db: Session = Depends(get_db)):
    return ai_orchestrator.compare_rooms(room_ids=data.room_ids, db=db)
