'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..','visits.js'), 'utf8');
const main = 'https://sleep-shard-atlas.brainy-coot-5188.chatgpt.site/';
const mirror = 'https://akashidx.github.io/sleep-shard-atlas/';
const endpoint = 'https://collector.invalid/count';
const optout = 'sleep-atlas:analytics-optout';
const daily = 'sleep-atlas:daily-visitor';
const start = Date.parse('2026-12-16T05:06:00Z');
const pending = ({ signal }) => new Promise((_, reject) =>
  signal.addEventListener('abort', () => reject(new Error('aborted'))));
let seed = 0;

function storage() {
  const data = new Map();
  return {
    data,
    getItem: k => data.get(k) ?? null,
    setItem: (k, value) => data.set(k, value)
  };
}

function browser({
  url = main, target = endpoint, local = storage(), session = storage(),
  visible = true, privacy = {}, answers = [], time = start, locks
} = {}) {
  let serial = 0;
  const timers = new Map();
  const calls = [];
  const events = new EventTarget();
  const doc = new EventTarget();
  doc.getElementById = () => null;
  doc.visibilityState = visible ? 'visible' : 'hidden';
  const sandbox = {
    location: new URL(url),
    document: doc,
    navigator: { locks, ...privacy },
    addEventListener: events.addEventListener.bind(events),
    Date: class extends Date { static now() { return time; } },
    setTimeout(fn, ms) {
      timers.set(++serial, { fn, due: time + ms });
      return serial;
    },
    clearTimeout: id => timers.delete(id),
    AbortController,
    crypto: { getRandomValues: data => data.fill(++seed) },
    // This VM has only a local mock. No native fetch or network modules.
    async fetch(to, options) {
      calls.push({ to, options, body: JSON.parse(options.body), at: time });
      const answer = answers.shift();
      if (answer instanceof Error) throw answer;
      if (typeof answer === 'function') return answer(options);
      return { ok: answer ?? true };
    }
  };
  sandbox.window = sandbox;
  for (const [key, store] of Object.entries({ localStorage: local, sessionStorage: session })) {
    Object.defineProperty(sandbox, key, { get() {
      if (!store) throw new Error('storage blocked');
      return store;
    } });
  }
  const context = vm.createContext(sandbox);
  const load = () => vm.runInContext(source.replace('https://sleep-atlas-counter.brainy-coot-5188.chatgpt.site/v1/visit', target), context);
  load();
  return {
    calls, timers, local, session, sandbox, load,
    emit(type, values) { events.dispatchEvent(Object.assign(new Event(type), values)); },
    visible(value) {
      doc.visibilityState = value ? 'visible' : 'hidden';
      doc.dispatchEvent(new Event('visibilitychange'));
    },
    async tick(ms = 0) {
      const end = time + ms;
      for (let i = 0; i < 100; i++) {
        const next = [...timers.entries()].sort((a, b) => a[1].due - b[1].due)[0];
        if (!next || next[1].due > end) {
          time = end;
          return;
        }
        time = next[1].due;
        timers.delete(next[0]);
        next[1].fn();
        await new Promise(resolve => setImmediate(resolve));
      }
      assert.fail('runaway timer');
    }
  };
}

test('both public paths send only the three fields in a plain credential-free POST', async () => {
  for (const url of [main + '?a=1#section', mirror]) {
    const tab = browser({ url });
    tab.load();
    await tab.tick();
    assert.equal(tab.calls.length, 1);
    const { to, options, body } = tab.calls[0];
    assert.equal(to, endpoint);
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.redirect, 'error');
    assert.deepEqual(Object.keys(options.headers), ['Content-Type']);
    assert.match(options.headers['Content-Type'], /^text\/plain(;|$)/);
    assert.deepEqual(Object.keys(body).sort(), ['day', 'view', 'visitor']);
    assert.equal(body.day, '2026-12-16');
    assert.match(body.view, /^[a-f0-9]{32}$/);
    assert.match(body.visitor, /^[a-f0-9]{32}$/);
    assert.notEqual(body.view, body.visitor);
    assert.deepEqual([...tab.local.data], [[daily, body.day + ':' + body.visitor]]);
  }
});

test('nonpublic pages, unconfigured targets and privacy opt-outs do nothing', async () => {
  const urls = [main + 'private/', mirror + 'other', 'https://akashidx.github.io/',
    'https://example.invalid/sleep-shard-atlas/', main.replace('https:', 'http:'), 'file:///index.html'];
  const local = storage();
  local.setItem(optout, '1');
  for (const options of [...urls.map(url => ({ url })), { target: '' },
    { target: 'http://collector.invalid' }, { local }, { privacy: { globalPrivacyControl: true } },
    { privacy: { doNotTrack: '1' } }, { privacy: { msDoNotTrack: 'yes' } }]) {
    const tab = browser(options);
    await tab.tick(240000);
    assert.equal(tab.calls.length, 0);
    assert.equal(tab.local.data.has(daily), false);
    assert.equal(tab.timers.size, 0);
  }
});

