'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','finder.js'),'utf8');
const {splitRanges,splitSession,thresholds}=require('node:vm').runInNewContext([
  src.match(/const thresholds = [^\n]+/)[0],src.match(/const count = [^\n]+/)[0],
  src.slice(src.indexOf('function splitSession'),src.indexOf('function displaySplitRanges')),
  '({splitRanges,splitSession,thresholds})'
].join('\n'));
test('Greengrass count targets and independent event boosts match score boundaries',()=>{
  assert.equal(splitSession(1,100000,100,10).gap,95636);
  assert.equal(splitSession(1,100000,100,10).visitors,7);
  const options=splitRanges(1,100000,100,10,10);
  assert.equal(Math.max(...options.map(r=>r.a+r.b)),12);
  assert.equal(Math.max(...splitRanges(1,200000,100,10,10).map(r=>r.a+r.b)),14);
  assert.equal(options.find(r=>r.a===7&&r.b===4).start,84);
  const best=(x,y)=>splitRanges(1,400000,100,x,y).find(r=>r.a===8&&r.b===8);
  assert.equal(best(15,15).start,33);
  assert.equal(best(15,15).end,67);
  assert.equal(best(15,10).end,51);
  assert.equal(best(10,15).start,49);
  assert.equal(splitSession(1,400000,33,15).power,19800000);
  assert.equal(splitSession(1,400000,33,15).gap,0);
});
test('Adjacent score ranges are disjoint and cover every valid split, even at 2 points',()=>{
  for(const map of Object.keys(thresholds))for(const energy of [0,1,120000,673213,1800000]){
    for(const score of [1,2,53,99,100]){
      const rows=splitRanges(map,energy,score,11,25);
      let next=1;
      for(const {a,b,start,end,mid} of rows){
        assert.equal(start,next);assert.ok(mid>=start&&mid<=end);
        for(let i=start;i<=end;i++){
          assert.equal(splitSession(map,energy,i,11).visitors,a);
          assert.equal(splitSession(map,energy,score-i,25).visitors,b);
        }
        next=end+1;
      }
      assert.equal(next,score);
    }
  }
});
test('Minimum extra Strength is exact at all count thresholds and non-integer multipliers',()=>{
  for(const [map,rows] of Object.entries(thresholds)){
    for(const [threshold,visitors] of rows.slice(1))for(const pts of [1,30,77,100])for(const boost of [10,11,13,15,20,25,30,40]){
      const minimum=Math.ceil(threshold*10/(pts*boost));
      const a=splitSession(map,minimum-1,pts,boost);
      assert.equal(a.visitors,visitors-1);assert.equal(a.gap,1);
      assert.equal(splitSession(map,minimum,pts,boost).visitors,visitors);
    }
  }
});
