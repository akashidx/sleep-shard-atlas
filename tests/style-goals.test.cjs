const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { create } = require('../style-goals.js');
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','style-data.js'),'utf8'),{window});
const atlas = window.AtlasStyles;
const routes = create(atlas);
const small = create({
  pokemon:{10:['甲','深深入眠'],11:['乙','浅浅入眠']},
  styles:[[10,'A',4],[10,'B',4],[11,'C',2],[11,'D',2],[10,'A',4]],
  islands:{
    2:{name:'二',levels:[['a',0,[0,4]],['b',10,[2]],['c',30,[1]]]},
    1:{name:'一',levels:[['a',0,[4]],['b',10,[]],['c',20,[1,0]]]},
    3:{name:'三',levels:[['a',0,[0]],['b',10,[]],['c',30,[1]]]},
  }
});

test('同睡姿跨岛和重复数据只计一次，保留同星不同睡姿，常规图鉴排除活动限定项',()=>{
  const expected = new Set(Object.values(atlas.islands).flatMap(m=>m.levels.flatMap(([, ,ids])=>Array.from(ids))));
  const max=routes.compare({energy:Number.MAX_SAFE_INTEGER});
  assert.equal(max.total,new Set([...expected].map(i=>routes.keys[i])).size);
  assert.equal(max.reachable,max.total);
  assert.ok(max.ranking.every(m=>m.next===null&&m.added.length===0));
  assert.ok(routes.styles.filter(i=>routes.keys[i].startsWith('132:4:')).length>1);
  const r=small.compare({energy:0});
  assert.equal(r.total,3);
  assert.equal(r.reachable,1);
  assert.deepEqual(r.ranking.map(m=>m.missing.length),[3,2,2]);
  assert.deepEqual(r.ranking.map(m=>m.open.length),[1,1,1]);
});

test('当前线含等号，下一段严格按下一段位新增数计算，空段位不会跳到下个有睡姿的段位',()=>{
  const r=small.compare({energy:9});
  assert.deepEqual(r.ranking.map(m=>m.id),['2','1','3']);
  const [a,b]=r.ranking;
  assert.deepEqual(a.next,{title:'b',threshold:10,gap:1});
  assert.equal(a.added.length,1);
  assert.equal(b.added.length,0);
  assert.equal(b.nearest.threshold,20);
  const at=small.compare({energy:10});
  assert.equal(at.reachable,2);
  assert.deepEqual(at.ranking[0].next,{title:'c',threshold:30,gap:20});
  assert.equal(at.ranking[0].open.length,2);
  assert.equal(at.ranking[1].added.length,1);
});

test('目标、星级、睡眠类型和已收集记录取交集，不改变总进度或传入的数据',()=>{
  const targets=new Set([1,2,3,4]),collected=new Set([3,4]);
  const r=small.compare({energy:20,sleep:'深深入眠',stars:'4',targets,collected});
  assert.equal(r.eligible,1);
  assert.equal(r.reachable,1);
  assert.equal(r.remaining,2);
  assert.equal(r.saved,1);
  assert.deepEqual(r.ranking.map(m=>m.id),['1','2','3']);
  assert.equal(r.ranking[0].open[0].style,1);
  assert.equal(small.compare({energy:30,targets:new Set()}).eligible,0);
  assert.equal(small.compare({energy:30,sleep:'深深入眠',stars:'2'}).eligible,0);
  assert.deepEqual([...targets],[1,2,3,4]);
  assert.deepEqual([...collected],[3,4]);
});

test('实际九岛逐档与独立集合校验，跨岛已收集与待收集之和恒定',()=>{
  const collected=new Set(routes.styles.filter((_,n)=>n%3===0));
  const targets=new Set(routes.styles.filter((_,n)=>n%4===0));
  for(const energy of [0,1e6,2e6,1e8]){
    const r=routes.compare({energy,collected,targets});
    assert.equal(r.total,r.remaining+r.saved);
    assert.equal(r.saved,collected.size);
    const shared=new Set();
    for(const m of r.ranking){
      const levels=atlas.islands[m.id].levels;
      const expected=new Set(levels.filter(([,v])=>v<=energy).flatMap(([, ,ids])=>Array.from(ids)).filter(i=>targets.has(i)&&!collected.has(i)));
      for(const id of expected)shared.add(id);
      assert.deepEqual(new Set(m.open.map(x=>x.style)),expected);
      const next=levels.find(([,v])=>v>energy);
      if(next){
        const newIds=new Set(Array.from(next[2]).filter(i=>targets.has(i)&&!collected.has(i)&&!expected.has(i)));
        assert.deepEqual(new Set(m.added.map(x=>x.style)),newIds);
        assert.equal(m.next.gap,next[1]-energy);
      }else assert.equal(m.next,null);
    }
    assert.equal(r.reachable,shared.size);
  }
});

test('拒绝无效能量，已全收集时排序稳定且所有缺口为空',()=>{
  for(const energy of [-1,NaN,Infinity,1.01,'',Number.MAX_SAFE_INTEGER+1]){
    assert.throws(()=>small.compare({energy}),RangeError);
  }
  const report=routes.compare({energy:0,collected:new Set(routes.styles)});
  assert.equal(report.remaining,0);
  assert.equal(report.reachable,0);
  assert.equal(report.eligible,0);
  assert.equal(report.ranking.every(m=>!m.missing.length&&!m.added.length),true);
  assert.deepEqual(report.ranking.map(m=>m.id),Object.keys(atlas.islands).sort((a,b)=>+a-+b));
});
