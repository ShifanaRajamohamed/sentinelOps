import { useState } from 'react';
import Navbar from '../components/Navbar';
import toast from 'react-hot-toast';
import { Settings as SettingsIcon, Brain, Bell, Zap, Monitor, Save, Eye, EyeOff } from 'lucide-react';

const TABS = [
  { key: 'ai', icon: Brain, label: 'AI Model' },
  { key: 'notifications', icon: Bell, label: 'Notifications' },
  { key: 'automation', icon: Zap, label: 'Automation' },
  { key: 'monitoring', icon: Monitor, label: 'Monitoring' },
];

const DEFAULT_SETTINGS = {
  ai: {
    model: 'gpt-4o-mini',
    temperature: '0.1',
    maxTokens: '1500',
    autoAnalyze: true,
    confidenceThreshold: '0.7',
  },
  notifications: {
    criticalIncidents: true,
    aiAnalysisComplete: true,
    automationSuccess: true,
    newIncident: false,
    emailNotifications: false,
    email: '',
  },
  automation: {
    n8nUrl: 'http://localhost:5678',
    jiraWebhook: 'http://localhost:5678/webhook/jira',
    slackWebhook: 'http://localhost:5678/webhook/slack',
    reportWebhook: 'http://localhost:5678/webhook/report',
    autoJiraOnCritical: false,
    autoSlackOnCritical: true,
  },
  monitoring: {
    consoleErrors: true,
    jsExceptions: true,
    networkFailures: true,
    corsErrors: true,
    resourceErrors: true,
    unhandledRejections: true,
    captureStackTrace: true,
    deduplication: true,
    deduplicationWindow: '60',
  },
};

