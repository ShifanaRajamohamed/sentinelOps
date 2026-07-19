from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from app.db.database import get_db
from app.models.models import Incident, AIAnalysis, ChatMessage
from app.services.auth_service import get_current_active_user
from app.services.rag_service import chat_with_assistant, search_similar_incidents
from app.models.models import User

router = APIRouter(prefix="/api/ai", tags=["ai"])


# ── Schemas ───────────────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    question: str


class ChatResponse(BaseModel):
    answer: str
    role: str = "assistant"


class SimilarSearchRequest(BaseModel):
    error_message: str
    k: int = 3


# ── Routes ────────────────────────────────────────────────────────────────────

@router.get("/analysis/{incident_id}")
def get_analysis(
    incident_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    analysis = db.query(AIAnalysis).filter(AIAnalysis.incident_id == incident_id).first()
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not yet available")
    return {
        "id": analysis.id,
        "incident_id": incident_id,
        "summary": analysis.summary,
        "root_cause": analysis.root_cause,
        "severity": analysis.severity,
        "business_impact": analysis.business_impact,
        "recommended_fix": analysis.recommended_fix,
        "confidence_score": analysis.confidence_score,
        "similar_incidents": analysis.similar_incidents,
        "model_used": analysis.model_used,
        "created_at": analysis.created_at.isoformat(),
    }


@router.post("/chat/{incident_id}", response_model=ChatResponse)
async def chat(
    incident_id: int,
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    # Build context
    analysis = db.query(AIAnalysis).filter(AIAnalysis.incident_id == incident_id).first()
    incident_context = {
        "error_message": incident.error_message,
        "error_type": incident.error_type,
        "url": incident.url,
        "ai_analysis": {
            "summary": analysis.summary if analysis else None,
            "root_cause": analysis.root_cause if analysis else None,
            "recommended_fix": analysis.recommended_fix if analysis else None,
        } if analysis else {},
    }

    # Get recent chat history
    history = db.query(ChatMessage).filter(
        ChatMessage.incident_id == incident_id
    ).order_by(ChatMessage.created_at.desc()).limit(6).all()
    chat_history = [{"role": m.role, "content": m.content} for m in reversed(history)]

    # Save user message
    user_msg = ChatMessage(incident_id=incident_id, role="user", content=payload.question)
    db.add(user_msg)
    db.commit()

    # Get AI answer
    answer = await chat_with_assistant(payload.question, incident_context, chat_history)

    # Save assistant message
    assistant_msg = ChatMessage(incident_id=incident_id, role="assistant", content=answer)
    db.add(assistant_msg)
    db.commit()

    return ChatResponse(answer=answer)


@router.get("/chat/{incident_id}/history")
def get_chat_history(
    incident_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    messages = db.query(ChatMessage).filter(
        ChatMessage.incident_id == incident_id
    ).order_by(ChatMessage.created_at.asc()).all()
    return [
        {"role": m.role, "content": m.content, "created_at": m.created_at.isoformat()}
        for m in messages
    ]


@router.post("/similar")
def find_similar(
    payload: SimilarSearchRequest,
    current_user: User = Depends(get_current_active_user),
):
    similar = search_similar_incidents(payload.error_message, k=payload.k)
    return {"results": similar}
