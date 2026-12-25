'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const dir=process.env.REVIEW_DIST||path.join(__dirname,'..');
const code=name=>fs.readFileSync(path.join(dir,name+'.js'),'utf8');
const host={};
for(const name of ['style-data','research-data','research-engine','research-series'])new Function('window',code(name))(host);
const {AtlasStyles:A,AtlasResearchData:D,AtlasSeries:S,AtlasResearch:R}=host;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7, a+' vs '+b);
function settings(extra={}){
  return {min:10000,max:200000,steps:10,maps:[1],score:100,mode:'single',
    opts:{target:1,model:'exact',sleep:'浅浅入眠',multiplier:1,camp:true,asOf:'2026-12-25',itemId:107},...extra};
}
test('Every pose is indexed, including EX price lists, research items and overrides',()=>{
  assert.equal(A.styles.length,D.styles.length);
  assert.ok(Object.keys(A.pokemon).length>=250);
  assert.equal(new Set(D.styles.map(s=>s[2])).size,D.styles.length);
  for(const map of Object.keys(A.islands)){
    const ids=new Set([...A.islands[map].levels.flatMap(l=>l[2]),...D.islands[map].extras.map(r=>r[0])]);
    const ex=+map>10000;
    const prices=ex?(+map===10001?D.green:D.cyan):D.regular;
    for(const i of ids){
      const base=D.styles[i][0];
      assert.ok(Number.isFinite(prices[i]||base)&&(prices[i]||base)>=0);
      assert.ok(Number.isFinite(D.items[ex?map:0][i][107]));
      if(ex){
        assert.equal(D.rewards[map][i].length,3);
        assert.ok(D.rewards[map][i].every(v=>Number.isFinite(v)&&v>0));
      }
    }
  }
});
test('Five score modes, score caps, both endpoints and duplicate-free energy grid',()=>{
  assert.deepEqual(S.plans({mode:'single',score:77}),[[77,0]]);
  assert.deepEqual(S.plans({mode:'dual',score:25,second:71}),[[25,71]]);
  assert.deepEqual(S.plans({mode:'singleStep',interval:40}),[[40,0],[80,0],[100,0]]);
  assert.deepEqual(S.plans({mode:'dualStep',interval:40}),[[40,60],[80,20]]);
  const all=S.plans({mode:'dualAll'});
  assert.deepEqual(all,Array.from({length:99},(_,i)=>[i+1,99-i]));
  assert.throws(()=>S.plans({mode:'dual',score:30,second:71}));
  assert.throws(()=>S.plans({mode:'dualStep',interval:100}));
  assert.throws(()=>S.grid(settings({maps:[]})));
  assert.throws(()=>S.strengths(30,29,1));
  assert.deepEqual(S.strengths(30,30,200),[30]);
  assert.deepEqual(S.strengths(10,13,20),[10,11,12,13]);
  assert.deepEqual(S.strengths(10,110,4),[10,35,60,85,110]);
  const g=S.grid(settings({mode:'dualAll',maps:[1,2,3],weekly:true}));
  assert.equal(g.sessions,3*11*99*2*7);
  assert.equal(g.cells,3*11*99);
});
test('Chart, detail and trial draws share both sessions, keep first-only drops and the daily cap',()=>{
  const q=settings({mode:'dual',min:3000000,max:3000000,score:33,second:67,
    sleep2:'无特征',newYear:11,shardBonus:0,expBonus:1.75,candyBonus:2});
  q.opts.model='set';
  const [row]=S.run(q);
  const a=S.drawOptions(q,row,false),b=S.drawOptions(q,row,true);
  const first=R.evaluate(a),second=R.evaluate(b),both=R.combine(first,second);
  assert.equal(a.score,33);assert.equal(b.score,67);assert.ok(a.camp&&!b.camp);
  assert.equal(b.sleep,'无特征');
  assert.ok(b.previousCount>0&&b.previousCount===first.count);
  assert.ok(both.reduced>0);
  assert.equal(a.shardMultiplier,0);assert.equal(a.expMultiplier,1.75);
  assert.equal(a.candyMultiplier,3);assert.equal(b.candyMultiplier,2);
  assert.equal(row.shards,0);near(row.total,1.75*both.exp);
  near(row.candy,2*both.candy+first.candy);
  near(row.items,first.items);assert.ok(row.items>0);assert.equal(second.items,0);
  near(row.chance,first.chance+(1-first.chance)*second.chance);
  near(row.targetCount,first.targetCount+second.targetCount);
  near(row.usage,(first.usage+second.usage)/2);
});
test('Holiday shards are local to both Greengrass areas, while Good Sleep Day #42 applies on every island',()=>{
  const q=settings({min:70000,max:70000,maps:[1,10001,2],holiday:3,weekly:true});
  q.opts.mixed=true;
  q.opts.boosts={1:6};
  for(const row of S.run(q)){
    const active=row.map!==2;
    let expected=0,noHit=1,power=0;
    for(let d=1;d<=7;d++){
      const multiplier=[1,1,1.5,2,1.5,1,1][d-1];
      const o={...q.opts,map:row.map,strength:d*10000,multiplier,mixed:active,boosts:active?q.opts.boosts:{}};
      const a=R.evaluate(o);
      expected+=a.shards*(active?([5,7].includes(d)?3:2):1);
      power+=d*10000*100*multiplier;
      noHit*=1-a.chance;
    }
    near(row.shards,expected);near(row.chance,1-noHit);near(row.power,power);
    const draw=S.drawOptions(q,row,false);
    assert.equal(draw.shardMultiplier,active?3:1);assert.equal(draw.mixed,active);
  }
});

