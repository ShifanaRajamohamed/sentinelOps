import { useEffect, useState } from 'react';
import { analyticsApi } from '../services/api';
import Navbar from '../components/Navbar';
import { BarChart3, TrendingUp, PieChart as PieIcon, Globe } from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

const SEVERITY_COLORS = { critical: '#ef4444', high: '#f97316', medium: '#eab308', low: '#22c55e', unknown: '#6b7280' };
const CHART_COLORS = ['#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#a855f7', '#ec4899'];

const tooltipStyle = {
  backgroundColor: 'var(--bg-surface)',
  border: '1px solid var(--border-default)',
  borderRadius: '8px',
  color: 'var(--text-primary)',
  fontSize: '0.8rem',
};

export default function Analytics() {
  const [trends, setTrends] = useState([]);
  const [severityDist, setSeverityDist] = useState([]);
  const [errorTypes, setErrorTypes] = useState([]);
  const [topPages, setTopPages] = useState([]);
  const [overview, setOverview] = useState(null);
  const [aiStats, setAiStats] = useState(null);
  const [days, setDays] = useState(7);
  const [loading, setLoading] = useState(true);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [tRes, sRes, eRes, pRes, oRes, aRes] = await Promise.all([
        analyticsApi.trends(days),
        analyticsApi.severityDist(),
        analyticsApi.errorTypes(),
        analyticsApi.topPages(),
        analyticsApi.overview(),
        analyticsApi.aiStats(),
      ]);
      setTrends(tRes.data);
      setSeverityDist(sRes.data);
      setErrorTypes(eRes.data);
      setTopPages(pRes.data);
      setOverview(oRes.data);
      setAiStats(aRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, [days]);

  return (
    <>
      <Navbar onRefresh={fetchAll} />
      <div className="page-container fade-in">
        {/* Header */}
        <div className="page-header">
          <div>
            <h1 className="page-title">Analytics</h1>
            <p className="page-subtitle">Incident trends, patterns, and AI insights</p>
          </div>
          <select
            id="analytics-days"
            className="form-select"
            style={{ width: 'auto' }}
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value={7}>Last 7 Days</option>
            <option value={14}>Last 14 Days</option>
            <option value={30}>Last 30 Days</option>
          </select>
        </div>

        {loading ? (
          <div className="loading-overlay"><div className="spinner" />Loading analytics...</div>
        ) : (
          <>
            {/* Summary KPIs */}
            {overview && (
              <div className="kpi-grid stagger-children" style={{ marginBottom: '1.5rem' }}>
                {[
                  { label: 'Total Incidents', value: overview.total, color: '#3b82f6' },
                  { label: 'Critical', value: overview.critical, color: '#ef4444' },
                  { label: 'Resolved', value: overview.resolved, color: '#10b981' },
                  { label: 'AI Analyses', value: overview.analyzed, color: '#8b5cf6' },
                  { label: 'Last 24h', value: overview.recent_24h, color: '#f59e0b' },
                ].map((item) => (
                  <div key={item.label} className="kpi-card fade-in" style={{ padding: '1rem 1.25rem' }}>
                    <div>
                      <div className="kpi-value" style={{ color: item.color, fontSize: '1.75rem' }}>{item.value}</div>
                      <div className="kpi-label">{item.label}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Trend Chart */}
            <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '1.25rem' }}>
              <div className="section-header">
                <div className="section-title">
                  <TrendingUp size={16} color="var(--accent-primary)" />
                  Incident Trend
                </div>
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="aGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(59,130,246,0.08)" />
                  <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="incidents" stroke="#3b82f6" strokeWidth={2} fill="url(#aGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Charts Grid */}
            <div className="charts-grid" style={{ marginBottom: '1.25rem' }}>
              {/* Error Types Bar */}
              <div className="glass-card" style={{ padding: '1.5rem' }}>
                <div className="section-header">
                  <div className="section-title">
                    <BarChart3 size={16} color="var(--accent-secondary)" />
                    Most Common Error Types
                  </div>
                </div>
                {errorTypes.length > 0 ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={errorTypes} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(59,130,246,0.08)" />
                      <XAxis dataKey="type" stroke="var(--text-muted)" fontSize={10} />
                      <YAxis stroke="var(--text-muted)" fontSize={11} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                        {errorTypes.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : <div className="empty-state" style={{ minHeight: 240 }}><p style={{ color: 'var(--text-muted)' }}>No data yet</p></div>}
              </div>

              {/* Severity Pie */}
              <div className="glass-card" style={{ padding: '1.5rem' }}>
                <div className="section-header">
                  <div className="section-title">
                    <PieIcon size={16} color="var(--accent-amber)" />
                    Severity Distribution
                  </div>
                </div>
                {severityDist.length > 0 ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie data={severityDist} cx="50%" cy="50%" innerRadius={60} outerRadius={95}
                        paddingAngle={3} dataKey="count" nameKey="severity">
                        {severityDist.map((entry, i) => (
                          <Cell key={i} fill={SEVERITY_COLORS[entry.severity] || '#6b7280'} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend formatter={(v) => <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{v}</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <div className="empty-state" style={{ minHeight: 240 }}><p style={{ color: 'var(--text-muted)' }}>No data yet</p></div>}
              </div>
            </div>

            {/* Top Pages + AI Stats */}
            <div className="tables-grid">
              {/* Top Pages */}
              <div className="glass-card" style={{ padding: '1.5rem' }}>
                <div className="section-header" style={{ marginBottom: '1rem' }}>
                  <div className="section-title">
                    <Globe size={16} color="var(--accent-cyan)" />
                    Most Affected Pages
                  </div>
                </div>
                {topPages.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {topPages.map((page, i) => {
                      const maxCount = topPages[0].count;
                      const pct = (page.count / maxCount) * 100;
                      return (
                        <div key={i}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 4 }}>
                            <span style={{ color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '80%' }}>
                              {page.url?.replace(/^https?:\/\//, '').slice(0, 50) || 'Unknown'}
                            </span>
                            <span style={{ color: 'var(--text-primary)', fontWeight: 600, flexShrink: 0 }}>{page.count}</span>
                          </div>
                          <div style={{ height: 5, background: 'var(--bg-elevated)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: `linear-gradient(90deg, var(--accent-cyan), var(--accent-primary))`, borderRadius: 3 }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : <div className="empty-state"><p style={{ color: 'var(--text-muted)' }}>No page data yet</p></div>}
              </div>

              {/* AI Stats */}
              <div className="glass-card" style={{ padding: '1.5rem', border: '1px solid rgba(139,92,246,0.25)' }}>
                <div className="section-header" style={{ marginBottom: '1.25rem' }}>
                  <div className="section-title" style={{ color: 'var(--accent-secondary)' }}>
                    <BarChart3 size={16} /> AI Analysis Statistics
                  </div>
                </div>
                {aiStats ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <div style={{ padding: '1rem', background: 'rgba(139,92,246,0.08)', borderRadius: 'var(--radius-md)', textAlign: 'center' }}>
                        <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent-secondary)' }}>{aiStats.total_analyses}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Total Analyses</div>
                      </div>
                      <div style={{ padding: '1rem', background: 'rgba(16,185,129,0.08)', borderRadius: 'var(--radius-md)', textAlign: 'center' }}>
                        <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent-emerald)' }}>
                          {aiStats.avg_confidence ? `${(aiStats.avg_confidence * 100).toFixed(0)}%` : '—'}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Avg Confidence</div>
                      </div>
                    </div>
                    {Object.entries(aiStats.severity_breakdown || {}).length > 0 && (
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.75rem' }}>
                          AI Severity Breakdown
                        </div>
                        {Object.entries(aiStats.severity_breakdown).map(([sev, count]) => (
                          <div key={sev} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', marginBottom: '0.35rem' }}>
                            <span className={`badge badge-${sev}`}>{sev}</span>
                            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{count}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="empty-state">
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No AI analyses yet</p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
