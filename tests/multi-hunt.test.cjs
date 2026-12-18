// Run with "node --test tests/multi-hunt.test.cjs" against a built site.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = [process.argv[2],path.resolve(__dirname,'..'),__dirname,path.join(__dirname,'preview')]
  .find(p=>p && fs.existsSync(path.join(p,'encounter.js')));
const source = name => fs.readFileSync(path.join(root,name+'.js'),'utf8');
const model = source('encounter').split('// BEGIN MULTI TARGET MODEL')[1].split('// END MULTI TARGET MODEL')[0];
const compare = vm.runInNewContext(model+'\ncompareIslands');
const window = {};
for (const file of ['encounter-rows','enc-sim','dex-data','style-data']) {
  vm.runInNewContext(source(file),{window,atob});
}
const {ENCOUNTER_CATALOG:catalog,AtlasStyles:styles,AtlasDex:dex}=window;
const all = Object.values(styles.islands).map(i=>i.name);
const get = id => catalog.find(p=>p.id===id);
const alwaysPresent=()=>true;

test('不同步长独立取最近点，正中间取较小值，优先原查询而非曲线上已取整的值',()=>{
  const targets=[get(1),get(150),get(371)];
  const ranked=compare(targets,all,100500000,'',alwaysPresent);
  const sample = i=>ranked.find(r=>r.cells[i].kind==='value').cells[i].power;
  assert.equal(sample(0),99000000);
  assert.equal(sample(1),98000000);
  assert.equal(sample(2),100800000);
  assert.equal(compare(targets,all,100500001,'',alwaysPresent).find(r=>r.cells[0].kind==='value').cells[0].power,102000000);
  for(const bad of [null,NaN,undefined,-1,0.5,Number.MAX_SAFE_INTEGER+1]) assert.equal(compare(targets,all,bad,'',alwaysPresent).length,0);
  assert.equal(compare([],all,0,'',alwaysPresent).length,0);
});

test('常规池不可出、未知、缺数据、超范围、模拟零值和原表为不同状态',()=>{
  const p={id:1,series:[{island:'D',simulated:true,rows:[[0,0,0],[10,27]]},{island:'E',rows:[[0,8]]}]};
  const rows=compare([p],['A','B','C','D','E'],0,'',(_,island)=>({A:false,B:true})[island]);
  const cell=name=>rows.find(r=>r.island===name).cells[0];
  assert.equal(rows[0].island,'E');
  assert.equal(cell('E').simulated,false);
  assert.equal(cell('D').simulated,true);
  assert.equal(cell('D').chance,0);
  assert.equal(cell('A').kind,'absent');
  assert.equal(cell('B').kind,'missing');
  assert.equal(cell('C').kind,'missing');
  assert.equal(cell('C').chance,undefined);
  const outside=compare([p],['D'],1001,'',alwaysPresent)[0];
  assert.equal(outside.coverage,0);
  assert.equal(outside.cells[0].kind,'range');
  assert.equal(outside.cells[0].chance,undefined);
  assert.equal(compare([p],['D'],1000,'',alwaysPresent)[0].cells[0].chance,27);
});

test('按非零覆盖排序，同数稳定；可按目标概率排序，不计算跨类型联合概率',()=>{
  const species=(id,sleep,a,b,c)=>({id,sleep,series:[a,b,c].map((n,i)=>({island:'ABC'[i],rows:[[1,n]]}))});
  const targets=[species(1,'浅浅入眠',1,60,90),species(2,'安然入睡',2,0.01,0)];
  const rank=(ids,focus)=>Array.from(compare(ids,['A','B','C'],100,focus,alwaysPresent),r=>[r.island,r.coverage]);
  assert.deepEqual(rank(targets,''),[['A',2],['B',2],['C',1]]);
  assert.deepEqual(rank(targets,'1'),[['C',1],['B',2],['A',2]]);
  assert.deepEqual(rank(targets,'2'),[['A',2],['B',2],['C',1]]);
  assert.deepEqual(rank([targets[0]],''),[['C',1],['B',1],['A',1]]);
});

test('只解码已选目标；图鉴、睡姿池与曲线的岛屿一一对应',()=>{
  const idle=get(7).series[0];
  const before=Object.getOwnPropertyDescriptor(idle,'rows').get;
  assert.equal(typeof before,'function');
  compare([get(1)],all,99000000,'',alwaysPresent);
  assert.equal(Object.getOwnPropertyDescriptor(idle,'rows').get,before);
  for(const p of catalog) {
    const current=dex.find(d=>Number(d.id)===p.id);
    const maps=current.maps.map(id=>styles.islands[id].name);
    const pools=Object.values(styles.islands).filter(site=>site.levels.some(l=>l[2].some(i=>styles.styles[i][0]===p.id)));
    assert.deepEqual([...maps].sort(),Array.from(p.series,s=>s.island).sort(),p.name);
    assert.deepEqual(pools.map(i=>i.name).sort(),[...maps].sort(),p.name);
  }
});

test('逐种逐岛核对原表与模拟的边界、近邻、来源和警示',()=>{
  const powers=[0,1,600000,1500000,74999999,99000000,100000000,564000000,594000000,594000001,1386000000,1386000001];
  for(const p of catalog)for(const power of powers) {
    const rows=compare([p],all,power,'',()=>false);
    for(const row of rows){
      const cell=row.cells[0];
      const series=p.series.find(c=>c.island===row.island);
      if(!series){assert.equal(cell.kind,'absent');continue;}
      assert.equal(cell.simulated,!!series.simulated);
      const values=series.rows;
      if(values.at(-1)[0]*100<power){assert.equal(cell.kind,'range');continue;}
      const expected=values.reduce((a,b)=>Math.abs(a[0]*100-power)<=Math.abs(b[0]*100-power)?a:b);
      assert.equal(cell.power,expected[0]*100);
      assert.equal(cell.chance,expected[1]);
      assert.equal(row.coverage,Number(expected[1]>0));
    }
  }
  const result=compare([get(25)],all,564000000,'',alwaysPresent).find(r=>r.island==='萌绿之岛 EX').cells[0];
  assert.equal(result.chance,33.10);
  assert.equal(result.check,true);
});
