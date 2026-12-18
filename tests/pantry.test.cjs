// Run from tests/ or with ATLAS_DIST set to a build directory.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
global.window=global;
for(const name of ['dex-data','kitchen-data','atlas-art','eval-engine'])require(path.join(root,name+'.js'));
const {foods,recipes}=KitchenData;
const valid=n=>Number.isSafeInteger(n)&&n>0;
const hasIcon=src=>src && (src.startsWith('data:image/') || fs.existsSync(path.join(root,src)));

test('料理配方 · 编号、名称、分类、单份锅量、食材及配图一致',()=>{
  assert.equal(new Set(recipes.map(r=>r.id)).size,recipes.length);
  assert.equal(new Set(recipes.map(r=>r.name)).size,recipes.length);
  for (const {id,name,type,energy,size,ingredients} of recipes) {
    assert.ok(valid(id)&&name&&valid(energy)&&valid(size),name);
    assert.ok([1,2,3].includes(type),name);
    assert.ok(hasIcon(AtlasArt.food[id]),name);
    assert.equal(new Set(ingredients.map(([k])=>k)).size,ingredients.length,name);
    assert.equal(ingredients.reduce((sum,[k,n])=>{
      assert.ok(valid(k)&&foods[k]&&valid(n),name);
      return sum+n;
    },0),size,name);
  }
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.ok(html.includes('查看 '+recipes.length+' 道固定食谱'));
  assert.ok(html.includes('收录 '+recipes.length+' 道有固定配方的料理'));
});

test('食材图鉴 · 每个食材均有基础能量与图标，帮手槽无重复或未知食材',()=>{
  for(const [id,name] of Object.entries(foods)) {
    assert.ok(valid(AtlasEval.foodBase[id]),name);
    assert.ok(hasIcon(AtlasArt.food[id]),name);
  }
  for(const p of AtlasDex) {
    for(const lv of [1,30,60]) {
      const slots=p.ingredients[lv],label=p.name+' Lv.'+lv;
      assert.equal(new Set(slots.map(([k])=>k)).size,slots.length,label);
      for(const [k,n] of slots)assert.ok(foods[k]&&valid(n),label);
    }
  }
});

test('树果图鉴 · 属性、来源、基础能量和图标一一对应',()=>{
  const types=Object.keys(AtlasEval.berryBase),fruitNames=new Set();
  assert.equal(types.length,Object.keys(AtlasArt.berry).length);
  for(const type of types) {
    const names=new Set(AtlasDex.filter(x=>x.type===type).map(x=>x.fruit));
    assert.equal(names.size,1,type);
    const [name]=names;
    assert.ok(name&&valid(AtlasEval.berryBase[type]),type);
    fruitNames.add(name);
  }
  for(const src of Object.values(AtlasArt.berry))assert.ok(hasIcon(src));
  assert.equal(fruitNames.size,types.length);
  for(const p of AtlasDex)assert.ok(valid(p.berryQty)&&types.includes(p.type),p.name);
});
