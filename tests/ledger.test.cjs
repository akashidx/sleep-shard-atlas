'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
global.window=global;
for(const file of ['dex-data','eval-engine'])require(path.join(root,file+'.js'));
const L=require(path.join(root,'ledger.js'));
const X=require(path.join(root,'xp-budget.js'));
const index=L.families(AtlasDex);
const end='2026-12-28';
const item=(key='shards',amount=100,type='count',day=end)=>({key,amount,type,day,reason:0});
const change=(state,op)=>L.apply(state,op,index,end);
const add=(state,row=item())=>change(state,{action:'add',row});
const goal=(state,key,amount)=>change(state,{action:'goal',key,amount});
const all=L.period('all',end);

test('收支 · 每种形态的糖果池与养成预算一致，同族按全国图鉴根编号共享',()=>{
  assert.equal(window.AtlasLedger,L);
  const other=X.families(AtlasDex);
  assert.equal(index.members.size,AtlasDex.length);
  for(const p of AtlasDex){
    const entry=index.members.get(String(p.id)),reference=other.get(String(p.id));
    assert.equal(entry.key,reference.key);
    assert.equal(entry.base,reference.base);
    assert.ok(index.pools.has(entry.key));
  }
  for(const id of ['25','26','9001'])assert.equal(index.members.get(id).key,'dex:172');
  assert.equal(index.members.get('7045').key,'dex:58');
  assert.equal(index.members.get('9009').key,'dex:447');
});

test('收支 · 碎片、点数、饼干、种子与所有家族分别累计，目标不产生流水',()=>{
  let state=L.fresh();
  const keys=[...Object.keys(L.items).filter(k=>k!=='candy'),...index.pools.keys()];
  keys.forEach((key,i)=>{
    state=goal(state,key,i+20).state;
    state=add(state,item(key,i+2)).state;
    state=add(state,item(key,10,'income')).state;
    state=add(state,item(key,3,'spend')).state;
  });
  const accounts=L.calculate(state,index);
  assert.equal(accounts.size,keys.length);
  keys.forEach((key,i)=>{
    const a=accounts.get(key);
    assert.equal(a.balance,i+9);
    assert.equal(a.goal,i+20);
    assert.equal(a.rows.length,3);
    const s=L.stats(a,all);
    assert.deepEqual([s.income,s.spend,s.net,s.corrections],[10,3,7,i+2]);
  });
  assert.equal(goal(state,'shards',0).accounts.get('shards').goal,0);
  assert.equal(accounts.get('shards').goal,20);
});

test('收支 · 日期优先，同天按输入顺序，盘点作为当时绝对余额，补记后重放',()=>{
  const a=add(L.fresh(),item('shards',25,'income','2026-12-26'));
  const b=add(a.state,item('shards',10,'spend',end));
  const c=add(b.state,item('shards',80,'count','2026-12-27'));
  const d=add(c.state,item('shards',2,'income',end));
  const e=add(d.state,item('shards',1,'spend',end));
  const account=e.accounts.get('shards');
  assert.deepEqual(account.rows.map(r=>r.balance),[25,80,70,72,71]);
  assert.deepEqual(account.rows.map(r=>r.id),[0,2,1,3,4]);
  const data=L.stats(account,L.period('week',end),'spend');
  assert.deepEqual([data.income,data.spend,data.net,data.corrections],[2,11,-9,0]);
  assert.deepEqual(data.rows.map(r=>r.id),[4,1]);
  const full=L.stats(account,all);
  assert.equal(full.corrections,55);
  assert.equal(full.net,16);
  assert.equal(full.net+full.corrections,account.balance);
  const f=change(e.state,{action:'edit',id:0,row:item('shards',12,'income','2026-12-26')});
  assert.equal(f.accounts.get('shards').balance,71);
  assert.equal(e.state.entries[0].amount,25);
  const g=change(f.state,{action:'remove',id:2});
  assert.equal(g.accounts.get('shards').balance,3);
  assert.equal(f.state.entries.length,5);
});

