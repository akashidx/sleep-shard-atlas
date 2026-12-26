'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const dist=process.env.ATLAS_DIST||path.resolve(__dirname,'..');
global.window=global;
for(const name of ['dex-data','eval-engine','team-engine','kitchen-data','team-meals']){
  require(path.join(dist,name+'.js'));
}
// Load the real escaping and naming code without starting a UI or writing
// a roster. Each check gets an independently generated simulation.
global.AtlasArt={};
const node=()=>({addEventListener(){},setAttribute(){},after(){}});
global.document={readyState:'loading',addEventListener(){},getElementById:node,createElement:node};
global.MutationObserver=class{observe(){}};
global.localStorage={getItem(){return null}};
require(path.join(dist,'team.js'));
let current;
const A=global.TeamUI={...global.TeamUI,team:()=>current,clock:t=>'shift '+t};
require(path.join(dist,'team-report.js'));

test('保留昵称和队名原文，正常翻译物种原名和系统队名',()=>{
  const name='皮卡丘 & <b>总能量</b>';
  const member={id:'25',name};
  assert.equal(A.nameHtml(member),'<span data-no-translate>皮卡丘 &amp; &lt;b&gt;总能量&lt;/b&gt;</span>');
  assert.equal(A.nameLock({id:'25',name:'皮卡丘'}),'');
  assert.equal(A.nameLock({id:'25',name:'① 皮卡丘',originalName:'皮卡丘'}),'');
  assert.equal(A.nameLock({name:'示例队伍'}),'');
  assert.equal(A.nameLock({name:'队伍 3'}),'');
  const custom=A.nameOpt(2,{name},2);
  assert.match(custom,/value="2" selected data-no-translate/);
  assert.doesNotMatch(custom,/<b>/);
  assert.equal(member.name,name);
});

function fixture(){
  const members=['25','6','9','3','700'].map(id=>({id,name:A.dex.get(id).name,config:{level:60}}));
  const t={members,sessions:[{at:0,idx:[0,1,2,3,4]}],env:{dynamicEnergy:true,checkHours:12},cook:TeamMeals.normalize({mode:'always'})};
  return t;
}
function measure(t){
  const data=AtlasTeam.analyzeDay(t.members,t.env);
  return {data,plan:TeamMeals.plan(data,t.env,t.cook)};
}

test('按实际模拟的白天溢出、日均低活力和最高补货量展示，不修改输入与报告',()=>{
  const t=fixture(),{data,plan}=measure(t);
  const before=JSON.stringify({t,data,plan});
  const rows=A.checkTeam(t,0,'week',data,plan);
  assert.deepEqual(rows.map(r=>r.kind),['supply','overflow','energy']);
  const [supply,overflow,energy]=rows;
  assert.equal(supply.count,Math.max(...plan.short));
  assert.equal(supply.food,plan.short.indexOf(supply.count)+1);
  assert.equal(supply.i,plan.slots.find(m=>m.missing.some(([id])=>id===supply.food)).i);
  assert.equal(overflow.count,data.members.reduce((sum,m)=>sum+m.awake.overflowHelps,0));
  assert.equal(energy.hours,Math.max(...data.vitality.single.map(x=>x.low)));
  assert.equal(JSON.stringify({t,data,plan}),before);
});

test('按时段检查空位与重复盒中个体，同种不同个体和分班复用都允许',()=>{
  const t=fixture();
  t.members[1]={...t.members[0],uid:'b'};
  t.members[0].uid='a';
  t.members.push({...t.members[0]});
  t.sessions.push({at:8,idx:[5,1,2,3,4]});
  const empty={members:[]};
  assert.deepEqual(A.checkTeam(t,0,'day',empty),[]);
  t.sessions[1].idx=[5,0,2];
  assert.deepEqual(A.checkTeam(t,0,'day',empty),[
    {kind:'vacancy',shift:1,count:2},{kind:'duplicate',shift:1,i:0}
  ]);
  assert.deepEqual(A.checkTeam(t,0,'whistle'),[]);
  assert.deepEqual(A.checkTeam(t,1,'whistle'),A.checkTeam(t,1,'day',empty));
  t.sessions[0].idx=[];
  assert.deepEqual(A.checkTeam(t,0,'whistle'),[{kind:'vacancy',shift:0,count:5}]);
});

