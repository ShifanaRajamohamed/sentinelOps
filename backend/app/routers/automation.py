import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.services.auth_service import get_current_active_user
from app.config import get_settings
from app.models.models import User

router = APIRouter(prefix="/api/automation", tags=["automation"])
settings = get_settings()


class AutomationPayload(BaseModel):
    incident_id: int
    incident_title: str
    error_message: str
    severity: str
    url: str = ""
    summary: str = ""
    root_cause: str = ""
    recommended_fix: str = ""
    custom_webhook_url: str = ""


async def _trigger_webhook(url: str, payload: dict) -> dict:
    """Fire a webhook and return the response."""
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            resp = await client.post(url, json=payload)
            return {"success": True, "status_code": resp.status_code, "response": resp.text[:500]}
        except httpx.ConnectError:
            return {"success": False, "error": f"Could not connect to {url}. Ensure n8n is running."}
        except Exception as e:
            return {"success": False, "error": str(e)}


@router.post("/jira")
async def create_jira_ticket(
    payload: AutomationPayload,
    current_user: User = Depends(get_current_active_user),
):
    """Trigger n8n webhook to create a Jira ticket."""
    result = await _trigger_webhook(settings.N8N_JIRA_WEBHOOK, {
        "action": "create_jira_ticket",
        "incident_id": payload.incident_id,
        "title": f"[SentinelOps] {payload.incident_title}",
        "description": (
            f"**Severity**: {payload.severity}\n"
            f"**Error**: {payload.error_message}\n"
            f"**URL**: {payload.url}\n\n"
            f"**Summary**: {payload.summary}\n\n"
            f"**Root Cause**: {payload.root_cause}\n\n"
            f"**Recommended Fix**: {payload.recommended_fix}"
        ),
        "severity": payload.severity,
        "reporter": current_user.email,
    })
    if not result["success"]:
        raise HTTPException(status_code=502, detail=result.get("error", "Webhook failed"))
    return result


@router.post("/slack")
async def send_slack_notification(
    payload: AutomationPayload,
    current_user: User = Depends(get_current_active_user),
):
    """Trigger n8n webhook to send Slack notification."""
    result = await _trigger_webhook(settings.N8N_SLACK_WEBHOOK, {
        "action": "slack_notification",
        "incident_id": payload.incident_id,
        "title": payload.incident_title,
        "severity": payload.severity,
        "error": payload.error_message,
        "url": payload.url,
        "summary": payload.summary,
        "reporter": current_user.username,
    })
    if not result["success"]:
        raise HTTPException(status_code=502, detail=result.get("error", "Webhook failed"))
    return result


@router.post("/report")
async def generate_report(
    payload: AutomationPayload,
    current_user: User = Depends(get_current_active_user),
):
    """Trigger n8n to generate and email an incident report."""
    result = await _trigger_webhook(settings.N8N_REPORT_WEBHOOK, {
        "action": "generate_report",
        "incident_id": payload.incident_id,
        "title": payload.incident_title,
        "severity": payload.severity,
        "summary": payload.summary,
        "root_cause": payload.root_cause,
        "recommended_fix": payload.recommended_fix,
        "error_message": payload.error_message,
        "url": payload.url,
        "requested_by": current_user.email,
    })
    if not result["success"]:
        raise HTTPException(status_code=502, detail=result.get("error", "Webhook failed"))
    return result


@router.post("/webhook")
async def trigger_custom_webhook(
    payload: AutomationPayload,
    current_user: User = Depends(get_current_active_user),
):
    """Fire a custom webhook URL."""
    if not payload.custom_webhook_url:
        raise HTTPException(status_code=400, detail="custom_webhook_url is required")
    result = await _trigger_webhook(payload.custom_webhook_url, {
        "incident_id": payload.incident_id,
        "title": payload.incident_title,
        "severity": payload.severity,
        "error_message": payload.error_message,
        "summary": payload.summary,
        "url": payload.url,
    })
    if not result["success"]:
        raise HTTPException(status_code=502, detail=result.get("error", "Webhook failed"))
    return result
