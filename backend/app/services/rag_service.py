import json
import logging
import os
from typing import Optional
from datetime import datetime

from app.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# ── Graceful AI package imports ───────────────────────────────────────────────
try:
    from langchain_openai import ChatOpenAI, OpenAIEmbeddings
    from langchain_chroma import Chroma
    from langchain_core.documents import Document
    from langchain_core.prompts import ChatPromptTemplate
    from langchain_core.output_parsers import StrOutputParser
    AI_AVAILABLE = True
    logger.info("LangChain AI packages loaded successfully")
except ImportError as e:
    logger.warning(f"AI packages not available: {e}. Running in mock mode.")
    AI_AVAILABLE = False

# ── Vector Store ──────────────────────────────────────────────────────────────

_vectorstore = None


def get_vectorstore():
    global _vectorstore
    if not AI_AVAILABLE or not settings.OPENAI_API_KEY:
        return None
    if _vectorstore is None:
        os.makedirs(settings.CHROMA_PERSIST_DIR, exist_ok=True)
        embeddings = OpenAIEmbeddings(
            openai_api_key=settings.OPENAI_API_KEY,
            model="text-embedding-3-small",
        )
        _vectorstore = Chroma(
            collection_name="sentinelops_incidents",
            embedding_function=embeddings,
            persist_directory=settings.CHROMA_PERSIST_DIR,
        )
    return _vectorstore


# ── Add Resolved Incident to Knowledge Base ───────────────────────────────────

def add_to_knowledge_base(incident_id: int, error_message: str, resolution: str, error_type: str = ""):
    """Embed a resolved incident into ChromaDB for future retrieval."""
    if not AI_AVAILABLE:
        logger.info("AI not available – skipping knowledge base indexing")
        return
    try:
        vs = get_vectorstore()
        if not vs:
            return
        doc = Document(
            page_content=f"Error: {error_message}\nResolution: {resolution}",
            metadata={
                "incident_id": incident_id,
                "error_type": error_type,
                "resolution": resolution,
                "added_at": datetime.utcnow().isoformat(),
            }
        )
        vs.add_documents([doc], ids=[f"incident_{incident_id}"])
        logger.info(f"Added incident {incident_id} to knowledge base")
    except Exception as e:
        logger.error(f"Failed to add incident to knowledge base: {e}")


# ── Search Similar Incidents ──────────────────────────────────────────────────

def search_similar_incidents(error_message: str, k: int = 3) -> list:
    """Retrieve top-k similar incidents from ChromaDB."""
    if not AI_AVAILABLE:
        return []
    try:
        vs = get_vectorstore()
        if not vs:
            return []
        results = vs.similarity_search_with_score(error_message, k=k)
        similar = []
        for doc, score in results:
            similar.append({
                "similar_error": doc.page_content[:300],
                "previous_resolution": doc.metadata.get("resolution", "No resolution recorded"),
                "similarity_score": round(1 - score, 4),
                "incident_id": doc.metadata.get("incident_id"),
                "resolution_notes": doc.metadata.get("resolution", ""),
            })
        return similar
    except Exception as e:
        logger.error(f"Similarity search failed: {e}")
        return []


# ── AI Analysis ───────────────────────────────────────────────────────────────

ANALYSIS_PROMPT_TEMPLATE = """
You are SentinelOps AI, an expert browser incident analyst for enterprise software teams.

Analyze the following browser incident and provide a structured response in valid JSON.

## Incident Details
- **Error Message**: {error_message}
- **Error Type**: {error_type}
- **Stack Trace**: {stack_trace}
- **URL**: {url}
- **Browser**: {browser_info}
- **HTTP Status**: {http_status}
- **Timestamp**: {timestamp}

## Similar Historical Incidents
{similar_incidents}

Respond ONLY with a JSON object in this exact format:
{{
  "summary": "One-sentence plain English summary of the incident",
  "root_cause": "Detailed technical root cause explanation (2-4 sentences)",
  "severity": "critical|high|medium|low",
  "business_impact": "Description of business/user impact (1-2 sentences)",
  "recommended_fix": "Step-by-step actionable fix (use numbered list if multiple steps)",
  "confidence_score": 0.85
}}

Base severity on:
- critical: data loss, auth failure, payment failure, full outage
- high: core feature broken, widespread 5xx errors
- medium: partial functionality broken, intermittent errors
- low: cosmetic issues, warnings, low-traffic page errors
"""