test('按周取日均、按周日取后三餐，优先显示指定餐冲突，跳过禁用模式',()=>{
  const t=fixture(),{data,plan}=measure(t);
  plan.slots.forEach(x=>{x.missing=[]});
  plan.slots[1].missing=[[1,100]];
  plan.slots[19].missing=[[2,14],[2,3],[3,16]];
  plan.slots[20].missing=[[1,1]];
  assert.deepEqual(A.checkTeam(t,0,'day',data,plan)[0],{kind:'supply',food:1,count:101,i:1});
  assert.deepEqual(A.checkTeam(t,0,'sunday',data,plan)[0],{kind:'supply',food:2,count:17,i:19});
  t.cook.choices[2]=5;
  plan.slots[2].reason='锅容量不足';
  assert.deepEqual(A.checkTeam(t,0,'day',data,plan)[0],{kind:'locked',i:2,reason:'锅容量不足'});
  assert.equal(A.checkTeam(t,0,'sunday',data,plan)[0].kind,'supply');
  for(const mode of ['skip','fill']){
    t.cook.mode=mode;
    assert.deepEqual(A.checkTeam(t,0,'week',data,plan).map(r=>r.kind),['overflow','energy']);
  }
});

test('忽略始终满包、无限持有、夜间溢出、候补与固定活力，检查最多显示三条',()=>{
  const t=fixture(),{data,plan}=measure(t);
  t.sessions[0].idx=[0,1,2,3];
  t.members[0].uid=t.members[2].uid='a';
  assert.deepEqual(A.checkTeam(t,0,'day',data,plan).map(r=>r.kind),['vacancy','duplicate','supply']);
  t.members[2].uid='b';
  t.cook.mode='skip';
  data.members[0].inventory='full';
  data.members[1].inventory='infinite';
  data.members[2].activeHours=0;
  data.members[3].awake.overflowHelps=data.members[4].awake.overflowHelps=0;
  data.members[4].asleep.overflowHelps=30;
  data.vitality.single.forEach((a,i)=>{a.low=i===2?18:i===4?13:2});
  assert.deepEqual(A.checkTeam(t,0,'day',data,plan).slice(1),[{kind:'energy',i:4,hours:13}]);
  t.env.dynamicEnergy=false;
  assert.deepEqual(A.checkTeam(t,0,'day',data,plan).map(r=>r.kind),['vacancy']);
});

test('定位时仅打开目标时段与面板，安全显示自定义昵称',()=>{
  current=fixture();
  current.members[1].uid=current.members[3].uid='same';
  current.members[3].name='<b>自定义</b>';
  current.sessions.push({at:5,idx:[1,2]});
  Object.assign(A,measure(current),{periodView:{id:'day'},slot:0});
  const before=JSON.stringify(current),events=[];
  const markup=A.checkup();
  assert.match(markup,/&lt;b&gt;自定义&lt;\/b&gt;/);
  assert.doesNotMatch(markup,/<b>自定义<\/b>/);
  Object.assign(A.actions,{
    session:i=>events.push(['session',i]),pick:()=>events.push(['pick']),
    origin:v=>events.push(['origin',v]),member:i=>events.push(['member',i])
  });
  A.focusMeal=i=>{events.push(['meal',i])};
  A.actions.check('0');A.actions.check('1');A.actions.check('2');
  assert.deepEqual(events,[['session',1],['pick'],['origin','roster'],['member',3],['meal',0]]);
  assert.equal(JSON.stringify(current),before);
});
