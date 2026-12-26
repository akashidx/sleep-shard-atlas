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
