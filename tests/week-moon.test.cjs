'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const load=name=>fs.readFileSync(path.resolve(__dirname,'..',name+'.js'),'utf8');
const engine=vm.runInNewContext(load('week-engine')+'\n;WEEK_ENGINE');
const moon=vm.runInNewContext(load('moon-days')+'\n;window.AtlasMoon',{window:{AtlasMoonRecords:[]}});
const sets={balanced:{
 shards:[[0,0],[1,4],[2,10],[4,15]],
 research:[[0,0],[1,3],[2,5],[4,8]],
 combined:[[0,0],[1,7],[2,15],[4,23]]
}};
const plan=(day={})=>({
 island:1,type:'balanced',initial:1,dailyGain:0,score:100,
 days:Array.from({length:7},(_,i)=>({incense:'none',event:1,...(i?{}:day)}))
});
test('周计划按本地凌晨四点换日，周一至周日支持跨年和闰日',()=>{
 assert.equal(engine.gameDate(new Date(2027,0,1,3,59,59)),'2026-12-31');
 assert.equal(engine.gameDate(new Date(2027,0,1,4)),'2027-01-01');
 assert.equal(engine.weekDates('2027-01-01').join(','),'2026-12-28,2026-12-29,2026-12-30,2026-12-31,2027-01-01,2027-01-02,2027-01-03');
 assert.equal(engine.weekDates('2028-02-29')[1],'2028-02-29');
 for(const bad of ['',null,'2027-02-29','2027-13-01','2027-1-2','2027-03-01T04:00:00Z'])assert.equal(engine.weekDates(bad),null);
});
test('好眠日只放大当晚睡意之力，先查收益表再应用熏香和碎片活动',()=>{
 const cfg=plan({moon:2,event:1.5,incense:'both'});
 const {days,totals}=engine.compute(cfg,sets);
 assert.equal(days[0].power,200);
 assert.equal(days[0].shards,30);
 assert.equal(days[0].research,10);
 assert.equal(days[0].combined,40);
 assert.equal(days[1].power,100);
 assert.ok(days.every(d=>d.energy===1));
 assert.equal(totals.shards,54);
 assert.equal(totals.research,28);
 assert.equal(totals.combined,82);
});
test('跨周的好眠日分别落入正确日期，月相外的日期保持普通倍率',()=>{
 for(const [date,powers] of [['2027-03-21','100 100 100 100 100 100 150'],['2027-03-22','400 150 100 100 100 100 100'],['2027-03-08','100 100 100 100 100 100 100']]){
  const cfg=plan();
  engine.weekDates(date).forEach((iso,i)=>cfg.days[i].moon=moon.bonus(iso));
  assert.equal(engine.compute(cfg,sets).days.map(d=>d.power).join(' '),powers);
 }
});
test('好眠日所有倍率、半点取整、旧存档与插值',()=>{
 const legacy=engine.compute(plan(),sets);
 assert.deepEqual(engine.compute(plan({moon:1}),sets),legacy);
 for(const factor of [1,1.5,2,2.5,3,4]){
  const night=engine.compute(plan({moon:factor,score:99}),sets).days[0];
  assert.equal(night.power,Math.round(99*factor));
 }
 const first=engine.compute(plan({moon:1.5}),sets).days[0];
 assert.equal(first.interpolated,true);
 assert.equal(first.shards,7);
});
test('好眠日倍率无效或越界时不产生误导性周合计，保留可用于相遇估算的有效睡意之力',()=>{
 for(const bad of [0,-1,1.1,NaN,Infinity,'2',8]){
  const result=engine.compute(plan({moon:bad}),sets);
  assert.equal(result.totals,null);
  assert.match(result.days[0].error,/好眠日/);
  assert.equal(result.days[0].power,null);
  assert.equal(result.days[1].power,100);
 }
 const high=engine.compute(plan({moon:4,gain:1}),sets);
 assert.equal(high.totals,null);
 assert.equal(high.days[0].power,800);
 assert.equal(high.days[1].power,200);
 const large=engine.compute({...plan({moon:4}),initial:2**50,score:3},sets);
 assert.equal(large.days[0].power,null);
 assert.match(large.days[0].error,/过大/);
});
