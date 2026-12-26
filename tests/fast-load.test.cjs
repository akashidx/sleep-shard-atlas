'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8').replaceAll('\r\n','\n');
const evaluate=(files,context,tail='')=>vm.runInNewContext(files.map(f=>read(f+'.js')).join('\n;\n')+'\n;'+tail,context);
test('奖励表压缩前后所有岛、睡眠类型和能量点完全一致',()=>{
 const snapshot='JSON.stringify({DATA,RESEARCH,COMBINED,DOZING,SNOOZING,SLUMBERING})';
 assert.ok(evaluate(['reward-tables'],{atob},snapshot)===evaluate(['data','research','combined','dozing','snoozing-corrected','slumbering'],{},snapshot));
});
test('每类相遇数据独立加载，全部采样点与原始资料完全一致',()=>{
 const base={window:{},atob},fast={window:{},atob};
 evaluate(['encounter-rows','enc-sim'],base);
 evaluate(['encounter-index'],fast);
 const a=base.window.ENCOUNTER_CATALOG,b=fast.window.ENCOUNTER_CATALOG;
 assert.equal(a.length,b.length);
 assert.ok(b.every(p=>p.series.every(s=>!('rows' in s))));
 for(const [type,name] of [['安然入眠','snoozing'],['浅浅入眠','dozing'],['深深入眠','slumbering']]){
   evaluate(['rows-'+name],fast);
   for(const [i,p] of a.entries()){
     if(p.sleep!==type)continue;
     for(const k of ['id','name','sleep','portrait'])assert.equal(p[k],b[i][k]);
     assert.equal(p.series.length,b[i].series.length);
     p.series.forEach((s,j)=>{
       const curve=b[i].series[j];
       for(const k of ['island','simulated','source','rowCount'])assert.equal(curve[k],s[k]);
       assert.ok(JSON.stringify(curve.rows)===JSON.stringify(s.rows),p.name+' '+s.island);
     });
   }
 }
});
test('首页内联导航、加载器与各分包和源文件一致，不再同步下载整套数据',()=>{
 const html=read('index.html');
 for(const f of ['atlas-boot','atlas-nav'])assert.ok(html.includes(read(f+'.js')));
 assert.doesNotMatch(html,/<script src="\.\/(?:enc-sim|encounter-rows|calendar-data|atlas-tools)\.js/);
 for(const f of ['atlas-events','atlas-rewards','atlas-xp','atlas-matches']){
   const contents=read(f+'.js');
   const files=Array.from(contents.matchAll(/^\/\* ([\w.-]+\.js) \*\/$/gm),m=>m[1]);
   assert.ok(files.length>=2);
   assert.ok(files.map(file=>'/* '+file+' */\n'+read(file)).join('\n;\n')===contents, f);
 }
});

test('相遇图鉴不依赖三套曲线，重复请求合并，完整分析再补齐',async()=>{
 const scripts=[],links=[];
 const noop=()=>{};
 const document={addEventListener:noop,createElement:tag=>({tag}),head:{
   appendChild(el){
     if(el.tag==='link')links.push(el.href);
     else {scripts.push(el.src);queueMicrotask(()=>el.onload())}
   }
 }};
 const keys=['art','core','matches','dozing','snoozing','slumbering','rewards','night'];
 let vocabReady=false;
 const window={AtlasLocale:{tools:async()=>{vocabReady=true}},AtlasModules:Object.fromEntries(keys.map(k=>[k,k])),addEventListener:noop,removeEventListener:noop};
 evaluate(['atlas-boot'],{document,window,location:{hash:'#encounter',search:''},addEventListener:noop,URLSearchParams});
 const boot=window.AtlasBoot;
 await boot.need('matches');
 assert.ok(vocabReady);
 assert.deepEqual(scripts,['art','core','matches']);
 assert.deepEqual(links,scripts);
 await Promise.all([boot.need('snoozing'),boot.need('snoozing')]);
 assert.deepEqual(scripts.slice(3),['snoozing']);
 await boot.need('night');
 assert.equal(scripts.at(-1),'night');
 assert.deepEqual(scripts.sort(),keys.sort());
});

test('商店单独打包的礼包与完整日历共用数据，保持价格、项目、原顺序和月礼包',()=>{
 const source={window:{}},split={window:{}};
 evaluate(['calendar-data','shop-bundles'],source);
 evaluate(['shop-rows','shop-bundles'],split);
 const offers=split.window.AtlasOfferData;
 assert.ok(offers.rows.length&&offers.rows.every(row=>row.kind==='pack'));
 assert.equal(split.window.SleepCalendarData,undefined);
 const packed=JSON.stringify(split.window.AtlasShopBundles());
 assert.equal(packed,JSON.stringify(source.window.AtlasShopBundles()));
 evaluate(['calendar-rows'],split);
 const cal=split.window.SleepCalendarData;
 assert.equal(JSON.stringify(cal),JSON.stringify(source.window.SleepCalendarData));
 assert.equal(cal.monthly,offers.monthly);
 assert.ok(offers.rows.every(r=>cal.rows.includes(r)));
 assert.equal(JSON.stringify(split.window.AtlasShopBundles()),packed);
});
test('商店深链不下载图鉴与历史译文，日历复用已装入的商店',async()=>{
 const scripts=[],links=[],noop=()=>{};
 const document={addEventListener:noop,createElement:tag=>({tag}),head:{appendChild(el){
   if(el.tag==='link')links.push(el.href);
   else {scripts.push(el.src);queueMicrotask(()=>el.onload())}
 }}};
 const keys=['offers','events','art','core'];
 for(const hash of ['#shop','#sh-notes','#ledger']){
   scripts.length=0;links.length=0;
   let archived=0;
   const window={AtlasLocale:{tools:async()=>{},archive:async()=>{archived++}},
     AtlasModules:Object.fromEntries(keys.map(k=>[k,k])),addEventListener:noop,removeEventListener:noop};
   evaluate(['atlas-boot'],{document,window,location:{hash,search:''},addEventListener:noop,URLSearchParams});
   const boot=window.AtlasBoot;
   assert.deepEqual(links,['offers'],hash);
   await boot.need('offers');
   assert.deepEqual(scripts,['offers']);
   assert.equal(archived,0);
   await boot.need('events');
   assert.equal(archived,1);
   assert.deepEqual(scripts,['offers','art','core','events']);
 }
});
test('空搜索面板随导航就绪，图鉴检索不依赖活动全文',()=>{
 const html=read('index.html');
 assert.ok(html.includes(read('search-panel.js').trim()));
 const entries=JSON.parse(html.match(/window\.AtlasModules=(\{.*?\});\n/)[1]);
 assert.match(entries['event-lookup'],/^\.\/atlas-lookup-events\.js\?v=[a-f0-9]{12}$/);
 assert.match(entries.offers,/^\.\/atlas-offers\.js\?v=[a-f0-9]{12}$/);
 const {gzipSync}=require('node:zlib');
 assert.ok(gzipSync(read('atlas-lookup.js')).length<65000);
 assert.ok(gzipSync(read('atlas-offers.js')).length<45000);
});
