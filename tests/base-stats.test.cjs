const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const {index,select,difference,display,extend}=require('../base-stats.js');
const window={};
for(const name of ['dex-data.js','eval-engine.js']){
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'..',name),'utf8'),{window});
}
const rows=index(window.AtlasDex,{carry:window.AtlasEval.baseCarry});
const ids=list=>Array.from(list,p=>p.id);

test('完整收录各形态并沿用引擎背包值，未计入个体或编队加成',()=>{
  assert.equal(rows.length,window.AtlasDex.length);
  for(const row of rows){
    assert.equal(row.values.carry,window.AtlasEval.baseCarry(row.p));
    for(const field of ['seconds','foodRate','skillRate'])assert.equal(row.values[field],row.p[field]);
  }
  const evolved=rows.find(r=>r.id==='3');
  assert.equal(evolved.values.carry,evolved.p.carry+10);
  assert.equal(index([evolved.p])[0].values.carry,null);
});

test('多项筛选相交，含名称、主技能、食材和异形编号匹配',()=>{
  assert.deepEqual(ids(select(rows,{keyword:'快龍'})),['149']);
  assert.deepEqual(ids(select(rows,{keyword:'dRaGoNitE'})),['149']);
  assert.deepEqual(ids(select(rows,{keyword:'＃０１４９'})),['149']);
  assert.deepEqual(ids(select(rows,{keyword:'09001-2'})),['9001-2']);
  assert.ok(select(rows,{keyword:'#025'}).length>1);
  const subset=select(rows,{type:'草',specialty:'食材',stage:'final',skill:'食材获取S'});
  assert.ok(subset.some(r=>r.id==='3'));
  assert.ok(subset.every(r=>!r.p.next.length&&r.p.skill==='食材获取S'&&r.p.type==='草'&&r.p.specialty==='食材'));
  const translated=index([rows[0].p],{foods:{9:'蜜'},translate:s=>s==='蜜'?'Honey':s});
  assert.equal(select(translated,{keyword:'honey'}).length,1);
  assert.equal(select(rows,{keyword:'＃000149',type:'草'}).length,0);
});

test('速度和概率可双向排序，未知值始终排后，不改图鉴顺序',()=>{
  const sample=index([
    {id:'2',number:2,seconds:2100,foodRate:4},
    {id:'1',number:1,seconds:2100,foodRate:0},
    {id:'3',number:3,seconds:5100,foodRate:null},
    {id:'4',number:4,seconds:0,foodRate:5}
  ]);
  assert.deepEqual(ids(select(sample)),['1','2','3','4']);
  assert.deepEqual(ids(select(sample,{desc:true})),['3','1','2','4']);
  assert.deepEqual(ids(select(sample,{by:'foodRate'})),['1','2','4','3']);
  assert.deepEqual(ids(select(sample,{by:'foodRate',desc:true})),['4','2','1','3']);
  assert.deepEqual(ids(sample),['2','1','3','4']);
});

test('只标图鉴明确标记的模拟基础值，独立于相遇模拟信息',()=>{
  const [regular,partial,full]=index([
    {id:'1',series:[{simulated:true}],seconds:30,carry:18},
    {id:'2',foodRate:5.6,skillRate:7.2,simulated:{skillRate:true}},
    {id:'3',simulated:true,carry:15,foodRate:150,skillRate:null,seconds:undefined}
  ]);
  assert.deepEqual([...regular.estimates],[]);
  assert.deepEqual([...partial.estimates],['skillRate']);
  assert.deepEqual([...full.estimates],['carry']);
  assert.deepEqual(full.values,{seconds:null,carry:15,foodRate:null,skillRate:null});
});

test('基准差值保留符号和百分点，未收录的指标不比较',()=>{
  assert.equal(display('seconds',4500),'01:15:00');
  assert.equal(display('seconds',2463),'00:41:03');
  assert.equal(display('skillRate',2.4),'2.4%');
  assert.equal(display('skillRate',null),'暂无数据');
  assert.equal(difference(22.4,16.6),5.8);
  assert.equal(difference(1.9,2.4),-0.5);
  assert.equal(difference(3.1,3.1),0);
  assert.equal(difference(null,0),null);
  assert.equal(difference(0,undefined),null);
});

test('加入对比保留顺序、去重并拒绝超上限时的部分覆盖',()=>{
  const picks=['25','9001','9001-2'];
  assert.deepEqual(extend(picks,['25','149']),['25','9001','9001-2','149']);
  assert.equal(extend(picks,['149','1']),null);
  assert.deepEqual(picks,['25','9001','9001-2']);
});
