'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const path=require('node:path');
const fs=require('node:fs');
const root=process.env.ATLAS_DIST||path.resolve(__dirname,'..');
global.window=global;
for(const name of ['dex-data','eval-engine','skill-data','atlas-scan']){
  require(path.resolve(root,name+'.js'));
}
const {AtlasScanLayout:scan,AtlasEval:E}=global;
const mon=id=>AtlasDex.find(p=>p.id===String(id));
const src=name=>fs.readFileSync(path.resolve(root,name+'.js'),'utf8');

// Synthetic test surfaces only. No player screenshots or filenames.
function panel(scale=1,top=170,main=904,detail=2110){
  const width=1280*scale,height=2600*scale;
  const data=new Uint8ClampedArray(width*height*4).fill(255);
  function rect(x,y,w,h,rgb){
    for(let j=y*scale;j<(y+h)*scale;j++)for(let i=x*scale;i<(x+w)*scale;i++){
      data.set(rgb,4*(j*width+i));
    }
  }
  if(top!==null)rect(0,top,44,206,[251,124,83]);
  for(const y of [main,detail])if(y!==null)rect(94,y,1106,70,[28,207,107]);
  return {width,height,data,rect};
}

test('截图按宽度缩放，头像与上下两个标题分别定位',()=>{
  for(const [s,t,m,d] of [[1,170,904,2110],[.5,120,936,2166],[.5,90,664,null]]){
    assert.deepEqual(scan.locate(panel(s,t,m,d)),{scale:s,top:t*s,main:m*s,detail:d===null?null:d*s});
  }
  assert.equal(scan.locate(panel(.5,null)),null);
  assert.equal(scan.locate(panel(.5,100,null,null)),null);
  assert.equal(scan.locate({width:320,height:640,data:[]}),null);
});

test('空白区域不虚构头像、性格、副技能、等级或可选食材',()=>{
  const image=panel(.5),layout=scan.locate(image);
  assert.deepEqual(AtlasScanSpecies.match(image,layout),[]);
  const {nature,subskills}=AtlasScanText.read(image,layout);
  assert.equal(nature.id,'');
  assert.deepEqual(subskills.map(s=>s.id),['','','','','']);
  const v=AtlasScanSlots.read(image,layout,mon(25));
  assert.equal(v.level.value,null);
  assert.equal(v.skillLevel.value,null);
  assert.deepEqual(v.slots.map(s=>s.value),[0,null,null]);
  for(const id of [151,491])assert.equal(AtlasScanSlots.read(image,layout,mon(id)).slots[0].value,null);
});

// Exercise the matcher, not just the list of IDs. Reconstruct a deliberately
// faint block pattern from the published 10 x 10 feature cells (no image files).
function fadedPortrait(key,opacity){
  const code=src('scan-species');
  const i=code.match(/const labels='([^']+)'/)[1].split(',').indexOf(key);
  assert.notEqual(i,-1,key);
  const cells=Buffer.from(code.match(/const encoded='([^']+)'/)[1],'base64');
  const image=panel(.5);
  for(let j=0;j<100;j++){
    const bits=cells.readUInt16LE(200*i+2*j);
    const mean=253-4*(bits&63);
    const rg=((bits<<21)>>27)*14;
    const rgb=((bits<<16)>>27)*28+22;
    const color=[mean+rgb/6+rg/2,mean+rgb/6-rg/2,mean-rgb/3];
    image.rect(82+16*(j%10),190+16*Math.floor(j/10),16,16,
      color.map(c=>255-opacity*(255-c)));
  }
  return image;
}

test('浅色雪吞虫、雪绒蛾、洗翠与佳节形态都能从像素匹配，并区别原形与异色',()=>{
  for(const id of [872,873,7045,7046,9009,58,59,447]){
    for(const tone of ['n','s']){
      const key=tone+id;
      const image=fadedPortrait(key,id===872 ? .65 : .85);
      const [first]=AtlasScanSpecies.match(image,scan.locate(image));
      assert.deepEqual([first?.id,first?.shiny],[String(id),tone==='s'],key);
    }
  }
});

test('浅色底盘、单色遮挡不猜测宝可梦，头像缺失时暂不选食材',()=>{
  const image=panel(.5),layout=scan.locate(image);
  for(const color of [[255,248,206],[225,225,225],[253,254,240]]){
    for(let y=0;y<100;y++)for(let x=0;x<100;x++){
      if(Math.hypot(x-50,y-50)<39)image.rect(60+x*2,170+y*2,2,2,color);
    }
    assert.deepEqual(AtlasScanSpecies.match(image,layout),[]);
  }
  assert.deepEqual(AtlasScanSlots.read(image,layout,undefined).slots.map(s=>s.value),[null,null,null]);
});

