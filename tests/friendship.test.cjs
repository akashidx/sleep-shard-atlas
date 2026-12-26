const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const {key,blank,inspect,summary,plan,estimate,read,update,matches}=require('../friendship.js');
const entry=(fields,at=1000)=>({...inspect({...blank(),...fields},25).row,at});
function store(raw=null){
  const map=new Map([['sleep-atlas.helpers.v1','unchanged']]);
  if(raw!==null)map.set(key,raw);
  return {
    getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),map
  };
}
test('查阅、搜索、预览不写入，点数未知时不推算等级或招募次数',()=>{
  const s=store(),book=read(s),form=blank();
  assert.deepEqual(book,{version:1,entries:{}});
  assert.equal(inspect(form,5).changed,false);
  const {row}=inspect({...form,level:'7',goal:'10'},5);
  assert.equal(row.recruits,null);
  assert.deepEqual(plan(row,5),{gap:null,levels:3,amounts:[]});
  assert.deepEqual(plan({...row,level:null,points:2},5),{gap:3,levels:null,amounts:[3,1,1]});
  assert.equal(s.getItem(key),null);
});
test('按普通投喂取整并封顶，点数已满或特殊饼干时不猜新一轮进度',()=>{
  assert.deepEqual(plan(entry({points:'18',level:'9',goal:'7'}),25),{gap:7,levels:0,amounts:[7,3,2]});
  assert.equal(estimate({poke:1,great:2,bonus:1,premium:1,ultra:1},1,25),20);
  assert.equal(estimate({great:2},2,5),5);
  assert.equal(estimate({master:1},null,25),25);
  assert.equal(estimate({other:1},2,5),null);
  assert.equal(estimate({poke:1},5,5),null);
  assert.equal(estimate({great:2},null,5),null);
  assert.deepEqual(plan(entry({points:25}),25),{gap:0,levels:null,amounts:[]});
});
test('区分空白和零，按图鉴上限检查，拒绝非整数和损坏徽章',()=>{
  const info=inspect({...blank(),points:'６',recruits:'０',level:'0',goal:'-1',great:'1.3',poke:'0000001',badge:'invalid'},5);
  assert.deepEqual(info.invalid,['badge','points','level','goal','poke','great']);
  assert.equal(info.row.recruits,0);
  assert.equal(inspect({...blank(),points:'０'},5).row.points,0);
  assert.deepEqual(inspect({...blank(),points:'5',level:'1',goal:'10',great:'2'},5).invalid,[]);
});
test('各形态的历史独立，撤销回到上次快照并还原按品类累计的数量',()=>{
  const s=store(),one=entry({level:'3',points:'4',poke:'2',badge:'bronze'}),two=entry({recruits:1,great:1,poke:1},2000);
  update(s,'9001',[],one);
  update(s,'9001-2',[],two);
  const saved=update(s,'9001',[one],two);
  assert.deepEqual(summary(saved.entries['9001']),{count:4,used:{poke:3,great:1},last:two});
  const result=update(s,'9001',[one,two],null);
  assert.deepEqual(summary(result.entries['9001']),{count:2,used:{poke:2},last:one});
  assert.deepEqual(read(s).entries['9001-2'],[two]);
  assert.equal(s.getItem('sleep-atlas.helpers.v1'),'unchanged');
});
test('旧草稿和撤销不会覆盖其他标签页对同一宝可梦的修改',()=>{
  const s=store(),first=entry({points:2}),next=entry({points:5});
  update(s,'1',[],first);
  assert.equal(update(s,'1',[],next),null);
  assert.equal(update(s,'1',[],null),null);
  assert.deepEqual(read(s).entries['1'],[first]);
});
test('损坏记录、未来版本、不明字段类型及浏览器写入失败均保留原数据',()=>{
  const row=entry({level:8});
  for(const damaged of ['bad json','null','{}','{"version":2,"entries":{}}',JSON.stringify({version:1,entries:{'1':[{...row,used:{other:-1}}]}})]){
    const s=store(damaged);
    assert.throws(()=>update(s,'1',[],row));
    assert.equal(s.getItem(key),damaged);
  }
  const s=store();s.setItem=()=>{throw Error('quota')};
  assert.throws(()=>update(s,'1',[],row),/quota/);
  assert.equal(s.getItem(key),null);
});
test('图鉴每个形态都能按编号、名称及当前语言检索，点数上限存在',()=>{
  const window={};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'..','dex-data.js'),'utf8'),{window});
  for(const p of window.AtlasDex){
    assert.ok(Number.isInteger(p.friendship)&&p.friendship>0,p.name);
    assert.ok(matches(p,p.name));
    assert.ok(matches(p,'#00'+p.number));
    assert.ok(matches(p,p.id));
  }
  const p=window.AtlasDex.find(p=>p.id==='149');
  assert.ok(matches(p,'dragonite'));
  assert.ok(matches(p,'快龍'));
  assert.equal(matches(p,'no'),false);
  assert.ok(matches(p,'カイリュー','カイリュー'));
  assert.equal(matches(p,'#14'),false);
});
test('手账可见文字均有三语词条，繁体由全站转换',()=>{
  const data=require('../locales/friendship.json');
  const source=fs.readFileSync(path.resolve(__dirname,'..','friendship.js'),'utf8');
  for(const [,value] of source.matchAll(/'([^']*[\u4e00-\u9fa5][^']*)'/g)){
    assert.equal(data[value]?.length,3,value);
    assert.ok(data[value].every(s=>s.trim()),value);
  }
});
