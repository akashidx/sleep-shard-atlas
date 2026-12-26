const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('../dex-data.js');
require('../eval-engine.js');
const B=require('../xp-budget.js');
const M=require('../xp-mix.js');
const X=require('../xp-core.js');
const E=global.AtlasEval;
const index=B.families(AtlasDex);
const by=id=>index.get(String(id)).p;
const row=(id,values={})=>({...B.helper(X,E,by(id)),...values});
const plan=(rows,values={})=>({...B.draft(),rows,...values});
const run=model=>B.allocate(X,M,index,model);

test('同一进化家族与同编号形态共享，分支、宝宝和手动库存组可重现',()=>{
  for(const [dex,related] of [[1,[2,3]],[133,[134,135,136,196,197,470,471,700,9004,'9005-2']],
    [172,[25,26,9001,9002,9007]],[37,[38,7006,7007]],[194,[195,7054,980]],[447,[448,9009]]]){
    for(const code of related)assert.equal(B.poolKey(index,row(code)),B.poolKey(index,row(dex)));
  }
  for(const p of AtlasDex){
    const entry=index.get(p.id);
    assert.ok(entry.base && entry.key);
    if(p.previous)assert.equal(entry.key,index.get(p.previous).key);
  }
  const manual=row(1,{pool:'  区 A  '});
  assert.equal(B.poolKey(index,manual),B.poolKey(index,row(2,{pool:'区 ａ'})));
  assert.notEqual(B.poolKey(index,manual),B.poolKey(index,row(2)));
  const result=run(plan([manual,row(1)],{stocks:{'custom:区 a':'0','dex:1':'100'}}));
  assert.deepEqual(result.results.map(r=>r.actual.count),[0,39]);
  assert.equal(result.candyGap,39);
});

test('两只共享糖果的伙伴和第三只共用碎片，执行与全部达标分别记账',()=>{
  const model=plan([row(1),row(2),row(25)],{stocks:{'dex:1':'66'},wallet:'2250'});
  const before=JSON.stringify(model);
  const r=run(model);
  assert.equal(JSON.stringify(model),before);
  assert.deepEqual(r.spent,{count:70,cost:2232,boost:0});
  assert.deepEqual(r.need,{count:117,cost:4152,boost:0});
  assert.deepEqual([r.candyGap,r.shardGap,r.walletLeft,r.reached],[12,1902,18,1]);
  assert.deepEqual(r.results.map(e=>[e.actual.state.level,e.actual.count,e.actual.cost]),[[10,39,1384],[8,25,740],[4,6,108]]);
  assert.equal(r.pools.get('dex:1').left,2);
  assert.equal(r.pools.get('dex:172').left,undefined);
  model.rows.reverse();
  assert.deepEqual(run(model).results.map(e=>e.actual.state.level),[10,8,4]);
  assert.equal(run(model).pools.get('dex:1').spent,31);
});

test('不足升一级时保留整份库存给下一只，剩余 EXP 和优先顺序均影响决策',()=>{
  const long=row(1,{level:10,goal:11});
  const short=row(2,{level:10,goal:11,remaining:1});
  const prefs={stocks:{'dex:1':'1'},wallet:'50'};
  const r=run(plan([long,short],prefs));
  assert.deepEqual(r.results.map(e=>e.actual.count),[0,1]);
  assert.equal(r.reached,1);
  assert.deepEqual(run(plan([short,long],prefs)).results.map(e=>e.actual.count),[1,0]);
  const zero=run(plan([long,short],{stocks:{'dex:1':'0'}}));
  assert.equal(zero.reached,0);assert.equal(zero.walletLeft,undefined);
  assert.equal(run(plan([short],{wallet:0})).spent.count,0);
  assert.equal(run(plan([short])).spent.count,1);
});

test('活动额度在所有库存组间扣减，并按节省偏好使用实际倍率',()=>{
  const rows=[row(1),row(25),row(133)];
  const pref={mode:'mini',limit:'25',policy:'candy'};
  const r=run(plan(rows,pref));
  assert.equal(r.spent.boost,25);
  assert.equal(r.quotaLeft,0);
  assert.deepEqual(r.results.map(e=>e.actual.boost),[19,6,0]);
  const preserve=run(plan(rows,{...pref,policy:'shards'}));
  assert.equal(preserve.spent.boost,0);
  assert.ok(preserve.spent.count>r.spent.count);
  assert.ok(preserve.spent.cost<r.spent.cost);
  assert.ok(run(plan(rows,{...pref,mode:'boost'})).spent.cost>r.spent.cost);
  assert.deepEqual(run(plan(rows,{...pref,limit:0})).spent,run(plan(rows)).spent);
  const limited=run(plan([row(1),row(2),row(3)],
    {wallet:2250,stocks:{'dex:1':66},mode:'mini',limit:18}));
  assert.equal(limited.need.boost,18);
  assert.equal(limited.spent.boost,0);
  assert.equal(limited.candyGap,33);
  assert.equal(limited.pools.get('dex:1').spent,66);
  const tight=run(plan([row(1)],{...pref,wallet:1384,stocks:{'dex:1':39}}));
  assert.equal(tight.reached,1);
  assert.deepEqual(tight.need,tight.spent);
  assert.equal(tight.shardGap,0);
  assert.equal(tight.candyGap,0);
});

