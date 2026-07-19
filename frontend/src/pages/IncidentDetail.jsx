import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { incidentsApi, aiApi, automationApi } from '../services/api';
import Navbar from '../components/Navbar';
import { formatDistanceToNow, format } from 'date-fns';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Brain, MessageSquare, Zap, RefreshCw,
  Send, Copy, CheckCircle, AlertTriangle, Globe,
  Monitor, Hash, Clock, ExternalLink
} from 'lucide-react';

const AUTOMATION_ACTIONS = [
  { key: 'jira', label: 'Create Jira Ticket', icon: '🎯', color: '#3b82f6' },
  { key: 'slack', label: 'Send Slack Alert', icon: '💬', color: '#a855f7' },
  { key: 'report', label: 'Generate Report', icon: '📄', color: '#10b981' },
  { key: 'webhook', label: 'Custom Webhook', icon: '🔗', color: '#f59e0b' },
];

const QUICK_QUESTIONS = [
  'Why did this error happen?',
  'How can I fix this?',
  'Has this occurred before?',
  'What is the business impact?',
  'What component failed?',
];

export default function IncidentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [incident, setIncident] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('analysis');
  const [loading, setLoading] = useState(true);
  const [automating, setAutomating] = useState(null);
  const [analysisPolling, setAnalysisPolling] = useState(false);
  const chatEndRef = useRef(null);

  const fetchIncident = async () => {
    try {
      const res = await incidentsApi.get(id);
      setIncident(res.data);
      if (res.data.ai_analysis) {
        setAnalysis(res.data.ai_analysis);
      }
    } catch {
      toast.error('Incident not found');
      navigate('/incidents');
    } finally {
      setLoading(false);
    }
  };

  const fetchAnalysis = async () => {
    try {
      const res = await aiApi.getAnalysis(id);
      setAnalysis(res.data);
    } catch { /* still analyzing */ }
  };

  const fetchChatHistory = async () => {
    try {
      const res = await aiApi.getChatHistory(id);
      setChatHistory(res.data);
    } catch { }
  };

  useEffect(() => {
    fetchIncident();
    fetchChatHistory();
  }, [id]);

  // Poll for analysis if not yet available
  useEffect(() => {
    if (!incident) return;
    if (incident.ai_analysis) return;
    setAnalysisPolling(true);
    const interval = setInterval(async () => {
      await fetchAnalysis();
      await fetchIncident();
      if (incident?.ai_analysis) {
        clearInterval(interval);
        setAnalysisPolling(false);
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [incident]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, chatLoading]);

  const sendChat = async (question) => {
    const q = question || chatInput.trim();
    if (!q) return;
    setChatInput('');
    setChatLoading(true);
    setChatHistory((prev) => [...prev, { role: 'user', content: q }]);
    try {
      const res = await aiApi.chat(id, q);
      setChatHistory((prev) => [...prev, { role: 'assistant', content: res.data.answer }]);
    } catch {
      toast.error('AI assistant unavailable');
      setChatHistory((prev) => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' }]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleAutomate = async (action) => {
    if (!incident) return;
    setAutomating(action);
    const payload = {
      incident_id: incident.id,
      incident_title: incident.title,
      error_message: incident.error_message,
      severity: incident.severity,
      url: incident.url || '',
      summary: analysis?.summary || '',
      root_cause: analysis?.root_cause || '',
      recommended_fix: analysis?.recommended_fix || '',
    };
    try {
      await automationApi[action](payload);
      toast.success(`${action === 'jira' ? 'Jira ticket' : action === 'slack' ? 'Slack alert' : 'Report'} triggered via n8n!`);
    } catch (err) {
      toast.error(err.response?.data?.detail || `Automation failed – ensure n8n is running`);
    } finally {
      setAutomating(null);
    }
  };

  const handleResolve = async () => {
    try {
      await incidentsApi.update(id, { status: 'resolved' });
      setIncident((prev) => ({ ...prev, status: 'resolved' }));
      toast.success('Incident resolved and added to knowledge base!');
    } catch {
      toast.error('Update failed');
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied!');
  };

  if (loading) return (
    <>
      <Navbar />
      <div className="page-container">
        <div className="loading-overlay"><div className="spinner" />Loading incident...</div>
      </div>
    </>
  );

  return (
    <>
      <Navbar />
      <div className="page-container fade-in">
        {/* Header */}
        <div className="page-header">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
            <button className="btn btn-secondary btn-icon" onClick={() => navigate('/incidents')}>
              <ArrowLeft size={16} />
            </button>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                <span className={`badge badge-${incident.severity}`}>{incident.severity}</span>
                <span className={`badge badge-${incident.status}`}>{incident.status}</span>
                <span className="badge badge-error-type">{incident.error_type}</span>
              </div>
              <h1 className="page-title" style={{ fontSize: '1.4rem' }}>{incident.title}</h1>
              <p className="page-subtitle" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Clock size={13} />
                {format(new Date(incident.timestamp), 'MMM d, yyyy HH:mm')} ·{' '}
                {formatDistanceToNow(new Date(incident.timestamp), { addSuffix: true })}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {incident.status !== 'resolved' && (
              <button className="btn btn-primary" onClick={handleResolve}>
                <CheckCircle size={16} />
                Mark Resolved
              </button>
            )}
            <button className="btn btn-secondary" onClick={() => incidentsApi.reanalyze(id).then(() => toast.success('Re-analysis triggered'))}>
              <RefreshCw size={16} />
              Re-analyze
            </button>
          </div>
        </div>

        <div className="incident-detail-grid">
          {/* Left Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Error Details */}
            <div className="glass-card" style={{ padding: '1.5rem' }}>
              <div className="section-title" style={{ marginBottom: '1rem' }}>
                <AlertTriangle size={16} color="var(--severity-high)" />
                Error Details
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.35rem' }}>Error Message</div>
                  <div className="code-block" style={{ color: 'var(--severity-high)' }}>{incident.error_message}</div>
                </div>
                {incident.stack_trace && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Stack Trace</div>
                      <button className="btn btn-secondary btn-sm" onClick={() => copyToClipboard(incident.stack_trace)}>
                        <Copy size={12} /> Copy
                      </button>
                    </div>
                    <div className="code-block" style={{ maxHeight: 200, overflowY: 'auto' }}>{incident.stack_trace}</div>
                  </div>
                )}
              </div>
            </div>

            {/* Metadata */}
            <div className="glass-card" style={{ padding: '1.5rem' }}>
              <div className="section-title" style={{ marginBottom: '1rem' }}>
                <Monitor size={16} color="var(--accent-cyan)" />
                Incident Metadata
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                {[
                  { icon: Globe, label: 'URL', value: incident.url },
                  { icon: Hash, label: 'HTTP Status', value: incident.http_status },
                  { icon: Monitor, label: 'Browser', value: incident.browser_info?.userAgent?.split('/')[0] },
                  { icon: Clock, label: 'Method', value: incident.http_method },
                ].map(({ icon: Icon, label, value }) => value ? (
                  <div key={label}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Icon size={11} /> {label}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {String(value)}
                    </div>
                  </div>
                ) : null)}
              </div>
            </div>

            {/* Tabs: Analysis | Chat | Automation */}
            <div className="glass-card" style={{ overflow: 'hidden' }}>
              <div className="tabs" style={{ padding: '0 1.5rem' }}>
                {[
                  { key: 'analysis', icon: Brain, label: 'AI Analysis' },
                  { key: 'chat', icon: MessageSquare, label: 'AI Assistant' },
                  { key: 'automation', icon: Zap, label: 'Automation' },
                ].map(({ key, icon: Icon, label }) => (
                  <button
                    key={key}
                    id={`tab-${key}`}
                    className={`tab-btn${activeTab === key ? ' active' : ''}`}
                    onClick={() => setActiveTab(key)}
                  >
                    <Icon size={15} /> {label}
                  </button>
                ))}
              </div>

              <div style={{ padding: '1.5rem' }}>
                {/* Analysis Tab */}
                {activeTab === 'analysis' && (
                  <div>
                    {!analysis && analysisPolling && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1.5rem', background: 'rgba(139,92,246,0.08)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(139,92,246,0.2)' }}>
                        <div className="spinner" />
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--accent-secondary)' }}>AI Analysis in Progress</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 2 }}>LangChain RAG pipeline is analyzing this incident...</div>
                        </div>
                      </div>
                    )}
                    {analysis && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        {/* Confidence */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1rem', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 'var(--radius-sm)' }}>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>AI Confidence Score</span>
                          <span style={{ fontWeight: 800, color: 'var(--accent-emerald)', fontSize: '1.1rem' }}>
                            {analysis.confidence_score ? `${(analysis.confidence_score * 100).toFixed(0)}%` : 'N/A'}
                          </span>
                        </div>
                        {[
                          { label: 'Summary', value: analysis.summary },
                          { label: 'Root Cause', value: analysis.root_cause },
                          { label: 'Business Impact', value: analysis.business_impact },
                          { label: 'Recommended Fix', value: analysis.recommended_fix, mono: true },
                        ].map(({ label, value, mono }) => value ? (
                          <div key={label}>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.4rem', fontWeight: 700 }}>
                              {label}
                            </div>
                            <div style={{ fontSize: '0.875rem', color: 'var(--text-primary)', lineHeight: 1.7, fontFamily: mono ? 'var(--font-mono)' : 'inherit', whiteSpace: 'pre-wrap' }}>
                              {value}
                            </div>
                          </div>
                        ) : null)}

                        {/* Similar Incidents */}
                        {analysis.similar_incidents?.length > 0 && (
                          <div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.75rem', fontWeight: 700 }}>
                              Similar Historical Incidents
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                              {analysis.similar_incidents.map((sim, i) => (
                                <div key={i} style={{ padding: '0.875rem', background: 'var(--bg-deep)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                                    <span style={{ fontSize: '0.72rem', color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>
                                      Similarity: {(sim.similarity_score * 100).toFixed(0)}%
                                    </span>
                                  </div>
                                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{sim.previous_resolution}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          Model: {analysis.model_used} · Analyzed {formatDistanceToNow(new Date(analysis.created_at), { addSuffix: true })}
                        </div>
                      </div>
                    )}
                    {!analysis && !analysisPolling && (
                      <div className="empty-state">
                        <Brain size={32} className="empty-state-icon" />
                        <p className="empty-state-title">No analysis yet</p>
                        <button className="btn btn-primary btn-sm" onClick={() => incidentsApi.reanalyze(id).then(fetchAnalysis)}>
                          Trigger AI Analysis
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Chat Tab */}
                {activeTab === 'chat' && (
                  <div>
                    {/* Quick questions */}
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                      {QUICK_QUESTIONS.map((q) => (
                        <button key={q} className="btn btn-secondary btn-sm" onClick={() => sendChat(q)} disabled={chatLoading}>
                          {q}
                        </button>
                      ))}
                    </div>
                    <div className="chat-container">
                      <div className="chat-messages">
                        {chatHistory.length === 0 && (
                          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem', padding: '2rem' }}>
                            Ask the AI assistant anything about this incident
                          </div>
                        )}
                        {chatHistory.map((msg, i) => (
                          <div key={i} className={`chat-message ${msg.role}`}>
                            <div className={`chat-avatar ${msg.role}`}>
                              {msg.role === 'assistant' ? '✦' : '👤'}
                            </div>
                            <div className="chat-bubble" style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
                          </div>
                        ))}
                        {chatLoading && (
                          <div className="chat-message ai">
                            <div className="chat-avatar ai">✦</div>
                            <div className="chat-bubble">
                              <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                {[0, 1, 2].map((i) => (
                                  <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent-secondary)', animation: `livePulse 1s ease-in-out ${i * 0.2}s infinite` }} />
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                        <div ref={chatEndRef} />
                      </div>
                      <div className="chat-input-row">
                        <input
                          id="chat-input"
                          placeholder="Ask about this incident..."
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendChat()}
                          disabled={chatLoading}
                        />
                        <button className="btn btn-primary btn-icon" onClick={() => sendChat()} disabled={chatLoading || !chatInput.trim()}>
                          <Send size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Automation Tab */}
                {activeTab === 'automation' && (
                  <div>
                    <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
                      Trigger one-click automations via n8n workflows. Ensure your n8n instance is running and webhooks are configured.
                    </p>
                    <div className="automation-grid">
                      {AUTOMATION_ACTIONS.map(({ key, label, icon, color }) => (
                        <button
                          key={key}
                          id={`automate-${key}`}
                          className="automation-btn"
                          onClick={() => handleAutomate(key)}
                          disabled={!!automating}
                        >
                          {automating === key ? (
                            <div className="spinner" style={{ width: 24, height: 24 }} />
                          ) : (
                            <span style={{ fontSize: '1.5rem' }}>{icon}</span>
                          )}
                          <span style={{ color: automating === key ? 'var(--text-muted)' : color }}>
                            {automating === key ? 'Triggering...' : label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column – Quick Info */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="glass-card" style={{ padding: '1.25rem' }}>
              <div className="section-title" style={{ marginBottom: '1rem' }}>Quick Actions</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <button className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setActiveTab('analysis')}>
                  <Brain size={15} /> View AI Analysis
                </button>
                <button className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setActiveTab('chat')}>
                  <MessageSquare size={15} /> Ask AI Assistant
                </button>
                <button className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setActiveTab('automation')}>
                  <Zap size={15} /> Automate
                </button>
                {incident.url && (
                  <a href={incident.url} target="_blank" rel="noreferrer" className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center' }}>
                    <ExternalLink size={15} /> Open URL
                  </a>
                )}
              </div>
            </div>

            {analysis && (
              <div className="glass-card" style={{ padding: '1.25rem', border: '1px solid rgba(139,92,246,0.25)' }}>
                <div className="section-title" style={{ marginBottom: '1rem', color: 'var(--accent-secondary)' }}>
                  <Brain size={16} /> AI Summary
                </div>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                  {analysis.summary}
                </p>
                <div style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Confidence</span>
                  <span style={{ fontWeight: 700, color: 'var(--accent-emerald)' }}>
                    {analysis.confidence_score ? `${(analysis.confidence_score * 100).toFixed(0)}%` : 'N/A'}
                  </span>
                </div>
                <div className="confidence-bar" style={{ marginTop: '0.5rem' }}>
                  <div className="confidence-fill" style={{ width: `${(analysis.confidence_score || 0) * 100}%` }} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
