'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const window={};
for(const file of ['dex-data','atlas-art','calendar-data','shop-bundles','shop-catalog','shop-exchange','shop-art']){
  vm.runInNewContext(fs.readFileSync(path.join(root,file+'.js'),'utf8'),{window});
}
const {discount}=require('../shop-value.js');
const {AtlasShopArt:art,AtlasShopCatalog:catalog,AtlasShopExchange:exchange}=window;

test('全部礼包、常驻商店、扩容和兑换道具均有本地图标，图层文件名大小写和格式正确',()=>{
  const packs=window.AtlasShopBundles();
  assert.ok(packs.length>=345);
  const names=new Set(['钻石','睡眠点数']);
  for(const list of [catalog.items,catalog.upgrades,exchange.items,...packs.map(p=>p.items)]){
    for(const item of list)names.add(item.name);
  }
  for(const name of names)assert.ok(art[name]?.length,name);
  // Check the whole asset map, including aliases. Windows otherwise masks
  // differences in case that cause a 404 on the published site.
  const directories=new Map();
  for(const src of new Set(Object.values(art).flat())){
    assert.match(src,/^\.\/assets\/[\w-]+\/[\w.-]+\.(?:webp|png)$/);
    let file=root;
    for(const part of src.slice(2).split('/')){
      if(!directories.has(file))directories.set(file,new Set(fs.readdirSync(file)));
      assert.ok(directories.get(file).has(part),src);
      file=path.join(file,part);
    }
    const bytes=fs.readFileSync(file);
    assert.ok(bytes.length>24,src);
    if(src.endsWith('.png')){
      assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a',src);
    }else{
      assert.equal(bytes.toString('ascii',0,4),'RIFF',src);
      assert.equal(bytes.toString('ascii',8,12),'WEBP',src);
    }
  }
  for(const [a,b] of [['帮手哨','帮手哨子'],['活力枕','活力枕头'],['回复熏香','回复薰香']]){
    assert.deepEqual(art[a],art[b]);
  }
});

test('专属熏香、活动素材和专属种子叠加对应形态头像，主副技能种子有不同图标',()=>{
  const portraits=new Map(window.AtlasDex.map(p=>[p.name,window.AtlasArt.pokemon[p.id]]));
  portraits.set('南瓜精',portraits.get('南瓜精（中颗种）'));
  portraits.set('雪吞虫','./assets/shop/head-872.png');
  portraits.set('利欧路（佳节）','./assets/shop/head-447-holiday.png');
  for(const [name,layers] of Object.entries(art)){
    const species=name.match(/^(.+)的(?:熏香|鬃毛|羽绒|基因)$/)?.[1];
    const seed=name.match(/^主技能种子（(.+)）$/)?.[1];
    if(!species&&!seed)continue;
    assert.equal(layers.length,2,name);
    assert.equal(layers[1],portraits.get(species||seed),name);
    if(seed)assert.equal(layers[0],art['专用主技能种子'][0],name);
    if(name.endsWith('的熏香'))assert.match(layers[0],/\/vessel-[a-z]+\.png$/,name);
  }
  assert.notEqual(art['六尾的熏香'][0],art['六尾（阿罗拉的样子）的熏香'][0]);
  assert.notEqual(art['六尾的熏香'][1],art['六尾（阿罗拉的样子）的熏香'][1]);
  assert.notEqual(art['拉帝亚斯的羽绒'][1],art['拉帝欧斯的羽绒'][1]);
  assert.equal(art['雪吞虫的熏香'][1],art['主技能种子（雪吞虫）'][1]);
  assert.notEqual(art['主技能种子'][0],art['副技能种子'][0]);
  assert.notEqual(art['主技能种子'][0],art['专用主技能种子'][0]);
});

test('折数按实付比例显示，区分免费、缺价、原价、溢价和小数折数',()=>{
  for(const [ratio,label] of [
    [0,'免费'],[1,'10 折'],[1.25,'12.5 折'],[.8,'8 折'],[600/800,'7.5 折'],
    [600/740,'8.11 折'],[1/3,'3.33 折'],[.8455,'8.46 折'],
    [.0005,'0.01 折'],[.0001,'低于 0.01 折']
  ])assert.equal(discount(ratio),label,String(ratio));
  for(const invalid of [null,undefined,NaN,Infinity,-1])assert.equal(discount(invalid),'待换算');
});
