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

test('合并同名树果档位，能量型明确使用 Lv.50 三槽门槛',()=>{
  const berry=render(26,{subskills:['fruitS','speedM','invL','skillS','speedS'],nature:'Brave'}).guide;
  assert.equal(berry.match(/和解<\/th>/g).length,1);
  assert.match(berry,/已达到本组最高效率门槛/);
  assert.doesNotMatch(berry,/个百分点/);
  const {guide,g}=render(181);
  assert.match(guide,/Lv\.50 前 3 槽/);
  assert.match(guide,/前 50 档/);
  assert.notEqual(g.gradeRatio,g.ratio);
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
