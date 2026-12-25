'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const source=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
global.window=global;
for(const name of ['dex-data','eval-engine','graduate-rules','grade-view']) require(path.join(source,name+'.js'));
const E=AtlasEval,G=AtlasGraduation;
const subskills=['helperBonus','speedM','invL','skillM','speedS'];

function render(id,patch={}){
  const p=AtlasDex.find(p=>p.id===String(id));
  const c=E.normalize(p,{...E.ratingDefaults(p),level:80,nature:'Relaxed',subskills,...patch});
  const r=E.percentile(p,c);
  const guide=AtlasGradeView.render(p,c,r).html.split('</details>')[0];
  return {g:r.graduation,guide};
}

test('金帮四档展示完整称号、对应进度、效率来源和准确差距',()=>{
  const {guide}=render(380);
  for(const [name,pct,state] of [['和解',55,'已达标'],['毕业',60,'已达标'],['大毕业',70,'当前档'],['超级毕业',90,'未达标']]){
    assert.ok(guide.includes('金帮'+name+'</th><td>+'+pct+'%</td><td><span>'+state));
  }
  assert.match(guide,/1\.36 ÷ 0\.74 − 1 ≈ \+83\.78%/);
  assert.match(guide,/距金帮超级毕业（\+90%）还差 6\.22 个百分点/);
  assert.match(guide,/63 个效率档中排第 18/);
  assert.match(guide,/前 5 个副技能/);
  assert.match(guide,/主技能等级不影响/);
  assert.match(guide,/帮手奖励 −5%、帮忙速度M −14%、帮忙速度S −7%/);
  assert.match(guide,/技能概率提升M \+36%/);
});

test('未解锁的帮手奖励与队友层数不改变分组，种子推演单独说明',()=>{
  const {guide}=render(380,{level:25,hb:4,subskills:['skillS','speedM','invL','helperBonus','']});
  assert.match(guide,/Lv\.50 推演 · 前 3 个副技能/);
  assert.match(guide,/普通组/);
  assert.match(guide,/银色种子模拟升级技能概率/);
  assert.doesNotMatch(guide,/金帮组|金帮毕业/);
  const waiting=render(380,{subskills:[]}).guide;
  assert.match(waiting,/请先选择副技能/);
  assert.match(waiting,/待评估/);
  assert.doesNotMatch(waiting,/gv-equation|还差 |当前档|已达标/);
});

test('调整后的评级需说明基础档和最终结论，不能再提示基础门槛差距',()=>{
  const {guide}=render(132,{level:60,nature:'Serious',subskills:['helperBonus','speedM','ingM','','']});
  assert.match(guide,/金帮和解<\/strong>/);
  assert.match(guide,/基础档为金帮毕业/);
  assert.match(guide,/覆盖食谱需求/);
  assert.doesNotMatch(guide,/个百分点|当前档/);
  const promoted=render(243,{subskills:['helperBonus','speedM','invL','fruitS','speedS']}).guide;
  assert.match(promoted,/树果数量 S 生效，评价上调一档/);
  assert.doesNotMatch(promoted,/个百分点/);
});

test('暴飞龙的地上最強优先于基础档，保留树果四档的进度',()=>{
  const build={nature:'Lonely',subskills:['dream','fruitS','speedM','speedS','skillM']};
  const {guide,g}=render(373,build);
  assert.equal(g.grade,'地上最強');
  assert.equal(g.rawGrade,'超级毕业');
  assert.equal(g.rank,1);
  assert.equal(g.total,18);
  assert.equal(((g.ratio-1)*100).toFixed(2),'110.97');
  assert.match(guide,/超级毕业<\/th><td>\+100%<\/td><td><span>基础档/);
  assert.match(guide,/本站四档标准/);
  const earlier=render(373,{...build,level:60});
  assert.equal(earlier.g.rawGrade,'大毕业');
  assert.equal(earlier.g.grade,'地上最強');
  assert.match(earlier.guide,/全天满包总能量和当前树果能量均进入同种组合前 0\.5%/);
});

test('树果型普通和金帮各有四个基础档，达克莱伊只使用无修正效率',()=>{
  const examples=[
    [['neutral','speedM'],['neutral','speedM','speedS'],['Brave','speedM'],['Brave','speedM','speedS']],
    [['neutral'],['Modest','speedM'],['neutral','speedM'],['neutral','speedM','speedS']]
  ];
  const names=['和解','毕业','大毕业','超级毕业'];
  for(const p of AtlasDex.filter(p=>G.kind(p)==='fruit')){
    for(const gold of [false,true]){
      const prefix=gold?'金帮':'';
      const levels=gold?[1.55,1.65,1.75,2]:[1.70,1.80,1.90,2];
      examples[Number(gold)].forEach(([nature,...speed],i)=>{
        const subskills=['fruitS',...speed,...(gold?['helperBonus']:[])];
        const g=G.evaluate(p,{level:80,nature,subskills});
        assert.deepEqual(g.thresholds.map(t=>t.ratio),levels);
        assert.deepEqual(g.thresholds.map(t=>t.grade),names.map(n=>prefix+n));
        const tier=p.id==='491'?[[0,1,0,1],[0,2,2,3]][Number(gold)][i]:i;
        assert.equal(g.rawGrade,prefix+names[tier],p.name+' '+nature);
        const top=g.strongest.some(row=>row.hit);
        assert.equal(g.grade,top?'地上最強':g.rawGrade);
        assert.equal(g.graduated,top||tier>0);
      });
    }
  }
});

