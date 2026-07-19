// SentinelOps AI – Service Worker (MV3 Background)
// Receives incidents from content scripts and forwards to FastAPI backend

const DEFAULT_CONFIG = {
  enabled: true,
  apiUrl: 'http://localhost:8000',
  authToken: '',
  incidentCount: 0,
};

let config = { ...DEFAULT_CONFIG };
const incidentQueue = [];
let isSending = false;

// ── Load Config on Start ──────────────────────────────────────────────────────
chrome.storage.sync.get(DEFAULT_CONFIG, (stored) => {
  config = { ...DEFAULT_CONFIG, ...stored };
  console.log('[SentinelOps SW] Service Worker started. Monitoring:', config.enabled);
});

// ── Listen to config changes ──────────────────────────────────────────────────
chrome.storage.onChanged.addListener((changes) => {
  for (const [key, { newValue }] of Object.entries(changes)) {
    config[key] = newValue;
  }
});

// ── Message Handler ───────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'NEW_INCIDENT') {
    if (!config.enabled) return;
    const incident = {
      ...message.incident,
      url: message.incident.url || sender.tab?.url,
      page_title: message.incident.page_title || sender.tab?.title,
    };
    queueIncident(incident);
    sendResponse({ received: true });
  }

  if (message.type === 'GET_STATUS') {
    sendResponse({
      enabled: config.enabled,
      apiUrl: config.apiUrl,
      incidentCount: config.incidentCount,
      queueLength: incidentQueue.length,
    });
  }

  if (message.type === 'TOGGLE_MONITORING') {
    config.enabled = !config.enabled;
    chrome.storage.sync.set({ enabled: config.enabled });
    sendResponse({ enabled: config.enabled });
  }

  return true; // Keep channel open for async response
});

// ── Incident Queue & Flush ────────────────────────────────────────────────────
function queueIncident(incident) {
  incidentQueue.push(incident);
  if (!isSending) {
    flushQueue();
  }
}

async function flushQueue() {
  if (isSending || incidentQueue.length === 0) return;
  isSending = true;

  while (incidentQueue.length > 0) {
    const incident = incidentQueue.shift();
    try {
      await sendToBackend(incident);
      config.incidentCount += 1;
      chrome.storage.sync.set({ incidentCount: config.incidentCount });

      // Show notification for critical-looking errors
      if (shouldNotify(incident)) {
        showNotification(incident);
      }
    } catch (err) {
      console.error('[SentinelOps SW] Failed to send incident:', err.message);
      // Re-queue with delay for network errors
      if (err.name !== 'AbortError') {
        incidentQueue.unshift(incident);
        await sleep(5000);
        break;
      }
    }
  }
  isSending = false;
}

async function sendToBackend(incident) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  const headers = { 'Content-Type': 'application/json' };
  if (config.authToken) {
    headers['Authorization'] = `Bearer ${config.authToken}`;
  }

  try {
    const response = await fetch(`${config.apiUrl}/api/incidents`, {
      method: 'POST',
      headers,
      body: JSON.stringify(incident),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) {
      throw new Error(`Backend responded with ${response.status}`);
    }
    const data = await response.json();
    console.log(`[SentinelOps SW] Incident #${data.id} created – ${incident.error_type}`);
    return data;
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}

function shouldNotify(incident) {
  const severity = incident.severity || '';
  const errorType = incident.error_type || '';
  return (
    severity === 'critical' ||
    errorType === 'cors_error' ||
    (incident.http_status && incident.http_status >= 500)
  );
}

function showNotification(incident) {
  const title = incident.title || incident.error_message?.slice(0, 80);
  chrome.notifications.create({
    type: 'basic',
    iconUrl: '../icons/icon48.png',
    title: '⚠️ SentinelOps AI – Incident Detected',
    message: title || 'Browser incident captured and sent for AI analysis',
    priority: 2,
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

console.log('[SentinelOps AI] Service Worker initialized');