// Independent ledger for the new per-session rewards. Do not call combine,
// sessionRates or drawOptions here. Fold each position in chronological order.
function ledger(q,map,days) {
  const total={shards:0,exp:0,candy:0,targetCount:0,targetCandy:0,count:0,reduced:0,power:0,items:0,miss:1};
  for(const [i,day] of days.entries()){
    let position=0;
    for(const [j,slot] of day.sessions.entries()){
      const result=R.evaluate({...q.opts,map,strength:days.length===1?q.max:Math.round(q.max*(i+1)/7),
        score:j?q.second:q.score,sleep:j?q.sleep2||q.opts.sleep:q.opts.sleep,
        multiplier:day.dp,incense:slot.id,camp:!j&&q.opts.camp});
      total.power+=result.power;
      total.count+=result.count;
      total.miss*=1-result.chance;
      if(!j)total.items+=result.items;
      for(const [shards,exp,candy,hit,earned] of result.slotRewards){
        const reduced=++position>10;
        if(reduced)total.reduced++;
        total.shards+=shards*slot.shards*(reduced?0.5:1);
        total.exp+=exp*slot.exp*(reduced?0.5:1);
        total.candy+=(reduced?1:candy)*slot.candy;
        total.targetCount+=hit;
        total.targetCandy+=(reduced?hit:earned)*slot.candy;
      }
    }
  }
  return total;
}
function assertLedger(row,expected){
  const {miss,...totals}=expected;
  for(const [name,n] of Object.entries(totals))near(row[name],n);
  near(row.total,expected.shards+expected.exp);
  near(row.chance,1-miss);
}

