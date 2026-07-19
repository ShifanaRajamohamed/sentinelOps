// SentinelOps AI – Popup Script

const monitorToggle = document.getElementById('monitorToggle');
const incidentCount = document.getElementById('incidentCount');
const queueCount = document.getElementById('queueCount');
const apiUrlInput = document.getElementById('apiUrl');
const authTokenInput = document.getElementById('authToken');
const saveBtn = document.getElementById('saveBtn');
const dashboardBtn = document.getElementById('dashboardBtn');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const errorBanner = document.getElementById('errorBanner');

// Load stored config
chrome.storage.sync.get(
  { enabled: true, apiUrl: 'http://localhost:8000', authToken: '', incidentCount: 0 },
  (data) => {
    monitorToggle.checked = data.enabled;
    apiUrlInput.value = data.apiUrl;
    authTokenInput.value = data.authToken;
    updateStatus(data.enabled);
  }
);

// Get live status from service worker
chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (response) => {
  if (response) {
    incidentCount.textContent = response.incidentCount || 0;
    queueCount.textContent = response.queueLength || 0;
  }
});

// Toggle monitoring
monitorToggle.addEventListener('change', () => {
  chrome.runtime.sendMessage({ type: 'TOGGLE_MONITORING' }, (response) => {
    updateStatus(response?.enabled ?? monitorToggle.checked);
    chrome.storage.sync.set({ enabled: monitorToggle.checked });
  });
});

// Save settings
saveBtn.addEventListener('click', () => {
  const apiUrl = apiUrlInput.value.trim().replace(/\/$/, '');
  const authToken = authTokenInput.value.trim();

  chrome.storage.sync.set({ apiUrl, authToken }, () => {
    saveBtn.textContent = '✅ Saved!';
    saveBtn.style.background = 'linear-gradient(135deg, #10b981, #059669)';
    setTimeout(() => {
      saveBtn.textContent = '💾 Save';
      saveBtn.style.background = '';
    }, 2000);
  });
});

// Open dashboard
dashboardBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: 'http://localhost:5173/dashboard' });
});

function updateStatus(enabled) {
  monitorToggle.checked = enabled;
  if (enabled) {
    statusDot.className = 'status-dot active';
    statusText.className = 'status-text active';
    statusText.textContent = 'Monitoring Active';
  } else {
    statusDot.className = 'status-dot inactive';
    statusText.className = 'status-text inactive';
    statusText.textContent = 'Monitoring Paused';
  }
}

function showError(msg) {
  errorBanner.style.display = 'block';
  errorBanner.textContent = msg;
  setTimeout(() => { errorBanner.style.display = 'none'; }, 4000);
}

// Auto-refresh stats every 2s
setInterval(() => {
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (response) => {
    if (response) {
      incidentCount.textContent = response.incidentCount || 0;
      queueCount.textContent = response.queueLength || 0;
    }
  });
}, 2000);
