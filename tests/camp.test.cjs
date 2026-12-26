const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {gzipSync}=require('node:zlib');
const {dates,iso,routineStore}=require('../camp-time.js');
const {onDay,at,shortcuts,groups}=require('../today.js');
const read=f=>readFileSync(join(__dirname,'..',f),'utf8').replaceAll('\r\n','\n');

test('营地按本地四点、正午、傍晚切换，周起点跨年仍取周一',()=>{
 const at=(day,hours,minutes=0)=>dates(new Date(2027,0,day,hours,minutes));
 assert.equal(at(1,3,59).daily,'2026-12-31');
 assert.equal(at(4,3,59).weekly,'2026-12-28');
 assert.equal(at(4,4).weekly,'2027-01-04');
 assert.equal(iso(at(4,3,59).next),'2027-01-04');
 assert.equal(iso(at(4,4).next),'2027-01-05');
 assert.equal(at(4,4).next.getHours(),4);
 assert.deepEqual([0,3,4,11,12,17,18,23].map(h=>at(5,h).meal),[2,2,0,0,1,1,2,2]);
});

test('换日不写入储存，周清单独立，旧进度首次编辑后参与轮换',()=>{
 const data=new Map(),storage=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)});
 let now=new Date(2026,11,26,23);
 const a=routineStore(storage,()=>now), b=routineStore(storage,()=>now);
 data.set(a.key('daily'),'["lunch"]');
 assert.equal(a.read('daily'),'["lunch"]');
 assert.equal(data.size,1);
 assert.equal(a.save('daily',new Set(['lunch','wake'])),true);
 a.save('weekly',['goal']);
 assert.equal(b.read('daily'),'["lunch","wake"]');
 now=new Date(2026,11,27,3,59);
 assert.equal(b.read('daily'),'["lunch","wake"]');
 now.setHours(4);
 assert.equal(b.read('daily'),null);
 assert.equal(b.read('weekly'),'["goal"]');
 now=new Date(2026,11,28,4);
 assert.equal(b.read('weekly'),null);
 assert.equal(data.get(b.key('daily')),'["lunch","wake"]');
});

test('浏览器禁用储存仍可勾选，并在正确时间换日',()=>{
 let now=new Date(2026,11,27,3,59);
 const a=routineStore(()=>{throw Error('denied')},()=>now);
 assert.equal(a.read('daily'),null);
 assert.equal(a.save('daily',['wake']),false);
 assert.equal(a.read('daily'),'["wake"]');
 now.setHours(4);
 assert.equal(a.read('daily'),null);
});

test('营地日程使用实际时区和含结束分钟的活动区间，礼包不在摘要内',()=>{
 assert.equal(at('2026-12-26 04:00',true,false),Date.UTC(2026,11,25,20));
 assert.equal(at('2026-12-26',true,true),Date.UTC(2026,11,26,16));
 const rows=[
   ['old','event','','2026-12-25 04:00','2026-12-26 03:59',false,false],
   ['next','event','','2026-12-27 04:00','2026-12-28 03:59',false,false],
   ['plan','event','','2026-12-26','2026-12-26',false,true],
   ['this','event','','2026-12-26 04:00','2026-12-27 03:59',false,false]
 ];
 assert.deepEqual(onDay(rows,+new Date(2026,11,26,4),+new Date(2026,11,27,4)).map(r=>r[0]),['this','plan']);
});
test('聚合入口不漏工具、不重复置顶，五语清单只打包轻量资料',()=>{
 const list=groups.flatMap(g=>g[2].split(' '));
 assert.equal(list.length,new Set(list).size);
 for(const key of ['xp-budget','meal-journal','sb-goals','tm-builder','rt-mint','rt-scan','xp-q-mix','lb-analysis'])assert.ok(list.includes(key),key);
 assert.deepEqual(shortcuts(['box','rating'],['rating','box','spawn']),['box','rating','spawn']);
 assert.deepEqual(shortcuts(list,[]),list);
 const js=read('atlas-today.js'),window={};
 runInNewContext(js.slice(0,js.indexOf(';\n')+1),{window});
 const {practice,schedule,routines}=window.AtlasTodayData;
 for(const locale of ['zh-Hans','en','ja','ko']){
   for(const key of Object.keys({...routines.daily,...routines.weekly}))assert.ok(practice[locale][key]);
 }
 assert.ok(schedule.length);
 for(const row of schedule){
   assert.notEqual(row[1],'pack');
   assert.match(row[0],/^[a-z0-9_-]+$/i);
   assert.equal(row[7]?.length,3,row[2]);
 }
 assert.ok(gzipSync(js).length<24000);
 assert.ok(read('index.html').includes(read('camp-time.js').trim()));
});
