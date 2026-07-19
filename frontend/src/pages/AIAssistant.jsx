import { useState, useRef, useEffect } from 'react';
import { incidentsApi, aiApi } from '../services/api';
import Navbar from '../components/Navbar';
import { Bot, Send, Search, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';

const SUGGESTED_QUESTIONS = [
  'What are the most common errors in my app?',
  'How do I fix a CORS error?',
  'What causes unhandled promise rejections?',
  'How do I debug a 404 network error?',
  'What is the impact of console errors on UX?',
  'How do I reduce JavaScript exceptions?',
];

export default function AIAssistant() {
  const [incidents, setIncidents] = useState([]);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState('');
  const chatEndRef = useRef(null);

  useEffect(() => {
    incidentsApi.list({ limit: 20 }).then((r) => setIncidents(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedIncident) {
      aiApi.getChatHistory(selectedIncident.id)
        .then((r) => setChatHistory(r.data))
        .catch(() => setChatHistory([]));
    } else {
      setChatHistory([]);
    }
  }, [selectedIncident]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, loading]);

  const sendMessage = async (question) => {
    const q = question || input.trim();
    if (!q) return;
    if (!selectedIncident) {
      toast.error('Select an incident to chat about, or use the suggested questions for general help');
      return;
    }
    setInput('');
    setLoading(true);
    setChatHistory((prev) => [...prev, { role: 'user', content: q }]);
    try {
      const res = await aiApi.chat(selectedIncident.id, q);
      setChatHistory((prev) => [...prev, { role: 'assistant', content: res.data.answer }]);
    } catch {
      setChatHistory((prev) => [...prev, { role: 'assistant', content: 'Unable to reach AI backend. Please ensure the backend is running and your OpenAI API key is configured.' }]);
    } finally {
      setLoading(false);
    }
  };

  const filteredIncidents = incidents.filter((i) =>
    i.title?.toLowerCase().includes(searching.toLowerCase()) ||
    i.error_message?.toLowerCase().includes(searching.toLowerCase())
  );

  return (
    <>
      <Navbar />
      <div className="page-container fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">AI Assistant</h1>
            <p className="page-subtitle">Powered by LangChain RAG · Ask anything about your incidents</p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '1.25rem', height: 'calc(100vh - 220px)' }}>
          {/* Left: Incident Selector */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '1rem', borderBottom: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                Select Incident
              </div>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  id="ai-incident-search"
                  className="form-input"
                  style={{ paddingLeft: '2rem', fontSize: '0.8rem', padding: '0.5rem 0.75rem 0.5rem 2rem' }}
                  placeholder="Search incidents..."
                  value={searching}
                  onChange={(e) => setSearching(e.target.value)}
                />
              </div>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem' }}>
              {selectedIncident && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.5rem' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => setSelectedIncident(null)}>
                    <X size={12} /> Clear
                  </button>
                </div>
              )}
              {filteredIncidents.map((inc) => (
                <button
                  key={inc.id}
                  onClick={() => setSelectedIncident(inc)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${selectedIncident?.id === inc.id ? 'var(--border-active)' : 'transparent'}`,
                    background: selectedIncident?.id === inc.id ? 'rgba(59,130,246,0.1)' : 'transparent',
                    cursor: 'pointer',
                    marginBottom: '2px',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                    <span className={`badge badge-${inc.severity}`} style={{ flexShrink: 0, fontSize: '0.6rem' }}>{inc.severity}</span>
                    <div style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                      {inc.title}
                    </div>
                  </div>
                </button>
              ))}
              {filteredIncidents.length === 0 && (
                <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                  No incidents found
                </div>
              )}
            </div>
          </div>

          {/* Right: Chat */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {/* Chat Header */}
            <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ width: 36, height: 36, background: 'linear-gradient(135deg, #8b5cf6, #3b82f6)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Bot size={18} color="white" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>SentinelOps AI Assistant</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {selectedIncident ? `Analyzing: ${selectedIncident.title.slice(0, 50)}...` : 'Select an incident to get contextual answers'}
                </div>
              </div>
              {selectedIncident && (
                <span className={`badge badge-${selectedIncident.severity}`} style={{ marginLeft: 'auto' }}>{selectedIncident.severity}</span>
              )}
            </div>

            {/* Messages */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {chatHistory.length === 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '1.5rem' }}>
                  <div style={{ width: 64, height: 64, background: 'linear-gradient(135deg, rgba(139,92,246,0.2), rgba(59,130,246,0.2))', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Bot size={28} color="var(--accent-secondary)" />
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>Ask me anything about your incidents</p>
                    <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {selectedIncident ? 'I have full context about the selected incident' : 'Select an incident from the left panel for contextual answers'}
                    </p>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'center', maxWidth: 500 }}>
                    {SUGGESTED_QUESTIONS.map((q) => (
                      <button key={q} className="btn btn-secondary btn-sm" onClick={() => sendMessage(q)}>
                        {q}
                      </button>
                    ))}
                  </div>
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
              {loading && (
                <div className="chat-message ai">
                  <div className="chat-avatar ai">✦</div>
                  <div className="chat-bubble" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {[0, 1, 2].map((i) => (
                      <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent-secondary)', animation: `livePulse 1s ease-in-out ${i * 0.2}s infinite` }} />
                    ))}
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Input */}
            <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-glass)' }}>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end' }}>
                <textarea
                  id="ai-chat-input"
                  className="form-input"
                  style={{ flex: 1, resize: 'none', minHeight: 42, maxHeight: 120 }}
                  placeholder={selectedIncident ? "Ask about this incident..." : "Select an incident first..."}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  disabled={loading}
                  rows={1}
                />
                <button
                  id="ai-send-btn"
                  className="btn btn-primary"
                  onClick={() => sendMessage()}
                  disabled={loading || !input.trim()}
                  style={{ flexShrink: 0 }}
                >
                  <Send size={16} />
                </button>
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                Press Enter to send · Shift+Enter for new line
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
