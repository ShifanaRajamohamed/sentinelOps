from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.db.database import init_db
from app.config import get_settings
from app.routers import auth, incidents, ai, analytics, automation

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize DB on startup."""
    init_db()
    yield


app = FastAPI(
    title="SentinelOps AI",
    description="AI-Powered Browser Incident Intelligence Platform",
    version="1.0.0",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────────────────────
allowed_origins = settings.ALLOWED_ORIGINS.split(",") + ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Permissive for Chrome Extension support
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(incidents.router)
app.include_router(ai.router)
app.include_router(analytics.router)
app.include_router(automation.router)


@app.get("/")
def root():
    return {
        "name": "SentinelOps AI",
        "version": "1.0.0",
        "status": "operational",
        "docs": "/docs",
    }


@app.get("/health")
def health():
    return {"status": "healthy"}
