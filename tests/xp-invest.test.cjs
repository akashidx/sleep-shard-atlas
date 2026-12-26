const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('../dex-data.js');
require('../eval-engine.js');
const I=require('../xp-invest.js');
const X=require('../xp-core.js');
const E=global.AtlasEval;
const by=id=>AtlasDex.find(p=>p.id===String(id));

const simple={config:{level:10}};
const check=(opts,item=simple,p=by(1))=>I.quote(X,E,p,item,opts);

test('按整颗喂糖，库存和梦之碎片各自限制实际收益，不足时显示两项缺口',()=>{
  const full=check({goal:30});
  assert.deepEqual([full.count,full.cost,full.final,full.status],[273,22688,30,'ready']);
  assert.deepEqual(check({goal:30,stock:273,wallet:22688}),full);
  assert.equal(full.fullGain,full.gain);
  for(const opts of [{stock:272},{wallet:22687},{wallet:22687,stock:272}]){
    const short=check({goal:30,...opts});
    assert.deepEqual([short.used,short.attainable,short.status],[272,29,'short']);
    assert.equal(short.candyGap,opts.stock===undefined?0:1);
    assert.equal(short.shardGap,opts.wallet===undefined?0:1);
    assert.ok(short.spent<full.spent);
    assert.equal(short.available,E.evaluate(by(1),{level:29}).total);
    assert.equal(short.gain,short.available-short.base);
    assert.equal(short.fullGain,full.gain);
    assert.equal(short.perCandy,short.gain/short.used);
    assert.equal(short.perThousand,1000*short.gain/short.spent);
  }
  for(const opts of [{stock:0},{wallet:0}]){
    const zero=check({goal:30,...opts});
    assert.deepEqual([zero.used,zero.spent,zero.gain,zero.perCandy,zero.perThousand],[0,0,0,null,null]);
  }
});

test('单只剩余经验、强化倍率和越级后能量均由原引擎计算',()=>{
  const one=check({goal:11,remaining:1});
  assert.equal(one.count,1);
  assert.ok(check({goal:11}).count>1);
  const overshoot=check({goal:2,mode:{xp:10,shards:2}},{config:{level:1}});
  assert.deepEqual([overshoot.used,overshoot.spent,overshoot.final,overshoot.attainable],[1,28,5,5]);
  assert.equal(overshoot.available,E.evaluate(by(1),{level:5}).total);
  for(const mode of ['normal','mini','boost',{xp:1.4,shards:2.7}]){
    const r=check({goal:61,mode,remaining:1,stock:217,wallet:9944});
    const initial=X.create('normal',10,1);
    const expected=X.target(initial,61,'normal',mode);
    const partial=X.affordable(initial,expected.used,{stock:217,wallet:9944},'normal',mode);
    assert.deepEqual([r.count,r.cost,r.used,r.spent,r.attainable],
      [expected.used,expected.shards,partial.used,partial.shards,partial.state.level]);
  }
});

test('性格和经验曲线与评级、经验引擎一致，幻兽无修正',()=>{
  const withNature=(nature,id)=>check({goal:50},{config:{nature,level:20}},by(id));
  assert.ok(withNature('Brave',1).count>withNature('Timid',1).count);
  for(const id of [151,491]){
    assert.deepEqual(withNature('Timid',id),withNature('Brave',id));
    assert.equal(withNature('Timid',id).nature,'normal');
  }
  const curves=[null,'normal','slow','legendary','mythical'];
  const groups=new Set();
  for(const p of AtlasDex){
    const group=curves[p.expType];
    groups.add(group);
    const level=29;
    const expected=X.target(X.create(group,level),60,'normal','mini');
    const actual=check({goal:60,mode:'mini'},{config:{level}},p);
    assert.deepEqual([actual.group,actual.count,actual.cost],[group,expected.used,expected.shards],p.name);
    assert.equal(actual.gain,E.evaluate(p,{level:60}).total-E.evaluate(p,{level}).total,p.name);
  }
  assert.equal(groups.size,4);
});