test('引用盒子只提取培养信息，超出等级表不能默认为满级，幻兽无性格修正',()=>{
  const source={uid:'test',name:'X',config:{level:80,nature:'Brave',shiny:true,bonus:80}};
  const note=structuredClone(source);
  const projected=B.helper(X,E,by(149),source);
  assert.equal(projected.level,'');
  assert.equal(projected.nature,'down');
  assert.throws(()=>run(plan([projected])),RangeError);
  projected.level='62';
  assert.equal(run(plan([projected])).results[0].profile.start.level,62);
  assert.deepEqual(source,note);
  assert.ok(!('uid' in projected) && !('config' in projected));
  for(const id of [151,491]){
    assert.equal(B.helper(X,E,by(id),source).nature,'normal');
    assert.equal(run(plan([row(id,{nature:'down'})])).results[0].profile.nature,'normal');
  }
  assert.equal(run(plan([row(1,{level:70,goal:70})])).spent.count,0);
});

test('每一步回放均可执行，资源守恒且不能多升一级，覆盖四条曲线和两种偏好',()=>{
  let seed=123;
  const rnd=n=>(seed=seed*16807%2147483647)%n;
  for(const mode of ['mini','boost'])for(const policy of ['candy','shards'])for(const group of ['normal','slow','legendary','mythical']){
    const prefs={mode,policy,limit:rnd(130),wallet:3000+rnd(60000),stocks:{'dex:1':30+rnd(245),'dex:133':20+rnd(280)}};
    const rows=[1,2,133,196,3].map(code=>{
      const level=20+rnd(11),goal=level+1+rnd(9);
      return row(code,{level,goal,group,remaining:rnd(X.need(group,level))+1,nature:['normal','up','down'][rnd(3)]});
    });
    const r=run(plan(rows,prefs));
    assert.equal(r.reached===rows.length,r.candyGap===0&&r.shardGap===0);
    const stocks={...prefs.stocks};
    let funds=prefs.wallet,limit=prefs.limit;
    for(const {profile,actual} of r.results){
      let current=profile.start;
      const {key,nature}=profile;
      if(actual.state.level<profile.goal){
        const next=M.optimise(X,{start:current,nature,mode,limit,goal:actual.state.level+1,stock:stocks[key],wallet:funds});
        assert.equal(next.possible,false);
      }
      for(const batch of actual.steps){
        const replay=X.candy(current,batch.qty,nature,batch.mode);
        assert.equal(replay.shards,batch.cost);
        assert.equal(replay.used,batch.qty);
        current=replay.state;
        funds-=batch.cost;
        stocks[key]-=batch.qty;
        if(batch.mode!=='normal')limit-=batch.qty;
        assert.ok(funds>=0 && stocks[key]>=0 && limit>=0);
      }
      assert.deepEqual(current,actual.state);
    }
    assert.equal(funds,r.walletLeft);
    assert.equal(limit,r.quotaLeft);
    for(const key of Object.keys(stocks))assert.equal(r.pools.get(key).left,stocks[key]);
  }
});

test('独立本机快照只含白名单字段和用到的库存，损坏数据不能替换当前方案',()=>{
  const model=plan([row(1,{uid:'example',nested:{subskills:['berry']},name:'<test>'})],
    {undeclared:true,stocks:{'dex:1':'6','dex:42':'4'},wallet:200});
  const raw=B.snapshot(X,index,model),saved=B.restore(X,index,raw);
  assert.deepEqual(Object.keys(saved.stocks),['dex:1']);
  assert.deepEqual(run(saved),run(model));
  assert.equal(saved.rows[0].name,'<test>');
  for(const key of ['uid','subskills','undeclared'])assert.ok(!raw.includes(key));
  for(const broken of ['invalid','{}','[]',raw.replace('"version":1','"version":99'),raw.replace('"id":"1"','"id":"404404"')]){
    assert.throws(()=>B.restore(X,index,broken));
  }
  for(const error of [{wallet:-1},{wallet:0.5},{stocks:{'dex:1':'-1'}},{mode:'boost',limit:Number.MAX_SAFE_INTEGER+1}]){
    assert.throws(()=>run(plan([row(1)],error)),RangeError);
  }
  for(const error of [{level:0},{level:99},{remaining:55},{level:69,goal:68},{goal:71},{group:'other'}]){
    assert.throws(()=>run(plan([row(1,error)])));
  }
});

test('导出 CSV 保留中文，转义逗号与双引号，玩家昵称不能作为公式执行',()=>{
  const raw=B.csv([['昵称','库存组'],['a,"b"','一\n二'],['=1+1','\t@x'],['-23','＋７'],['\u200B=1','+test']]);
  assert.equal(raw[0],'\uFEFF');
  const lines=raw.slice(1).trim().split('\r\n');
  assert.equal(lines.length,5);
  assert.equal(lines[1],'"a,""b""","一 二"');
  for(const s of lines.slice(2))assert.ok(s.startsWith("\"'") && s.includes("\",\"'"));
});

test('批量预算界面静态文案包含英文、日语和韩语',()=>{
  const {readFileSync}=require('node:fs'),path=require('node:path');
  const js=readFileSync(path.join(__dirname,'../xp-budget.js'),'utf8');
  const dict=require('../locales/xp.json');
  const phrases=new Set(Array.from(js.matchAll(/'([^'\n]*[\u4e00-\u9fff][^'\n]*)'/g),m=>m[1]));
  assert.ok(phrases.size>=70);
  for(const s of phrases)assert.ok(dict[s]?.length===3&&dict[s].every(t=>t.trim()),s);
});
