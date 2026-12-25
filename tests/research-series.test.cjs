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
test('The holiday bonus applies only in the two named areas, with Friday and Sunday at triple shards',()=>{
  const q=settings({min:70000,max:70000,maps:[1,10001,2],holiday:3,weekly:true});
  q.opts.mixed=true;
  q.opts.boosts={1:6};
  for(const row of S.run(q)){
    const active=row.map!==2;
    let expected=0,noHit=1;
    for(let d=1;d<=7;d++){
      const o={...q.opts,map:row.map,strength:d*10000,mixed:active,boosts:active?q.opts.boosts:{}};
      const a=R.evaluate(o);
      expected+=a.shards*(active?([5,7].includes(d)?3:2):1);
      noHit*=1-a.chance;
    }
    near(row.shards,expected);near(row.chance,1-noHit);
    const draw=S.drawOptions(q,row,false);
    assert.equal(draw.shardMultiplier,active?3:1);assert.equal(draw.mixed,active);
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
});