'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
const source=name=>fs.readFileSync(path.join(root,name+'.js'),'utf8');
const model=source('encounter').split('// BEGIN MULTI TARGET MODEL')[1].split('// END MULTI TARGET MODEL')[0];
const {compareWeek,compareIslands}=vm.runInNewContext(model+'\n({compareWeek,compareIslands})');
const yes=()=>true;
const sessions=(...powers)=>powers.map((power,day)=>({power,day}));
const one=(id,rows,simulated=false)=>({id,series:[{island:'A',rows,simulated}]});

test('一周选岛 · 各晚取最近采样，正中取较低值，最高并列定位最早一晚的原查询',()=>{
  const p=one(1,[[1,50],[3,75],[5,10]],true);
  const [{cells:[value]}]=compareWeek([p],['A'],sessions(200,305,399),'',yes);
  assert.equal(value.chance,96.875);
  assert.equal(value.simulated,true);
  assert.equal(value.best.sample,300);
  assert.equal(value.best.power,305);
  assert.equal(value.best.day,1);
  assert.equal(value.best.chance,75);
  const nights=sessions(200,305,399).filter(({day})=>day!==1);
  const [{cells:[reduced]}]=compareWeek([p],['A'],nights,'',yes);
  assert.equal(reduced.chance,87.5);
  assert.equal(reduced.best.day,2);
});

test('一周选岛 · 数据缺口不填零、不缩短分母，区分无数据、不可出、超范围和真实零值',()=>{
  const targets=[one(1,[[1,90],[2,100]]),one(2,[[1,0],[3,0]]),one(3,[[10,90]])];
  const [row]=compareWeek(targets,['A'],sessions(100,200,300),'',yes);
  assert.equal(row.coverage,0);
  const [partial,zero,range]=row.cells;
  assert.equal(partial.kind,'partial');
  assert.equal(partial.count,2);
  assert.equal(partial.total,3);
  assert.equal(partial.chance,undefined);
  assert.equal(zero.kind,'value');
  assert.equal(zero.chance,0);
  assert.equal(range.kind,'range');
  assert.equal(range.chance,undefined);
  const [missing,absent]=compareWeek(targets,['B','C'],sessions(100),'',(_,island)=>island==='B');
  assert.equal(missing.cells[0].kind,'missing');
  assert.equal(absent.cells[0].kind,'absent');
  for(const bad of [[],sessions(-1),sessions(NaN),sessions(100,null)]) assert.equal(compareWeek(targets,['A'],bad,'',yes).length,0);
});

test('一周选岛 · 默认只比较非零覆盖，指定优先目标才按该列概率排序，不合并不同睡眠类型',()=>{
  const targets=[{id:1,sleep:'浅浅入眠',series:[{island:'A',rows:[[1,25]]},{island:'B',rows:[[1,50]]}]},
    {id:2,sleep:'深深入眠',series:[{island:'A',rows:[[1,90]]},{island:'B',rows:[[1,0]]}]}];
  const rank=focus=>compareWeek(targets,['A','B'],sessions(100,100),focus,yes);
  assert.equal(rank('')[0].island,'A');
  assert.equal(rank('')[0].coverage,2);
  assert.equal(rank('')[0].score,0);
  assert.equal(rank('1')[0].island,'B');
  assert.equal(rank('1')[0].score,75);
  assert.equal(rank('1')[0].cells[1].chance,0);
  assert.equal(rank('2')[0].island,'A');
  assert.equal(rank('2')[0].score,99);
  assert.equal(rank('2')[0].cells[0].chance,43.75);
});

test('一周选岛 · 近 100% 与确定值分开显示，任一晚原表异常保留提示',()=>{
  const [{cells:[near,certain]}]=compareWeek([one(1,[[1,99,1],[2,99,0]]),one(2,[[1,100],[2,100]])],
    ['A'],sessions(100,200,200),'',yes);
  assert.equal(near.check,true);
  assert.equal(near.roundedUp,true);
  assert.equal(certain.roundedUp,false);
  assert.equal(certain.chance,100);
});

test('一周选岛 · 遍历所有已收录曲线，单晚与原查询一致，多晚与逐晚未遇概率连乘一致',()=>{
  const window={};
  for (const file of ['encounter-rows','enc-sim']) vm.runInNewContext(source(file),{window,atob});
  let count=0;
  for(const p of window.ENCOUNTER_CATALOG) for(const {island,rows} of p.series) {
    const nights=sessions(...[0,0.1,0.25,0.5,0.75,0.9,1].map(x=>rows[Math.floor((rows.length-1)*x)][0]*100));
    const run=days=>compareWeek([p],[island],days,'',yes)[0].cells[0];
    const checks=nights.map(night=>{
      const sample=compareIslands([p],[island],night.power,'',yes)[0].cells[0];
      assert.equal(run([night]).chance,sample.chance);
      return sample;
    });
    const result=run(nights);
    assert.equal(result.best.chance,Math.max(...checks.map(c=>c.chance)));
    assert.equal(result.simulated,checks[0].simulated);
    assert.equal(result.check,checks.some(c=>c.check));
    assert.ok(Math.abs(result.chance-100*(1-checks.reduce((v,c)=>v*(1-c.chance/100),1)))<1e-8);
    count++;
  }
  assert.ok(count>700);
});
