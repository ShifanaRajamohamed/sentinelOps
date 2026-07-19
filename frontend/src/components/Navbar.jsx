import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { RefreshCw, Search } from 'lucide-react';

const PAGE_NAMES = {
  '/dashboard': ['Dashboard', 'System Overview'],
  '/incidents': ['Incidents', 'Browse & Manage'],
  '/analytics': ['Analytics', 'Trends & Insights'],
  '/ai-assistant': ['AI Assistant', 'Intelligent Debugging'],
  '/automation': ['Workflows', 'n8n Automation'],
  '/notifications': ['Notifications', 'Alerts & Events'],
  '/settings': ['Settings', 'Configuration'],
};

export default function Navbar({ onRefresh }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [pageName, pageDesc] = PAGE_NAMES[pathname] || ['SentinelOps', ''];

  const initials = user?.full_name
    ? user.full_name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : user?.username?.[0]?.toUpperCase() || 'U';

  return (
    <header className="navbar">
      <div className="navbar-left">
        <div>
          <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>{pageName}</div>
          {pageDesc && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{pageDesc}</div>}
        </div>
      </div>

      <div className="navbar-right">
        <div className="navbar-live-indicator">
          <span className="live-dot" />
          Live Monitoring
        </div>

        {onRefresh && (
          <button onClick={onRefresh} className="btn btn-secondary btn-icon" title="Refresh data">
            <RefreshCw size={16} />
          </button>
        )}

        <div className="user-avatar">{initials}</div>
      </div>
    </header>
  );
}
