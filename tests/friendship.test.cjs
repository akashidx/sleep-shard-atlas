const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const {key,blank,inspect,summary,plan,estimate,read,update,matches,trial,owned}=require('../friendship.js');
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
test('试算优先填满，再比较枚数和溢出。已满时不投喂，奖励只使用一枚',()=>{
  const stock=Object.freeze({poke:'1',great:'1',ultra:'1'});
  assert.deepEqual(trial(stock,7,3),{start:3,end:7,count:1,gain:5,overflow:1,shortfall:0,used:{ultra:1}});
  assert.deepEqual(trial({...stock,goal:'waste'},7,3).used,{great:1,poke:1});
  assert.deepEqual(trial({...stock,reward:'premium'},7,3).used,{premium:1});
  assert.deepEqual(trial({...stock,reward:'bonus'},7,3).used,{bonus:1,poke:1});
  assert.deepEqual(trial({...stock,reward:'premium'},7,7),{start:7,end:7,count:0,gain:0,overflow:0,shortfall:0,used:{}});
  assert.equal(trial({reward:'bonus'},7,6).overflow,2);
  assert.deepEqual(trial({start:'０',premium:1,reward:'premium',great:'２'},25,7),
    {start:0,end:10,gain:10,count:3,overflow:0,shortfall:15,used:{premium:1,great:2}});
  assert.equal(trial({start:'',poke:''},25,8).shortfall,17);
  assert.equal(trial({start:0,poke:999999,ultra:999999,great:999999},30).count,6);
});
test('手动起点与手账独立，不猜未知值，越界和负库存均不生成组合',()=>{
  assert.deepEqual(trial({},5),{invalid:['start'],unknown:true});
  assert.deepEqual(trial({start:6,poke:-1,great:'1.2',ultra:'5000000',goal:'m',reward:'master'},5,4).invalid,
    ['start','poke','great','ultra','reward','goal']);
  assert.deepEqual(trial({start:'2a'},5,3).invalid,['start']);
  assert.deepEqual(trial({start:'５'},5,NaN).used,{});
  assert.equal(trial({start:'4'},5,2).shortfall,1);
  assert.equal(trial({start:''},5,2).shortfall,3);
});
test('对照小库存全枚举，所有 0 至 30 点缺口和两种优先级均选到可行最佳组合',()=>{
  for(let poke=0;poke<5;poke++)for(let great=0;great<5;great++)for(let ultra=0;ultra<5;ultra++)
    for(const [reward,value] of [['',0],['bonus',3],['premium',4]])for(let gap=0;gap<=30;gap++)
      for(const goal of ['waste','count']){
        const got=trial({poke,great,ultra,reward,goal},30,30-gap);
        const score=(p,g,u)=>{
          const gain=p+3*g+5*u+(gap?value:0),waste=Math.max(0,gain-gap),count=p+g+u;
          return [Math.max(0,gap-gain),...(goal==='count'?[count,waste]:[waste,count]),u,g];
        };
        const better=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]<b[i];return false};
        let winner;
        for(let p=0;p<=poke;p++)for(let g=0;g<=great;g++)for(let u=0;u<=ultra;u++){
          const s=score(p,g,u);
          if(!winner||better(s,winner))winner=s;
        }
        assert.deepEqual(score(got.used.poke||0,got.used.great||0,got.used.ultra||0),winner);
        assert.equal(got.used[reward]||0,reward&&gap?1:0);
        assert.equal(got.shortfall,winner[0]);
      }
});
test('按图鉴进化关系计算盒中数量，形态与同号换装分开，忽略昵称和配置',()=>{
  const window={};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'..','dex-data.js'),'utf8'),{window});
  const map=new Map(window.AtlasDex.map(p=>[p.id,p]));
  const box=['25','25','172','26','9001','134','133','700'].map(id=>({
    id,get name(){throw Error('nickname')},get config(){throw Error('config')}
  }));
  assert.deepEqual(owned('25',map,box),{same:2,related:4,total:8});
  assert.deepEqual(owned('9001',map,box),{same:1,related:1,total:8});
  assert.deepEqual(owned('134',map,box),{same:1,related:3,total:8});
  assert.deepEqual(owned('135',map,box),{same:0,related:3,total:8});
  assert.deepEqual(owned('25',map,[]),{same:0,related:0,total:0});
  assert.throws(()=>owned('25',map,null));
  assert.throws(()=>owned('25',map,[{id:'unknown'}]));
});
