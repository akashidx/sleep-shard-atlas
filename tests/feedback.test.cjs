'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
const text=name=>fs.readFileSync(path.join(root,name),'utf8').replaceAll('\r\n','\n');
const index=text('index.html'),source=text('feedback.js');
const primary='https://sleep-shard-atlas.brainy-coot-5188.chatgpt.site';
const mirror='https://akashidx.github.io';
const locale={window:{}};
vm.runInNewContext(text('feedback-i18n.js'),locale);
const copy=locale.window.AtlasBoardCopy;
test('The board has a home entry and separate, versioned, on-demand assets',()=>{
 assert.match(index,/<a data-hub="feedback" href="#feedback"/);
 assert.match(index,/<footer[^>]*>[\s\S]*?class="fg-feedback"[\s\S]*?<\/footer>/);
 assert.match(index,/<section id="feedback" [^>]*data-no-translate/);
 assert.match(text('today.js'),/class="tc-actions".*href="#feedback"/);
 assert.match(text('atlas-search.js'),/\['feedback','玩家留言','评论区/);
 assert.doesNotMatch(index,/<(?:script|link)[^>]*(?:src|href)="\.\/atlas-feedback\./);
 for(const ext of ['css','js']){
   const name='atlas-feedback.'+ext;
   const hash=createHash('sha256').update(text(name)).digest('hex');
   assert.ok(index.includes('./'+name+'?v='+hash.slice(0,12)));
 }
});
test('All controls and messages have five translations, while posts stay plain text',()=>{
 for(const [,k] of source.matchAll(/\bt\('([a-zA-Z]+)'\)/g))assert.ok(copy[k],k);
 for(const k of ['idea','data','issue','other']){
   assert.ok(copy[k]&&copy[k+'Tip']);
 }
 for(const [k,values] of Object.entries(copy)){
   assert.equal(values.length,5,k);
   assert.ok(values.every(s=>typeof s==='string'&&s.trim().length>0),k);
   assert.ok(values.every(s=>s.includes('{n}')===values[0].includes('{n}')),k);
 }
 assert.doesNotMatch(source,/innerHTML|insertAdjacentHTML|outerHTML|document\.write|localStorage|sessionStorage|indexedDB/);
 assert.match(source,/node\('p','fb-body',row.text\)/);
});
function board(origin,lang){
 const calls=[];
 const window={AtlasLocale:{lang},AtlasBoardCopy:copy,AtlasFeedbackTopic:'issue',addEventListener(){}};
 const context={window,location:new URL(origin+'/'),URL,URLSearchParams,AbortController,setTimeout,clearTimeout,
   document:{getElementById(){return {}},addEventListener(){}},
   async fetch(url,init){
     calls.push([url,init]);
     return {ok:true,json:async()=>({items:[],total:0})};
   }
 };
 vm.runInNewContext(source.replace('window.AtlasFeedback={mount};','window.AtlasFeedback={mount,api,route};'),context);
 return {calls,...window.AtlasFeedback};
}
test('The mirror reads without credentials and cannot submit a player action',async()=>{
 const {calls,api,route}=board(mirror,'ko');
 assert.equal(calls.length,0);
 assert.equal(route(),primary+'/?open=feedback&lang=ko&kind=issue#feedback');
 await api({topic:'idea',sort:'top'});
 const [[url,init]]=calls;
 assert.equal(url.origin,primary);assert.equal(url.pathname,'/api/feedback');
 assert.equal(init.method,'GET');assert.equal(init.credentials,'omit');
 assert.equal(init.referrerPolicy,'no-referrer');assert.equal(Object.keys(init.headers).length,0);
 await assert.rejects(api({},{action:'support',id:1,on:true}),{status:401});
 assert.equal(calls.length,1);
});
test('The main site can read while signed out, requires sign-in to write, and returns to the same topic',async()=>{
 const {calls,api,route}=board(primary,'ja');
 await api({sort:'new'});
 const [[url,init]]=calls;
 assert.equal(url.origin,primary);assert.equal(init.credentials,'same-origin');
 assert.equal(init.cache,'no-store');assert.equal(init.redirect,'error');
 assert.equal(init.headers['X-Atlas-Client'],'feedback-v1');
 const link=new URL(route(true));
 assert.equal(link.origin,primary);assert.equal(link.pathname,'/signin-with-chatgpt');
 assert.equal(link.searchParams.get('return_to'),'/?open=feedback&lang=ja&kind=issue#feedback');
 await assert.rejects(api({},{action:'publish'}),{status:401});
 assert.equal(calls.length,1);
 assert.match(source,/await api\(\{\},\{action,id:row\.id\}\)/);
 const detached=board('https://example.invalid','en');
 await assert.rejects(detached.api({}),{status:401});
 assert.equal(detached.calls.length,0);
});
