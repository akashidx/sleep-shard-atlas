// GitHub Pages only. Leave the document, telemetry and all user URLs to the browser.
'use strict';
const scope = 'https://akashidx.github.io/sleep-shard-atlas/';
const prefix = 'sleep-shard-atlas:assets:';
const name = prefix + '1';

function assetTag(request) {
  if (request.method !== 'GET' || request.mode === 'navigate' ||
      request.cache === 'no-store' || request.headers.has('range') ||
      request.headers.has('authorization') || !request.url.startsWith(scope)) return;
  const path = request.url.slice(scope.length);
  // Static bundle versions and portrait filenames are prefixes of their SHA-256.
  return /^(?!visits\.js|atlas-cache\.js)[\w.-]+\.(?:js|css|woff2|webp|svg)\?v=([0-9a-f]{12})$/.exec(path)?.[1]
    || /^folio\/([a-f0-9]{16})\.webp$/.exec(path)?.[1]
    || /^assets\/[a-f0-9]{2}\/([a-f0-9]{20})\.(?:png|webp)$/.exec(path)?.[1];
}

async function save(cache, request, response, tag) {
  // A rollout can briefly serve a previous build at the new versioned URL.
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  if (!hex.startsWith(tag)) return;
  await cache.put(request, response);
  if (tag.length === 12) {
    const versions = await cache.keys(request, {ignoreSearch:true});
    await Promise.all(versions.slice(0,-2).map(old => cache.delete(old)));
  }
}

function cacheable(response) {
  return response.status === 200 && !response.redirected &&
    !/\b(?:no-store|private|no-cache)\b/i.test(response.headers.get('cache-control')) &&
    !/text\/html/i.test(response.headers.get('content-type'));
}

// The initial page can finish its requests before a new worker takes control.
// Copy only already-downloaded files from HTTP cache, never re-request a miss.
async function warm(urls) {
  const cache = await caches.open(name);
  for (const url of new Set(urls.slice(0,30))) {
    if (typeof url !== 'string' || !url.startsWith(scope)) continue;
    try {
      const request = new Request(url,{mode:'same-origin',cache:'only-if-cached',redirect:'error'});
      const tag = assetTag(request);
      if (!tag || request.cache !== 'only-if-cached' || await cache.match(request)) continue;
      const response = await fetch(request);
      if (cacheable(response)) await save(cache,request,response,tag);
    } catch { /* HTTP cache misses and unavailable storage are fine. */ }
  }
}

if (self.registration.scope === scope) {
  self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
  self.addEventListener('activate', event => event.waitUntil((async () => {
    await self.clients.claim();
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== name).map(k => caches.delete(k)));
  })()));
  self.addEventListener('message', event => {
    if (event.source?.url?.startsWith(scope) && event.data?.type === 'warm' &&
        Array.isArray(event.data.urls)) event.waitUntil(warm(event.data.urls).catch(()=>{}));
  });
  self.addEventListener('fetch', event => {
    const request = event.request;
    const tag = assetTag(request);
    if (!tag) return;
    const result = (async () => {
      const cache = await caches.open(name).catch(() => null);
      if (cache && request.cache !== 'reload' && request.cache !== 'no-cache') {
        const hit = await cache.match(request).catch(() => null);
        if (hit) return {response:hit};
      }
      const response = await fetch(request);
      if (!cache || !cacheable(response)) return {response};
      return {response, write:save(cache, request, response.clone(), tag)};
    })();
    // Never delay rendering on disk I/O or make a storage quota error fail the page.
    event.respondWith(result.then(r => r.response));
    event.waitUntil(result.then(r => r.write).catch(() => {}));
  });
}
