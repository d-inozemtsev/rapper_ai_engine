/**
 * Dual-mode API client:
 * - On GitHub Pages / static hosts: stays dormant (localStorage demo mode, 0 /api 404s).
 * - When served by backend/app/server.py (meta[name="rapper-backend"]) or ?api=...:
 *   syncs workspace state, uploaded files, AI chats, and MCP events with the backend.
 */

const OVERRIDE_KEY = 'rapper-api-base-override';

export function getApiBase() {
  if (typeof window === 'undefined') return null;

  try {
    const params = new URLSearchParams(window.location.search);
    const paramApi = params.get('api');
    if (paramApi !== null) {
      if (paramApi === 'local' || paramApi === 'off') {
        localStorage.removeItem(OVERRIDE_KEY);
        return null;
      }
      const clean = paramApi.replace(/\/+$/, '');
      localStorage.setItem(OVERRIDE_KEY, clean);
      return clean;
    }

    const stored = localStorage.getItem(OVERRIDE_KEY);
    if (stored) return stored;
  } catch {
    // Ignore storage read errors
  }

  const meta = document.querySelector('meta[name="rapper-backend"]');
  if (meta?.content === 'same-origin') {
    return '';
  }
  return null;
}

export function isBackendEnabled() {
  return getApiBase() !== null;
}

async function apiJson(path, options = {}) {
  const base = getApiBase();
  if (base === null) return null;
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

export async function syncWorkspaceFromServer() {
  try {
    const data = await apiJson('/api/workspace', { method: 'GET' });
    return data?.workspace?.state || null;
  } catch {
    return null;
  }
}

export async function pushWorkspaceToServer(snapshot) {
  try {
    await apiJson('/api/workspace', {
      method: 'PUT',
      body: JSON.stringify({ state: snapshot }),
    });
    return true;
  } catch {
    return false;
  }
}

export async function clearRemoteWorkspace() {
  try {
    await apiJson('/api/workspace', { method: 'DELETE' });
    return true;
  } catch {
    return false;
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

export async function uploadFileToServer(file) {
  const base = getApiBase();
  if (base === null) return null;
  const dataBase64 = await fileToBase64(file);
  const data = await apiJson('/api/files', {
    method: 'POST',
    body: JSON.stringify({
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      dataBase64,
    }),
  });
  if (!data?.file) return null;
  return {
    ...data.file,
    url: `${base}${data.file.url}`,
  };
}

export async function askAiBackend(payload) {
  const data = await apiJson('/api/ai/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data?.reply || null;
}

export async function pushMcpBackend(payload) {
  try {
    const data = await apiJson('/api/mcp/push', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data?.mcpRun || null;
  } catch {
    return null;
  }
}