test('Both sleeps may each use three incenses. Their reward multipliers apply only to their own positions',()=>{
  for(const [first,second] of [[true,true],[true,false],[false,true]]){
    const q=settings({mode:'dual',min:3500000,max:3500000,score:40,second:60,
      sleep2:'深深入眠',shardBonus:1.25,expBonus:1.75,candyBonus:2,
      incenses:[{incense:first?245:0,luck:first,focus:first,days:[]},
        {incense:second?243:0,luck:second,focus:second,days:[]}]});
    q.opts.model='set';
    q.opts.target=243;
    const [row]=S.run(q);
    assertLedger(row,ledger(q,1,[{dp:1,sessions:[
      {id:first?245:0,shards:first?2.5:1.25,exp:first?3.5:1.75,candy:2},
      {id:second?243:0,shards:second?2.5:1.25,exp:second?3.5:1.75,candy:2}
    ]}]));
    assert.equal(row.reduced,7+Number(first)+Number(second));
    if(second){
      near(row.chance,1);
      near(row.targetCount,1);
      // The selected Raikou is last in the second session: one candy before ×2.
      near(row.targetCandy,2);
    }
    for(const later of [false,true]){
      const o=S.drawOptions(q,row,later),on=later?second:first;
      assert.equal(o.incense,on?(later?243:245):0);
      assert.equal(o.luck,on);assert.equal(o.focus,on);
      assert.equal(o.previousCount,later?9+Number(first):0);
      assert.equal(o.camp,!later);
      // Trial draws apply the incense switches on top of these base rates.
      assert.equal(o.shardMultiplier,1.25);assert.equal(o.expMultiplier,1.75);
      if(later)assert.equal(R.evaluate(o).items,0);
    }
  }
});

test('Weekly plans respect separate incense days, cap reset, Sunday trial and overlapping sleep-power events',()=>{
  const q=settings({min:2100000,max:2100000,weekly:true,holiday:3,mode:'dual',score:30,second:70,
    sleep2:'无特征',expBonus:1.5,incenses:[
      {incense:1,luck:true,focus:true,days:[1,3,5]},
      {incense:245,luck:true,focus:true,days:[2,5,7]}
    ]});
  q.opts.model='set';q.opts.multiplier=1.75;q.opts.target=245;
  const [row]=S.run(q);
  const days=[1.75,1.75,1.75,2,1.75,1.75,1.75].map((dp,i)=>{
    const first=[0,2,4].includes(i),second=[1,4,6].includes(i);
    const shards=[2,2,2,2,3,2,3][i];
    return {dp,sessions:[
      {id:first?1:0,shards:shards*(first?2:1),exp:first?3:1.5,candy:1},
      {id:second?245:0,shards:shards*(second?2:1),exp:second?3:1.5,candy:1}
    ]};
  });
  assertLedger(row,ledger(q,1,days));
  const sundayA=S.drawOptions(q,row,false),sundayB=S.drawOptions(q,row,true);
  assert.equal(sundayA.incense,0);assert.ok(!sundayA.luck&&!sundayA.focus);
  assert.equal(sundayB.incense,245);assert.ok(sundayB.luck&&sundayB.focus);
  assert.equal(sundayB.multiplier,1.75);assert.equal(sundayB.shardMultiplier,3);
  assert.equal(sundayB.previousCount,R.evaluate(sundayA).count);
  q.incenses[1].days=[];
  const empty=[...S.run(q)];
  q.incenses.pop();
  assert.deepEqual(empty,[...S.run(q)]);
});