test('收支 · 余额不足、倒序补记、撤回必要收入和溢出均不能制造负数或精度丢失',()=>{
  const a=add(L.fresh(),item('points',10,'income','2026-12-27'));
  const b=add(a.state,item('points',10,'spend',end));
  assert.equal(b.accounts.get('points').balance,0);
  assert.throws(()=>add(a.state,item('points',1,'spend','2026-12-26')),e=>e.day==='2026-12-26'&&e.missing===1);
  assert.throws(()=>add(b.state,item('points',5,'spend','2026-12-27')),e=>e.day===end&&e.missing===5);
  assert.throws(()=>change(b.state,{action:'remove',id:0}),/negative/);
  assert.throws(()=>change(b.state,{action:'edit',id:0,row:item('points',9,'income','2026-12-27')}),/negative/);
  assert.throws(()=>add(L.fresh(),item('shards',1,'spend')),/negative/);
  assert.throws(()=>add(add(L.fresh(),item('shards',Number.MAX_SAFE_INTEGER)).state,item('shards',1,'income')),/overflow/);
  assert.equal(a.state.entries.length,1);
  assert.equal(b.state.entries.length,2);
});

test('收支 · 预算预填严格区分未记账与显式为零，只取所选家族，可保留目标且不改值',()=>{
  const a=goal(L.fresh(),'dex:172',60);
  assert.equal(L.budget(a.accounts,index,25),null);
  const b=add(a.state,item('shards',1000));
  assert.deepEqual(L.budget(b.accounts,index,'25'),{id:'25',stock:undefined,wallet:1000});
  const c=add(b.state,item('dex:172',150));
  const d=goal(c.state,'shards',1100);
  const e=add(d.state,item('dex:147',0));
  const snapshot=JSON.stringify(e.state);
  assert.deepEqual(L.budget(e.accounts,index,26),{id:'26',stock:150,wallet:1000});
  assert.deepEqual(L.budget(e.accounts,index,'9001',true),{id:'9001',stock:90,wallet:0});
  assert.deepEqual(L.budget(e.accounts,index,149,true),{id:'149',stock:0,wallet:0});
  assert.equal(L.budget(e.accounts,index,'missing',true),null);
  assert.equal(snapshot,JSON.stringify(e.state));
  assert.equal(e.accounts.get('shards').balance,1000);
});

test('收支 · 多次收支合计超出安全整数仍可读可编辑，保留确切净额',()=>{
  const big=Number.MAX_SAFE_INTEGER;
  const a=add(L.fresh(),item('points',big,'income'));
  const b=add(a.state,item('points',big,'spend'));
  const c=add(b.state,item('points',9,'income'));
  const d=add(c.state,item('points',7,'spend'));
  const data=L.stats(d.accounts.get('points'),all);
  assert.equal(data.income,BigInt(big)+9n);
  assert.equal(data.spend,BigInt(big)+7n);
  assert.equal(data.net,2);
  assert.equal(data.rows.length,4);
  const e=change(d.state,{action:'edit',id:2,row:item('points',12,'income')});
  assert.equal(L.stats(e.accounts.get('points'),all).net,5);
  assert.doesNotThrow(()=>JSON.stringify(e.state));
});

test('收支 · 来源和去向按各自总额汇总，筛选流水不改当期统计',()=>{
  let state=L.fresh();
  for(const [type,amount,reason,day] of [
    ['income',133,1,'2026-12-27'],['income',10,1],['income',15,1],['income',12,3],
    ['spend',9,1],['count',55,0],['spend',10,1],['spend',25,3]
  ])state=add(state,{...item('points',amount,type,day),reason}).state;
  const result=L.stats(L.calculate(state,index).get('points'),L.period('today',end),'count');
  assert.equal(result.rows.length,1);
  assert.equal(result.net,-7);
  assert.deepEqual([...result.groups.income],[[1,25],[3,12]]);
  assert.deepEqual([...result.groups.spend],[[1,19],[3,25]]);
});

