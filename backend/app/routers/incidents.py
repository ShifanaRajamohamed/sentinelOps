from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel
from app.db.database import get_db
from app.models.models import Incident, AIAnalysis
from app.services.auth_service import get_current_active_user
from app.services.rag_service import search_similar_incidents, analyze_incident, add_to_knowledge_base
from app.models.models import User

router = APIRouter(prefix="/api/incidents", tags=["incidents"])


# ── Schemas ───────────────────────────────────────────────────────────────────

class IncidentCreate(BaseModel):
    title: Optional[str] = None
    error_message: str
    stack_trace: Optional[str] = None
    error_type: Optional[str] = "console_error"
    url: Optional[str] = None
    page_title: Optional[str] = None
    browser_info: Optional[dict] = None
    http_status: Optional[int] = None
    http_method: Optional[str] = None
    network_url: Optional[str] = None
    timestamp: Optional[str] = None


class IncidentUpdate(BaseModel):
    status: Optional[str] = None
    severity: Optional[str] = None
    resolution_notes: Optional[str] = None


class AIAnalysisResponse(BaseModel):
    id: int
    summary: Optional[str]
    root_cause: Optional[str]
    severity: Optional[str]
    business_impact: Optional[str]
    recommended_fix: Optional[str]
    confidence_score: Optional[float]
    similar_incidents: Optional[list]
    model_used: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class IncidentResponse(BaseModel):
    id: int
    title: str
    error_message: str
    stack_trace: Optional[str]
    error_type: Optional[str]
    severity: str
    status: str
    url: Optional[str]
    page_title: Optional[str]
    browser_info: Optional[dict]
    http_status: Optional[int]
    http_method: Optional[str]
    network_url: Optional[str]
    timestamp: datetime
    resolved_at: Optional[datetime]
    ai_analysis: Optional[AIAnalysisResponse]

    class Config:
        from_attributes = True


# ── Background AI Analysis ────────────────────────────────────────────────────

async def run_ai_analysis(incident_id: int, db: Session):
    """Background task: run RAG analysis and store results."""
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        return

    # Update status to analyzing
    incident.status = "analyzing"
    db.commit()

    try:
        # 1. Search similar incidents
        similar = search_similar_incidents(incident.error_message, k=3)

        # 2. Run AI analysis
        result = await analyze_incident(
            error_message=incident.error_message,
            error_type=incident.error_type or "",
            stack_trace=incident.stack_trace or "",
            url=incident.url or "",
            browser_info=incident.browser_info or {},
            http_status=incident.http_status,
            timestamp=incident.timestamp.isoformat(),
            similar_incidents=similar,
        )

        # 3. Store analysis
        analysis = AIAnalysis(
            incident_id=incident_id,
            summary=result.get("summary"),
            root_cause=result.get("root_cause"),
            severity=result.get("severity", "medium"),
            business_impact=result.get("business_impact"),
            recommended_fix=result.get("recommended_fix"),
            confidence_score=result.get("confidence_score"),
            similar_incidents=similar,
            model_used=result.get("model_used"),
        )
        db.add(analysis)

        # 4. Update incident severity from AI
        if result.get("severity"):
            incident.severity = result["severity"]
        incident.status = "open"
        db.commit()

    except Exception as e:
        incident.status = "open"
        db.commit()


# ── Routes ────────────────────────────────────────────────────────────────────

@router.post("", response_model=IncidentResponse, status_code=201)
async def create_incident(
    payload: IncidentCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """Receive incident from Chrome Extension (no auth required for extension)."""
    title = payload.title or payload.error_message[:120]
    incident = Incident(
        title=title,
        error_message=payload.error_message,
        stack_trace=payload.stack_trace,
        error_type=payload.error_type,
        url=payload.url,
        page_title=payload.page_title,
        browser_info=payload.browser_info,
        http_status=payload.http_status,
        http_method=payload.http_method,
        network_url=payload.network_url,
        timestamp=datetime.fromisoformat(payload.timestamp) if payload.timestamp else datetime.utcnow(),
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)

    # Trigger AI analysis in background
    background_tasks.add_task(run_ai_analysis, incident.id, db)
    return incident


@router.get("", response_model=list[IncidentResponse])
def list_incidents(
    skip: int = 0,
    limit: int = 50,
    status: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    error_type: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = db.query(Incident)
    if status:
        q = q.filter(Incident.status == status)
    if severity:
        q = q.filter(Incident.severity == severity)
    if error_type:
        q = q.filter(Incident.error_type == error_type)
    return q.order_by(Incident.timestamp.desc()).offset(skip).limit(limit).all()


@router.get("/stats")
def get_stats(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    total = db.query(Incident).count()
    critical = db.query(Incident).filter(Incident.severity == "critical").count()
    high = db.query(Incident).filter(Incident.severity == "high").count()
    resolved = db.query(Incident).filter(Incident.status == "resolved").count()
    analyzed = db.query(AIAnalysis).count()
    open_count = db.query(Incident).filter(Incident.status == "open").count()
    return {
        "total": total,
        "critical": critical,
        "high": high,
        "resolved": resolved,
        "analyzed": analyzed,
        "open": open_count,
    }


@router.get("/{incident_id}", response_model=IncidentResponse)
def get_incident(
    incident_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    return incident


@router.patch("/{incident_id}", response_model=IncidentResponse)
def update_incident(
    incident_id: int,
    payload: IncidentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    if payload.status:
        incident.status = payload.status
        if payload.status == "resolved":
            incident.resolved_at = datetime.utcnow()
            # Add to knowledge base if AI analysis exists
            if incident.ai_analysis and incident.ai_analysis.recommended_fix:
                add_to_knowledge_base(
                    incident.id,
                    incident.error_message,
                    incident.ai_analysis.recommended_fix,
                    incident.error_type or "",
                )
    if payload.severity:
        incident.severity = payload.severity

    db.commit()
    db.refresh(incident)
    return incident


@router.post("/{incident_id}/reanalyze")
async def reanalyze_incident(
    incident_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    # Remove old analysis
    old = db.query(AIAnalysis).filter(AIAnalysis.incident_id == incident_id).first()
    if old:
        db.delete(old)
        db.commit()

    background_tasks.add_task(run_ai_analysis, incident_id, db)
    return {"message": "Re-analysis triggered"}


@router.delete("/{incident_id}", status_code=204)
def delete_incident(
    incident_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    db.delete(incident)
    db.commit()
