function extractJob() {
  const title = document.querySelector('h1, h2')?.textContent?.trim() || document.title;
  const company = document
    .querySelector('[data-company], .company, .jobs-unified-top-card__company-name')
    ?.textContent?.trim();
  const location = document
    .querySelector('[data-location], .location, .jobs-unified-top-card__bullet')
    ?.textContent?.trim();

  return {
    title,
    company,
    location,
    url: window.location.href,
    scrapedAt: new Date().toISOString()
  };
}

function injectButtons() {
  if (document.getElementById('jobright-save-btn')) {
    return;
  }

  const save = document.createElement('button');
  save.id = 'jobright-save-btn';
  save.textContent = 'Save to Jobright';
  stylePrimary(save);
  save.style.bottom = '20px';
  save.onclick = () => saveJob();

  const setToken = document.createElement('button');
  setToken.id = 'jobright-token-btn';
  setToken.textContent = 'Set Jobright Token';
  styleSecondary(setToken);
  setToken.style.bottom = '66px';
  setToken.onclick = () => configureToken();

  document.body.appendChild(save);
  document.body.appendChild(setToken);
}

function stylePrimary(btn: HTMLButtonElement) {
  btn.style.position = 'fixed';
  btn.style.right = '20px';
  btn.style.zIndex = '99999';
  btn.style.background = '#d44b2f';
  btn.style.color = '#fff';
  btn.style.border = 'none';
  btn.style.padding = '10px 14px';
  btn.style.borderRadius = '10px';
  btn.style.boxShadow = '0 10px 25px rgba(212,75,47,0.33)';
  btn.style.cursor = 'pointer';
}

function styleSecondary(btn: HTMLButtonElement) {
  stylePrimary(btn);
  btn.style.background = '#2a8e7f';
  btn.style.boxShadow = '0 10px 25px rgba(42,142,127,0.3)';
}

function configureToken() {
  const token = window.prompt('Paste your Jobright JWT token');
  if (!token) {
    return;
  }

  chrome.runtime.sendMessage({ type: 'SET_AUTH_TOKEN', payload: { token } }, (response) => {
    notify(response?.ok ? 'Token saved' : 'Token save failed');
  });
}

function saveJob() {
  const job = extractJob();
  chrome.runtime.sendMessage({ type: 'SAVE_JOB', payload: job }, (response) => {
    if (response?.ok) {
      notify('Saved to Jobright');
    } else {
      notify(response?.error || 'Save failed');
    }
  });
}

function notify(text: string) {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.position = 'fixed';
  el.style.bottom = '112px';
  el.style.right = '20px';
  el.style.background = '#132121';
  el.style.color = '#fff';
  el.style.padding = '8px 12px';
  el.style.borderRadius = '8px';
  el.style.zIndex = '99999';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}

injectButtons();
