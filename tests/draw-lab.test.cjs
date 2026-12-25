'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const draw=require('../draw-lab.js');
const window={};
for(const name of ['dex-data','eval-engine','style-data','research-data','research-engine']) {
  vm.runInNewContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),{window});
}
const {AtlasResearch:R,AtlasStyles,AtlasResearchData,AtlasDex,AtlasEval:E}=window;
const {holiday}=AtlasResearchData;
const base={map:1,strength:85000,score:100,multiplier:1.5,sleep:'无特征'};
const dex=new Map(AtlasDex.map(p=>[Number(p.id),p]));
const byId=id=>dex.get(id);
const sum=(entries,key)=>entries.reduce((a,r)=>a+r[key],0);
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' ≠ '+b);
const fixed=()=>.55;

test('无 DOM 可加载，数值支持逗号和全角，睡眠分数有边界',()=>{
  const ctx={window:{}};
  assert.doesNotThrow(()=>vm.runInNewContext(fs.readFileSync(path.join(root,'draw-lab.js'),'utf8'),ctx));
  assert.equal(draw.integer('２，４５０，０００',0,1e9),2450000);
  assert.equal(draw.integer('0',1,100),1);
  assert.equal(draw.integer('202',1,100),100);
  assert.equal(draw.timeLabel(100),'8 小时 30 分钟');
  assert.equal(draw.timeLabel(50),'4 小时 15 分钟');
});
test('九岛的只数门槛与研究引擎一致，分睡快捷选给出最高基础只数',()=>{
  assert.equal(Object.keys(AtlasStyles.islands).length,9);
  for(const [map,island] of Object.entries(AtlasResearchData.islands)){
    const {starts}=island;
    starts.forEach((n,i)=>{
      assert.equal(draw.slotsAt(starts,n),i+3);
      if(i)assert.equal(draw.slotsAt(starts,n-1),i+2);
    });
    for(const [strength,multiplier] of [[0,1],[100000,1.1],[420000,1.3],[2500000,1.5],[15000000,4]]){
      const {points,split,total}=draw.scoreChoices(starts,strength,multiplier);
      const slots=s=>draw.slotsAt(starts,Math.floor(strength*s*multiplier+1e-6));
      assert.equal(total,Math.max(...Array.from({length:65},(_,i)=>slots(18+i)+slots(82-i))));
      assert.ok(split>=18 && split<=82);
      assert.equal(slots(split)+slots(100-split),total);
      for(const [score,count] of points)assert.equal(count,R.pool({map,strength,multiplier,score}).slots);
    }
  }
  const s=draw.scoreChoices(AtlasResearchData.islands[1].starts,85000,1.5);
  assert.deepEqual(s.points,[[18,5],[37,6],[66,7],[100,7]]);
  assert.equal(s.keepNight,34);
  assert.equal(draw.scoreChoices(AtlasResearchData.islands[1].starts,100000,1).keepNight,16);
});
test('活动附加池仅在萌绿及 EX 启用，支持覆盖个别物种和继承分析页条件',()=>{
  const setup=draw.appearanceOptions({...base,mixed:true,holiday:3},holiday);
  assert.equal(setup.mixed,false);
  assert.equal(setup.profile,'rice');
  assert.equal(setup.boosts[363],4);
  assert.equal(setup.boosts[9002],6);
  assert.equal(setup.boosts[9009],9);
  const raw=R.pool(setup);
  assert.equal(raw.rank,'高级1');
  assert.equal(raw.power,12750000);
  assert.equal(raw.slots,7);
  assert.equal(raw.rows.filter(r=>r.enabled).length,258);
  assert.equal(raw.rows.filter(r=>r.enabled && r.id===9009).length,2);
  const ex=draw.appearanceOptions({...base,map:10001,sleep:'深深入眠',mixed:true,holiday:2,boosts:{9009:1.2}},holiday);
  assert.equal(ex.mixed,true);
  assert.equal(ex.boosts[9009],1.2);
  const other=draw.appearanceOptions({...base,map:2,holiday:2},holiday);
  assert.deepEqual(other.boosts,{});
  assert.deepEqual(other.include,[]);
  const preset=draw.appearanceOptions({...base,profile:'atlas',include:[9009],exclude:[19],boosts:{9009:3}},holiday);
  assert.equal(preset.profile,'atlas');
  assert.equal(preset.boosts[9009],3);
  assert.ok(R.pool(preset).rows.every(r=>r.id!==19 || !r.enabled));
});
test('设置熏香后单次和 4,000 晚期望均含熏香与首觉露营券，物种和睡姿可复核',()=>{
  const single=draw.appearanceOptions({...base,camp:true,incense:245,holiday:2},holiday);
  const sample=R.draw({...single,seed:105});
  assert.equal(sample.rows.length,sample.slots+2);
  assert.equal(sample.rows.at(-1).id,245);
  assert.equal(sample.rows.at(-1).kind,'incense');
  assert.equal(sample.rows.at(-2).kind,'camp');
  assert.equal(sample.rows.at(-2).before,sample.rows.at(-1).after);
  for(const key of ['exp','shards','candy'])eq(sum(sample.rows,key),sample[key]);
  const mc=draw.expectationOptions(single);
  assert.equal(mc.samples,4000);
  assert.equal(mc.incense,245);
  assert.equal(mc.camp,true);
  assert.equal(single.camp,true);
  const expected=R.evaluate({...mc,seed:105});
  assert.equal(expected.count,sample.slots+2);
  assert.equal(expected.byPokemon.find(r=>r.id===245).chance,1);
  for(const group of [expected.byStyle,expected.byPokemon]){
    for(const key of ['exp','shards','candy','count'])eq(sum(group,key),expected[key]);
    for(const r of group)assert.ok(r.chance<=1 && r.chance<=r.count);
  }
});
test('无熏香期望沿用基础名额，首觉单抽仍含券。奖励熏香不额外增加宝可梦',()=>{
  for(const luck of [false,true])for(const focus of [false,true]){
    const opts=draw.appearanceOptions({...base,luck,focus,camp:true},holiday);
    assert.equal(draw.incenseCount(opts),Number(luck)+Number(focus));
    const expected=draw.expectationOptions(opts);
    assert.equal(expected.camp,luck||focus);
    const pool=R.pool(expected);
    assert.equal(pool.count,pool.slots+Number(luck||focus));
    const single=R.draw(opts);
    assert.equal(single.count,pool.slots+1);
    assert.equal(single.rows.at(-1).kind,'camp');
    assert.equal(single.power,12750000);
    const train=draw.sampleSession(single.rows,byId,{hunger:0,shiny:0,stock:[]});
    assert.deepEqual(train.members.map(m=>m.hungry),single.rows.map(r=>r.kind==='camp'));
  }
});
test('3.8.0 三槽可同时设置一种宝可梦、幸运和专注，活动和跨页倍率只叠加一次',async()=>{
  const raw={...base,camp:true,incense:245,luck:true,focus:true,itemId:107,expMultiplier:1.5,candyMultiplier:1.5};
  for(const source of [{...raw,holiday:3},{...raw,shardMultiplier:3,profile:'atlas'},{...raw,shardMultiplier:0,expMultiplier:0}]){
    const o=draw.appearanceOptions(source,holiday);
    assert.equal(draw.incenseCount(o),3);
    const original=R.draw({...o,seed:55}),single=draw.settleDraw(original,o);
    assert.equal(original.count,original.slots+2);
    assert.equal(original.power,12750000);
    const shard=source.shardMultiplier===0?0:6,exp=source.expMultiplier===0?0:3;
    eq(single.shards,original.shards*shard);
    eq(single.exp,original.exp*exp);
    eq(single.candy,original.candy*1.5);
    eq(single.items,original.items);
    const simulated=await draw.expectations(o,R);
    assert.equal(simulated.byPokemon.find(r=>r.id===245).chance,1);
    eq(sum(simulated.byStyle,'count'),original.count);
    for(const r of simulated.byStyle){
      const base=AtlasStyles.styles[r.index];
      eq(r.shards/r.count,base[3]*shard);
      eq(r.exp/r.count,base[4]*exp);
      eq(r.candy/r.count,base[5]*1.5);
    }
  }
});
test('二睡 3 个基础名额后，宝可梦熏香恰为全天第 11 只，模拟也折减',async()=>{
  const o=draw.appearanceOptions({...base,strength:0,previousCount:7,incense:245,luck:true,focus:true,camp:true,itemId:107},holiday);
  const result=R.draw(o),single=draw.settleDraw(result,o);
  assert.equal(result.count,4);
  assert.ok(single.rows.slice(0,3).every(r=>!r.reduced));
  const raw=result.rows.at(-1),last=single.rows.at(-1);
  assert.equal(last.id,245);
  assert.equal(last.reduced,true);
  eq(last.shards,raw.shards);
  eq(last.exp,raw.exp);
  assert.equal(last.candy,1);
  assert.equal(last.items,0);
  const mc=await draw.expectations(o,R);
  const target=mc.byPokemon.find(r=>r.id===245);
  assert.equal(target.chance,1);
  assert.equal(target.candy,1);
  eq(mc.items,0);
  eq(mc.shards,single.shards);
  eq(mc.exp,single.exp);
});
test('特殊物种遵循图鉴闪光限制，普通物种仍可闪光',()=>{
  const s=draw.sampleSession([{id:9007,kind:'incense'},{id:1}],byId,{canShine:E.canShine,hunger:0,shiny:100,stock:[]},fixed);
  assert.equal(s.members[0].shiny,false);
  assert.equal(s.members[1].shiny,true);
});
test('每只可抽物种都能生成个体，前三格锁金，技能不重复，可带入评级',()=>{
  const skills=new Map(E.subskills.map(s=>[s.id,s]));
  const ids=new Set(AtlasStyles.styles.map(s=>s[0]));
  for(const id of ids){
    const p=byId(id);
    assert.ok(p && p.friendship>0);
    for(let locks=0;locks<=3;locks++){
      const c=draw.sampleIndividual(p,E,locks,fixed);
      assert.equal(new Set(c.subskills).size,5);
      assert.ok(c.subskills.slice(0,locks).every(id=>skills.get(id).rarity==='金'));
      assert.notEqual(c.nature,'neutral');
      assert.equal(c.slots.length,3);
      assert.ok(c.slots.every((v,i)=>p.ingredients[E.foodLevels[i]][v]));
      const normalized=E.normalize(p,c);
      assert.equal(normalized.nature,c.nature);
      assert.deepEqual([...normalized.subskills],[...c.subskills]);
      assert.deepEqual([...normalized.slots],[...c.slots]);
    }
  }
});
test('地图预算按只判定贪吃与吃饱，同种只共享未满的好友点，结交后归零',()=>{
  const friendship=new Map();
  const opts={stock:[5,3,1,1,0],hunger:0,shiny:0};
  const session=draw.sampleSession([{id:1},{id:1,kind:'camp'},{id:1}],byId,opts,fixed);
  assert.equal(draw.feed(session,friendship,4,100,fixed),null);
  assert.equal(draw.feed(session,friendship,0,100,fixed).full,false);
  assert.equal(draw.feed(session,friendship,0,100,fixed).full,true);
  assert.equal(draw.feed(session,friendship,0,100,fixed),null);
  assert.equal(friendship.get(1),2);
  session.selected=1;
  assert.deepEqual(draw.feed(session,friendship,0,100,fixed),{gain:3,got:true,full:false,shiny:false});
  assert.equal(draw.feed(session,friendship,0,100,fixed),null);
  assert.equal(friendship.get(1),0);
  assert.equal(session.stock[0],2);
  assert.equal(opts.stock[0],5);
  session.selected=2;
  assert.equal(draw.feed(session,friendship,1,0,fixed).gain,3);
  const next=draw.sampleSession([{id:1}],byId,opts,fixed);
  assert.equal(draw.feed(next,friendship,1,0,fixed).gain,2);
  assert.equal(next.members[0].got,true);
});
test('闪光和大师沙布雷都能补满好友点，未开启贪吃加成时奖励＋为 4 点',()=>{
  const friendship=new Map();
  const opts={stock:[5,3,1,1,1],hunger:0,shiny:100};
  const session=draw.sampleSession([{id:245}],byId,opts,fixed);
  assert.equal(draw.feed(session,friendship,0,0,fixed).gain,byId(245).friendship);
  const normal=draw.sampleSession([{id:245}],byId,{...opts,shiny:0},fixed);
  assert.equal(draw.feed(normal,friendship,3,0,fixed).gain,4);
  assert.equal(draw.feed(normal,friendship,4,0,fixed).got,true);
});

