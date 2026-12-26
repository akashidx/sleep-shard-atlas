'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const root=process.env.ATLAS_DIST||path.join(__dirname,'..');
global.window=global;
for(const name of ['dex-data','eval-engine','graduate-rules','grade-view','skill-data'])require(path.join(root,name+'.js'));
const V=AtlasGradeView,E=AtlasEval;

// Keep the dialog state machine and the two real canvas sections, replacing
// only browser image encoding with a snapshot of the current payload.
function preview(){
  const nodes={};
  function element(id){
    return nodes[id]??={setAttribute(k,v){this[k]=v},replaceChildren(){},showModal(){this.open=true}};
  }
  const get=key=>element('ga-'+key);
  get('primary-total').value='total';
  get('primary-skills').value='skills';
  const context={window:{},AtlasEval:E,AtlasGradeView:V,Option:class{},document:{body:{append(){}},getElementById:element}};
  const js=fs.readFileSync(path.join(root,'grade-art.js'),'utf8');
  vm.runInNewContext(js.replace('async function draw(){','async function draw(){ window.current=active.payload;return;')
    .replace('window.AtlasGradeArt={','window.AtlasGradeArt={headline,outputs,palette,'),context);
  const api=context.window.AtlasGradeArt;
  function render(){
    const top=[],bottom=[],d=context.window.current;
    const ctx={rect(){},gradient(){},g:{measureText(){return {width:75}},drawImage(){}},
      text:s=>bottom.push(s),center:s=>bottom.push(s)};
    api.headline({...ctx,center:s=>top.push(s)},api.palette.dusk,d);
    api.outputs(ctx,api.palette.dusk,d,{foods:d.r.fullBag?[]:[{qty:10}],icons:[{}]});
    return {top,bottom,d};
  }
  return {get,api,render};
}
function view(id,hours=24){
  const p=AtlasDex.find(p=>p.id===String(id));
  const c=E.normalize(p,{...E.ratingDefaults(p),hours,level:60,instant:false,checkHours:12,carryBase:1});
  V.render(p,c,E.percentile(p,c));
  return V.current;
}
test('每日、每周的首栏可与底部发动数互换，使用无限持有且不改变同种排名或评级配置',()=>{
  for(const [id,hours] of [[282,24],[3,168],[392,24],[26,168]]){
    const {get,api,render}=preview(),v=view(id,hours);
    const original=structuredClone(v.c);
    api.open(v);
    const before=render();
    assert.equal(before.top[0],v.period+'总能量');
    assert.equal(before.top[1],V.num(before.d.r.total));
    assert.ok(before.bottom.includes('技能发动数'));
    assert.equal(get('primary').hidden,false);
    get('primary-skills').onclick();
    const {top,bottom,d}=render();
    const count=E.evaluate(v.p,{...d.c,instant:true,fullBag:false}).skills;
    assert.ok(count>d.r.skills);
    assert.deepEqual(top.slice(0,2),[v.period+'技能发动次数',V.num(count,2)+' 次']);
    assert.deepEqual(top.slice(2),before.top.slice(2));
    assert.ok(bottom.includes('总能量')&&bottom.includes(V.num(d.r.total)));
    assert.ok(!bottom.includes('技能发动数'));
    assert.equal(get('primary-skills')['aria-pressed'],'true');
    get('primary-total').onclick();
    assert.deepEqual(render().top,before.top);
    assert.deepEqual(v.c,original);
  }
});
test('切换排名与满包保留首栏选择，重新打开时恢复默认，帮手哨和队伍不显示切换',()=>{
  const {get,api,render}=preview(),v=view(26);
  api.open(v);
  get('primary-skills').onclick();
  const first=render().top.slice(0,2);
  get('rank-1').value='skills';
  get('rank-2').value='total';
  get('ranks').onchange();
  assert.deepEqual(Object.keys(render().d.ranks),['skills','total']);
  get('bag').onclick();
  const {top,bottom,d}=render();
  assert.deepEqual(top.slice(0,2),first);
  assert.equal(d.r.skills,0);
  assert.ok(bottom.includes(V.num(d.r.total)));
  api.open(v);
  assert.equal(render().top[0],'每日总能量');
  api.open(view(26,3));
  assert.equal(get('primary').hidden,true);
  assert.equal(render().top[0],'帮手哨总能量');
  api.team({name:'队伍'},{label:'每日'});
  assert.equal(get('primary').hidden,true);
});

test('可在评级页的岛屿与标准喜好岛之间切换，PNG 按所选环境重算内容和名次',()=>{
  const {get,api,render}=preview();
  const p=AtlasDex.find(p=>p.id==='25');
  const c=E.normalize(p,{...E.ratingDefaults(p),bonus:37,favorite:false,level:60});
  V.render(p,c,E.percentile(p,c));
  const v=V.current,original=structuredClone(v.c);
  api.open(v);
  assert.equal(get('field').hidden,false);
  const first=render().d;
  assert.equal(first.c.bonus,95);
  assert.notEqual(first.r.total,v.r.total);
  get('editor').onclick();
  const page=render().d;
  assert.equal(get('editor')['aria-pressed'],'true');
  assert.equal(page.r.total,v.r.total);
  assert.equal(page.ranks.total.rank,E.ranks(p,c,['total']).total.rank);
  assert.deepEqual(page.c,original);
  get('primary-skills').onclick();
  get('rank-1').value='berryEnergy';
  get('rank-2').value='';
  get('ranks').onchange();
  get('bag').onclick();
  assert.equal(render().d.c.bonus,37);
  assert.equal(render().d.c.fullBag,true);
  get('match').onclick();
  assert.equal(render().d.c.bonus,95);
  assert.equal(render().d.primary,'skills');
  assert.equal(render().d.ranking.slots[0],'berryEnergy');
  assert.deepEqual(v.c,original);
  api.team({name:'test'},{label:'每日'});
  assert.equal(get('field').hidden,true);
});