test('收支 · 界面、错误提示和活动名称均有英语、日语和韩语译文',()=>{
  const js=require('node:fs').readFileSync(path.join(__dirname,'../ledger.js'),'utf8');
  const local=require('../locales/ledger.json'),terms=require('../locales/terms.json');
  const phrases=new Set(['资源收支',...js.match(/[\u4e00-\u9fff][^<>"'\n]*(?=[<"'])/g)]);
  assert.ok(phrases.size>=105);
  for(const key of phrases){
    const row=local[key]||terms[key]?.slice(1);
    assert.ok(row?.length===3&&row.every(s=>s.trim()),key);
  }
});

test('收支 · 凌晨四时、周界、闰日及跨年，近 30 天包括当天',()=>{
  assert.equal(L.today(new Date(2026,11,28,3,59,59)),'2026-12-27');
  assert.equal(L.today(new Date(2026,11,28,4)),end);
  assert.equal(L.today(new Date(2024,2,1,1)),'2024-02-29');
  assert.equal(L.today(new Date(2027,0,1,3)),'2026-12-31');
  assert.deepEqual(L.period('today',end),{start:end,end});
  assert.equal(L.period('week','2027-01-03').start,'2026-12-28');
  assert.equal(L.period('month','2024-03-01').start,'2024-02-01');
  assert.equal(L.period('month','2027-01-01').start,'2026-12-03');
  assert.throws(()=>L.period('custom','2026-01-01','2026-01-02'));
  assert.throws(()=>L.period('custom','2026-02-29','2026-01-01'));
});

test('收支 · 非法分类、日期、金额和结构拒绝保存，原值保持完整',()=>{
  for(const key of ['dex:999999','candy','__proto__','constructor',55,{},null])
    assert.throws(()=>add(L.fresh(),item(key)));
  for(const day of ['2026-12-29','2026-11-31','2025-03-1','',null])
    assert.throws(()=>add(L.fresh(),item('points',1,'income',day)));
  for(const amount of [-1,.3,1e25,Infinity,NaN,'8',null]){
    assert.throws(()=>add(L.fresh(),item('points',amount)));
    assert.throws(()=>goal(L.fresh(),'poke',amount));
  }
  for(const row of [item('points',0,'spend'),item('points',0,'income'),item('points',1,'__proto__'),{...item(),reason:97}])
    assert.throws(()=>add(L.fresh(),row));
  for(const action of ['edit','remove','bogus'])assert.throws(()=>change(L.fresh(),{action,id:0}));
  for(const raw of ['{','null','{"version":2}',JSON.stringify({...L.fresh(),goals:{unknown:7}})]){
    let writes=0;
    const book=L.openStore(()=>({getItem:()=>raw,setItem:()=>writes++}),index);
    assert.equal(book.issue,'unreadable');
    book.write(add(L.fresh()));
    assert.equal(writes,0);
    assert.equal(book.accounts.get('shards').balance,100);
  }
});

test('收支 · 首次查看不持久化，多页冲突、无权限或配额不足不改动已有数据',()=>{
  const budgets='sleep-atlas.training-batch.v1',data=new Map([[budgets,'untouched']]);
  const storage=()=>({getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)});
  const a=L.openStore(storage,index),b=L.openStore(storage,index);
  assert.equal(data.size,1);
  a.write(add(a.state));
  assert.equal(data.size,2);
  const saved=data.get(L.storageKey);
  const c=L.openStore(storage,index);
  assert.deepEqual(c.state,a.state);
  b.write(add(b.state,item('points',500)));
  assert.equal(b.issue,'conflict');
  assert.equal(b.accounts.get('points').balance,500);
  const fail=()=>{throw new Error('blocked')};
  for(const target of [fail,()=>({...storage(),setItem:fail})]){
    const book=L.openStore(target,index);
    book.write(add(book.state,item('poke',9)));
    assert.equal(book.issue,'blocked');
    assert.equal(book.accounts.get('poke').balance,9);
  }
  assert.equal(data.get(L.storageKey),saved);
  assert.equal(data.get(budgets),'untouched');
});
