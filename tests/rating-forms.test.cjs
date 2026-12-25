'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const source=process.env.ATLAS_DIST||path.resolve(__dirname,'..');
global.window=global;
for(const file of ['dex-data','eval-engine','skill-data','graduate-rules','grade-view','atlas-art','atlas-faces']){
  require(path.join(source,file+'.js'));
}
const E=AtlasEval,G=AtlasGraduation,V=AtlasGradeView;
const byId=id=>AtlasDex.find(p=>p.id===String(id));
const nuts={1:[[20,1]],30:[[20,2],[4,2]],60:[[20,4],[4,3],[3,4]]};
const herbs={1:[[6,1]],30:[[6,2],[2,2]],60:[[6,4],[2,3],[11,4]]};
const coffee={1:[[17,1]],30:[[17,2],[20,3]],60:[[17,4],[20,5],[9,5]]};
const forms=[
  [9009,'利欧路（佳节）','格斗',2900,18,4.5,25.8,nuts,9009],
  [7045,'卡蒂狗（洗翠的样子）','岩石',4400,9,4.9,14.1,herbs,7046],
  [7046,'风速狗（洗翠的样子）','岩石',2600,22,5.1,17.5,herbs,7046],
  [872,'雪吞虫','冰',5800,8,4.6,15.4,coffee,873],
  [873,'雪绒蛾','冰',3100,21,5.1,17.6,coffee,873]
];
for(const [id,name,type,seconds,carry,skillRate,foodRate,ingredients,final] of forms){
  test(name+'可按技能型评级、排名和分享，携带量只计一次进化加成',()=>{
    const p=byId(id),skill=type==='冰'?'活力全体疗愈S':'帮手照应S';
    assert.equal(AtlasDex.filter(m=>m.name===name).length,1);
    assert.deepEqual([p.name,p.type,p.specialty,p.seconds,p.skill,p.ingredients],[name,type,'技能',seconds,skill,ingredients]);
    const c={...E.ratingDefaults(p),nature:'Serious',slots:[0,1,2]};
    const r=E.evaluate(p,c);
    assert.ok(r.valid&&r.skills>0&&r.total>0);
    assert.equal(r.carry,carry);
    assert.equal(r.skillLevel,type==='冰'?6:7);
    assert.equal(SleepSkills.table[SleepSkills.lookup[id]].levels.length,r.skillLevel);
    assert.ok(Math.abs(r.skillRate-skillRate)<1e-8&&Math.abs(r.foodRate-foodRate)<1e-8);
    c.subskills=['skillM','speedM','helperBonus','fruitS','skillS'];
    const out=E.percentile(p,c);
    const g=out.graduation;
    assert.equal(out.metricKey,'skills');
    assert.equal(g.kind,'skill');
    assert.equal(g.basis,byId(final).name);
    assert.equal(g.pending,false);
    assert.equal(g.grade,'金帮毕业');
    assert.deepEqual(g.strongest.map(row=>row.key),['total','skills']);
    V.render(p,c,out);
    const d=V.shareData(V.current);
    assert.equal(d.p.id,String(id));
    assert.ok(d.ranks.total.rank>0&&d.ranks.skills.rank>0);
    for(const faces of [AtlasArt.pokemon,AtlasFaces]){
      assert.ok(fs.existsSync(path.join(source,faces[id])));
      if(p.number!==id)assert.notEqual(faces[id],faces[p.number]);
    }
  });
}
test('佳节利欧路独立于普通利欧路，洗翠和雪吞虫只指向同系列进化',()=>{
  assert.deepEqual(byId(9009).next,[]);
  assert.deepEqual(byId(447).next,['448']);
  assert.ok(byId(9009).aliases.includes('佳节利欧路'));
  assert.ok(byId(7046).aliases.includes('洗翠风速狗'));
  for(const [first,last] of [[58,59],[7045,7046],[872,873]]){
    assert.deepEqual(byId(first).next,[String(last)]);
    assert.equal(byId(last).previous,String(first));
  }
});
