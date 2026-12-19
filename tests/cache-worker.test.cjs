// Offline model of the mirror's service worker, using real Request/Response bodies.
'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createHash,webcrypto} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname,'..','atlas-cache.js'),'utf8');
const scope = 'https://akashidx.github.io/sleep-shard-atlas/';
const digest = body => createHash('sha256').update(body).digest('hex');
const url = (body,file='atlas-tools.js') => scope+file+'?v='+digest(body).slice(0,12);

function worker(root=scope) {
  const handlers = {}, stored = new Map(), requests = [], removed = [], cacheReads=[], httpCache=new Map();
  const cache = {
    async match(r) {return stored.get(r.url)?.clone()},
    async put(r,response) {stored.set(r.url, response)},
    async keys(r) {
      return [...stored.keys()].filter(u=>!r || u.split('?')[0]===r.url.split('?')[0]).map(u=>new Request(u));
    },
    async delete(r) {return stored.delete(r.url)}
  };
  const caches = {
    async open() {return cache},
    async keys() {return ['another-app','sleep-shard-atlas:assets:0','sleep-shard-atlas:assets:1']},
    async delete(key) {removed.push(key)}
  };
  const self = {
    registration:{scope:root},
    addEventListener(type, fn) {handlers[type]=fn},
    clients:{async claim() {}},
    async skipWaiting() {}
  };
  let answer;
  async function fetch(request) {
    if (request.cache==='only-if-cached' && request.mode==='same-origin' && request.redirect==='error') {
      cacheReads.push(request.url);
      if(!httpCache.has(request.url))throw new TypeError('http cache miss');
      return new Response(httpCache.get(request.url));
    }
    requests.push(request.url);
    if(answer instanceof Error) throw answer;
    return answer;
  }
  vm.runInNewContext(source,{self,crypto:webcrypto,Request,Response,URL,caches,fetch});
  async function get(href, body, options, init) {
    answer = body instanceof Error ? body : new Response(body,init);
    let response, done;
    handlers.fetch({request:new Request(href,options),respondWith(p){response=p},waitUntil(p){done=p}});
    await done;
    return response;
  }
  function warm(urls,from=scope) {
    let task;
    handlers.message({source:{url:from},data:{type:'warm',urls},waitUntil(p){task=p}});
    return task;
  }
  return {get,handlers,cache,caches,requests,removed,stored,warm,cacheReads,httpCache};
}

test('mirror cache is isolated and bypasses documents, tracking, user parameters and partial content',async()=>{
  for (const base of ['https://example.com/sleep-shard-atlas/',scope+'other/',new URL('/',scope).href]) {
    assert.deepEqual(Object.keys(worker(base).handlers),[]);
  }
  const {get,handlers,requests,removed}=worker();
  let activation;
  handlers.activate({waitUntil(p){activation=p}});
  await activation;
  assert.deepEqual(removed,['sleep-shard-atlas:assets:0']);
  for (const href of [scope,scope+'?squad=a',scope+'index.html',scope+'v1/visit',scope+'atlas-ui.css',
    url('a','visits.js'),url('a','atlas-cache.js'),url('a')+'&squad=x',url('a')+'1',
    url('a','folder/private.js'),url('a').replace(scope,'https://example.com/'),
    url('a').replace(scope,scope.slice(0,-1)+'-other/'),scope+'assets/shop/bundle.png',
    scope+'assets/aa/aaaabcde123456789abc.png?session=123']) {
    assert.equal(await get(href,'a'),undefined,href);
  }
  for(const opts of [{method:'POST'},{headers:{Range:'bytes=10-20'}},{headers:{Authorization:'test-only'}},{cache:'no-store'}]) {
    assert.equal(await get(url('a'),'a',opts),undefined);
  }
  assert.equal(requests.length,0);
});

test('hashed resources work from cache after first access and an explicit refresh still reaches the network',async()=>{
  const {get,requests,stored}=worker();
  const body='icon';
  const tag=digest(body);
  const paths=['rows-snoozing.js','atlas-ui.css','nunito.woff2','mark.svg','night-864.webp'].map(f=>url(body,f));
  paths.push(scope+'assets/'+tag.slice(0,2)+'/'+tag.slice(0,20)+'.png');
  for(const href of paths) {
    assert.equal(await (await get(href,body)).text(),body);
    assert.equal(await (await get(href,new Error('offline'))).text(),body);
  }
  assert.equal(requests.length,paths.length);
  assert.equal(stored.size,paths.length);
  await get(paths[0],body,{cache:'reload'});
  assert.equal(requests.length,paths.length+1);
});

test('rollout mismatches, 404, private responses and HTML never persist',async()=>{
  const {get,stored}=worker();
  await get(url('new'),'old');
  await get(url('missing'),'missing',{}, {status:404});
  await get(url('doc'),'doc',{}, {headers:{'Content-Type':'text/html;charset=UTF-8'}});
  for (const policy of ['no-store','private, max-age=1','NO-CACHE']) {
    await get(url('data'),'data',{}, {headers:{'cache-control':policy}});
  }
  assert.equal(stored.size,0);
  for (const body of ['v1','v2','v3']) await get(url(body),body);
  assert.deepEqual([...stored.keys()],[url('v2'),url('v3')]);
});

test('cache failures never break a network response or cause a duplicate fetch',async()=>{
  const {get,cache,caches,requests}=worker();
  cache.put=async()=>{throw new Error('quota')};
  assert.equal(await (await get(url('full'),'full')).text(),'full');
  caches.open=async()=>{throw new Error('storage unavailable')};
  assert.equal(await (await get(url('fresh'),'fresh')).text(),'fresh');
  await assert.rejects(get(url('fresh'),new Error('no connection')),/no connection/);
  assert.equal(requests.length,3);
});

test('first-load priming reads the HTTP cache only and never falls back to the network',async()=>{
  const {get,stored,warm,requests,cacheReads,httpCache}=worker();
  const one=url('js'), two=url('css','atlas-ui.css'), missing=url('absent');
  httpCache.set(one,'js');httpCache.set(two,'css');
  await warm([one],scope.replace('sleep-shard-atlas','other'));
  await warm([one],'https://example.org/');
  assert.equal(cacheReads.length,0);
  await warm([one,one,scope,scope+'?user=xyz',url('xyz','visits.js'),null,
    'https://example.org/',one+'&query=123',missing,two]);
  assert.deepEqual(cacheReads,[one,missing,two]);
  assert.deepEqual([...stored.keys()],[one,two]);
  await warm([one,two]);
  assert.equal(cacheReads.length,3);
  assert.equal(await (await get(one,new Error('offline'))).text(),'js');
  assert.equal(requests.length,0);
});
