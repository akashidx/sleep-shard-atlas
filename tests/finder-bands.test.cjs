'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const test=require('node:test');
const assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'..','finder.js'),'utf8');
const {visitorBands,thresholds}=vm.runInNewContext(src.match(/const thresholds = [^\n]+/)[0]+'\n'+src.slice(src.indexOf('function visitorBands'),src.indexOf('function showBands'))+'\n;({visitorBands,thresholds})');
test('Every area and integer score switches to exactly the next count at its minimum Strength',()=>{
  for(const [map,rows] of Object.entries(thresholds)){
    for(let score=1;score<=100;score++){
      for(let i=1;i<rows.length;i++){
        const [power,count]=rows[i];
        const min=Math.ceil(power/score);
        const before=visitorBands(map,score,min-1), now=visitorBands(map,score,min);
        assert.equal(before[i].gap,1);
        assert.equal(before[i].current,false);
        assert.equal(before[i-1].current,true);
        assert.equal(now[i].gap,0);
        assert.equal(now[i].visitors,count);
        assert.equal(now[i].minimum,min);
        assert.equal(now[i].current,true);
        assert.equal(now.filter(x=>x.current).length,1);
      }
    }
  }
});
test('Empty and full visitor bands have unambiguous bounds',()=>{
  assert.equal(visitorBands(1,100,0)[0].current,true);
  assert.equal(visitorBands(1,100,0)[1].gap,9653);
  assert.equal(visitorBands(1,100,1000000).at(-1).current,true);
});