test('树果型只显示一次和解，能量型明确使用 Lv.50 三槽门槛',()=>{
  const berry=render(26,{subskills:['fruitS','speedM','invL','skillS','speedS'],nature:'Brave'}).guide;
  assert.equal(berry.match(/和解<\/th>/g).length,1);
  assert.match(berry,/地上最強判定/);
  assert.doesNotMatch(berry,/个百分点/);
  const {guide,g}=render(181);
  assert.match(guide,/Lv\.50 前 3 槽/);
  assert.match(guide,/前 50 档/);
  assert.notEqual(g.gradeRatio,g.ratio);
});

const dragonite={level:80,nature:'Brave',skillLevel:3,slots:[0,0,1],bonus:0,energy:80,
  subskills:['ingM','speedM','fruitS','invL','helperBonus']};

test('勇敢 AAB 快龙总能量前 1%、双项前 5%，究极邪修优先于过渡判定',()=>{
  const {g,guide}=render(149,{...dragonite,judge:'foodRate'});
  assert.equal(g.grade,'究极邪修');
  assert.equal(g.rawGrade,'金帮大毕业');
  assert.deepEqual(g.energyRanks.map(r=>[r.rank,r.samples,r.hit]),[[132,154700,true],[3583,154700,true],[3983,154700,true]]);
  for(const percent of ['前 0.09%','前 2.32%','前 2.57%'])assert.ok(guide.includes(percent));
  assert.doesNotMatch(guide,/打工|百分点|过渡价值/);
  const view=AtlasGradeView.current;
  assert.equal(Math.round(view.r.total),55150);
  assert.equal(AtlasGradeView.shareData(view).g.grade,'究极邪修');
  assert.equal(render(149,{...dragonite,judge:'total'}).g.grade,g.grade);
});

test('食材能量单项达标也能获称号，只有自身已解锁的帮手奖励才能加金帮',()=>{
  const skills=['ingM','speedM','ingS','invL','helperBonus'];
  const {g,guide}=render(149,{...dragonite,nature:'Quiet',subskills:skills});
  assert.deepEqual(g.energyRanks.map(r=>r.hit),[false,true,false]);
  assert.equal(g.grade,'金帮邪修');
  assert.match(guide,/食材能量进入同种组合前 1%/);
  const other=render(149,{...dragonite,nature:'Quiet',hb:2,subskills:[...skills.slice(0,4),'speedS']});
  assert.equal(other.g.grade,'邪修');
});

test('前 1% 包含临界名次，不接纳百分比舍入、全体并列或非食材型',t=>{
  let rank=1547,food=null,berry=null;
  const position=rank=>({rank,samples:154700});
  t.mock.method(E,'ranks',()=>({total:position(rank),foodEnergy:position(food),berryEnergy:position(berry)}));
  const p=AtlasDex.find(x=>x.id==='149');
  assert.equal(G.evaluate(p,dragonite).grade,'金帮邪修');
  assert.equal(G.evaluate(p,{...dragonite,level:70}).grade,'邪修');
  for(const id of ['26','282','392','701','430']){
    const other=AtlasDex.find(x=>x.id===id);
    assert.doesNotMatch(G.evaluate(other,dragonite).grade,/邪修/);
  }
  assert.equal(E.ranks.mock.calls.filter(({arguments:[,,keys]})=>keys.includes('foodEnergy')).length,2);
  for(rank of [1548,null]){
    const g=G.evaluate(p,dragonite);
    assert.equal(g.grade,'aax打工');
    assert.ok(g.energyRanks.every(r=>!r.hit));
  }
  rank=1547;
  food=berry=7735;
  assert.equal(G.evaluate(p,dragonite).grade,'究极邪修');
  assert.equal(G.evaluate(p,{...dragonite,hb:4,level:70}).grade,'邪修');
  food=7736;
  assert.equal(G.evaluate(p,dragonite).grade,'金帮邪修');
  food=7735;berry=7736;
  assert.equal(G.evaluate(p,dragonite).grade,'金帮邪修');
  rank=1548;food=1;berry=1;
  assert.equal(G.evaluate(p,dragonite).grade,'金帮邪修');
  rank=food=1548;
  assert.equal(G.evaluate(p,dragonite).grade,'aax打工');
  assert.ok(G.evaluate(p,{...dragonite,slots:[]}).pending);
  assert.ok(G.evaluate(p,{...dragonite,subskills:[]}).pending);
});

test('全图鉴展示的两项倍率能复现毕业增幅，能量型取统一基准',()=>{
  for(const p of AtlasDex)for(const level of [50,60,70,80]){
    const c={...E.ratingDefaults(p),level,subskills,nature:'Calm'};
    const g=G.evaluate(p,c);
    if(g.pending) continue;
    const {output,interval}=g.factors;
    assert.ok(Math.abs(output/interval-g.gradeRatio)<1e-12,p.name);
    const normalized=g.kind==='energy'?{...c,level:50,slotCount:g.slotCount}:c;
    assert.equal(g.gradeRatio,G.ratio(p,normalized),p.name);
  }
});
