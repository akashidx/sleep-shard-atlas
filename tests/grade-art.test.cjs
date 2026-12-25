'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=process.env.ATLAS_DIST||path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name+'.js'),'utf8');
const window={};
const context={window,AtlasEval:{},document:{body:{append(){}},getElementById(){return {};}}};
vm.runInNewContext(read('grade-view'),context);
context.AtlasGradeView=window.AtlasGradeView;
// Capture the real canvas layout without adding a browser API for tests.
vm.runInNewContext(read('grade-art').replace('window.AtlasGradeArt={','window.AtlasGradeArt={headline,palette,'),context);
const {headline,palette}=window.AtlasGradeArt;
function paint(ranks,tier=false,theme='dusk',g){
  const labels=[];
  const ctx={rect(){},gradient(){},center(label,x,y,size,color){
    if(x>400&&y>460)labels.push([label,color]);
  }};
  headline(ctx,palette[theme],{g,tier,ranks,r:{total:7531},period:'每日'});
  return labels;
}
const gold='#b07800',red='#d33439';

test('分享图的两项同种名次分别换算，保留原始排名数据',()=>{
  const total=Object.freeze({rank:48808,samples:154700,percentile:75});
  const skills=Object.freeze({rank:3101,samples:154700,percentile:95});
  assert.deepEqual(paint({total,skills}),[['前31.55%',palette.dusk.ink],['前2%',gold]]);
});

test('地上最強的指标不会把刚好落选的名次显示成前 0.5%',()=>{
  const g={strongest:[{key:'total'}]};
  for(const [rank,label] of [[773,'前0.5%'],[774,'前0.51%']]){
    assert.deepEqual(paint({total:{rank,samples:154700}},false,'dusk',g),[[label,gold]]);
  }
});

test('两个主题的 10% 和 20% 临界值按实际比例分色',()=>{
  for(const theme of Object.keys(palette)){
    const ink=palette[theme].ink;
    for(const [rank,label,color] of [
      [1,'前0.01%',gold],[10000,'前10%',gold],[10001,'前10.01%',red],
      [14500,'前14.5%',red],[20000,'前20%',red],[20001,'前20.01%',ink],[100000,'前100%',ink]
    ]){
      assert.deepEqual(paint({total:{rank,samples:100000}},false,theme),[[label,color]]);
    }
  }
});

test('效率档位使用独立档数，保留估算和全体并列提示',()=>{
  const total={rank:5,samples:1000,denseRank:3,distinct:20,estimated:true};
  const foodEnergy={rank:null,denseRank:null,distinct:1,samples:1000};
  assert.deepEqual(paint({total,foodEnergy},true),[['≈前15%',red],['全体并列',palette.dusk.ink]]);
});