test('Luck and Focus multiply independent rewards. Concurrent Drowsy Power boosts use the larger value',()=>{
  const q=settings({incenses:[{incense:1,luck:true,focus:true},{incense:25,luck:false,focus:true}],
    holiday:3,expBonus:1.5});
  q.opts.multiplier=2;
  const rates=(map,second=false)=>S.sessionRates(q,map,1,second);
  for(const map of [1,10001,2]){
    const shards=map===2?1:3;
    assert.deepEqual(rates(map),{incense:1,luck:true,focus:true,dp:2,shards:shards*2,exp:3});
    assert.deepEqual(rates(map,true),{incense:25,luck:false,focus:true,dp:2,shards,exp:3});
  }
  q.holiday=0;
  for(const [newYear,dp,shards,candy] of [[11,2,1,1.5],[12,3,1,1.5],[13,2,1,1.5],[14,2,1.5,1]]){
    Object.assign(q,{newYear,shardBonus:shards,min:210000,max:210000,mode:'dual',score:40,second:60});
    assert.equal(rates(1).dp,dp);
    const [row]=S.run(q);
    assertLedger(row,ledger(q,1,[{dp,sessions:[
      {id:1,shards:2*shards,exp:3,candy},
      {id:25,shards,exp:3,candy:1}
    ]}]));
  }
});
test('New Year weekly multipliers and progress cover all 7 days; second week has no candy boost',()=>{
  const q=settings({min:70000,max:70000,weekly:true,newYear:12});
  const times=[],progress=[];
  S.makeCell(q,1,70000,[100,0],o=>{times.push([o.strength,o.multiplier]);return R.evaluate(o)});
  assert.deepEqual(times,[1,1,1,1,3,1.5,1.5].map((m,i)=>[(i+1)*10000,m]));
  const [row]=S.run(q,n=>progress.push(n));
  assert.equal(progress.at(-1),7);
  assert.equal(S.drawOptions(q,row,false).multiplier,1.5);
  q.newYear=14;q.shardBonus=1.5;
  const trial=S.drawOptions(q,row,false);
  assert.equal(trial.candyMultiplier,1);assert.equal(trial.multiplier,1);assert.equal(trial.shardMultiplier,1.5);
});
test('Weekly presets preserve a custom setting under 100% on days without a Drowsy Power bonus',()=>{
  for(const [holiday,newYear,expected] of [
    [2,0,[0.75,0.75,1.5,2,1.5,0.75,0.75]],
    [0,11,[0.75,0.75,0.75,0.75,3,1.5,1.5]],
    [0,14,Array(7).fill(0.75)]
  ]){
    const q=settings({min:70000,max:70000,weekly:true,holiday,newYear});
    q.opts.multiplier=0.75;
    const [row]=S.run(q);
    const power=expected.reduce((n,dp,i)=>n+dp*(i+1)*10000*100,0);
    near(row.power,power);
    assert.deepEqual(expected.map((_,i)=>S.sessionRates(q,1,i+1,false).dp),expected);
    assert.equal(S.drawOptions(q,row,false).multiplier,expected.at(-1));
  }
});
test('Weekly caps apply to each day separately, even below 70 total encounters',()=>{
  const q=settings({min:75000,max:75000,weekly:true,mode:'dual',score:30,second:70,seed:0});
  q.opts.camp=false;
  const [row]=S.run(q);
  assert.equal(row.count,59);
  assert.equal(row.reduced,1);
  const seeds=[];
  S.makeCell(q,1,75000,[30,70],o=>{seeds.push(o.seed);return R.evaluate(o)});
  assert.equal(seeds[0],(Math.round(75000/7)*7919+27691+30*131+13)>>>0);
});
test('Published worker produces identical rows to fallback even after a validation error',()=>{
  const calls=[],worker={};
  new Function('self','window','postMessage',code('atlas-worker'))(worker,worker,msg=>calls.push(msg));
  worker.onmessage({data:settings({min:50000,max:0})});
  assert.ok(calls.pop().error);
  const q=settings({maps:[1,5],mode:'dualStep',interval:25,steps:2});
  q.opts.model='mc';q.opts.samples=1500;
  worker.onmessage({data:q});
  assert.ok(calls.at(-1).done);
  const computed=calls.flatMap(r=>r.batch);
  assert.deepEqual(computed,[...S.run(q)]);
  q.maps.reverse();
  assert.deepEqual(computed.filter(r=>r.map===5),[...S.run(q)].filter(r=>r.map===5));
  calls.length=0;
  const weekly=settings({min:350000,max:350000,maps:[1,2],mode:'dual',score:38,second:62,
    holiday:3,weekly:true,incenses:[
      {incense:7,luck:true,focus:true,days:[2,3,7]},
      {incense:245,luck:true,focus:true,days:[3,4,5]}
    ]});
  weekly.opts.model='set';
  worker.onmessage({data:weekly});
  assert.ok(calls.at(-1).done);
  assert.deepEqual(calls.flatMap(r=>r.batch),[...S.run(weekly)]);
});