test('面板中绿色等级与主技能等级分开识别',()=>{
  const image=panel();
  const digit=(x,y,rows,rgb)=>{
    for(const [j,n] of rows.entries())for(let i=0;i<8;i++){
      if(n&(128>>i))image.rect(x+3*i,y+3*j,3,3,rgb);
    }
  };
  digit(330,296,[126,254,7,7,14,28,56,112,255,255],[55,185,95]);
  digit(358,296,[60,126,231,195,195,195,195,231,126,60],[55,185,95]);
  digit(1134,1126,[62,126,224,192,254,255,195,227,126,60],[74,74,74]);
  const got=AtlasScanSlots.read(image,scan.locate(image),mon(25));
  assert.equal(got.level.value,20);
  assert.equal(got.skillLevel.value,6);
  const draft=AtlasScanSlots.read(image,scan.locate(image),undefined);
  assert.deepEqual([draft.level,draft.skillLevel],[got.level,got.skillLevel]);
});

test('特征库覆盖图鉴所有形态、允许的异色、全部性格和副技能',()=>{
  const labels=src('scan-species').match(/const labels='([^']+)'/)[1].split(',');
  const expect=AtlasDex.flatMap(p=>E.canShine(p)?['n'+p.id,'s'+p.id]:['n'+p.id]);
  assert.deepEqual(labels.sort(),expect.sort());
  const words=src('scan-text');
  for(const item of [...E.natures.slice(1),...E.subskills.slice(1)]){
    assert.ok(words.includes('["'+item.id+'",'),item.id);
  }
});

test('导入扣除已解锁的技能等级提升，未解锁的继续保留，封顶也不重复加算',()=>{
  const subskills=['lvM','speedM','lvS','invS','ingM'];
  for(const [level,shown,extra,base] of [[9,1,0,1],[10,3,2,1],[49,4,2,2],[50,6,3,3],[100,6,3,3]]){
    assert.deepEqual(scan.skillBase(level,shown,subskills,6),{extra,base,valid:true});
    const p=mon(282);
    const cfg=scan.config(p,{...E.ratingDefaults(p),subskills,level,skillLevel:shown},{});
    assert.equal(cfg.skillLevel,base);
    assert.equal(cfg.evolutions,Math.min(2,base-1));
    assert.equal(E.evaluate(p,cfg).skillLevel,shown);
  }
  const invalid={...E.ratingDefaults(mon(25)),subskills,level:35,skillLevel:1};
  assert.throws(()=>scan.config(mon(25),invalid,{}),/主技能等级/);
});

test('保留评级情景，食材按当前种族解释，不继承前一只的个体信息',()=>{
  const p=mon(25),old={...E.ratingDefaults(mon(3)),hb:2,hours:168,level:90,instant:true,carryBase:60,ribbon:200};
  const draft={...E.ratingDefaults(p),slots:[0,1,2],shiny:true,nature:'Bold',level:33,skillLevel:2};
  const snapshot=JSON.stringify([old,draft]);
  const cfg=scan.config(p,draft,old);
  assert.equal(JSON.stringify([old,draft]),snapshot);
  assert.deepEqual([cfg.level,cfg.nature,cfg.shiny,cfg.skillLevel,cfg.slots],[33,'Bold',true,2,[0,1,2]]);
  assert.deepEqual([cfg.hb,cfg.hours,cfg.instant,cfg.carryBase,cfg.ribbon],[2,168,true,0,0]);
  assert.equal(scan.config(p,draft,{fullBag:true}).fullBag,true);
  const mew=scan.config(mon(151),{...draft,skillId:'7',slots:[2,2,2]},{});
  assert.equal(mew.skillId,'7');
  assert.equal(mew.shiny,false);
  assert.equal(mew.slots[0],2);
});

test('识图按需加载，识别和复核模块没有上传或持久化接口',()=>{
  assert.ok(src('atlas-tools').includes("AtlasBoot.need('scan')"));
  assert.ok(!src('atlas-tools').includes('const labels=\'n1,s1,'));
  for(const name of ['scan-import','atlas-scan']){
    assert.doesNotMatch(src(name),/\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB)\b/);
  }
  assert.match(src('scan-import'),/URL\.revokeObjectURL/);
});