test('统一环境只保留个体属性，沿用环境按 24 小时换算，切换均不改变盒子',()=>{
  const p=by(149);
  const identity={level:24,nature:'Adamant',subskills:['foodM','speedM','berry','lvM'],slots:[0,1,2],skillLevel:3};
  const config={...identity,camp:true,favorite:true,bonus:95,energy:140,hb:3,hours:168,checkHours:4};
  const item={name:'D',config};
  const before=structuredClone(item);
  const unified=check({goal:60},item,p);
  const saved=check({goal:60,saved:true},item,p);
  assert.deepEqual(item,before);
  assert.equal(unified.base,E.evaluate(p,identity).total);
  assert.equal(unified.target,E.evaluate(p,{...identity,level:60}).total);
  assert.equal(saved.base,E.evaluate(p,{...config,hours:24}).total);
  assert.equal(saved.target,E.evaluate(p,{...config,hours:24,level:60}).total);
  assert.notEqual(unified.gain,saved.gain);
  assert.equal(unified.cost,saved.cost);
});

test('不将推演个体、已达目标或资料不足的个体作为可达目标推荐',()=>{
  assert.equal(check({goal:70},{config:{level:71}}).status,'projection');
  assert.equal(check({goal:70},{config:{level:70}}).status,'reached');
  assert.equal(check({goal:10}).status,'reached');
  assert.equal(check({goal:70},simple,null).status,'missing');
  const noData=I.quote(X,{...E,evaluate:()=>({valid:false})},by(1),simple,{goal:30});
  assert.equal(noData.gain,null);
  assert.equal(noData.cost,22688);
});

test('单位收益排序不提前四舍五入，未消耗资源的行和不可估算的行置后',()=>{
  const rows=[
    {i:0,status:'reached'},
    {i:1,status:'ready',perCandy:1.4152},
    {i:2,status:'short',perCandy:1.4159},
    {i:3,status:'short',perCandy:null},
    {i:4,status:'ready',perCandy:-1.1},
    {i:5,status:'ready',perCandy:1.4152}
  ];
  assert.deepEqual(rows.sort((a,b)=>I.compare(a,b,'perCandy')).map(r=>r.i),[2,1,5,4,3,0]);
});

test('投资比较独立文案提供英文、日语和韩语译文',()=>{
  const {readFileSync}=require('node:fs'),path=require('node:path');
  const js=readFileSync(path.join(__dirname,'../xp-invest.js'),'utf8');
  const dict=require('../locales/xp.json');
  const phrases=new Set(Array.from(js.matchAll(/'([^'\n]*[\u4e00-\u9fff][^'\n]*)'/g),m=>m[1]));
  assert.ok(phrases.size>=45);
  for(const s of phrases)assert.ok(dict[s]?.length===3&&dict[s].every(t=>t.trim()),s);
});

const {optimise}=require('../xp-mix.js');
function oracle(start,goal,nature,mode){
  // Independent forward enumeration of every one-candy transition, retaining the cheapest
  // way to reach the same EXP with identical counts of normal and boosted Candy.
  const done=[];
  let queue=[{state:start,count:0,cost:0,boost:0}];
  while(queue.length){
    const next=new Map();
    for (const prev of queue){
      for(const option of ['normal',mode]){
        const step=X.candy(prev.state,1,nature,option);
        const r={state:step.state,count:prev.count+1,cost:prev.cost+step.shards,boost:prev.boost+Number(option!=='normal')};
        if(r.state.level>=goal)done.push(r);
        else{
          const key=r.state.total+'-'+r.boost;
          if(!next.has(key) || r.cost<next.get(key).cost)next.set(key,r);
        }
      }
    }
    queue=Array.from(next.values());
  }
  return done;
}
function choose(done,stock,wallet,limit){
  const gap=r=>Math.max(0,r.cost-(wallet??Infinity));
  const short=r=>Math.max(0,r.count-stock);
  return done.filter(r=>r.boost<=(limit??Infinity)).sort((a,b)=>stock===undefined?
      gap(a)-gap(b)||a.count-b.count||a.cost-b.cost:
      short(a)-short(b)||a.cost-b.cost||a.count-b.count)[0];
}


