from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, Float, Boolean, ForeignKey, JSON
from sqlalchemy.orm import relationship
from app.db.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    username = Column(String(100), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(200), nullable=True)
    role = Column(String(50), default="developer")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    incidents = relationship("Incident", back_populates="reporter")


class Incident(Base):
    __tablename__ = "incidents"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(500), nullable=False)
    error_message = Column(Text, nullable=False)
    stack_trace = Column(Text, nullable=True)
    error_type = Column(String(100), nullable=True)  # console_error, network_failure, js_exception, etc.
    severity = Column(String(50), default="medium")  # critical, high, medium, low
    status = Column(String(50), default="open")  # open, analyzing, resolved, dismissed
    url = Column(String(2000), nullable=True)
    page_title = Column(String(500), nullable=True)
    browser_info = Column(JSON, nullable=True)
    http_status = Column(Integer, nullable=True)
    http_method = Column(String(20), nullable=True)
    network_url = Column(String(2000), nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    resolved_at = Column(DateTime, nullable=True)
    reporter_id = Column(Integer, ForeignKey("users.id"), nullable=True)

    reporter = relationship("User", back_populates="incidents")
    ai_analysis = relationship("AIAnalysis", back_populates="incident", uselist=False)
    chat_messages = relationship("ChatMessage", back_populates="incident")


class AIAnalysis(Base):
    __tablename__ = "ai_analyses"

    id = Column(Integer, primary_key=True, index=True)
    incident_id = Column(Integer, ForeignKey("incidents.id"), unique=True, nullable=False)
    summary = Column(Text, nullable=True)
    root_cause = Column(Text, nullable=True)
    severity = Column(String(50), nullable=True)
    business_impact = Column(Text, nullable=True)
    recommended_fix = Column(Text, nullable=True)
    confidence_score = Column(Float, nullable=True)
    similar_incidents = Column(JSON, nullable=True)  # list of similar incident refs
    model_used = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    incident = relationship("Incident", back_populates="ai_analysis")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    incident_id = Column(Integer, ForeignKey("incidents.id"), nullable=False)
    role = Column(String(20), nullable=False)  # user / assistant
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    incident = relationship("Incident", back_populates="chat_messages")


class KnowledgeEntry(Base):
    __tablename__ = "knowledge_entries"

    id = Column(Integer, primary_key=True, index=True)
    error_type = Column(String(100), nullable=True)
    error_pattern = Column(Text, nullable=False)
    resolution = Column(Text, nullable=False)
    tags = Column(JSON, nullable=True)
    embedding_id = Column(String(200), nullable=True)  # ChromaDB document ID
    created_at = Column(DateTime, default=datetime.utcnow)
