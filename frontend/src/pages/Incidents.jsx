import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { incidentsApi } from '../services/api';
import Navbar from '../components/Navbar';
import { formatDistanceToNow } from 'date-fns';
import { AlertTriangle, Search, Filter, Plus, Trash2, RefreshCw, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';

const SEVERITIES = ['all', 'critical', 'high', 'medium', 'low'];
const STATUSES = ['all', 'open', 'analyzing', 'resolved', 'dismissed'];
const ERROR_TYPES = ['all', 'console_error', 'js_exception', 'network_failure', 'cors_error', 'resource_error', 'unhandled_rejection'];

export default function Incidents() {
  const navigate = useNavigate();
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('all');
  const [status, setStatus] = useState('all');
  const [errorType, setErrorType] = useState('all');

  const fetchIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (severity !== 'all') params.severity = severity;
      if (status !== 'all') params.status = status;
      if (errorType !== 'all') params.error_type = errorType;
      const res = await incidentsApi.list(params);
      setIncidents(res.data);
    } catch (err) {
      toast.error('Failed to load incidents');
    } finally {
      setLoading(false);
    }
  }, [severity, status, errorType]);

  useEffect(() => { fetchIncidents(); }, [fetchIncidents]);

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!confirm('Delete this incident?')) return;
    try {
      await incidentsApi.delete(id);
      setIncidents((prev) => prev.filter((i) => i.id !== id));
      toast.success('Incident deleted');
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleStatusChange = async (id, newStatus, e) => {
    e.stopPropagation();
    try {
      await incidentsApi.update(id, { status: newStatus });
      setIncidents((prev) => prev.map((i) => i.id === id ? { ...i, status: newStatus } : i));
      toast.success(`Marked as ${newStatus}`);
    } catch {
      toast.error('Update failed');
    }
  };

  const filtered = incidents.filter((inc) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      inc.title?.toLowerCase().includes(q) ||
      inc.error_message?.toLowerCase().includes(q) ||
      inc.url?.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <Navbar onRefresh={fetchIncidents} />
      <div className="page-container">
        {/* Header */}
        <div className="page-header">
          <div>
            <h1 className="page-title">Incidents</h1>
            <p className="page-subtitle">{filtered.length} incident{filtered.length !== 1 ? 's' : ''} found</p>
          </div>
          <button className="btn btn-primary" onClick={() => navigate('/incidents/new')}>
            <Plus size={16} />
            New Incident
          </button>
        </div>

        {/* Filters */}
        <div className="filter-bar glass-card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ position: 'relative', flex: '1 1 220px' }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              id="incident-search"
              className="form-input"
              style={{ paddingLeft: '2.25rem' }}
              placeholder="Search incidents..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select id="filter-severity" className="form-select" style={{ flex: '0 0 140px' }}
            value={severity} onChange={(e) => setSeverity(e.target.value)}>
            {SEVERITIES.map((s) => <option key={s} value={s}>{s === 'all' ? 'All Severities' : s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
          </select>

          <select id="filter-status" className="form-select" style={{ flex: '0 0 140px' }}
            value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => <option key={s} value={s}>{s === 'all' ? 'All Statuses' : s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
          </select>

          <select id="filter-type" className="form-select" style={{ flex: '0 0 160px' }}
            value={errorType} onChange={(e) => setErrorType(e.target.value)}>
            {ERROR_TYPES.map((t) => <option key={t} value={t}>{t === 'all' ? 'All Types' : t.replace(/_/g, ' ')}</option>)}
          </select>
        </div>

        {/* Table */}
        <div className="glass-card" style={{ overflow: 'hidden', marginTop: '1.25rem' }}>
          {loading ? (
            <div className="loading-overlay"><div className="spinner" />Loading incidents...</div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <AlertTriangle size={40} className="empty-state-icon" />
              <p className="empty-state-title">No incidents found</p>
              <p className="empty-state-desc">
                {search || severity !== 'all' || status !== 'all'
                  ? 'Try adjusting your filters'
                  : 'Install the Chrome Extension to start capturing browser incidents automatically'}
              </p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Incident</th>
                  <th>Type</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>URL</th>
                  <th>Time</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inc) => (
                  <tr key={inc.id} onClick={() => navigate(`/incidents/${inc.id}`)} style={{ cursor: 'pointer' }}>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>#{inc.id}</td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {inc.title}
                      </div>
                      {inc.ai_analysis && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--accent-secondary)', marginTop: 2 }}>
                          ✦ AI analyzed
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-error-type">{inc.error_type || 'unknown'}</span>
                    </td>
                    <td><span className={`badge badge-${inc.severity}`}>{inc.severity}</span></td>
                    <td>
                      <select
                        id={`status-${inc.id}`}
                        className="badge"
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'inherit' }}
                        value={inc.status}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => handleStatusChange(inc.id, e.target.value, e)}
                      >
                        {STATUSES.filter((s) => s !== 'all').map((s) => (
                          <option key={s} value={s} style={{ background: '#0a1628' }}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {inc.url ? (
                        <a href={inc.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                          style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text-muted)' }}>
                          <ExternalLink size={11} />
                          {inc.url.replace(/^https?:\/\//, '').slice(0, 30)}
                        </a>
                      ) : '—'}
                    </td>
                    <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {formatDistanceToNow(new Date(inc.timestamp), { addSuffix: true })}
                    </td>
                    <td>
                      <button
                        className="btn btn-danger btn-icon btn-sm"
                        onClick={(e) => handleDelete(inc.id, e)}
                        title="Delete incident"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
