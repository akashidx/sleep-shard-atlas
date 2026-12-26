'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const dist=process.env.ATLAS_DIST||path.resolve(__dirname,'..');
global.window=global;
for(const name of ['dex-data','eval-engine','team-engine','kitchen-data','team-meals'])require(path.join(dist,name+'.js'));
global.AtlasArt={};
const node=()=>({addEventListener(){},setAttribute(){},after(){},querySelector(){return null}});
global.document={readyState:'loading',addEventListener(){},getElementById:node,createElement:node};
global.MutationObserver=class{observe(){}};
let writes=0;
global.localStorage={getItem(){return null},setItem(){writes++}};
require(path.join(dist,'team.js'));
require(path.join(dist,'team-edit.js'));
const A=global.TeamUI;
const creatures=['25','25','3','6','9','700','149','10','2','1'];
const box=n=>Array.from({length:n},(_,i)=>({
 id:creatures[i%creatures.length],uid:'test-'+i,name:'<伙伴> '+i,config:{level:60,fullBag:true}
}));
function baseline(){
 const t=A.sample();
 t.sessions.push({at:13,idx:[0,1,2]});
 t.env.checkHours=4;
 t.env.bonus=15;
 t.cook.inventory[1]=52;
 return t;
}
function check(t,period,goal,food,slot=0){
 const report=A.project(t,A.sim(t),undefined,period,slot);
 const actual=report.data.totals;
 switch(goal){
  case 'energy':return report.total;
  case 'berry':return actual.berryEnergy*report.n;
  case 'skills':return actual.skills*report.n;
  case 'meal':return report.meal;
  case 'food':return (actual.ingredients[food]||0)*report.n;
 }
}
test('按盒子个体去重、保留同种不同个体，锁定和预览都不改原队或盒子',async()=>{
 const items=box(7),t=baseline();
 items.push({...items[0],id:'149'},null,{id:'25'},{id:'unknown',uid:'bad-id'});
 const before=JSON.stringify([t,items,A.teams]),count=writes;
 const r=await A.buildBoxTeams(items,t,{locks:['test-0','test-1','test-0']});
 assert.deepEqual([r.available,r.considered,r.compared,r.verified,r.results.length],[7,7,10,10,3]);
 const rosters=new Set();
 for(const {team,score} of r.results){
  const ids=team.members.map(h=>h.uid);
  assert.equal(new Set(ids).size,5);
  assert.ok(ids.includes('test-0')&&ids.includes('test-1'));
  assert.deepEqual(team.members.slice(0,2).map(m=>m.id),['25','25']);
  assert.equal(team.members[0].name,'<伙伴> 0');
  assert.equal(team.members[0].inventory,undefined);
  assert.deepEqual(team.sessions,[{at:0,idx:[0,1,2,3,4]}]);
  assert.deepEqual(team.env,t.env);
  assert.deepEqual(team.cook,t.cook);
  assert.equal(team.demo,false);
  assert.equal(score,check(A.squad(team),'week','energy'));
  rosters.add([...ids].sort().join(','));
 }
 assert.equal(rosters.size,3);
 assert.ok(r.results.every((row,i)=>!i||row.score<=r.results[i-1].score));
 assert.equal(JSON.stringify([t,items,A.teams]),before);
 assert.equal(writes,count);
});
test('五类目标均与队伍报告一致，含轮换基准、周日料理、周平均、当前时段帮手哨',async()=>{
 const t=baseline(),items=box(6);
 t.sundayCooked=false;
 for(const [goal,period] of [['energy','week'],['berry','whistle'],['food','week'],['skills','day'],['meal','day'],['meal','sunday']]){
  const r=await A.buildBoxTeams(items,t,{goal,period,slot:1,food:'1'});
  const expected=A.clone(t);
  if(goal==='meal')expected[period==='sunday'?'sundayCooked':'cooked']=true;
  assert.equal(r.current.score,check(expected,period,goal,1,1));
  for(const row of r.results){
   assert.equal(row.score,check(A.squad(row.team),period,goal,'1'));
   assert.equal(row.energy,check(A.squad(row.team),period,'energy','1'));
  }
 }
 assert.equal(t.cooked,false);assert.equal(t.sundayCooked,false);
});
test('少于五人、全锁定、无效目标与缺失个体',async()=>{
 const t=baseline(),items=box(6);
 const r=await A.buildBoxTeams(items.slice(0,3),t);
 assert.deepEqual([r.available,r.compared,r.verified,r.results[0].team.members.length],[3,1,1,3]);
 const fixed=items.slice(1).map(h=>h.uid);
 const s=await A.buildBoxTeams(items,t,{locks:fixed});
 assert.deepEqual(s.results[0].team.members.map(h=>h.uid),fixed);
 assert.equal(s.results.length,1);
 for(const bad of [{goal:'food',food:0},{goal:'skills',period:'whistle'},{goal:'meal',period:'whistle'},
  {goal:'not-real'},{locks:['not-in-box']},{locks:items.map(h=>h.uid)}]){
  await assert.rejects(A.buildBoxTeams(items,t,bad),RangeError);
 }
 await assert.rejects(A.buildBoxTeams([],t),RangeError);
 t.cook.mode='skip';
 await assert.rejects(A.buildBoxTeams(items,t,{goal:'meal'}),RangeError);
});
test('大盒子按批筛选，完整复核有限套阵容，各阶段可中止',async()=>{
 const t=baseline(),items=box(100),events=[];
 const r=await A.buildBoxTeams(items,t,{progress:(...e)=>events.push(e)});
 assert.deepEqual([r.available,r.considered,r.compared,r.verified,r.results.length],[100,10,252,12,3]);
 assert.deepEqual([...new Set(events.map(e=>e[0]))],['screen','compare','verify']);
 for(const phase of ['screen','compare','verify']){
  let stop=false;
  const out=await A.buildBoxTeams(items,t,{
   progress:s=>{if(phase===s)stop=true},
   cancelled:()=>stop
  });
  assert.equal(stop,true);assert.equal(out,null);
 }
 assert.equal(writes,0);
});

