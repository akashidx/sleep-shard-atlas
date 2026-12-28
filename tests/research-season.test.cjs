'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
const {season}=require(path.join(root,'camp-time.js'));
const {helperSleepExp}=require(path.join(root,'xp-ui.js'));
const host={};
for(const module of ['style-data','research-data','research-engine','research-series']){
  new Function('window',fs.readFileSync(path.join(root,module+'.js'),'utf8'))(host);
}
const S=host.AtlasSeries;

test('新年三夜帮手睡眠 EXP 按各自研究日试算，0 分跳过，不计入研究 EXP',()=>{
  const result=helperSleepExp([100,100,100],season);
  assert.deepEqual(result.days.map(d=>d.exp),[200,150,150]);
  assert.equal(result.total,500);
  assert.equal(result.extra,200);
  assert.equal(helperSleepExp([0,51,0],season).total,76.5);
  for(const scores of [[101,0,0],[1,2],[0,0,-1],[NaN,0,0],[100,2.5,0]]){
    assert.equal(helperSleepExp(scores,season),null);
  }
  const q={newYear:12,opts:{multiplier:2}};
  assert.equal(S.sessionRates(q,1,5,false).dp,3);
  assert.equal(S.sessionRates(q,1,5,false).exp,1);
});

test('新年按当地 04:00 切换团队经验、首睡糖果和碎片，分睡与分日一致',()=>{
  const before=season.at(new Date(2027,0,4,3,59,59)),after=season.at(new Date(2027,0,4,4));
  const q={newYear:13,opts:{model:'set',sleep:'浅浅入眠',itemId:107},incenses:[{luck:true},{focus:true}]};
  const row={map:1,energy:300000,first:35,second:65};
  assert.equal(S.drawOptions(q,row,false).candyMultiplier,before.candy);
  assert.equal(S.drawOptions(q,row,true).candyMultiplier,1);
  assert.equal(S.drawOptions(q,row,true).itemId,0);
  assert.equal(S.drawOptions(q,row,true).multiplier,before.power);
  q.newYear=14;
  assert.equal(S.drawOptions(q,row,false).candyMultiplier,after.candy);
  assert.equal(S.drawOptions(q,row,false).shardMultiplier,after.shards);
  assert.equal(S.sessionRates(q,1,1,false).shards,3);
  assert.equal(S.sessionRates(q,1,1,true).shards,1.5);
  assert.equal(S.sessionRates(q,1,1,true).exp,2);
  q.shardBonus=2;
  assert.equal(S.sessionRates(q,1,1,false).shards,4);
  assert.equal(S.sessionRates(q,1,1,true).shards,2);
});

const draw=require(path.join(root,'draw-lab.js'));
new Function('window',fs.readFileSync(path.join(root,'encounter-season.js'),'utf8'))(host);

test('抽取睡姿与研究页共用九岛名单、日期预设和首睡限定奖励',()=>{
  const conditions={map:1,strength:300000,score:100,multiplier:1,sleep:'安然入眠',luck:true};
  for(const [day,code] of [['2026-12-29',11],['2027-01-01',12],['2027-01-03',13],['2027-01-04',14]]){
    const current=season.at(day);
    assert.equal(S.seasonPreset(current),code);
    for(const map of [1,2,3,4,5,6,7,10001,10002]){
      const newYear=S.seasonSettings(code,map,'rice');
      const input={...conditions,map,newYear,holiday:code};
      const opts=draw.appearanceOptions(input,host.AtlasResearchData.holiday);
      assert.equal(opts.itemId,107);
      assert.equal(opts.candyMultiplier,current.candy);
      assert.equal(opts.shardMultiplier,current.shards*2);
      assert.equal(opts.multiplier,current.power);
      assert.equal(opts.expMultiplier,1);
      assert.equal(opts.mixed,true);
      assert.deepEqual(Object.keys(opts.boosts).sort(),host.AtlasSeasonEncounter.ids(current.week,map).slice().sort());
      assert.ok(Object.values(opts.boosts).every(v=>v===4));
      const second=draw.appearanceOptions({...input,previousCount:6},host.AtlasResearchData.holiday);
      assert.equal(second.itemId,0);
      assert.equal(second.candyMultiplier,1);
      assert.equal(second.shardMultiplier,opts.shardMultiplier);
      assert.equal(second.multiplier,opts.multiplier);
      const result=draw.settleDraw(host.AtlasResearch.draw({...opts,seed:400}),opts);
      assert.ok(result.items>0);
    }
  }
  assert.equal(S.seasonPreset(season.at('2027-01-11')),0);
  assert.equal(S.seasonSettings(0,1,'rice'),null);
  const active={...conditions,newYear:S.seasonSettings(12,1,'rice'),multiplier:4,boosts:{27:2}};
  const result=draw.appearanceOptions(active,host.AtlasResearchData.holiday);
  assert.equal(result.multiplier,4);
  assert.equal(result.boosts[27],2);
});