test('混合喂糖与独立逐颗枚举一致，含经验切换点和预算不足的情况',()=>{
  const cases=[['normal',1,1,6],['normal',23,80,26],['normal',24,1,31],
    ['normal',29,12,31],['normal',69,33,70],['slow',24,11,26],
    ['mythical',29,28,31],['legendary',1,64,7]];
  for(const [group,level,remaining,goal] of cases){
    for(const nature of ['normal','down','up'])for(const mode of ['mini','boost']){
      const start=X.create(group,level,remaining);
      const done=oracle(start,goal,nature,mode);
      for(const stock of [0,undefined,7,21,40,65,82,120,173,99999]){
        for(const limit of [0,5,19,36,undefined])for(const wallet of [0,undefined,620,22500]){
          const request={start,goal,nature,mode,stock,limit,wallet};
          const r=optimise(X,request);
          const baseline=choose(done,stock,wallet,limit);
          assert.deepEqual([r.count,r.cost],[baseline.count,baseline.cost],JSON.stringify(request));
          assert.ok(r.boost<=(limit??Infinity));
          assert.equal(r.count,r.regular+r.boost);
          assert.equal(r.possible,r.count<=(stock??Infinity) && r.cost<=(wallet??Infinity));
        }
      }
    }
  }
});

test('强化并非总应连用，按建议分批后每一步的费用和等级与经验引擎一致',()=>{
  const start=X.create('normal',1);
  const r=optimise(X,{start,goal:30,stock:240,limit:72});
  assert.deepEqual([r.count,r.cost,r.regular,r.boost],[240,31857,168,72]);
  const boostedFirst=X.candy(start,72,'normal','mini');
  const rest=X.target(boostedFirst.state,30);
  assert.ok(boostedFirst.shards+rest.shards>r.cost);
  let state=start;
  for(const step of r.steps){
    const candy=X.candy(state,step.qty,'normal',step.mode);
    assert.deepEqual([step.from,step.to,step.cost],[state.level,candy.state.level,candy.shards]);
    state=candy.state;
  }
  assert.deepEqual(state,r.state);
});

test('按完整计划已花费的糖果和碎片计算，给出不同不足原因',()=>{
  const start=X.create('normal',24,8);
  const before=X.candy(start,7,'down');
  const request={start:before.state,goal:31,nature:'down',stock:100,wallet:45000,
    used:before.used,shards:before.shards,limit:30};
  const insufficient=optimise(X,request);
  assert.deepEqual([insufficient.count,insufficient.cost,insufficient.candyGap,insufficient.requiredLimit],[112,21693,19,49]);
  assert.ok(optimise(X,{...request,limit:49}).possible);
  const noCandy=optimise(X,{...request,stock:0});
  assert.equal(noCandy.requiredLimit,null);
  assert.equal(noCandy.candyGap,noCandy.count+7);
  const noMoney=optimise(X,{...request,stock:200,wallet:10});
  assert.equal(noMoney.shardGap,noMoney.cost+before.shards-10);
});

test('最长经验曲线的任意库存、倍率和额度在安全整数范围内按真实等级封顶',()=>{
  const spec={start:X.create('mythical',1),goal:70,nature:'down',mode:'boost'};
  const huge=Number.MAX_SAFE_INTEGER;
  for(const stock of [0,1,3000,5900,huge,undefined]){
    for(const limit of [0,120,4000,huge,undefined]){
      const r=optimise(X,{...spec,stock,limit});
      assert.equal(r.state.level,70);
      assert.equal(r.steps.reduce((s,row)=>s+row.cost,0),r.cost);
      assert.equal(r.steps.reduce((s,row)=>s+row.qty,0),r.count);
      if(limit===0)assert.equal(r.cost,r.normal.shards);
    }
  }
  for(const invalid of [-1,NaN,null,Infinity,1.5,huge+1]){
    for(const key of ['stock','wallet','limit'])assert.throws(()=>optimise(X,{...spec,[key]:invalid}),RangeError);
  }
  assert.throws(()=>optimise(X,{...spec,goal:71}),RangeError);
  assert.throws(()=>optimise(X,{...spec,goal:1}),RangeError);
  assert.throws(()=>optimise(X,{...spec,mode:'normal'}),TypeError);
});

test('混合喂糖面板的所有静态词条提供英日韩译文',()=>{
  const {readFileSync}=require('node:fs'),path=require('node:path');
  const js=readFileSync(path.join(__dirname,'../xp-mix.js'),'utf8');
  const dict=require('../locales/xp.json');
  const phrases=new Set(Array.from(js.matchAll(/'([^'\n]*[\u4e00-\u9fff][^'\n]*)'/g),m=>m[1]));
  assert.ok(phrases.size>=25);
  for(const s of phrases)assert.ok(dict[s]?.length===3&&dict[s].every(t=>t.trim()),s);
});
