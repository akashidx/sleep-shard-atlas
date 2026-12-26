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
const {evolutionPreview}=require(path.join(root,'rating.js'));

test('进化预览触及上限后退回或改选分支，保留手选的基础等级',()=>{
  const eevee=mon(133),sylveon=mon(700),espeon=mon(196);
  for (const lv of [5,6]) {
    const c={...E.ratingDefaults(eevee),skillLevel:lv};
    const preview=evolutionPreview(E,eevee,c);
    assert.deepEqual(preview(sylveon),{evolutions:1,skillLevel:6});
    assert.deepEqual(preview(eevee),{evolutions:0,skillLevel:lv});
    assert.deepEqual(preview(espeon),{evolutions:1,skillLevel:lv+1});
    assert.equal(c.skillLevel,lv);
  }
  const maxed=evolutionPreview(E,sylveon,E.ratingDefaults(sylveon));
  assert.equal(maxed(eevee).skillLevel,7);
});

test('直接捕获的进化形态往返不增等级，切换分支后副技能只生效一次',()=>{
  const gardevoir=mon(282);
  const c={...E.ratingDefaults(gardevoir),evolutions:0,skillLevel:2,subskills:['lvM','lvS','','','']};
  const preview=evolutionPreview(E,gardevoir,c);
  for (const target of [mon(280),mon(281),mon(475),gardevoir]) {
    const config={...c,...preview(target)};
    assert.equal(config.evolutions,0);
    assert.equal(config.skillLevel,2);
    const result=E.evaluate(target,config);
    assert.equal(result.skillLevel,5);
    assert.equal(result.skillName,target.skill);
  }
});

test('每条进化路线首次预览按实际进化加一级，返回保留原投资，默认满级随形态调整',()=>{
  for(const p of AtlasDex)for(const id of p.next||[]){
    const target=mon(id),defaults=E.ratingDefaults(p),cap=E.skillCap(p);
    for(let evolutions=0;evolutions<=defaults.evolutions;evolutions++){
      for(let lv=evolutions+1;lv<=cap;lv++){
        const pick=evolutionPreview(E,p,{...defaults,evolutions,skillLevel:lv});
        const next=pick(target);
        assert.equal(next.evolutions,evolutions+1,p.name);
        assert.equal(next.skillLevel,lv===cap?E.skillCap(target):Math.min(E.skillCap(target),lv+1),p.name);
        assert.deepEqual(pick(p),{evolutions,skillLevel:lv});
      }
    }
  }
});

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
