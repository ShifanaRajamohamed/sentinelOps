import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { analyticsApi } from '../services/api';
import Navbar from '../components/Navbar';
import {
  AlertTriangle, CheckCircle, Activity, Brain,
  TrendingUp, Clock, Zap, ArrowRight
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';
import { formatDistanceToNow } from 'date-fns';

const SEVERITY_COLORS = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#22c55e',
  unknown: '#6b7280',
};

const STATUS_COLORS = {
  open: '#3b82f6',
  analyzing: '#a855f7',
  resolved: '#10b981',
  dismissed: '#6b7280',
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [trends, setTrends] = useState([]);
  const [severityDist, setSeverityDist] = useState([]);
  const [recentIncidents, setRecentIncidents] = useState([]);
  const [errorTypes, setErrorTypes] = useState([]);
  const [aiStats, setAiStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    try {
      const [statsRes, trendsRes, sevRes, recRes, etRes, aiRes] = await Promise.all([
        analyticsApi.overview(),
        analyticsApi.trends(7),
        analyticsApi.severityDist(),
        analyticsApi.recentIncidents(8),
        analyticsApi.errorTypes(),
        analyticsApi.aiStats(),
      ]);
      setStats(statsRes.data);
      setTrends(trendsRes.data);
      setSeverityDist(sevRes.data);
      setRecentIncidents(recRes.data);
      setErrorTypes(etRes.data);
      setAiStats(aiRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Auto-refresh every 30s
  useEffect(() => {
    const id = setInterval(fetchAll, 30000);
    return () => clearInterval(id);
  }, [fetchAll]);

  const KPI_CARDS = stats ? [
    {
      label: 'Total Incidents',
      value: stats.total,
      icon: Activity,
      color: '#3b82f6',
      bg: 'rgba(59,130,246,0.12)',
      trend: `+${stats.recent_24h} in last 24h`,
      trendColor: 'var(--text-secondary)',
    },
    {
      label: 'Critical Incidents',
      value: stats.critical,
      icon: AlertTriangle,
      color: '#ef4444',
      bg: 'rgba(239,68,68,0.12)',
      trend: `${stats.high} high severity`,
      trendColor: '#f97316',
    },
    {
      label: 'Resolved',
      value: stats.resolved,
      icon: CheckCircle,
      color: '#10b981',
      bg: 'rgba(16,185,129,0.12)',
      trend: stats.total > 0 ? `${Math.round((stats.resolved / stats.total) * 100)}% resolution rate` : 'No incidents yet',
      trendColor: '#10b981',
    },
    {
      label: 'AI Analyses',
      value: stats.analyzed,
      icon: Brain,
      color: '#8b5cf6',
      bg: 'rgba(139,92,246,0.12)',
      trend: aiStats ? `Avg confidence: ${(aiStats.avg_confidence * 100).toFixed(0)}%` : 'Powered by LangChain',
      trendColor: '#a78bfa',
    },
  ] : [];

  const customTooltipStyle = {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-default)',
    borderRadius: '8px',
    color: 'var(--text-primary)',
    fontSize: '0.8rem',
  };

  return (
    <>
      <Navbar onRefresh={fetchAll} />
      <div className="page-container">
        {loading ? (
          <div className="loading-overlay">
            <div className="spinner" />
            Loading dashboard data...
          </div>
        ) : (
          <div className="fade-in">
            {/* KPI Cards */}
            <div className="kpi-grid stagger-children">
              {KPI_CARDS.map((card, i) => (
                <div key={i} className="kpi-card fade-in">
                  <div className="kpi-icon" style={{ background: card.bg }}>
                    <card.icon size={24} color={card.color} />
                  </div>
                  <div className="kpi-info">
                    <div className="kpi-value" style={{ color: card.color }}>{card.value}</div>
                    <div className="kpi-label">{card.label}</div>
                    <div className="kpi-trend" style={{ color: card.trendColor }}>
                      <TrendingUp size={12} />
                      {card.trend}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Charts Row */}
            <div className="charts-grid">
              {/* Trend Chart */}
              <div className="glass-card" style={{ padding: '1.5rem' }}>
                <div className="section-header">
                  <div className="section-title">
                    <TrendingUp size={16} color="var(--accent-primary)" />
                    Incident Trend (7 Days)
                  </div>
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(59,130,246,0.08)" />
                    <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} />
                    <YAxis stroke="var(--text-muted)" fontSize={11} />
                    <Tooltip contentStyle={customTooltipStyle} />
                    <Area
                      type="monotone"
                      dataKey="incidents"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      fill="url(#trendGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Severity Pie */}
              <div className="glass-card" style={{ padding: '1.5rem' }}>
                <div className="section-header">
                  <div className="section-title">
                    <AlertTriangle size={16} color="var(--accent-amber)" />
                    Severity Distribution
                  </div>
                </div>
                {severityDist.length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={severityDist}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                        dataKey="count"
                        nameKey="severity"
                      >
                        {severityDist.map((entry, i) => (
                          <Cell key={i} fill={SEVERITY_COLORS[entry.severity] || '#6b7280'} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={customTooltipStyle} formatter={(val, name) => [val, name]} />
                      <Legend
                        formatter={(value) => <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{value}</span>}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="empty-state" style={{ minHeight: 220 }}>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No incidents yet</p>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Tables */}
            <div className="tables-grid">
              {/* Recent Incidents */}
              <div className="glass-card" style={{ overflow: 'hidden' }}>
                <div className="section-header" style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-subtle)' }}>
                  <div className="section-title">
                    <Clock size={16} color="var(--accent-cyan)" />
                    Recent Incidents
                  </div>
                  <button className="btn btn-secondary btn-sm" onClick={() => navigate('/incidents')}>
                    View All <ArrowRight size={14} />
                  </button>
                </div>
                {recentIncidents.length > 0 ? (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Error</th>
                        <th>Severity</th>
                        <th>Status</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentIncidents.map((inc) => (
                        <tr
                          key={inc.id}
                          style={{ cursor: 'pointer' }}
                          onClick={() => navigate(`/incidents/${inc.id}`)}
                        >
                          <td>
                            <div style={{ fontWeight: 500, fontSize: '0.8rem', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {inc.title}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>
                              {inc.error_type}
                            </div>
                          </td>
                          <td>
                            <span className={`badge badge-${inc.severity}`}>{inc.severity}</span>
                          </td>
                          <td>
                            <span className={`badge badge-${inc.status}`}>{inc.status}</span>
                          </td>
                          <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                            {formatDistanceToNow(new Date(inc.timestamp), { addSuffix: true })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="empty-state">
                    <Activity size={32} className="empty-state-icon" />
                    <p className="empty-state-title">No incidents yet</p>
                    <p className="empty-state-desc">Install the Chrome Extension to start capturing browser incidents automatically.</p>
                  </div>
                )}
              </div>

              {/* Error Types */}
              <div className="glass-card" style={{ padding: '1.25rem 1.5rem' }}>
                <div className="section-header" style={{ marginBottom: '1rem' }}>
                  <div className="section-title">
                    <Zap size={16} color="var(--accent-secondary)" />
                    Top Error Types
                  </div>
                </div>
                {errorTypes.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {errorTypes.map((et, i) => {
                      const maxCount = errorTypes[0].count;
                      const pct = (et.count / maxCount) * 100;
                      return (
                        <div key={i}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '4px' }}>
                            <span style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{et.type}</span>
                            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{et.count}</span>
                          </div>
                          <div style={{ height: 5, background: 'var(--bg-elevated)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{
                              width: `${pct}%`,
                              height: '100%',
                              background: `linear-gradient(90deg, var(--accent-primary), var(--accent-secondary))`,
                              borderRadius: 3,
                              transition: 'width 1s ease',
                            }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="empty-state">
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No error data yet</p>
                  </div>
                )}

                {/* AI Stats Card */}
                {aiStats && aiStats.total_analyses > 0 && (
                  <div style={{
                    marginTop: '1.5rem',
                    padding: '1rem',
                    background: 'rgba(139,92,246,0.08)',
                    border: '1px solid rgba(139,92,246,0.2)',
                    borderRadius: 'var(--radius-md)',
                  }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.5rem' }}>
                      AI Analysis Summary
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Total Analyses</span>
                      <span style={{ color: '#a78bfa', fontWeight: 700 }}>{aiStats.total_analyses}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', marginTop: '0.25rem' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Avg Confidence</span>
                      <span style={{ color: '#a78bfa', fontWeight: 700 }}>{(aiStats.avg_confidence * 100).toFixed(0)}%</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
