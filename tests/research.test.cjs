/* Run from the public tests/ directory or set REVIEW_DIST to a static checkout. */
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const root=path.resolve(process.env.REVIEW_DIST||path.join(__dirname,'..'));
const X=require(path.join(root,'xp-core.js'));
const N=require(path.join(root,'xp-nap.js'));
const code=name=>fs.readFileSync(path.join(root,name+'.js'),'utf8');
const context=vm.createContext({window:{},atob});
const packed=fs.existsSync(path.join(root,'encounter-rows.js'));
for(const name of ['data','research','combined','dozing','snoozing-corrected','slumbering','week-engine',
                    'dex-data','style-data',packed?'encounter-rows':'encounter-data','enc-sim']){
  vm.runInContext(code(name),context,{filename:name+'.js'});
}
const datasets=vm.runInContext('({balanced:{shards:DATA,research:RESEARCH,combined:COMBINED},dozing:DOZING,snoozing:SNOOZING,slumbering:SLUMBERING})',context);
const W=vm.runInContext('WEEK_ENGINE',context);
const D=N.DAY_MINUTES, MAX=N.MAX_STAY_MINUTES, T=N.TICKET_MINUTES;

test('午睡岛 · 整分钟不会因为浮点误差被额外扣掉一分钟',()=>{
  assert.equal(N.minutesFromHours('2.05'),123);
  assert.equal(N.minutesFromHours('4.1'),246);
  assert.equal(N.minutesFromHours('4.09999'),245);
  assert.equal(N.minutesFromHours('0'),0);
  assert.throws(()=>N.minutesFromHours('-1'));
  for(let m=0;m<=MAX;m++)assert.equal(N.minutesFromDays(String(m/D)),m);
});
test('午睡岛 · 普通 Lv.12→62 可分 358 天和 8 天 15 小时 51 分钟领取完整经验',()=>{
  const {required}=X.quick({group:'normal',level:12,goal:62});
  assert.equal(required,54999);
  assert.deepEqual(N.targetTime(required),{minutes:366*D+15*60+51,shiftWeek:true});
  assert.equal(N.calculate({minutes:358*D}).xp+N.calculate({minutes:8*D+15*60+51}).xp,required);
});
test('午睡岛 · 4 种经验曲线、3 种性格、普通与全程用券的最早取回时间均可达标',()=>{
  const goals=[];
  for(const group of ['normal','slow','legendary','mythical']){
    for(let level=1;level<70;level++){
      for(let goal=level+1;goal<=70;goal++){
        goals.push(X.create(group,goal).total-X.create(group,level).total);
      }
    }
  }
  assert.equal(goals.length,9660);
  for(const nature of ['normal','up','down'])for(const boosted of [false,true]){
    const tickets=boosted?53:0;
    const rate=(boosted?600:150)*(nature==='up'?118:100)/100;
    for(const xp of [...goals,1,2,524,525,526,1050,rate*365,rate*365+1,rate*365+6*rate,rate*365+7*rate]){
      const {minutes,shiftWeek}=N.targetTime(xp,nature,boosted);
      // For stays under one week, odd XP is halved and rounded up. Longer
      // withdrawals can yield at most floor(minutes * rate / day).
      const lowerBound=xp<=rate*7 ? Math.min(T,Math.ceil((2*xp-1)*D/rate)) : Math.ceil(xp*D/rate);
      assert.equal(minutes,lowerBound);
      const n=Math.floor((minutes-1)/MAX);
      const stays=Array(n).fill(MAX);
      if(shiftWeek)stays[n-1]-=T;
      stays.push(minutes-n*MAX+(shiftWeek?T:0));
      assert.ok(stays.every(m=>m>0&&m<=MAX));
      const result=stays.reduce((sum,m)=>sum+N.calculate({minutes:m,nature,tickets}).xp,0);
      assert.ok(result>=xp);
    }
  }
});
test('相遇与图鉴 · 每条岛屿曲线只属于一个形态，且同种各岛采样点对齐',()=>{
  const {AtlasDex,AtlasStyles,ENCOUNTER_CATALOG}=context.window;
  const ids=new Set();
  for(const p of ENCOUNTER_CATALOG){
    assert.ok(!ids.has(p.id));
    ids.add(p.id);
    const dex=AtlasDex.find(x=>String(x.id)===String(p.id));
    assert.ok(dex,p.name);
    assert.equal(p.sleep,dex.sleep);
    assert.deepEqual(Array.from(p.series,x=>x.island).sort(),Array.from(dex.maps,m=>AtlasStyles.islands[m].name).sort());
    const grid=Array.from(p.series[0].rows,row=>row[0]);
    assert.ok(grid.length>0&&grid.every((v,i)=>Number.isSafeInteger(v)&&(!i||v>grid[i-1])));
    for(const curve of p.series){
      assert.deepEqual(Array.from(curve.rows,row=>row[0]),grid);
      assert.ok(curve.rows.every(row=>Number.isFinite(row[1])&&row[1]>=0&&row[1]<=100));
    }
  }
});
if (packed && fs.existsSync(path.join(root,'encounter-data.js'))) {
  test('按需解码后的相遇概率、只数与糖果逐项保留原表和模拟值',()=>{
    const raw=vm.createContext({window:{},atob});
    for(const name of ['encounter-data','enc-sim'])vm.runInContext(code(name),raw);
    const expected=raw.window.ENCOUNTER_CATALOG;
    const actual=context.window.ENCOUNTER_CATALOG;
    assert.equal(actual.length,expected.length);
    for(let i=0;i<expected.length;i++){
      const a=actual[i],b=expected[i];
      assert.equal(a.id,b.id);
      assert.equal(a.series.length,b.series.length);
      for(let j=0;j<b.series.length;j++){
        assert.equal(a.series[j].island,b.series[j].island);
        assert.equal(JSON.stringify(a.series[j].rows),JSON.stringify(b.series[j].rows),b.name+' '+b.series[j].island);
      }
    }
  });
}
test('睡姿门槛 · 同岛无重复收集键，所有睡姿均可回到对应图鉴',()=>{
  const {AtlasDex,AtlasStyles}=context.window;
  const keys=AtlasStyles.styles.map(([id,pose,stars])=>id+':'+stars+':'+pose);
  assert.equal(keys.length,new Set(keys).size);
  const dex=new Map(AtlasDex.map(p=>[String(p.id),p]));
  for(const [id,island] of Object.entries(AtlasStyles.islands)){
    const rows=island.levels.flatMap(r=>r[2]);
    assert.equal(new Set(rows).size,rows.length);
    for(const style of rows){
      const [species]=AtlasStyles.styles[style];
      const p=dex.get(String(species));
      assert.ok(p.maps.includes(+id));
      assert.equal(p.sleep,AtlasStyles.pokemon[species][1]);
    }
  }
});
test('单晚与周收益 · 所有原始采样点均可回算，逐日累计与周合计一致',()=>{
  const day={event:1,incense:'none'};
  for(const [type,rows] of Object.entries(datasets)){
    for(let island=1;island<=8;island++){
      for(const [i,row] of rows.shards.entries()){
        const result=W.night(datasets,type,island,row[0]*100,day);
        assert.equal(result.interpolated,false);
        for(const metric of ['shards','research','combined']){
          assert.equal(Number(result[metric]),Math.round(rows[metric][i][island]));
        }
      }
      const days=Array.from({length:7},(_,i)=>({
        gain:116549+i*7734,score:54+i*7,incense:['none','luck','focus','both'][i%4],event:[1,1.5,2,3][i%4]
      }));
      const week=W.compute({island,type,initial:31337,days},datasets);
      let energy=31337;
      const sums={shards:0,research:0,combined:0};
      for(const [i,d] of days.entries()){
        energy+=d.gain;
        const one=W.night(datasets,type,island,energy*d.score,d);
        for(const metric of Object.keys(sums)){
          assert.equal(week.days[i][metric],Number(one[metric]));
          sums[metric]+=Number(one[metric]);
        }
      }
      for(const metric of Object.keys(sums))assert.equal(week.totals[metric],sums[metric]);
    }
  }
});
