from datetime import datetime, timedelta
from collections import Counter
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.database import get_db
from app.models.models import Incident, AIAnalysis
from app.services.auth_service import get_current_active_user
from app.models.models import User

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/overview")
def overview(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    """High-level stats for dashboard KPIs."""
    total = db.query(Incident).count()
    critical = db.query(Incident).filter(Incident.severity == "critical").count()
    high = db.query(Incident).filter(Incident.severity == "high").count()
    resolved = db.query(Incident).filter(Incident.status == "resolved").count()
    analyzed = db.query(AIAnalysis).count()
    open_c = db.query(Incident).filter(Incident.status == "open").count()

    # Last 24h
    since = datetime.utcnow() - timedelta(hours=24)
    recent_24h = db.query(Incident).filter(Incident.timestamp >= since).count()

    return {
        "total": total,
        "critical": critical,
        "high": high,
        "resolved": resolved,
        "analyzed": analyzed,
        "open": open_c,
        "recent_24h": recent_24h,
    }


@router.get("/trends")
def trends(days: int = 7, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    """Daily incident counts for the last N days."""
    result = []
    for i in range(days - 1, -1, -1):
        day_start = datetime.utcnow().replace(hour=0, minute=0, second=0) - timedelta(days=i)
        day_end = day_start + timedelta(days=1)
        count = db.query(Incident).filter(
            Incident.timestamp >= day_start, Incident.timestamp < day_end
        ).count()
        result.append({"date": day_start.strftime("%b %d"), "incidents": count})
    return result


@router.get("/severity-distribution")
def severity_dist(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    """Count incidents by severity for pie chart."""
    rows = db.query(Incident.severity, func.count(Incident.id)).group_by(Incident.severity).all()
    return [{"severity": r[0] or "unknown", "count": r[1]} for r in rows]


@router.get("/error-types")
def error_types(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    """Most common error types."""
    rows = db.query(Incident.error_type, func.count(Incident.id)).group_by(Incident.error_type).order_by(
        func.count(Incident.id).desc()
    ).limit(8).all()
    return [{"type": r[0] or "unknown", "count": r[1]} for r in rows]


@router.get("/top-pages")
def top_pages(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    """Pages with the most incidents."""
    rows = db.query(Incident.url, func.count(Incident.id)).group_by(Incident.url).order_by(
        func.count(Incident.id).desc()
    ).limit(8).all()
    return [{"url": r[0] or "unknown", "count": r[1]} for r in rows]


@router.get("/recent-incidents")
def recent_incidents(limit: int = 5, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    incidents = db.query(Incident).order_by(Incident.timestamp.desc()).limit(limit).all()
    return [
        {
            "id": i.id,
            "title": i.title,
            "severity": i.severity,
            "status": i.status,
            "error_type": i.error_type,
            "url": i.url,
            "timestamp": i.timestamp.isoformat(),
        }
        for i in incidents
    ]


@router.get("/ai-stats")
def ai_stats(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    """AI analysis performance stats."""
    analyses = db.query(AIAnalysis).all()
    if not analyses:
        return {"total_analyses": 0, "avg_confidence": 0, "severity_breakdown": {}}

    confidences = [a.confidence_score for a in analyses if a.confidence_score]
    avg_conf = sum(confidences) / len(confidences) if confidences else 0

    severity_breakdown = Counter([a.severity for a in analyses if a.severity])

    return {
        "total_analyses": len(analyses),
        "avg_confidence": round(avg_conf, 3),
        "severity_breakdown": dict(severity_breakdown),
    }
