import { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import { incidentsApi, analyticsApi } from '../services/api';
import { Bell, CheckCircle, AlertTriangle, Brain, Zap, Activity, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [incidents, setIncidents] = useState([]);

  useEffect(() => {
    // Build notifications from recent incidents
    analyticsApi.recentIncidents(20).then((r) => {
      const notifs = r.data.map((inc) => ({
        id: `inc-${inc.id}`,
        type: inc.severity === 'critical' ? 'critical' : inc.ai_analysis ? 'ai' : 'new',
        title: inc.severity === 'critical' ? 'Critical Incident Detected' : inc.ai_analysis ? 'AI Analysis Complete' : 'New Incident',
        message: inc.title,
        time: inc.timestamp,
        read: inc.status === 'resolved',
        incidentId: inc.id,
      }));
      setNotifications(notifs);
    }).catch(() => {});
  }, []);

  const markRead = (id) => setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n));
  const markAllRead = () => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  const dismiss = (id) => setNotifications((prev) => prev.filter((n) => n.id !== id));

  const ICONS = {
    critical: { icon: AlertTriangle, color: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
    ai: { icon: Brain, color: '#8b5cf6', bg: 'rgba(139,92,246,0.12)' },
    automation: { icon: Zap, color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
    new: { icon: Activity, color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' },
    resolved: { icon: CheckCircle, color: '#10b981', bg: 'rgba(16,185,129,0.12)' },
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <>
      <Navbar />
      <div className="page-container fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Notifications</h1>
            <p className="page-subtitle">{unreadCount} unread · {notifications.length} total</p>
          </div>
          {unreadCount > 0 && (
            <button className="btn btn-secondary" onClick={markAllRead}>
              <CheckCircle size={16} /> Mark All Read
            </button>
          )}
        </div>

        <div className="glass-card" style={{ overflow: 'hidden' }}>
          {notifications.length === 0 ? (
            <div className="empty-state" style={{ padding: '4rem' }}>
              <Bell size={40} className="empty-state-icon" />
              <p className="empty-state-title">No notifications yet</p>
              <p className="empty-state-desc">Notifications will appear here when incidents are detected or analyzed</p>
            </div>
          ) : (
            notifications.map((notif) => {
              const { icon: Icon, color, bg } = ICONS[notif.type] || ICONS.new;
              return (
                <div
                  key={notif.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '1rem',
                    padding: '1rem 1.5rem',
                    borderBottom: '1px solid var(--border-subtle)',
                    background: notif.read ? 'transparent' : 'rgba(59,130,246,0.03)',
                    transition: 'background 0.2s ease',
                    cursor: 'pointer',
                  }}
                  onClick={() => markRead(notif.id)}
                >
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={18} color={color} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: 2 }}>
                      <span style={{ fontWeight: notif.read ? 500 : 700, fontSize: '0.875rem' }}>{notif.title}</span>
                      {!notif.read && <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent-primary)', flexShrink: 0 }} />}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 4 }}>{notif.message}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {formatDistanceToNow(new Date(notif.time), { addSuffix: true })}
                    </div>
                  </div>
                  <button
                    className="btn btn-icon btn-sm"
                    style={{ color: 'var(--text-muted)', background: 'transparent' }}
                    onClick={(e) => { e.stopPropagation(); dismiss(notif.id); }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}
