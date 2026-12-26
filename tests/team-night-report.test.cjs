'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=process.env.ATLAS_DIST||path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(dir,file+'.js'),'utf8');

test('今晚相遇识别当前语言、全角编号、地区形态和图鉴别名，切换语言不必重载',()=>{
  const mon={id:'25',number:25,name:'皮卡丘',english:'Pikachu',aliases:['皮神']};
  const variant={id:'7046',number:59,name:'风速狗（洗翠的样子）',aliases:['洗翠风速狗']};
  const context={
    window:{AtlasLocale:{t:()=> 'ピカチュウ'}},
    TeamUI:{dex:new Map([['25',mon],['7046',variant]]),E:{maps:{}},actions:{}},
    ENCOUNTER_CATALOG:[mon,variant]
  };
  const code=read('team-night').replace('A.actions.night=', 'A.check=(q,i=0)=>matchSpecies(species[i],tidy(q));A.actions.night=');
  vm.runInNewContext(code,context);
  const {check}=context.TeamUI;
  for(const q of ['皮卡丘','皮神','PIKACHU','ピカチュウ','＃０２５','No. 025','25'])assert.ok(check(q),q);
  context.window.AtlasLocale.t=()=> '피카츄';
  assert.ok(check('피카츄'));
  for(const q of ['2','5','125','伊布'])assert.equal(check(q),false,q);
  for(const q of ['＃０５９','7046','洗翠风速狗','风速狗(洗翠的样子)'])assert.ok(check(q,1),q);
});

test('预测不把超范围或无效输入偷偷改成另一种时长和能量，帮手哨固定三小时',()=>{
  const context={};
  vm.runInNewContext(read('team-report').match(/^ function forecastInputs\([\s\S]*?^ }/m)[0],context);
  const input=valueAsNumber=>({valueAsNumber,setAttribute(k,v){this[k]=v}});
  for(const energy of [0,1,9999999999,-1,10000000000,NaN,Infinity,1.5]){
    for(const hours of [0,0.25,8.5,168,-0.25,168.25,0.1,NaN,Infinity]){
      const a=input(energy),b=input(hours),r=context.forecastInputs(a,b);
      assert.equal(r.startOK,[0,1,9999999999].includes(energy));
      assert.equal(r.spanOK,[0,0.25,8.5,168].includes(hours));
      assert.equal(a['aria-invalid'],String(!r.startOK));
      assert.equal(b['aria-invalid'],String(!r.spanOK));
    }
  }
  assert.equal(context.forecastInputs(input(12),null).hours,3);
});
