import { useState } from 'react';
import Navbar from '../components/Navbar';
import { automationApi } from '../services/api';
import toast from 'react-hot-toast';
import { Zap, ExternalLink, Info } from 'lucide-react';

const WORKFLOWS = [
  {
    key: 'jira',
    title: 'Jira Integration',
    desc: 'Create Jira tickets automatically from incidents. Connect your n8n workflow to your Jira project for seamless issue tracking.',
    icon: '🎯',
    color: '#3b82f6',
    steps: ['Configure Jira credentials in n8n', 'Import the Jira workflow JSON', 'Set the webhook URL in SentinelOps Settings', 'Test by clicking "Trigger Test"'],
  },
  {
    key: 'slack',
    title: 'Slack Notifications',
    desc: 'Send real-time Slack alerts to your engineering channel when critical incidents are detected.',
    icon: '💬',
    color: '#a855f7',
    steps: ['Create a Slack incoming webhook', 'Import the Slack workflow JSON into n8n', 'Configure the webhook URL in Settings', 'Test by triggering a notification'],
  },
  {
    key: 'report',
    title: 'Incident Reports',
    desc: 'Generate detailed incident reports and send them via email or export to PDF through n8n.',
    icon: '📄',
    color: '#10b981',
    steps: ['Set up email credentials in n8n', 'Import the report workflow JSON', 'Configure recipient email addresses', 'Reports include AI analysis and resolution steps'],
  },
  {
    key: 'webhook',
    title: 'Custom Webhooks',
    desc: 'Trigger any custom n8n workflow or external service with incident data via configurable webhooks.',
    icon: '🔗',
    color: '#f59e0b',
    steps: ['Create a custom n8n workflow', 'Add a Webhook trigger node', 'Copy the webhook URL to SentinelOps', 'Define your automation logic in n8n'],
  },
];

const MOCK_INCIDENT = {
  incident_id: 1,
  incident_title: 'Test Incident – SentinelOps Automation Test',
  error_message: 'TypeError: Cannot read property of undefined',
  severity: 'high',
  url: 'http://localhost:3000/test',
  summary: 'Test automation trigger from SentinelOps dashboard',
  root_cause: 'Test trigger',
  recommended_fix: 'This is a test',
};

export default function Automation() {
  const [triggering, setTriggering] = useState(null);
  const [customUrl, setCustomUrl] = useState('');

  const triggerTest = async (key) => {
    setTriggering(key);
    try {
      const payload = key === 'webhook'
        ? { ...MOCK_INCIDENT, custom_webhook_url: customUrl }
        : MOCK_INCIDENT;
      await automationApi[key](payload);
      toast.success(`${key} workflow triggered successfully via n8n!`);
    } catch (err) {
      toast.error(err.response?.data?.detail || `Could not reach n8n. Make sure n8n is running at localhost:5678`);
    } finally {
      setTriggering(null);
    }
  };

  return (
    <>
      <Navbar />
      <div className="page-container fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Automation Workflows</h1>
            <p className="page-subtitle">n8n-powered one-click incident automation</p>
          </div>
          <a
            href="http://localhost:5678"
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary"
          >
            <ExternalLink size={16} /> Open n8n
          </a>
        </div>

        {/* n8n setup notice */}
        <div style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.75rem',
          padding: '1rem 1.25rem',
          background: 'rgba(59,130,246,0.08)',
          border: '1px solid rgba(59,130,246,0.2)',
          borderRadius: 'var(--radius-md)',
          marginBottom: '1.5rem',
          fontSize: '0.875rem',
          color: 'var(--text-secondary)',
        }}>
          <Info size={18} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong style={{ color: 'var(--text-primary)' }}>n8n Setup Required</strong>
            <p style={{ marginTop: 4 }}>
              Run n8n locally with <code style={{ fontFamily: 'var(--font-mono)', background: 'var(--bg-elevated)', padding: '1px 6px', borderRadius: 4 }}>docker-compose up</code> from the <code style={{ fontFamily: 'var(--font-mono)', background: 'var(--bg-elevated)', padding: '1px 6px', borderRadius: 4 }}>automation/</code> directory.
              Import the workflow JSON files and configure your webhook URLs in Settings.
            </p>
          </div>
        </div>

        {/* Workflow Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.25rem' }}>
          {WORKFLOWS.map((wf) => (
            <div key={wf.key} className="glass-card" style={{ padding: '1.5rem', borderTop: `3px solid ${wf.color}` }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem' }}>
                <div style={{ width: 48, height: 48, background: `${wf.color}1a`, borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', flexShrink: 0 }}>
                  {wf.icon}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 4 }}>{wf.title}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{wf.desc}</div>
                </div>
              </div>

              {/* Setup Steps */}
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.5rem' }}>Setup Steps</div>
                <ol style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {wf.steps.map((step, i) => (
                    <li key={i} style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{step}</li>
                  ))}
                </ol>
              </div>

              {wf.key === 'webhook' && (
                <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                  <label className="form-label">Custom Webhook URL</label>
                  <input id="custom-webhook-url" className="form-input" type="url"
                    placeholder="https://your-n8n.com/webhook/..."
                    value={customUrl} onChange={(e) => setCustomUrl(e.target.value)} />
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button
                  id={`trigger-${wf.key}`}
                  className="btn btn-primary btn-sm"
                  onClick={() => triggerTest(wf.key)}
                  disabled={!!triggering || (wf.key === 'webhook' && !customUrl)}
                  style={{ flex: 1, justifyContent: 'center' }}
                >
                  {triggering === wf.key ? (
                    <><div className="spinner" style={{ width: 14, height: 14 }} /> Triggering...</>
                  ) : (
                    <><Zap size={14} /> Trigger Test</>
                  )}
                </button>
                <a
                  href={`/automation/workflows/${wf.key}_workflow.json`}
                  download
                  className="btn btn-secondary btn-sm"
                  title="Download n8n workflow JSON"
                >
                  📥 Workflow JSON
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