test('预算不足的公开参照样例，萌绿无特征和天青 EX 深深入眠',()=>{
  for(const [map,strength,sleep,id,cost] of [[1,0,'无特征',19,76000],[10002,10000,'深深入眠',174,2052000]]){
    const opts=draw.appearanceOptions({map,strength,score:100,multiplier:1,sleep},holiday);
    const result=R.draw({...opts,seed:1});
    assert.equal(result.rows.length,3);
    assert.ok(result.rows.every(r=>r.id===id && r.star===1 && r.cost===cost && r.fallback));
    const mc=R.evaluate({...draw.expectationOptions(opts),seed:1});
    assert.equal(mc.byStyle.length,1);
    assert.equal(mc.byStyle[0].count,3);
    assert.equal(mc.byStyle[0].chance,1);
  }
});

test('佳节活动公开样例的睡型数量一致，额外睡姿只出现在指定岛屿',()=>{
  for(const [strength,counts] of [[0,[6,4,11]],[85000,[73,85,100]],[2000000,[197,202,196]]]){
    const rows=R.pool(draw.appearanceOptions({...base,strength,holiday:3},holiday)).rows;
    assert.deepEqual(draw.sleeps.slice(0,3).map(s=>rows.filter(r=>r.enabled && r.sleep===s).length),counts);
  }
  for(const map of Object.keys(AtlasStyles.islands).map(Number)){
    const opts=draw.appearanceOptions({...base,map,holiday:2,strength:1e9},holiday);
    const rows=R.pool(opts).rows.filter(r=>r.enabled && r.extra);
    assert.equal(rows.length>0,map===1 || map===10001);
    assert.ok(rows.every(r=>holiday.include.includes(r.id)));
  }
});
test('熏香只列存在睡姿的物种，跨岛低预算和高预算都兑现对应额外名额',()=>{
  const ids=new Set(AtlasStyles.styles.map(s=>s[0]));
  for(const incense of ids)for(const strength of [0,10000000]){
    const opts=draw.appearanceOptions({...base,strength,incense},holiday);
    const result=R.draw({...opts,seed:incense});
    assert.equal(result.rows.length,result.slots+1);
    assert.equal(result.rows.at(-1).id,incense);
    assert.equal(result.rows.at(-1).kind,'incense');
  }
});
test('分析页首觉继承 EX 掉落、研究物品和自定义倍率，0 倍有效',async()=>{
  for(const map of [10001,10002]){
    const o=draw.appearanceOptions({...base,map,profile:'atlas',strength:5000000,asOf:'2026-12-11',
      shardMultiplier:0,expMultiplier:1.5,candyMultiplier:1.5,itemId:107},holiday);
    const original=R.draw({...o,seed:18}),single=draw.settleDraw(original,o);
    assert.equal(single.shards,0);
    eq(single.exp,original.exp*1.5);
    eq(single.candy,original.candy*1.5);
    assert.equal(single.items,original.items);
    assert.ok(single.items>0);
    const mc=await draw.expectations(o,R);
    for(const key of ['shards','exp','candy','items']){
      eq(sum(mc.byStyle,key),mc[key]);
      eq(sum(mc.byPokemon,key),mc[key]);
    }
    const entries=new Map(R.pool(o).rows.map(r=>[r.index,r]));
    assert.ok(mc.byStyle.some(s=>entries.get(s.index).exp!==AtlasStyles.styles[s.index][4]));
    for(const s of mc.byStyle){
      const row=entries.get(s.index);
      eq(s.exp/s.count,row.exp*1.5);
      eq(s.candy/s.count,row.candy*1.5);
      eq(s.items/s.count,row.items);
    }
  }
  const o=draw.appearanceOptions({...base,strength:0,itemRates:[4,0,0,0],itemOverrides:{19:[9,0,0,0]},
    expMultiplier:0,candyMultiplier:0},holiday);
  const raw=R.draw(o);
  assert.equal(raw.items,27);
  const single=draw.settleDraw(raw,o);
  assert.equal(single.exp,0);
  assert.equal(single.candy,0);
  assert.equal(single.items,27);
  assert.equal(single.shards,raw.shards);
});
test('二睡沿用首觉含券名额，第 11 只开始逐个折减，试抽与两觉汇总一致',async()=>{
  const first=R.draw({...base,strength:3500000,score:30,camp:true,seed:10,itemId:107});
  assert.equal(first.count,9);
  const o=draw.appearanceOptions({...base,strength:3500000,score:70,previousCount:first.count,
    shardMultiplier:2,expMultiplier:1.5,candyMultiplier:1.25,camp:true,itemId:107,itemRates:[7,8,9,10],
    itemOverrides:{19:[4,5,6,7]}},holiday);
  assert.equal(o.camp,false);
  const raw=R.draw({...o,seed:12}),both=R.combine(first,raw),single=draw.settleDraw(raw,o);
  assert.equal(single.items,0);
  assert.equal(single.rows[0].reduced,false);
  assert.equal(single.rows[0].candy,raw.rows[0].candy*1.25);
  assert.ok(single.rows.slice(1).every((r,i)=>r.reduced && r.candy===1.25 && r.shards===raw.rows[i+1].shards && r.exp===raw.rows[i+1].exp*.75));
  for(const [key,rate] of [['shards',2],['exp',1.5],['candy',1.25]]){
    eq(single[key],(both[key]-first[key])*rate);
  }
  const mc=await draw.expectations(o,{pool:R.pool,draw:()=>raw});
  for(const key of ['shards','exp','candy','items']){
    eq(single[key],mc[key]);
    eq(sum(mc.byStyle,key),single[key]);
    eq(sum(mc.byPokemon,key),single[key]);
  }
  assert.ok(mc.byStyle.every(s=>s.chance===1));
  assert.equal(sum(mc.byStyle,'count'),raw.count);
  const canceled=await draw.expectations(o,R,async()=>false);
  assert.equal(canceled,null);
});
