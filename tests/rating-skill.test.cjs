'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const root=process.env.ATLAS_DIST||path.resolve(__dirname,'..');
global.window=global;
for(const name of ['dex-data','eval-engine','scan-layout'])require(path.join(root,name+'.js'));
const E=AtlasEval;
const mon=id=>AtlasDex.find(p=>p.id===String(id));

// Use the same two controls as the browser without loading the entire rating page.
function editor(p,config){
  const fields={'skill-level':{dataset:{}},'skill-note':{}};
  const ctx={p,config,engine:E,get:k=>fields[k]};
  const source=fs.readFileSync(path.join(root,'rating.js'),'utf8');
  const methods=['renderSkillLevel','setSkillLevel'].map(name=>
    source.match(new RegExp('^  function '+name+'\\([\\s\\S]*?^  }','m'))[0]);
  vm.runInNewContext(methods.join('\n'),ctx);
  ctx.update=()=>ctx.renderSkillLevel(E.evaluate(p,config));
  ctx.update();
  return {level:fields['skill-level'],note:fields['skill-note'],change:ctx.setSkillLevel,refresh:ctx.update};
}

test('当前主技能和识图一致，解锁的等级提升只计一次',()=>{
  const p=mon(282);
  const c={...E.ratingDefaults(p),level:14,subskills:['lvM','lvS','','','']};
  const view=editor(p,c);
  assert.equal(view.level.value,E.skillCap(p));
  assert.match(view.level.innerHTML,/value="2" disabled/);
  view.change(3);
  const scan=AtlasScanLayout.config(p,{...c,skillLevel:3},{});
  assert.equal(c.skillLevel,scan.skillLevel);
  assert.equal(c.skillLevel,1);
  assert.equal(c.evolutions,0);
  assert.equal(E.evaluate(p,c).skillLevel,3);
  view.change(2);
  assert.equal(view.level.value,3);
  c.level=25;
  view.refresh();
  assert.equal(view.level.value,4);
  assert.equal(E.evaluate(p,c).skillLevel,4);
  const restored=E.normalize(p,JSON.parse(JSON.stringify(c)));
  assert.equal(editor(p,restored).level.value,4);
});

test('EX 临时加成不写入面板等级，满级及基础等级可独立还原',()=>{
  const p=mon(26),c={...E.ratingDefaults(p),skillLevel:1,map:10001,favTypes:[p.type]};
  const view=editor(p,c);
  view.change(3);
  assert.equal(c.skillLevel,3);
  assert.equal(view.level.value,3);
  assert.equal(E.evaluate(p,c).skillLevel,4);
  assert.match(view.note.textContent,/EX.*Lv\.4/);
  c.skillLevel=E.skillCap(p);
  c.subskills[0]='lvM';
  view.refresh();
  view.change(E.skillCap(p));
  assert.equal(c.skillLevel,E.skillCap(p));
  assert.equal(view.level.value,E.skillCap(p));
});

test('全图鉴所有可选面板等级都能正确折算为基础等级',()=>{
  for(const p of AtlasDex){
    const cap=E.skillCap(p);
    for(const level of [9,10,25]){
      const subskills=['lvM','lvS','','',''];
      const extra=E.skillBonus(level,subskills);
      for(let shown=1;shown<=cap+1;shown++){
        const {base,valid}=E.skillBase(level,shown,subskills,cap);
        assert.equal(valid,shown>extra&&shown<=cap);
        if(valid)assert.equal(E.evaluate(p,{level,subskills,skillLevel:base}).skillLevel,shown,p.name);
      }
    }
  }
});
