(() => {
  'use strict';

  const endpoint = 'https://sleep-atlas-counter.brainy-coot-5188.chatgpt.site/v1/visit';
  const key = 'sleep-atlas:daily-visitor';
  const optout = 'sleep-atlas:analytics-optout';
  const installed = Symbol.for('sleep-atlas:visits');
  const interval = 120000;

  const privacy = document.getElementById('atlas-privacy');
  const toggle = document.getElementById('atlas-tracking');
  const status = document.getElementById('atlas-tracking-state');
  const blocked = () => navigator.globalPrivacyControl ||
    [navigator.doNotTrack, window.doNotTrack, navigator.msDoNotTrack].some(v => v === '1' || v === 1 || v === 'yes');
  let stopped = false;
  function optedOut() {
    for (const name of ['localStorage','sessionStorage']) {
      try { if (window[name].getItem(optout) === '1') return true; } catch {}
    }
    return stopped;
  }
  function updatePrivacy() {
    if (!toggle || !privacy || !status) return;
    privacy.hidden = false;
    toggle.disabled = !!blocked();
    toggle.checked = !blocked() && !optedOut();
    status.textContent = blocked() ? '浏览器已请求停止跟踪，本页不参与统计。' :
      toggle.checked ? '已开启' : '已关闭';
  }
  updatePrivacy();
  window.addEventListener('storage', updatePrivacy);
  toggle?.addEventListener('change', () => {
    stopped = !toggle.checked;
    let persisted = false;
    for (const name of ['localStorage','sessionStorage']) {
      try {
        const storage = window[name];
        if (stopped) {
          storage.setItem(optout,'1');
          storage.removeItem(key);
        } else storage.removeItem(optout);
        persisted = true;
        if (name === 'localStorage' && stopped) {
          try { window.sessionStorage.removeItem(optout); window.sessionStorage.removeItem(key); } catch {}
          break;
        }
      } catch {}
    }
    updatePrivacy();
    if (!persisted) status.textContent += '，仅对当前页面有效';
    if (window[installed]) window.dispatchEvent(new Event('atlas-analytics-change'));
    else if (!stopped) status.textContent += '，重新打开页面后生效';
  });

  function allowed() {
    const { origin, pathname } = location;
    if (!(origin === 'https://sleep-shard-atlas.brainy-coot-5188.chatgpt.site' && pathname === '/') &&
        !(origin === 'https://akashidx.github.io' && pathname === '/sleep-shard-atlas/')) return false;
    return !blocked() && !optedOut();
  }

  if (!endpoint.startsWith('https://') || window[installed] || !window.crypto?.getRandomValues ||
      !window.fetch || !window.AbortController || !allowed()) return;
  window[installed] = true;

  const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
    n => n.toString(16).padStart(2, '0')).join('');

  let memory = '';
  function identity() {
    if (!visible() || !allowed()) return;
    const day = today();
    const valid = value => value && value.startsWith(day + ':') && /^[a-f0-9]{32}$/.test(value.slice(11));
    const current = () => valid(memory) ? memory : (memory = day + ':' + randomId());
    for (const name of ['localStorage', 'sessionStorage']) {
      try {
        const store = window[name];
        let value = store.getItem(key);
        if (!valid(value)) {
          store.setItem(key, current());
          value = store.getItem(key);
        }
        if (valid(value)) {
          memory = value;
          break;
        }
      } catch { /* Storage may be blocked or full. */ }
    }
    return { day, visitor: current().slice(11) };
  }

  let paused = false, busy = false, due = 0, timer, request;
  let openedOn, view = null, retries = 0;
  const visible = () => !paused && document.visibilityState === 'visible';

  function schedule() {
    clearTimeout(timer);
    if (!allowed()) {
      request?.abort();
      return;
    }
    if (!busy && visible()) timer = setTimeout(send, Math.max(0, due - Date.now()));
  }

  async function send() {
    if (busy || !visible() || !allowed()) return;
    busy = true;
    let timeout;
    try {
      // Serialize only the storage operation when several tabs open together.
      let id;
      try { id = await navigator.locks?.request(key, identity); } catch {}
      if (!visible() || !allowed()) return;
      if (id?.day !== today()) id = identity();
      if (!id) return;
      const { day, visitor } = id;
      if (!openedOn) {
        view = randomId();
        openedOn = day;
      }
      // Never carry a pending page view into a new Beijing day.
      if (openedOn !== day) view = null;
      due = Math.min(Date.now() + interval, Date.parse(day + 'T16:00:00Z'));
      request = new AbortController();
      timeout = setTimeout(() => request.abort(), 15000);
      const result = await fetch(endpoint, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ day, visitor, view }),
        signal: request.signal,
        keepalive: true
      });
      if (result.ok) view = null;
    } catch {
      // Back off even if a browser API failed before the POST was prepared.
      if (!request) due = Date.now() + interval;
    } finally {
      clearTimeout(timeout);
      request = undefined;
      if (view && retries < 2) due = Math.min(due, Date.now() + [10000, 30000][retries++]);
      busy = false;
      schedule();
    }
  }

  window.addEventListener('atlas-analytics-change', schedule);
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('pagehide', () => { paused = true; clearTimeout(timer); });
  window.addEventListener('pageshow', () => { paused = false; schedule(); });
  window.addEventListener('storage', event => {
    if (event.key === optout || event.key === null) schedule();
  });
  schedule();
})();
