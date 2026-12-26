'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.env.ATLAS_DIST||path.join(__dirname,'..');
const load=file=>fs.readFileSync(path.join(root,file+'.js'),'utf8');
function setup(){
  const ctx={AtlasLocale:{lang:'zh-Hans',t:s=>s}};
  ctx.window=ctx;
  for(const name of ['dex-data','eval-engine','grade-view','share-locale'])vm.runInNewContext(load(name),ctx);
  return ctx;
}
test('分享翻译可原地切换语言，覆盖图鉴已有技能和全部性格，不改变配置或用户昵称',()=>{
  const ctx=setup(),L=ctx.AtlasShareLocale,E=ctx.AtlasEval;
  const p=ctx.AtlasDex.find(p=>p.id==='429');
  const sources=new Set([...ctx.AtlasDex.map(p=>p.skill),...ctx.AtlasDex.map(p=>p.type+'系'),
    ...E.mew.map(m=>m.name),...E.natures.map(n=>n.name),...E.subskills.map(s=>s.name),
    '技能发动数','携带上限','地上最強','金帮超级毕业','究极邪修','金帮邪修','金帮和解','aax打工','帮手哨']);
  for(const [lang,label,name] of [['en','World’s Strongest','Mismagius'],['ja','地上最強','ムウマージ'],
      ['ko','지상 최강','무우마직'],['zh-Hant','地上最強','夢妖魔'],['zh-Hans','地上最強','梦妖魔']]){
    ctx.AtlasLocale={lang,t:s=>s===p.name?name:L.t(s)};
    assert.equal(L.lang,lang);
    assert.equal(L.t('地上最強'),label);
    assert.equal(L.name(p),name);
    assert.equal(L.t('unknown'),'unknown');
    assert.equal(L.teamName({name:'自定义队名'}),'自定义队名');
    for(const s of E.subskills)assert.ok(L.lines(s.name).length<=2);
    if(lang==='en'||lang==='ko'){
      for(const s of sources)assert.doesNotMatch(L.t(s),/\p{Script=Han}/u,s);
    }
  }
});
test('五语卡片排名沿用同一计算和边界颜色，用户切换语言后标题与数字同步更新',()=>{
  const ctx=setup(),handlers={};
  ctx.document={body:{append(){}},getElementById:()=>({setAttribute(){},querySelector:()=>({querySelector(){},setAttribute(){},children:[{},{}]})}),
    addEventListener:(type,fn)=>handlers[type]=fn};
  vm.runInNewContext(load('grade-art').replace('window.AtlasGradeArt={','window.AtlasGradeArt={headline,palette,'),ctx);
  const {headline,palette}=ctx.AtlasGradeArt;
  for(const [lang,prefix] of [['zh-Hans','前'],['zh-Hant','前'],['en','Top '],['ja','上位'],['ko','상위 ']]){
    ctx.AtlasLocale.lang=lang;
    handlers['atlas:translated']();
    const texts=[];
    headline({rect(){},gradient(){},center:(s,x,y,n,color)=>texts.push([s,color])},palette.dusk,
      {period:'每日',r:{total:24242},ranks:{total:{rank:10,samples:100},skills:{rank:20,samples:100}}});
    assert.ok(texts[0][0].includes(ctx.AtlasShareLocale.t('每日')));
    assert.deepEqual(texts[3],[prefix+'10%','#b07800']);
    assert.deepEqual(texts[5],[prefix+'20%','#d33439']);
  }
});
