'use strict';
const path = require('node:path');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const dist = process.env.ATLAS_DIST || path.resolve(__dirname,'..');
global.window = global;
for (const module of ['dex-data','eval-engine','team-engine']) require(path.resolve(dist, module+'.js'));
const T=AtlasTeam;
const make = id=>({id:String(id),inventory:'infinite',config:{level:70,skillLevel:7,nature:'neutral'}});
const env = {sleepHours:23,checkHours:1,meals:[],bonus:0};
const close=(a,b)=>assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b)), a+' ≠ '+b);

test('超梦和烈焰猴同批时，树果遽增不追溯计算新领域，直伤和果种归属保持',()=>{
  for (const dynamicEnergy of [false,true]) {
    for (const ids of [[150,392],[392,150]]) {
      const r=T.analyze(ids.map(make),{...env,dynamicEnergy});
      const field=r.members.find(m=>m.id==='150'), burst=r.members.find(m=>m.id==='392');
      const k=field.p.fruit;
      assert.ok(burst.awake.berries[k]>0 && field.awake.skills>0);
      close(burst.awake.berryEnergies[k],burst.awake.berries[k]*field.unitBerry);
      close(field.awake.skillEnergy,field.awake.skills*7274);
      close(field.awake.berryEnergy,field.awake.berryCount*field.unitBerry);
      close(burst.awake.berryEnergies[burst.p.fruit],burst.awake.berries[burst.p.fruit]*burst.unitBerry);
    }
  }
});

test('帮手照应额外触发使用第一批已经生效的领域',()=>{
  const [field,burst]=T.analyze([150,392,7046].map(make),env).members;
  const primary=field.awake.skills-field.awake.bonusSkills;
  assert.ok(primary>0 && field.awake.bonusSkills>0 && burst.awake.bonusSkills>0);
  const k=field.p.fruit;
  const bonusBerries=burst.awake.bonusSkills*5;
  const count=burst.awake.berries[k];
  assert.ok(count>bonusBerries);
  close(burst.awake.berryEnergies[k],(count+bonusBerries*primary*.02)*field.unitBerry);
});

test('领域随换班保留，新上场伙伴可用，其他果种不受影响',()=>{
  const [field,psy,other]=T.analyze([150,196,25].map(make),{
    ...env,dynamicEnergy:false,sleepHours:22,
    sessions:[{start:0,end:1,indices:[0]},{start:1,end:24,indices:[1,2]}]
  }).members;
  assert.equal(psy.p.fruit,field.p.fruit);
  assert.notEqual(psy.p.fruit,other.p.fruit);
  assert.ok(field.skills>0 && psy.berryCount>0);
  close(psy.berryEnergy,psy.berryCount*psy.unitBerry*(1+field.skills*.02));
  close(other.berryEnergy,other.berryCount*other.unitBerry);
});

test('多次叠加最高 24%，叠满后主技能仍有直接能量',()=>{
  const r=T.analyze([150,150,150,150,150].map(make),{
    ...env,dynamicEnergy:false,sleepHours:0,camp:true,skillBoost:1.5
  });
  assert.ok(r.hourly[23].skills*.02>.24);
  const m=r.members[0], a=m.hourly[23], b=m.hourly[24];
  const berries=(b.helps-a.helps)*(1-m.foodRate/100)*m.berryQty;
  close(b.berryEnergy-a.berryEnergy,berries*m.unitBerry*1.24);
  close(b.skillEnergy-a.skillEnergy,(b.skills-a.skills)*7274);
  assert.ok(b.skillEnergy>a.skillEnergy);
});

test('两种顺序的额外帮忙、技能树果和超能属性贡献都一致',()=>{
  for (const ids of [[150,7046],[150,392,381],[150,25,132,7046,392]]) {
    for (const dynamicEnergy of [false,true]){
      const opts={bonus:95,camp:true,checkHours:2,sleepHours:8.5,dynamicEnergy};
      const a=T.analyze(ids.map(make),opts),b=T.analyze([...ids].reverse().map(make),opts);
      close(a.totals.total,b.totals.total);
      for (const [i,m] of a.members.entries()){
        const n=b.members.at(-1-i);
        for (const k of ['total','skills','extraHelps','bonusSkills','skillBerryCount','berryEnergy']) close(m[k],n[k]);
        for (const k of Object.keys(m.berryEnergies)) close(m.berryEnergies[k],n.berryEnergies[k]);
      }
    }
  }
});