test('first visibility, brief hide, long hide and page cache restore count one opening', async () => {
  const tab = browser({ visible: false });
  await tab.tick(180000);
  assert.equal(tab.calls.length, 0);
  assert.equal(tab.local.data.size, 0);
  tab.visible(true);
  await tab.tick();
  tab.visible(false);
  await tab.tick(20000);
  tab.visible(true);
  await tab.tick(99999);
  assert.equal(tab.calls.length, 1);
  await tab.tick(1);
  assert.equal(tab.calls.length, 2);
  tab.visible(false);
  await tab.tick(320000);
  assert.equal(tab.calls.length, 2);
  tab.visible(true);
  await tab.tick();
  assert.equal(tab.calls.length, 3);
  tab.emit('pagehide');
  await tab.tick(360000);
  assert.equal(tab.calls.length, 3);
  tab.emit('pageshow');
  await tab.tick();
  assert.equal(tab.calls.length, 4);
  for (const { body } of tab.calls.slice(1)) {
    assert.deepEqual(body, { ...tab.calls[0].body, view: null });
  }
});

test('concurrent tabs and reloads share a daily visitor and each get a fresh view', async () => {
  const local = storage();
  local.setItem(daily, '2026-12-16:malformed');
  let queue = Promise.resolve();
  const locks = { request: (_, fn) => (queue = queue.then(fn)) };
  const tabs = [browser({ local, locks }), browser({ local, locks })];
  await Promise.all(tabs.map(t => t.tick()));
  const reload = browser({ local });
  await reload.tick();
  const events = [...tabs, reload].map(tab => tab.calls[0].body);
  assert.match(events[0].visitor, /^[a-f0-9]{32}$/);
  assert.equal(new Set(events.map(e => e.visitor)).size, 1);
  assert.equal(new Set(events.map(e => e.view)).size, 3);
});

test('blocked or read-only storage falls back to session, then memory', async () => {
  const session = storage();
  const readOnly = { getItem: () => null, setItem() { throw new Error('full'); } };
  const a = browser({ local: null, session });
  await a.tick();
  const b = browser({ local: readOnly, session });
  await b.tick();
  assert.equal(a.calls[0].body.visitor, b.calls[0].body.visitor);
  assert.ok(session.getItem(daily));
  const c = browser({ local: null, session: null });
  await c.tick(240000);
  assert.equal(c.calls.length, 3);
  assert.equal(new Set(c.calls.map(e => e.body.visitor)).size, 1);
});

test('network and HTTP failures reuse the same view until success', async () => {
  const tab = browser({ answers: [new Error('offline'), false, true, false, true] });
  await tab.tick(280000);
  assert.deepEqual(tab.calls.map(c => c.at - start), [0, 10000, 40000, 160000, 280000]);
  const [first, retry, lastRetry, beat, later] = tab.calls.map(c => c.body);
  assert.ok(first.view);
  assert.deepEqual(first, retry);
  assert.deepEqual(first, lastRetry);
  assert.equal(beat.view, null);
  assert.equal(later.view, null);
});

test('a stalled POST times out and retries with the same view only while visible', async () => {
  const tab = browser({ answers: [pending] });
  await tab.tick(15000);
  assert.equal(tab.calls[0].options.signal.aborted, true);
  tab.visible(false);
  await tab.tick(60000);
  assert.equal(tab.calls.length, 1);
  tab.visible(true);
  await tab.tick();
  assert.deepEqual(tab.calls[1].body, tab.calls[0].body);
});

test('rechecking visibility and privacy after a queued lock prevents late sends', async () => {
  for (const action of ['background', 'privacy', 'path']) {
    let grant;
    const locks = { request: (_, read) => new Promise(resolve => { grant = () => resolve(read()); }) };
    const tab = browser({ locks });
    await tab.tick();
    if (action === 'background') tab.visible(false);
    if (action === 'privacy') tab.sandbox.navigator.globalPrivacyControl = true;
    if (action === 'path') tab.sandbox.location.pathname = '/other/';
    grant();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(tab.calls.length, 0);
    assert.equal(tab.local.data.size, 0);
    assert.equal(tab.timers.size, 0);
    if (action === 'background') {
      tab.sandbox.navigator.locks = undefined;
      tab.visible(true);
      await tab.tick();
      assert.ok(tab.calls[0].body.view);
    }
  }
});

test('Beijing midnight rotates the visitor without another view, even during a retry', async () => {
  for (const ok of [true, false]) {
    const tab = browser({ time: Date.parse('2026-12-31T15:59:58Z'), answers: [ok] });
    await tab.tick(1999);
    assert.equal(tab.calls.length, 1);
    await tab.tick(1);
    const [before, after] = tab.calls.map(c => c.body);
    assert.equal(before.day, '2026-12-31');
    assert.equal(after.day, '2027-01-01');
    assert.notEqual(before.visitor, after.visitor);
    assert.equal(after.view, null);
  }
});

test('opt-out stops scheduling, including in another tab and during an in-flight POST', async () => {
  const here = browser();
  await here.tick();
  here.local.setItem(optout, '1');
  await here.tick(360000);
  assert.equal(here.calls.length, 1);
  assert.equal(here.timers.size, 0);
  const other = browser({ answers: [pending] });
  await other.tick();
  other.local.setItem(optout, '1');
  other.emit('storage', { key: optout });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(other.calls[0].options.signal.aborted, true);
  await other.tick(360000);
  assert.equal(other.calls.length, 1);
  assert.equal(other.timers.size, 0);
});