test('自动组队保留盒子 32 位昵称，超长输入不截断代理对',async()=>{
 const entries=box(3);
 const names=['X'.repeat(32),'夜'.repeat(29)+'🌙!','A'.repeat(30)+'⭐️'];
 entries.forEach((h,i)=>{h.name=names[i]});
 const result=await A.buildBoxTeams(entries,A.sample(),{locks:entries.map(h=>h.uid)});
 const saved=A.squad(result.results[0].team);
 assert.deepEqual(saved.members.map(m=>m.name),names);
 assert.equal(A.newMember('25',undefined,'id','H'.repeat(31)+'🎉').name,'H'.repeat(31));
});

test('伙伴分享码与历史链接兼容 30 位昵称，32 位可预览，超过上限拒绝',()=>{
 const original=global.document.getElementById;
 const location=global.location;
 global.location={href:'https://example.test/'};
 const nodes=new Map();
 global.document.getElementById=id=>{
  if(!nodes.has(id))nodes.set(id,{...node(),open:true,textContent:''});
  return nodes.get(id);
 };
 try {
  require(path.join(dist,'team-share.js'));
  const input=document.getElementById('ts-code'),alert=document.getElementById('ts-alert');
  const content=document.getElementById('tm-content');
  for(const name of ['Y'.repeat(30),'早'.repeat(29)+'🌙!','A'.repeat(32),'Z'.repeat(33)]){
   const data=JSON.stringify({v:1,member:{id:'25',name,config:{}}});
   const code='AS1.'+Buffer.from(data).toString('base64url');
   input.value=name.length===30?'https://example.test/?squad='+code+'#team':code;
   alert.textContent=content.innerHTML='';
   A.actions.tsPreview();
   if(name.length<=32){
    assert.equal(alert.textContent,'');
    assert.ok(content.innerHTML.includes(name));
   }else assert.match(alert.textContent,/无法识别/);
  }
 } finally {
  global.document.getElementById=original;
  if(location)global.location=location;else delete global.location;
 }
});
