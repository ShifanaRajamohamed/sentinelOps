# SentinelOps AI 🛡️

> **AI-Powered Browser Incident Intelligence Platform**  
> Automatically capture, analyze, and resolve browser incidents using LangChain RAG, ChromaDB, and OpenAI.

---

## 🏗️ Architecture

```
SentinelOps/
├── frontend/           ← React + Vite dashboard
├── backend/            ← FastAPI + LangChain RAG
├── chrome-extension/   ← Manifest V3 browser monitor
├── automation/         ← n8n workflows + docker-compose
└── docs/
```

## 🚀 Quick Start

### 1. Backend Setup

```bash
cd backend

# Copy environment config
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY

# Install dependencies
python -m pip install -r requirements.txt

# Start the API server
python -m uvicorn main:app --reload --port 8000
```

Backend runs at: **http://localhost:8000**  
API docs: **http://localhost:8000/docs**

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Dashboard runs at: **http://localhost:5173**

### 3. Chrome Extension Setup

1. Open Chrome → `chrome://extensions`
2. Enable **Developer Mode** (top right)
3. Click **Load unpacked**
4. Select the `chrome-extension/` folder
5. The SentinelOps AI icon appears in your toolbar

### 4. n8n Automation (Optional)

```bash
cd automation
docker-compose up -d
```

n8n runs at: **http://localhost:5678**  
Login: `admin` / `sentinelops123`

Import the workflow JSON files from `automation/workflows/`.

---

## ⚙️ Configuration

### Backend `.env`

```env
OPENAI_API_KEY=sk-your-key-here   # Required for AI analysis
OPENAI_MODEL=gpt-4o-mini           # Or gpt-4o for best results
SECRET_KEY=your-secret-key
DATABASE_URL=sqlite:///./sentinelops.db
CHROMA_PERSIST_DIR=./chroma_db
```

### Chrome Extension

Click the extension icon and configure:
- **Backend URL**: `http://localhost:8000` (default)
- **Auth Token**: Leave blank for dev mode

---

## 📋 Features

| Phase | Feature | Status |
|-------|---------|--------|
| 1 | JWT Authentication (Register/Login/Logout) | ✅ |
| 2 | Dashboard (KPIs, Charts, Recent Incidents) | ✅ |
| 3 | Chrome Extension MV3 (6 error types) | ✅ |
| 4 | Incident Collection & Storage | ✅ |
| 5 | AI Analysis (LangChain RAG + ChromaDB) | ✅ |
| 6 | Similar Incident Search (vector similarity) | ✅ |
| 7 | AI Chat Assistant | ✅ |
| 8 | n8n Automation (Jira/Slack/Reports) | ✅ |
| 9 | Real-time Notifications | ✅ |
| 10 | Analytics (trends, distribution, top pages) | ✅ |
| 11 | Settings (AI, notifications, monitoring) | ✅ |

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|---------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login/json` | Login (JSON body) |
| GET | `/api/auth/me` | Current user |
| POST | `/api/incidents` | Create incident (extension) |
| GET | `/api/incidents` | List incidents |
| GET | `/api/incidents/{id}` | Get incident detail |
| PATCH | `/api/incidents/{id}` | Update status/severity |
| GET | `/api/ai/analysis/{id}` | Get AI analysis |
| POST | `/api/ai/chat/{id}` | Chat with AI assistant |
| GET | `/api/analytics/overview` | Dashboard stats |
| GET | `/api/analytics/trends` | Daily incident counts |
| POST | `/api/automation/jira` | Trigger Jira webhook |
| POST | `/api/automation/slack` | Trigger Slack webhook |

---

## 🤖 AI Pipeline

```
Incident Created
    ↓
ChromaDB Similarity Search (top-3 similar)
    ↓
LangChain prompt with incident + similar context
    ↓
OpenAI GPT-4o-mini generates:
  • Error Summary
  • Root Cause
  • Severity (critical/high/medium/low)
  • Business Impact
  • Recommended Fix
  • Confidence Score
    ↓
Stored in SQLite + incident severity updated
    ↓
On resolve → incident added to ChromaDB knowledge base
```

---

## 🔧 Chrome Extension

Monitors automatically:

| Error Type | Description |
|-----------|-------------|
| `console_error` | `console.error()` calls |
| `js_exception` | `window.onerror` events |
| `unhandled_rejection` | Unhandled promise rejections |
| `network_failure` | Failed fetch / XHR (4xx, 5xx) |
| `cors_error` | Cross-origin resource errors |
| `resource_error` | Failed scripts, images, stylesheets |

---

## 📊 Tech Stack

- **Frontend**: React 18, Vite, Recharts, React Router, Axios, react-hot-toast
- **Backend**: FastAPI, SQLAlchemy, SQLite, ChromaDB
- **AI**: LangChain, langchain-openai, langchain-chroma, OpenAI GPT-4o-mini
- **Extension**: Chrome Manifest V3, Service Worker
- **Automation**: n8n (self-hosted)
- **Styling**: Vanilla CSS, Dark Glassmorphism design
