const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('../dex-data.js');
require('../eval-engine.js');
const {skillSetOdds,subskills}=AtlasEval;
const pool=subskills.filter(s=>s.id);
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-12,x+' vs '+y);

// Reference model: recursively draw an ordered list from the remaining
// weights, without bit sets or grouping permutations.
function brute(target,locks,count,picked=[]){
  if(picked.length===count)return Number(target.every(id=>picked.includes(id)));
  const choices=pool.filter(s=>!picked.includes(s.id)&&(picked.length>=locks||s.weight===4));
  const sum=choices.reduce((v,s)=>v+s.weight,0);
  return choices.reduce((v,s)=>v+s.weight/sum*brute(target,locks,count,picked.concat(s.id)),0);
}
test('weighted estimates match every ordered draw through three slots',()=>{
  for(const locks of [0,1,2,3]){
    for(const target of [['dream'],['speedM'],['fruitS','speedM'],['ingS','expR','expSleep']]){
      const rows=skillSetOdds(target,locks,10);
      for(const {slots,single,repeat} of rows.slice(0,3)){
        const p=brute(target,locks,slots);
        close(single,p);
        close(repeat,1-(1-p)**10);
      }
    }
  }
});
test('one helper must unlock all targets and gold locks limit later slots',()=>{
  const rows=skillSetOdds(['fruitS','speedM','ingS'],2,1);
  assert.deepEqual(rows.map(r=>r.level),[10,25,50,70,80]);
  assert.deepEqual(rows.map(r=>r.reason),['slots','slots','gold','','']);
  assert.ok(rows[3].single>0&&rows[4].single>rows[3].single);
  for(const r of rows)close(r.repeat,r.single);
  close(skillSetOdds(['fruitS'],1,1)[0].single,1/pool.filter(s=>s.weight===4).length);
  const five=['dream','energy','expR','expSleep','helperBonus'];
  const last=skillSetOdds(five,3,9999)[4];
  assert.ok(last.single>0&&last.repeat>last.single&&last.repeat<=1);
  assert.deepEqual(skillSetOdds(five.slice().reverse(),3,9999)[4],last);
});
test('total inclusion probability equals the number of unlocked skills',()=>{
  for(const locks of [0,1,2,3]){
    const all=pool.map(s=>skillSetOdds([s.id],locks,1));
    for(let i=0;i<5;i++)close(all.reduce((v,rows)=>v+rows[i].single,0),i+1);
  }
});
test('bad skill IDs, duplicates, slot counts and trial counts are rejected',()=>{
  for(const ids of [[],[null],[''],['toString'],['unknown'],['speedM','speedM'],pool.slice(0,6).map(s=>s.id)]){
    assert.throws(()=>skillSetOdds(ids,0,1),RangeError);
  }
  for(const [gold,n] of [[-1,1],[0.1,2],[4,2],[0,0],[2,1.5],[2,10000],[0,Infinity]])
    assert.throws(()=>skillSetOdds(['fruitS'],gold,n),RangeError);
});