async def analyze_incident(
    error_message: str,
    error_type: str,
    stack_trace: str,
    url: str,
    browser_info: dict,
    http_status: Optional[int],
    timestamp: str,
    similar_incidents: list,
) -> dict:
    """Run LangChain RAG analysis on an incident. Returns structured dict."""
    if not AI_AVAILABLE or not settings.OPENAI_API_KEY:
        return _mock_analysis(error_message, error_type)

    try:
        llm = ChatOpenAI(
            model=settings.OPENAI_MODEL,
            openai_api_key=settings.OPENAI_API_KEY,
            temperature=0.1,
        )
        prompt = ChatPromptTemplate.from_template(ANALYSIS_PROMPT_TEMPLATE)
        chain = prompt | llm | StrOutputParser()

        similar_str = json.dumps(similar_incidents, indent=2) if similar_incidents else "No similar incidents found."

        raw = await chain.ainvoke({
            "error_message": error_message,
            "error_type": error_type or "unknown",
            "stack_trace": stack_trace or "Not available",
            "url": url or "Not available",
            "browser_info": json.dumps(browser_info or {}),
            "http_status": str(http_status) if http_status else "N/A",
            "timestamp": timestamp,
            "similar_incidents": similar_str,
        })

        # Parse JSON – strip markdown code fences if present
        clean = raw.strip().strip("```json").strip("```").strip()
        result = json.loads(clean)
        result["model_used"] = settings.OPENAI_MODEL
        return result

    except json.JSONDecodeError as e:
        logger.error(f"JSON parse error in AI response: {e}")
        return _mock_analysis(error_message, error_type)
    except Exception as e:
        logger.error(f"AI analysis failed: {e}")
        return _mock_analysis(error_message, error_type)


def _mock_analysis(error_message: str, error_type: str) -> dict:
    """Fallback analysis when OpenAI is not configured."""
    msg_lower = error_message.lower()
    severity = "critical" if any(k in msg_lower for k in ["500", "auth", "payment", "data loss"]) \
               else "high" if any(k in msg_lower for k in ["404", "cors", "network", "exception"]) \
               else "medium"
    return {
        "summary": f"Browser incident detected: {error_message[:120]}",
        "root_cause": (
            "This error occurred in the browser environment. "
            "Configure your OpenAI API key in backend/.env to enable AI-powered root cause analysis."
        ),
        "severity": severity,
        "business_impact": "May affect user experience. Review the error details for full impact assessment.",
        "recommended_fix": (
            "1. Review the error message and stack trace carefully.\n"
            "2. Check network requests in the browser DevTools (F12 → Network).\n"
            "3. Add OPENAI_API_KEY to backend/.env to unlock AI analysis.\n"
            "4. Mark as resolved once the issue is addressed."
        ),
        "confidence_score": 0.5,
        "model_used": "mock",
    }


# ── AI Assistant Chat ─────────────────────────────────────────────────────────

CHAT_PROMPT_TEMPLATE = """
You are SentinelOps AI Assistant, an expert debugging assistant for browser incidents.

## Current Incident Context
- **Error**: {error_message}
- **Type**: {error_type}
- **URL**: {url}
- **AI Analysis Summary**: {ai_summary}
- **Root Cause**: {root_cause}
- **Recommended Fix**: {recommended_fix}

## Conversation History
{chat_history}

## Developer Question
{question}

Provide a helpful, concise, technically accurate answer. Focus on actionable advice.
If referencing code, use markdown code blocks.
"""


async def chat_with_assistant(
    question: str,
    incident_context: dict,
    chat_history: list,
) -> str:
    """Answer developer questions about an incident using RAG context."""
    if not AI_AVAILABLE or not settings.OPENAI_API_KEY:
        return (
            "AI Assistant is not configured. Please add your OPENAI_API_KEY to the backend .env file. "
            f"In the meantime, here's what I know: the incident involves "
            f"'{incident_context.get('error_message', 'an unknown error')[:80]}'. "
            "Check the AI Analysis tab for automated insights."
        )

    try:
        llm = ChatOpenAI(
            model=settings.OPENAI_MODEL,
            openai_api_key=settings.OPENAI_API_KEY,
            temperature=0.3,
        )
        prompt = ChatPromptTemplate.from_template(CHAT_PROMPT_TEMPLATE)
        chain = prompt | llm | StrOutputParser()

        history_str = "\n".join(
            [f"{m['role'].upper()}: {m['content']}" for m in chat_history[-6:]]
        ) or "No previous messages."

        analysis = incident_context.get("ai_analysis") or {}

        return await chain.ainvoke({
            "error_message": incident_context.get("error_message", ""),
            "error_type": incident_context.get("error_type", ""),
            "url": incident_context.get("url", ""),
            "ai_summary": analysis.get("summary", "Not yet analyzed"),
            "root_cause": analysis.get("root_cause", "Not yet analyzed"),
            "recommended_fix": analysis.get("recommended_fix", "Not yet available"),
            "chat_history": history_str,
            "question": question,
        })
    except Exception as e:
        logger.error(f"Chat assistant failed: {e}")
        return f"I encountered an error processing your question: {str(e)}"
