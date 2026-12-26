'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const base=process.env.ATLAS_DIST||path.resolve(__dirname,'..');
global.window=global;
for(const file of ['dex-data','eval-engine','kitchen-data'])require(path.join(base,file+'.js'));
const {analyzeBox,traits,sources}=require(path.join(base,'lab.js'));
const dex=new Map(AtlasDex.map(p=>[p.id,p]));
const build=(id,level,opts={})=>({id,config:AtlasEval.normalize(dex.get(id),{...opts,level})});
const has=(row,key)=>traits(dex.get(row.id),row.config).includes(key);

test('按个体统计所有页，按形态去重，不读取昵称和存档编号',()=>{
 const list=Array.from({length:48},(_,i)=>build('25',i%2?30:60));
 list.push(build('6',60));
 for(const h of list){
  for(const field of ['name','uid'])Object.defineProperty(h,field,{get(){throw Error('unexpected personal field')}});
  Object.freeze(h.config);Object.freeze(h);
 }
 const s=analyzeBox(Object.freeze(list));
 assert.deepEqual([s.total,s.forms,s.berry],[49,2,2]);
 assert.equal(s.average,(24*30+25*60)/49);
 assert.equal(s.counts.get('level:60'),25);
 assert.equal(s.counts.get('role:树果'),24*2);
 assert.equal(s.counts.get('berry:电'),48);
 assert.equal(analyzeBox(list.slice(0,2)).counts.get('berry:电'),2);
 assert.deepEqual(analyzeBox([]),{total:0,average:0,forms:0,food:0,berry:0,counts:new Map()});
});

test('按保存的食材槽和等级区分现有、升级后新增及未选择，重复食材只计一次',()=>{
 const list=[1,29,30,59,60].map(level=>build('3',level,{slots:[0,1,2]}));
 const s=analyzeBox(list);
 assert.equal(s.food,3);
 assert.deepEqual(['food:9','food:12','later:12','food:4','later:4'].map(k=>s.counts.get(k)),[5,3,2,1,4]);
 const repeat=analyzeBox([build('3',10),build('3',60),build('3',10,{slots:[0,1,1]})]);
 assert.equal(repeat.counts.get('food:9'),3);
 assert.equal(repeat.counts.get('tag:mono'),2);
 assert.equal(repeat.counts.get('later:12'),1);
 assert.ok(!repeat.counts.has('later:9')&&!repeat.counts.has('food:4')&&!repeat.counts.has('later:4'));
 assert.equal(repeat.food,1);
 assert.equal(has(build('3',30,{slots:[0,1,1]}),'tag:next'),false);
});

test('自动标签按已解锁副技能和距下一个食材槽的等级计算，保存配置保持不变',()=>{
 for(const lv of [1,9,10,24,25,29,30,54,55,59,60,69,70,79,80,100]){
  const row=build('25',lv,{subskills:['helperBonus','fruitS','ingM','skillM',''],shiny:true,slots:[0,1,2]});
  const before=JSON.stringify(row);
  for(const [id,at] of [['helperBonus',10],['fruitS',25],['ingM',50],['skillM',70],['missing',80]]){
    assert.equal(has(row,'tag:'+id),lv>=at);
  }
  assert.equal(has(row,'tag:near'),lv>=25&&lv<30||lv>=55&&lv<60);
  assert.equal(has(row,'tag:next'),lv<60);
  assert.equal(has(row,'shiny'),true);
  assert.equal(JSON.stringify(row),before);
 }
});

test('全图鉴各类型和各级食材来源与当前数据一致，不误把未选的槽当成覆盖',()=>{
 const all=AtlasDex.map(p=>build(p.id,60));
 const summary=analyzeBox(all);
 assert.equal(summary.berry,Object.keys(AtlasEval.berryBase).length);
 for(const type of Object.keys(AtlasEval.berryBase)){
  const hits=AtlasDex.filter(p=>p.type===type);
  assert.equal(summary.counts.get('berry:'+type),hits.length);
  assert.deepEqual(sources('berry',type).map(x=>x.id),hits.map(p=>p.id));
 }
 for(const id of Object.keys(KitchenData.foods)){
  const list=sources('food',id);
  assert.ok(list.length>0);
  assert.equal(new Set(list.map(row=>row.id)).size,list.length);
  const owners=AtlasDex.filter(p=>Object.values(p.ingredients).flat().some(([key])=>key===+id));
  assert.equal(list.length,owners.length);
  for(const [i,row] of list.entries()){
    if(i)assert.ok(list[i-1].level<=row.level);
    const p=dex.get(row.id);
    const first=Math.min(...Object.keys(p.ingredients).map(Number).filter(l=>p.ingredients[l].some(([v])=>v===Number(id))));
    assert.equal(first,row.level);
  }
 }
});

const {fits}=require(path.join(base,'lab.js'));
function matches(row,opt){
 return fits(dex.get(row.id),row.config,{required:[],unlocked:true,...opt});
}
test('复合筛选要求各项同时匹配，食材与副技能按生效等级分别判定',()=>{
 const skills=['fruitS','speedM','ingS','helperBonus','ingM'];
 for(const level of [1,10,25,29,30,50,59,60,69,70,80]){
   const row=build('149',level,{slots:[0,0,1],nature:'Brave',subskills:skills});
   const before=JSON.stringify(row);
   const opt={pattern:'AAB',berry:'龙',food:'16',boost:'H',required:['fruitS','helperBonus']};
   assert.equal(matches(row,opt),level>=70);
   assert.equal(matches(row,{...opt,required:['speedM']}),level>=60);
   assert.equal(matches(row,{...opt,unlocked:false}),true);
   assert.equal(matches(row,{...opt,unlocked:false,required:['invM']}),false);
   assert.equal(matches(row,{pattern:'ABA'}),false);
   assert.equal(matches(row,{boost:'neutral'}),false);
   assert.equal(matches(row,{berry:'水'}),false);
   assert.equal(matches(row,{band:'30-59'}),level>=30&&level<60);
   assert.equal(JSON.stringify(row),before);
 }
});
test('食材组合按食材种类分组，性格按实际生效的修正匹配',()=>{
 const row=build('149',30,{slots:[0,0,2],nature:'Hardy'});
 assert.equal(matches(row,{pattern:'AAC',boost:'neutral'}),true);
 assert.equal(matches(row,{pattern:'AAB',boost:'neutral'}),false);
 assert.equal(matches(row,{food:'10'}),false);
 assert.equal(matches(row,{food:'10',unlocked:false}),true);
 assert.equal(matches(row,{food:'6'}),true);
 assert.equal(matches(build('149',20,{slots:[0,1,0]}),{pattern:'ABA'}),true);
 assert.equal(matches(build('149',20,{slots:[0,1,2]}),{pattern:'ABC'}),true);
});
