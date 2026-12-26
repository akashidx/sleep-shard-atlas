'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {nearbySchedule,watchIds} = require('../calendar.js');

const event = Object.freeze({
  id:'timed-1', title:'活动', kind:'event', zone:'当地时间',
  links:[{url:'https://www.pokemonsleep.net/zh/news/123/'}],
  start:'2026-12-28 04:00', end:'2027-01-11 03:59'
});
const pack = Object.freeze({
  ...event,id:'pack',kind:'pack',zone:'北京时间',
  start:'2026-12-22 12:00',end:'2026-12-27 11:59'
});
const stamp = value=>Date.parse(value);

test('近期清单只使用具有官方完整时段的活动与礼包，不向预计记录赋予精确期限',()=>{
  const list = [event,pack,
    {...event,forecast:'预计'}, {...pack,start:'2026-12-22'},
    {...event,links:[]}, {...event,zone:'JST'}, {...event,kind:'debut'},
    {...event,start:'2026-02-30 02:00'}];
  const actual=nearbySchedule(list,stamp('2026-12-26T02:00:00Z'));
  assert.deepEqual(actual.map(x=>x.r.id),['pack','timed-1']);
  assert.deepEqual(actual.map(x=>x.opening),[false,true]);
  assert.equal(actual[0].at,stamp('2026-12-27T04:00:00Z'));
  assert.equal(actual[1].at,new Date(2026,11,28,4).getTime());
  assert.equal(list[0],event);
});

test('包含截止分钟最后一秒，切换到下一分钟时移除；同刻开售排在到期后',()=>{
  const next={...pack,id:'next',start:'2026-12-27 12:00',end:'2027-01-03 11:59'};
  const at=stamp('2026-12-27T04:00:00Z');
  const before=nearbySchedule([next,pack],at-1);
  assert.deepEqual(before.map(x=>[x.r.id,x.opening]),[['pack',false],['next',true]]);
  const after=nearbySchedule([next,pack],at);
  assert.deepEqual(after.map(x=>[x.r.id,x.opening]),[['next',false]]);
  assert.equal(after[0].at-at,7*86400000);
  assert.equal(nearbySchedule([next],at-7*86400000-1).length,0);
  assert.equal(nearbySchedule([next],at-7*86400000).length,1);
});

test('跨年与凌晨四点游戏日边界均按设备当地时间，单条日程只出现一次',()=>{
  const short={...event, start:'2026-12-30 04:00', end:'2027-01-01 03:59'};
  const opening = new Date(2026,11,30,4).getTime();
  const closing = new Date(2027,0,1,4).getTime();
  const before=nearbySchedule([short],opening-1);
  assert.deepEqual(before,[{r:short,opening:true,at:opening}]);
  for(const t of [opening,closing-1])assert.deepEqual(nearbySchedule([short],t),[{r:short,opening:false,at:closing}]);
  assert.deepEqual(nearbySchedule([short],closing),[]);
});

test('关注记录只取有效 ID，合并别名、保留新版记录，不覆盖损坏的存档',()=>{
  const lookup=new Map([['alias',event],[event.id,event]]);
  assert.deepEqual([...watchIds(null,lookup)],[]);
  assert.deepEqual([...watchIds('["alias","timed-1","future-22"]',lookup)],['timed-1','future-22']);
  for(const invalid of ['not json','{}','null','["hello world"]','["<b>"]','[2]','[null]']){
    assert.throws(()=>watchIds(invalid,lookup));
  }
});