export default function Settings() {
  const [activeTab, setActiveTab] = useState('ai');
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('sentinelops_settings');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch { return DEFAULT_SETTINGS; }
  });
  const [showKey, setShowKey] = useState(false);
  const [apiKey, setApiKey] = useState('');

  const update = (section, key, value) => {
    setSettings((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: value },
    }));
  };

  const handleSave = () => {
    localStorage.setItem('sentinelops_settings', JSON.stringify(settings));
    toast.success('Settings saved successfully!');
  };

  const Toggle = ({ checked, onChange, id }) => (
    <button
      id={id}
      onClick={() => onChange(!checked)}
      style={{
        width: 44,
        height: 24,
        borderRadius: 12,
        background: checked ? 'var(--accent-primary)' : 'var(--bg-elevated)',
        border: `1px solid ${checked ? 'var(--accent-primary)' : 'var(--border-default)'}`,
        position: 'relative',
        cursor: 'pointer',
        transition: 'all 0.25s ease',
        flexShrink: 0,
      }}
    >
      <div style={{
        width: 18,
        height: 18,
        borderRadius: '50%',
        background: 'white',
        position: 'absolute',
        top: 2,
        left: checked ? 22 : 2,
        transition: 'left 0.25s ease',
      }} />
    </button>
  );

  const SettingRow = ({ label, desc, children, id }) => (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', padding: '1rem 0', borderBottom: '1px solid var(--border-subtle)' }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 500, fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: 2 }}>{label}</div>
        {desc && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{desc}</div>}
      </div>
      <div style={{ flexShrink: 0 }}>{children}</div>
    </div>
  );

  return (
    <>
      <Navbar />
      <div className="page-container fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Settings</h1>
            <p className="page-subtitle">Configure AI models, monitoring, and automation rules</p>
          </div>
          <button id="settings-save" className="btn btn-primary" onClick={handleSave}>
            <Save size={16} /> Save Settings
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: '1.5rem', alignItems: 'start' }}>
          {/* Tabs Sidebar */}
          <div className="glass-card" style={{ padding: '0.5rem' }}>
            {TABS.map(({ key, icon: Icon, label }) => (
              <button
                key={key}
                id={`settings-tab-${key}`}
                onClick={() => setActiveTab(key)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.75rem 1rem',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  background: activeTab === key ? 'rgba(59,130,246,0.12)' : 'transparent',
                  color: activeTab === key ? 'var(--accent-primary-bright)' : 'var(--text-secondary)',
                  fontWeight: activeTab === key ? 600 : 400,
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  transition: 'all 0.15s ease',
                  textAlign: 'left',
                }}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>

          {/* Settings Panel */}
          <div className="glass-card" style={{ padding: '1.5rem' }}>
            {/* AI Model Settings */}
            {activeTab === 'ai' && (
              <div>
                <div style={{ marginBottom: '1.5rem' }}>
                  <div style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.25rem' }}>AI Model Configuration</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Configure the LangChain RAG pipeline and OpenAI model settings</div>
                </div>

                <div style={{ marginBottom: '1.5rem', padding: '1rem', background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 'var(--radius-md)' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.75rem', fontWeight: 600 }}>
                    OpenAI API Key (stored in backend .env)
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="settings-apikey"
                      className="form-input"
                      type={showKey ? 'text' : 'password'}
                      placeholder="sk-... (configure in backend/.env)"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      style={{ paddingRight: '3rem' }}
                    />
                    <button onClick={() => setShowKey(!showKey)} style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'none', color: 'var(--text-muted)', padding: 0 }}>
                      {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                    Set OPENAI_API_KEY in backend/.env for full AI functionality
                  </div>
                </div>

                <SettingRow label="AI Model" desc="OpenAI model to use for incident analysis">
                  <select id="settings-model" className="form-select" style={{ width: 160 }} value={settings.ai.model}
                    onChange={(e) => update('ai', 'model', e.target.value)}>
                    <option value="gpt-4o-mini">GPT-4o Mini (Fast)</option>
                    <option value="gpt-4o">GPT-4o (Best)</option>
                    <option value="gpt-4-turbo">GPT-4 Turbo</option>
                    <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
                  </select>
                </SettingRow>

                <SettingRow label="Auto-Analyze" desc="Automatically run AI analysis on every new incident">
                  <Toggle id="toggle-auto-analyze" checked={settings.ai.autoAnalyze} onChange={(v) => update('ai', 'autoAnalyze', v)} />
                </SettingRow>

                <SettingRow label="Temperature" desc="AI creativity (0 = deterministic, 1 = creative)">
                  <input className="form-input" style={{ width: 100 }} type="number" min="0" max="1" step="0.1"
                    value={settings.ai.temperature} onChange={(e) => update('ai', 'temperature', e.target.value)} />
                </SettingRow>

                <SettingRow label="Confidence Threshold" desc="Minimum confidence score to trust AI analysis">
                  <input className="form-input" style={{ width: 100 }} type="number" min="0" max="1" step="0.05"
                    value={settings.ai.confidenceThreshold} onChange={(e) => update('ai', 'confidenceThreshold', e.target.value)} />
                </SettingRow>
              </div>
            )}

            {/* Notifications */}
            {activeTab === 'notifications' && (
              <div>
                <div style={{ marginBottom: '1.5rem' }}>
                  <div style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.25rem' }}>Notification Preferences</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Configure when and how you receive incident alerts</div>
                </div>

                <SettingRow label="Critical Incidents" desc="Show alert when a critical incident is detected">
                  <Toggle id="notif-critical" checked={settings.notifications.criticalIncidents} onChange={(v) => update('notifications', 'criticalIncidents', v)} />
                </SettingRow>
                <SettingRow label="AI Analysis Complete" desc="Alert when AI analysis finishes">
                  <Toggle id="notif-ai" checked={settings.notifications.aiAnalysisComplete} onChange={(v) => update('notifications', 'aiAnalysisComplete', v)} />
                </SettingRow>
                <SettingRow label="Automation Success" desc="Notify when n8n workflow completes">
                  <Toggle id="notif-auto" checked={settings.notifications.automationSuccess} onChange={(v) => update('notifications', 'automationSuccess', v)} />
                </SettingRow>
                <SettingRow label="New Incidents" desc="Alert for every new incident (can be noisy)">
                  <Toggle id="notif-new" checked={settings.notifications.newIncident} onChange={(v) => update('notifications', 'newIncident', v)} />
                </SettingRow>
              </div>
            )}

            {/* Automation */}
            {activeTab === 'automation' && (
              <div>
                <div style={{ marginBottom: '1.5rem' }}>
                  <div style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.25rem' }}>n8n Automation Configuration</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Configure n8n webhook URLs for one-click automation</div>
                </div>

                {[
                  { key: 'n8nUrl', label: 'n8n Base URL', desc: 'Base URL of your n8n instance', placeholder: 'http://localhost:5678' },
                  { key: 'jiraWebhook', label: 'Jira Webhook URL', desc: 'n8n webhook for Jira ticket creation', placeholder: 'http://localhost:5678/webhook/jira' },
                  { key: 'slackWebhook', label: 'Slack Webhook URL', desc: 'n8n webhook for Slack notifications', placeholder: 'http://localhost:5678/webhook/slack' },
                  { key: 'reportWebhook', label: 'Report Webhook URL', desc: 'n8n webhook for report generation', placeholder: 'http://localhost:5678/webhook/report' },
                ].map(({ key, label, desc, placeholder }) => (
                  <SettingRow key={key} label={label} desc={desc}>
                    <input className="form-input" style={{ width: 280 }} type="url" placeholder={placeholder}
                      value={settings.automation[key]} onChange={(e) => update('automation', key, e.target.value)} />
                  </SettingRow>
                ))}

                <SettingRow label="Auto-Create Jira on Critical" desc="Automatically create Jira tickets for critical incidents">
                  <Toggle id="auto-jira" checked={settings.automation.autoJiraOnCritical} onChange={(v) => update('automation', 'autoJiraOnCritical', v)} />
                </SettingRow>
                <SettingRow label="Auto-Slack on Critical" desc="Automatically send Slack alert for critical incidents">
                  <Toggle id="auto-slack" checked={settings.automation.autoSlackOnCritical} onChange={(v) => update('automation', 'autoSlackOnCritical', v)} />
                </SettingRow>
              </div>
            )}

            {/* Monitoring */}
            {activeTab === 'monitoring' && (
              <div>
                <div style={{ marginBottom: '1.5rem' }}>
                  <div style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.25rem' }}>Browser Monitoring Options</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Control what the Chrome Extension captures</div>
                </div>

                {[
                  { key: 'consoleErrors', label: 'Console Errors', desc: 'Capture console.error() calls' },
                  { key: 'jsExceptions', label: 'JavaScript Exceptions', desc: 'Capture window.onerror events' },
                  { key: 'networkFailures', label: 'Network Failures', desc: 'Capture failed fetch/XHR requests' },
                  { key: 'corsErrors', label: 'CORS Errors', desc: 'Capture cross-origin resource sharing errors' },
                  { key: 'resourceErrors', label: 'Resource Loading Errors', desc: 'Capture failed scripts, images, stylesheets' },
                  { key: 'unhandledRejections', label: 'Unhandled Rejections', desc: 'Capture unhandledrejection events' },
                  { key: 'captureStackTrace', label: 'Capture Stack Trace', desc: 'Include stack traces in incidents' },
                  { key: 'deduplication', label: 'Error Deduplication', desc: 'Avoid sending duplicate errors within the time window' },
                ].map(({ key, label, desc }) => (
                  <SettingRow key={key} label={label} desc={desc}>
                    <Toggle id={`monitor-${key}`} checked={settings.monitoring[key]} onChange={(v) => update('monitoring', key, v)} />
                  </SettingRow>
                ))}

                <SettingRow label="Deduplication Window (s)" desc="Seconds to suppress duplicate errors">
                  <input className="form-input" style={{ width: 100 }} type="number" min="10" max="3600"
                    value={settings.monitoring.deduplicationWindow} onChange={(e) => update('monitoring', 'deduplicationWindow', e.target.value)} />
                </SettingRow>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
