'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {calendarWindow}=require('../calendar.js');
function setup(patch){
 const ctx={window:{}};
 for(const name of ['moon-records','calendar-data','calendar-bonuses','moon-days','calendar-plan']){
   if(name==='moon-days')patch?.(ctx.window);
   vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',name+'.js'),'utf8'),ctx);
 }
 return ctx.window;
}
const {AtlasMoon:moon,AtlasCalendarPlan:plan,SleepCalendarData:data,AtlasEventBonuses:flags}=setup();
const projected=plan.rows.filter(r=>r.forecast);
const get=id=>plan.rows.find(r=>r.id===id);
test('2027 年 12 次满月均有三晚倍率，包含跨周的周一和周日',()=>{
 const full=projected.filter(r=>r.center&&r.title.includes('好眠日'));
 assert.equal(full.length,12);
 assert.equal(full.map(r=>r.center.slice(5)).join(' '),'01-22 02-21 03-22 04-21 05-20 06-19 07-19 08-17 09-16 10-15 11-14 12-14');
 assert.equal(full.map(r=>moon.bonus(r.center)).join(','),'2,2,4,2.5,2,2,4,3,2,2,2,3');
 for(const {center,start,end} of full){
   assert.equal(start,moon.shift(center,-1)+' 04:00');
   assert.equal(end,moon.shift(center,2)+' 03:59');
   for(const n of [-1,1])assert.equal(moon.bonus(moon.shift(center,n)),1.5);
   for(const n of [-2,2])assert.equal(moon.bonus(moon.shift(center,n)),1);
 }
});
test('2027 年新月双月、月底与日本日期没有因浏览器时区错日',()=>{
 const fresh=plan.rows.filter(r=>r.center?.startsWith('2027-')&&r.title.includes('新月日'));
 assert.equal(fresh.length,13);
 assert.equal(fresh.map(r=>r.center.slice(5)).join(' '),'01-08 02-07 03-08 04-07 05-06 06-05 07-04 08-02 09-01 09-30 10-29 11-28 12-28');
 for(const r of fresh){
   assert.ok(r.flags.shiny);
   for(const d of moon.at(r.center).days)assert.equal(moon.bonus(d),1);
 }
 assert.equal(get('moon-2027-09-01').start,'2027-08-31 04:00');
 assert.equal(get('moon-2027-09-30').end,'2027-10-02 03:59');
});
test('历史公告、礼包与预测分开。预计节日不导出成已公告的日程',()=>{
 assert.equal(plan.rows.length,data.rows.length+projected.length);
 assert.ok(data.rows.every(r=>!r.forecast));
 assert.equal(new Set(plan.rows.map(r=>r.id)).size,plan.rows.length);
 for(const r of projected){
   assert.equal(calendarWindow(r),null);
   assert.ok(!r.packs && !r.bundles && r.links.length>0);
 }
 for(const [name,d] of [['valentine','2027-02-14'],['halloween','2027-10-31'],['holiday','2027-12-25'],['anniversary','2027-07-20']]){
   const r=get('plan27-'+name);
   assert.ok(r.start.slice(0,10)<=d && r.end.slice(0,10)>d);
 }
 assert.equal(get('plan27-holiday').flags.shiny,true);
 assert.equal(get('plan27-holiday').flags.mini,false);
 assert.equal(flags(get('plan27-anniversary'),'2027-07-18').mini,false);
 assert.equal(flags(get('plan27-anniversary'),'2027-07-19').mini,true);
 assert.equal(get('moon-2027-09-16').flags.shiny,true);
 assert.ok(!get('n472178653577347077').forecast);
});
test('公告覆盖同场预测，周计划采用官宣日期，旧预测链接保留',()=>{
 const w=setup(w=>{
   w.AtlasMoonRecords.push(['2027-01-23','full',2]);
   for(const item of [{id:'moon-test',title:'好眠日',start:'2027-01-22'},{id:'v-test',title:'情人节2027',start:'2027-02-08'}]){
     w.SleepCalendarData.rows.push({...item,kind:'event',details:[]});
   }
 });
 for(const [alias,id] of [['moon-2027-01-22','moon-test'],['plan27-valentine','v-test']]){
   assert.equal(w.AtlasCalendarPlan.aliases.get(alias),id);
   assert.ok(!w.AtlasCalendarPlan.rows.some(r=>r.id===alias));
 }
 assert.equal(w.AtlasMoon.bonus('2027-01-22'),1.5);
 assert.equal(w.AtlasMoon.bonus('2027-01-23'),2);
});
test('周计划已收录的月相与公告逐次对齐',()=>{
 const actual=data.rows.filter(r=>r.kind==='event'&&/好眠日|新月日/.test(r.title));
 assert.equal(moon.dates.filter(r=>r.official).length,actual.length);
 for(const row of actual){
   const center=moon.shift(row.start.slice(0,10),1);
   assert.equal(moon.at(center).official,true);
   assert.equal(moon.at(center).center,center);
   if(row.title.includes('好眠日'))assert.equal(moon.bonus(center),moon.peakBonus(center),center);
 }
});

test('第 21 次新月日用正式公告替换一月预测，保留旧链接、闪光筛选和礼包入口',()=>{
 const id='n472189004586942465',row=get(id);
 assert.equal(plan.aliases.get('moon-2027-01-08'),id);
 assert.equal(get('moon-2027-01-08'),undefined);
 assert.ok(!row.forecast&&row.flags.shiny&&moon.at(row.center).official);
 assert.equal(row.start,'2027-01-07 04:00');
 assert.equal(row.end,'2027-01-10 03:59');
 assert.equal(row.zone,'当地时间');
 assert.equal(get(row.bundles[0]).parent,id);
});
