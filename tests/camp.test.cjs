const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {gzipSync}=require('node:zlib');
const {dates,iso}=require('../camp-time.js');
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
test('聚合入口不漏工具、不重复置顶，首页只打包活动日程数据',()=>{
 const list=groups.flatMap(g=>g[2].split(' '));
 assert.equal(list.length,new Set(list).size);
 for(const key of ['xp-budget','meal-journal','sb-goals','tm-builder','rt-mint','rt-scan','xp-q-mix','lb-analysis'])assert.ok(list.includes(key),key);
 assert.deepEqual(shortcuts(['box','rating'],['rating','box','spawn']),['box','rating','spawn']);
 assert.deepEqual(shortcuts(list,[]),list);
 const js=read('atlas-today.js'),window={};
 runInNewContext(js.slice(0,js.indexOf(';\n')+1),{window});
 const {schedule}=window.AtlasTodayData;
 assert.deepEqual(Object.keys(window.AtlasTodayData),['schedule']);
 assert.ok(schedule.length);
 for(const row of schedule){
   assert.notEqual(row[1],'pack');
   assert.match(row[0],/^[a-z0-9_-]+$/i);
   assert.equal(row[7]?.length,3,row[2]);
 }
 assert.ok(gzipSync(js).length<24000);
 assert.ok(read('index.html').includes(read('camp-time.js').trim()));
});

test('节日加成遵循研究日，跨年后的兑换与薰香提醒没有残留加成',()=>{
 const {highlights}=require('../today.js');
 const holiday='n474663079292960771',ny='n472178653577347077';
 assert.deepEqual(highlights(holiday,'2026-12-28'),[]);
 assert.match(highlights(holiday,'2026-12-25')[0],/×3$/);
 assert.match(highlights(holiday,'2026-12-26')[0],/×2$/);
 assert.match(highlights(holiday,'2026-12-27')[0],/×3$/);
 assert.match(highlights(ny,'2026-12-31')[0],/主技能等级/);
 assert.match(highlights(ny,'2027-01-01')[0],/睡意之力 ×3/);
 assert.match(highlights(ny,'2027-01-03')[0],/睡意之力.*×1\.5/);
 assert.match(highlights(ny,'2027-01-04')[0],/料理能量 ×1\.25/);
 assert.deepEqual(highlights(ny,'2027-01-11'),[]);
 const js=read('atlas-today.js'),window={};
 runInNewContext(js.slice(0,js.indexOf(';\n')+1),{window});
 const {schedule}=window.AtlasTodayData,{researchWindow}=require('../camp-time.js');
 const ids=day=>onDay(schedule,...researchWindow(day)).map(x=>x[0]);
 for(const [key,main,first,last,after] of [
   ['holiday-incense-2026',holiday,'2026-12-28','2027-01-03','2027-01-04'],
   ['new-year-exchange-2027',ny,'2027-01-11','2027-01-14','2027-01-15']
 ]){
   assert.ok(ids(first).includes(key)&&ids(last).includes(key));
   assert.ok(!ids(first).includes(main)&&!ids(after).includes(key));
   assert.deepEqual(highlights(key,first),[]);
 }
});
test('夏令时前后的研究日保持 04:00 分界，北京时间的礼包截止分钟完整计入',()=>{
 const {researchWindow}=require('../camp-time.js');
 const prev=process.env.TZ;
 try{
   process.env.TZ='America/New_York';
   for(const [day,h] of [['2026-03-07',23],['2026-10-31',25],['2026-12-26',24]]){
     const [start,end]=researchWindow(day);
     assert.equal((end-start)/3600000,h);
     assert.equal(new Date(start).getHours(),4);
     assert.equal(new Date(end).getHours(),4);
   }
   assert.equal(at('2026-12-27 11:59',true,true),Date.UTC(2026,11,27,4));
   assert.equal(at('2026-12-27 11:59',false,true),Date.UTC(2026,11,27,17));
 }finally{if(prev===undefined)delete process.env.TZ;else process.env.TZ=prev}
});

test('首页和百科移除打卡入口，保留置顶和阅读进度',()=>{
 const bundle=['index.html','atlas-today.js','learn.js','learn-data.js','atlas-today.css','atlas-learn.css','atelier.css','atlas-lookup.js'].map(read).join('\n');
 assert.doesNotMatch(bundle,/tc-tasks|tc-routine|tc-progress|lg-routine|lg-plan-title|atlas\.learn\.practice\.|atlas:practice|研究清单|新手清单|置顶和清单|daily checklist/);
 assert.match(bundle,/id="tc-shortcuts"/);
 assert.match(bundle,/lg-progress/);
});
test('跨餐时段与研究日换日不依赖打卡存储',()=>{
 let now=new Date(2026,11,29,11,59);
 const seen=[], events={},window={
  addEventListener:(name,fn)=>{events[name]=fn},dispatchEvent:e=>seen.push(e.type)
 };
 const document={addEventListener:()=>{},dispatchEvent:e=>seen.push(e.type)};
 const Event=class {constructor(type){this.type=type}};
 const Clock=class extends Date{constructor(...args){super(...(args.length?args:[now.getTime()]))}};
 runInNewContext(read('camp-time.js'),{window,document,Date:Clock,clearTimeout:()=>{},setTimeout:()=>1,Event,CustomEvent:Event});
 now=new Date(2026,11,29,12); events.focus();events.focus();
 assert.deepEqual(seen,['atlas:camp-clock']);
 now=new Date(2026,11,30,4); events.focus();
 assert.deepEqual(seen,['atlas:camp-clock','atlas:camp-day','atlas:camp-clock']);
 assert.equal(window.AtlasCamp.dates().meal,0);
});
