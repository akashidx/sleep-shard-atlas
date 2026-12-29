'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto'),vm=require('node:vm');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
const ctx={window:{AtlasCatalogs:{}}};
const run=name=>vm.runInNewContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),ctx);
run('dex-data');
run('atlas-art');
const langs=['zh-Hant','en','ja','ko'];
for(const code of langs)run('atlas-lang-'+code);
const {AtlasArt,AtlasCatalogs,AtlasDex}=ctx.window;
// Independent, visually verified image digests. Deliberately not generated
// from the production type order. Check sprite contents, not just filenames.
// Reference: https://www.serebii.net/pokemonsleep/ingredients.shtml
const berries=[
  ["一般","柿仔果","柿仔果","Persim Berry","キーのみ","시몬열매","8f77e18e74243671fa8f"],
  ["火","苹野果","蘋野果","Leppa Berry","ヒメリのみ","과사열매","5eda47593cece5f6565b"],
  ["水","橙橙果","橙橙果","Oran Berry","オレンのみ","오랭열매","1963c43cc75d6109c047"],
  ["电","萄葡果","萄葡果","Grepa Berry","ウブのみ","또뽀열매","af60725f6335de34ce5b"],
  ["草","金枕果","金枕果","Durin Berry","ドリのみ","두리열매","260bbd99b56909a76765"],
  ["冰","莓莓果","莓莓果","Rawst Berry","チーゴのみ","복분열매","a12dec471b734afe24cf"],
  ["格斗","樱子果","櫻子果","Cheri Berry","クラボのみ","버치열매","706f9b3c045211aec0dc"],
  ["毒","零余果","零餘果","Chesto Berry","カゴのみ","유루열매","15df99d56ccf3f1a8c94"],
  ["地面","勿花果","勿花果","Figy Berry","フィラのみ","무화열매","f2a1c65895ce8c94ca94"],
  ["飞行","椰木果","椰木果","Pamtre Berry","シーヤのみ","자야열매","a5a363fedd663b95e608"],
  ["超能力","芒芒果","芒芒果","Mago Berry","マゴのみ","마고열매","660112ed0600df59f96a"],
  ["虫","木子果","木子果","Lum Berry","ラムのみ","리샘열매","f7f6398367b4881addea"],
  ["岩石","文柚果","文柚果","Sitrus Berry","オボンのみ","자뭉열매","844a922f7a4de1d55c87"],
  ["幽灵","墨莓果","墨莓果","Bluk Berry","ブリーのみ","블리열매","c1123e3a35554542cf17"],
  ["龙","番荔果","番荔果","Yache Berry","ヤチェのみ","플카열매","ca7cfff4729a67e4c77f"],
  ["恶","异奇果","異奇果","Wiki Berry","ウイのみ","위키열매","5b4d54f386f5622a7da4"],
  ["钢","靛莓果","靛莓果","Belue Berry","ベリブのみ","루베열매","8bbcafa8bfd3a8b122d4"],
  ["妖精","桃桃果","桃桃果","Pecha Berry","モモンのみ","복슝열매","d6b8fb4fbe55595a3e7c"],
];
test('each Pokémon type has the intended berry illustration and all five labels',()=>{
 const icons=AtlasArt.berryByType;
 assert.equal(new Set(Object.values(icons)).size,18);
 assert.equal(Object.keys(icons).length,18);
 for(const [i,[type,name,...spec]] of berries.entries()){
  const sha=spec.pop();
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.resolve(root,icons[type]))).digest('hex').slice(0,20),sha,name);
  assert.equal(AtlasArt.berry[i+1],icons[type],type);
  for(const [j,lang] of langs.entries())assert.equal(AtlasCatalogs[lang][name],spec[j],lang+' · '+name);
 }
});
test('every catalogue entry, including alternative forms, agrees with the berry names',()=>{
 const lookup=new Map(berries.map(([type,name])=>[type,name]));
 assert.equal(new Set(AtlasDex.map(p=>p.type)).size,lookup.size);
 for(const p of AtlasDex){
  assert.ok(lookup.has(p.type),p.name);
  assert.equal(p.fruit,lookup.get(p.type),p.name);
 }
});
