const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../dex-data.js');
require('../eval-engine.js');
require('../rating-sp.js');

const byId = id => AtlasDex.find(p => p.id === String(id));
const {at} = AtlasSP;
const pikachu = byId(25);
const sample = {
  level:60, nature:'Adamant', slots:[0,1,0], skillLevel:7, subskills:['invS','speedM','skillS']
};
const milestones = [10,25,50,70,80];

test('SP reproduces all three Pikachu cases from https://wiki.pokesleep.com/ja/sp', () => {
  for (const [config,berry,food,skill,total] of [
    [sample,1862.84,721.04,732.33,3316],
    [{...sample,ribbon:2000},2111.22,817.17,829.97,3758],
    [{...sample,subskills:['helperBonus','speedM','skillS']},2123.99,822.12,834.99,3781]
  ]) {
    assert.deepEqual(at(pikachu,config),{level:60,projected:false,skillLevel:7,berry,food,skill,total});
  }
});

test('each unlock uses exactly its prefix, irrespective of the current evaluation level', () => {
  const c = {...sample,level:9,subskills:[...sample.subskills,'lvM','fruitS']};
  assert.deepEqual(milestones.map(lv => at(pikachu,c,lv).total),[1059,1533,2573,4123,6803]);
  for (const [i,level] of milestones.entries()) {
    assert.deepEqual(at(pikachu,c,level),at(pikachu,{...c,level,subskills:c.subskills.slice(0,i+1)}));
    assert.deepEqual(at(pikachu,c,level-1),at(pikachu,{...c,level:level-1,subskills:c.subskills.slice(0,i)}));
    assert.equal(at(pikachu,c,level).projected,level>70);
  }
  assert.equal(at(pikachu,c,71).projected,true);
  assert.deepEqual(at(pikachu,c),at(pikachu,{...c,subskills:[]}));
});

test('empty slots stay empty, skill boosts apply once and respect the cap', () => {
  const c = {...sample,skillLevel:5,subskills:['','lvS','','lvM','']};
  assert.deepEqual(milestones.map(lv => at(pikachu,c,lv).skillLevel),[5,6,6,7,7]);
  assert.equal(at(pikachu,c,24).skillLevel,5);
  assert.equal(at(pikachu,c,69).skillLevel,6);
  assert.deepEqual(at(pikachu,c,25),at(pikachu,{...sample,skillLevel:6,subskills:[]},25));
});

test('the selected ingredient begins affecting SP precisely at its own unlock', () => {
  for (const [lv,slots] of [[30,[0,0,0]],[60,[0,1,1]]]) {
    const alternative = {...sample,slots};
    assert.deepEqual(at(pikachu,alternative,lv-1),at(pikachu,sample,lv-1));
    assert.notEqual(at(pikachu,alternative,lv).food,at(pikachu,sample,lv).food);
    assert.equal(at(pikachu,alternative,lv).berry,at(pikachu,sample,lv).berry);
  }
});

test('personal SP ignores the scenario and never changes the profile', () => {
  const c = {...sample,bonus:95,energy:100,hb:4,checkHours:24,shiny:true,hours:3,skillBoost:1.5,
    camp:true,fullBag:true,pityOn:true,map:1,exFood:[5],exBerry:['电'],exChance:true,favorite:true};
  const before = structuredClone(c);
  for (const lv of milestones) assert.deepEqual(at(pikachu,c,lv),at(pikachu,sample,lv));
  assert.deepEqual(c,before);
  for (const id of [151,491]) {
    assert.deepEqual(at(byId(id),sample),at(byId(id),{...sample,nature:'Gentle'}));
  }
});

test('every species supports all unlocks and every selectable Versatile effect has a weight', () => {
  for (const p of AtlasDex) {
    for (const level of milestones) {
      for (const skillLevel of [1,8]) {
        const value = at(p,{level,skillLevel});
        assert.ok(Number.isInteger(value?.total) && value.total>0,p.name+' '+level+' / '+skillLevel);
      }
    }
  }
  const mew=byId(151);
  for (const id of [13,14,6,10,11,9,5,7,4,2,8,21]) {
    const skillId=String(id);
    for (let skillLevel=1;skillLevel<=8;skillLevel++) {
      const c={level:60,skillLevel,skillId};
      assert.equal(AtlasEval.normalize(mew,c).skillId,skillId);
      assert.ok(at(mew,c)?.skill>0);
    }
  }
  assert.notEqual(at(mew,{...sample,skillId:'5'}).skill,at(mew,{...sample,skillId:'21'}).skill);
  assert.equal(at({...pikachu,skill:'unknown'},sample),null);
  assert.equal(at(pikachu,sample,0),null);
});
