// SentinelOps AI – Content Script (Monitor)
// Injected at document_start into every page
// Monitors: console.error, window.onerror, unhandledrejection, fetch failures, XHR failures

(function () {
  'use strict';

  // ── Config (synced from storage) ─────────────────────────────────────────────
  const config = {
    enabled: true,
    apiUrl: 'http://localhost:8000',
    captureConsoleErrors: true,
    captureJsExceptions: true,
    captureNetworkFailures: true,
    captureCorsErrors: true,
    captureUnhandledRejections: true,
    captureStackTrace: true,
    deduplication: true,
    deduplicationWindow: 60, // seconds
  };

  // Deduplication cache
  const recentErrors = new Map();

  function isDuplicate(key) {
    if (!config.deduplication) return false;
    const now = Date.now();
    const last = recentErrors.get(key);
    if (last && (now - last) < config.deduplicationWindow * 1000) return true;
    recentErrors.set(key, now);
    return false;
  }

  function getBrowserInfo() {
    return {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      language: navigator.language,
      cookieEnabled: navigator.cookieEnabled,
      onLine: navigator.onLine,
    };
  }

  function sendIncident(incident) {
    // Send to background service worker via chrome.runtime.sendMessage
    try {
      chrome.runtime.sendMessage({ type: 'NEW_INCIDENT', incident });
    } catch (e) {
      // Extension context may be invalidated after reload
    }
  }

  // ── 1. Console Error Override ─────────────────────────────────────────────────
  if (config.captureConsoleErrors) {
    const originalError = console.error.bind(console);
    console.error = function (...args) {
      originalError(...args);
      const message = args.map((a) => {
        try { return typeof a === 'object' ? JSON.stringify(a) : String(a); }
        catch { return String(a); }
      }).join(' ');

      if (isDuplicate(`console_error:${message}`)) return;

      sendIncident({
        error_message: message.slice(0, 2000),
        error_type: 'console_error',
        url: window.location.href,
        page_title: document.title,
        browser_info: getBrowserInfo(),
        timestamp: new Date().toISOString(),
      });
    };
  }

  // ── 2. Global JS Exception ────────────────────────────────────────────────────
  if (config.captureJsExceptions) {
    window.addEventListener('error', (event) => {
      const message = event.message || 'Unknown JavaScript Error';
      const key = `js_exception:${message}:${event.filename}:${event.lineno}`;
      if (isDuplicate(key)) return;

      const stackTrace = event.error?.stack || `at ${event.filename}:${event.lineno}:${event.colno}`;

      sendIncident({
        title: `JS Exception: ${message.slice(0, 100)}`,
        error_message: message,
        stack_trace: config.captureStackTrace ? stackTrace : null,
        error_type: 'js_exception',
        url: window.location.href,
        page_title: document.title,
        browser_info: { ...getBrowserInfo(), filename: event.filename, line: event.lineno },
        timestamp: new Date().toISOString(),
      });
    }, true);
  }

  // ── 3. Unhandled Promise Rejections ──────────────────────────────────────────
  if (config.captureUnhandledRejections) {
    window.addEventListener('unhandledrejection', (event) => {
      const reason = event.reason;
      let message = 'Unhandled Promise Rejection';
      let stack = null;

      if (reason instanceof Error) {
        message = reason.message || message;
        stack = reason.stack;
      } else if (typeof reason === 'string') {
        message = reason;
      } else {
        try { message = JSON.stringify(reason); } catch {}
      }

      const key = `unhandled_rejection:${message}`;
      if (isDuplicate(key)) return;

      sendIncident({
        title: `Unhandled Rejection: ${message.slice(0, 100)}`,
        error_message: message,
        stack_trace: config.captureStackTrace ? stack : null,
        error_type: 'unhandled_rejection',
        url: window.location.href,
        page_title: document.title,
        browser_info: getBrowserInfo(),
        timestamp: new Date().toISOString(),
      });
    });
  }

  // ── 4. Fetch API Monitoring ───────────────────────────────────────────────────
  if (config.captureNetworkFailures) {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async function (input, init) {
      const requestUrl = typeof input === 'string' ? input : input?.url || '';
      const method = init?.method || (typeof input === 'object' ? input.method : null) || 'GET';

      try {
        const response = await originalFetch(input, init);

        if (!response.ok) {
          const key = `network_failure:${method}:${requestUrl}:${response.status}`;
          if (!isDuplicate(key)) {
            const isCors = response.type === 'opaque';
            sendIncident({
              title: `${method} ${response.status} – ${requestUrl.slice(0, 100)}`,
              error_message: `HTTP ${response.status} ${response.statusText} – ${requestUrl}`,
              error_type: isCors ? 'cors_error' : 'network_failure',
              http_status: response.status,
              http_method: method,
              network_url: requestUrl,
              url: window.location.href,
              page_title: document.title,
              browser_info: getBrowserInfo(),
              timestamp: new Date().toISOString(),
            });
          }
        }
        return response;
      } catch (err) {
        const key = `fetch_error:${method}:${requestUrl}:${err.message}`;
        if (!isDuplicate(key)) {
          const isCors = err.message?.toLowerCase().includes('cors') ||
                         err.message?.toLowerCase().includes('cross-origin');
          sendIncident({
            title: `Fetch Error: ${err.message?.slice(0, 100)}`,
            error_message: `${err.name}: ${err.message} – URL: ${requestUrl}`,
            stack_trace: config.captureStackTrace ? err.stack : null,
            error_type: isCors ? 'cors_error' : 'network_failure',
            http_method: method,
            network_url: requestUrl,
            url: window.location.href,
            page_title: document.title,
            browser_info: getBrowserInfo(),
            timestamp: new Date().toISOString(),
          });
        }
        throw err;
      }
    };
  }

  // ── 5. XMLHttpRequest Monitoring ─────────────────────────────────────────────
  if (config.captureNetworkFailures) {
    const OriginalXHR = window.XMLHttpRequest;
    function PatchedXHR() {
      const xhr = new OriginalXHR();
      let _method = 'GET';
      let _url = '';

      const originalOpen = xhr.open.bind(xhr);
      xhr.open = function (method, url, ...rest) {
        _method = method;
        _url = url;
        return originalOpen(method, url, ...rest);
      };

      xhr.addEventListener('load', function () {
        if (xhr.status >= 400) {
          const key = `xhr_failure:${_method}:${_url}:${xhr.status}`;
          if (!isDuplicate(key)) {
            sendIncident({
              title: `XHR ${xhr.status} – ${_url.slice(0, 100)}`,
              error_message: `XHR ${_method} ${xhr.status} ${xhr.statusText} – ${_url}`,
              error_type: 'network_failure',
              http_status: xhr.status,
              http_method: _method,
              network_url: _url,
              url: window.location.href,
              page_title: document.title,
              browser_info: getBrowserInfo(),
              timestamp: new Date().toISOString(),
            });
          }
        }
      });

      xhr.addEventListener('error', function () {
        const key = `xhr_error:${_method}:${_url}`;
        if (!isDuplicate(key)) {
          sendIncident({
            title: `XHR Network Error – ${_url.slice(0, 100)}`,
            error_message: `XHR network error – ${_method} ${_url}`,
            error_type: 'network_failure',
            http_method: _method,
            network_url: _url,
            url: window.location.href,
            page_title: document.title,
            browser_info: getBrowserInfo(),
            timestamp: new Date().toISOString(),
          });
        }
      });

      return xhr;
    }
    PatchedXHR.prototype = OriginalXHR.prototype;
    window.XMLHttpRequest = PatchedXHR;
  }

  // ── 6. Resource Load Errors ───────────────────────────────────────────────────
  window.addEventListener('error', (event) => {
    const target = event.target;
    if (target && target !== window && (target.tagName === 'SCRIPT' || target.tagName === 'LINK' || target.tagName === 'IMG')) {
      const src = target.src || target.href || '';
      const key = `resource_error:${target.tagName}:${src}`;
      if (isDuplicate(key)) return;

      sendIncident({
        title: `Resource Load Error: ${target.tagName} ${src.slice(0, 80)}`,
        error_message: `Failed to load ${target.tagName.toLowerCase()}: ${src}`,
        error_type: 'resource_error',
        network_url: src,
        url: window.location.href,
        page_title: document.title,
        browser_info: getBrowserInfo(),
        timestamp: new Date().toISOString(),
      });
    }
  }, true);

  console.log('[SentinelOps AI] Browser monitoring active on', window.location.hostname);
})();
