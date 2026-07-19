import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('sentinelops_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 – clear token and redirect
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('sentinelops_token');
      localStorage.removeItem('sentinelops_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authApi = {
  register: (data) => api.post('/api/auth/register', data),
  login: (data) => api.post('/api/auth/login/json', data),
  me: () => api.get('/api/auth/me'),
};

// ── Incidents ─────────────────────────────────────────────────────────────────
export const incidentsApi = {
  list: (params) => api.get('/api/incidents', { params }),
  get: (id) => api.get(`/api/incidents/${id}`),
  create: (data) => api.post('/api/incidents', data),
  update: (id, data) => api.patch(`/api/incidents/${id}`, data),
  delete: (id) => api.delete(`/api/incidents/${id}`),
  reanalyze: (id) => api.post(`/api/incidents/${id}/reanalyze`),
  stats: () => api.get('/api/incidents/stats'),
};

// ── AI ────────────────────────────────────────────────────────────────────────
export const aiApi = {
  getAnalysis: (incidentId) => api.get(`/api/ai/analysis/${incidentId}`),
  chat: (incidentId, question) => api.post(`/api/ai/chat/${incidentId}`, { question }),
  getChatHistory: (incidentId) => api.get(`/api/ai/chat/${incidentId}/history`),
  findSimilar: (errorMessage, k = 3) => api.post('/api/ai/similar', { error_message: errorMessage, k }),
};

// ── Analytics ─────────────────────────────────────────────────────────────────
export const analyticsApi = {
  overview: () => api.get('/api/analytics/overview'),
  trends: (days = 7) => api.get('/api/analytics/trends', { params: { days } }),
  severityDist: () => api.get('/api/analytics/severity-distribution'),
  errorTypes: () => api.get('/api/analytics/error-types'),
  topPages: () => api.get('/api/analytics/top-pages'),
  recentIncidents: (limit = 5) => api.get('/api/analytics/recent-incidents', { params: { limit } }),
  aiStats: () => api.get('/api/analytics/ai-stats'),
};

// ── Automation ────────────────────────────────────────────────────────────────
export const automationApi = {
  jira: (data) => api.post('/api/automation/jira', data),
  slack: (data) => api.post('/api/automation/slack', data),
  report: (data) => api.post('/api/automation/report', data),
  webhook: (data) => api.post('/api/automation/webhook', data),
};

export default api;
