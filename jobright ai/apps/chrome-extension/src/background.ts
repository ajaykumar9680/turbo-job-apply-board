const API_BASE = 'http://localhost:3001/api';
const TOKEN_KEY = 'jobrightAuthToken';

chrome.runtime.onInstalled.addListener(() => {
  console.log('Jobright Turbo helper installed');
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'SET_AUTH_TOKEN') {
    void chrome.storage.local
      .set({ [TOKEN_KEY]: message.payload?.token || '' })
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err?.message }));
    return true;
  }

  if (message?.type === 'SAVE_JOB') {
    void forwardJob(message.payload)
      .then((ok) => sendResponse({ ok }))
      .catch((err) => sendResponse({ ok: false, error: err?.message }));
    return true;
  }

  return undefined;
});

async function forwardJob(payload: Record<string, unknown>) {
  const token = await readToken();
  if (!token) {
    throw new Error('Set extension auth token first');
  }

  const res = await fetch(`${API_BASE}/ext/jobs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });

  return res.ok;
}

async function readToken() {
  const found = await chrome.storage.local.get(TOKEN_KEY);
  const value = found[TOKEN_KEY];
  return typeof value === 'string' ? value : '';
}
