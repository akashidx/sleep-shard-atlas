// node --test tests/calendar-file.test.cjs, or node calendar-file.test.cjs <site-directory>
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(process.argv[2] || (fs.existsSync(path.join(__dirname,'dist/calendar.js')) ?
  path.join(__dirname,'dist') : path.join(__dirname,'..')));
const {calendarFile} = require(path.join(root,'calendar.js'));
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(root,'calendar-data.js'),'utf8'),{window});
const {rows} = window.SleepCalendarData;
const byId = new Map(rows.map(r=>[r.id,r]));
const holiday = byId.get('n474663079292960771');
const pack = byId.get('343732313236363433323330343734323432-1');
const url = 'https://example.org/sleep/?pokemon=25&query=keepPrivate#calendar/wrong/packs';
const dt = new Date('2026-12-18T22:45:56.789+08:00');
const exportRow = (r,page=url,stamp=dt)=>calendarFile(r,page,stamp);
const unfold = file=>file.text.replace(/\r\n /g,'');
const uid = file=>unfold(file).match(/\r\nUID:(.+)\r\n/)[1];

test('游戏活动保留当地时间和最后一分钟，跨年时仍取公告结束日',()=>{
  const file = exportRow(holiday);
  const text = unfold(file);
  assert.match(text,/DTSTAMP:20261218T144556Z\r\n/);
  assert.match(text,/DTSTART:20261221T040000\r\nDTEND:20261228T040000\r\n/);
  assert.match(text,/活动时段（当地时间）\\n2026-12-21 04:00 至 2026-12-28 03:59/);
  assert.match(unfold(exportRow(byId.get('n472178653577347077'))),
    /DTSTART:20261228T040000\r\nDTEND:20270111T040000\r\n/);
  const dst = {...holiday,start:'2028-03-10 04:00',end:'2028-03-15 03:59'};
  assert.match(unfold(exportRow(dst)),/DTSTART:20280310T040000\r\nDTEND:20280315T040000\r\n/);
});

test('商店礼包从北京时间换算到 UTC，跨日和闰日准确，相关礼包不共用标识',()=>{
  const file = exportRow(pack);
  assert.match(unfold(file),/DTSTART:20261221T060000Z\r\nDTEND:20261229T040000Z\r\n/);
  assert.match(unfold(file),/售卖时段（北京时间）\\n2026-12-21 14:00 至 2026-12-29 11:59/);
  const leap = {...pack,start:'2028-03-01 00:00',end:'2028-03-02 07:59'};
  assert.match(unfold(exportRow(leap)),/DTSTART:20280229T160000Z\r\nDTEND:20280302T000000Z\r\n/);
  assert.ok(holiday.bundles.includes(pack.id));
  const items = [holiday,...holiday.bundles.map(id=>byId.get(id))];
  assert.equal(new Set(items.map(r=>uid(exportRow(r)))).size,items.length);
  assert.equal(uid(file),uid(exportRow({...pack,title:'标题更新'},'https://site.example/',new Date(0))));
});

test('不导出无准确时段、非官方资料、每月重置和其他类型的记录',()=>{
  for(const r of [null, {}, {kind:'monthly'},byId.get('n371410899283476491'),
      byId.get('n470675905174306817'),byId.get('old1'),byId.get('legacy-2310091300-1')]){
    assert.equal(exportRow(r),null);
  }
  for(const patch of [{kind:'gift'},{kind:'daily'},{kind:'monthly'},{kind:'debut'},
      {start:'2026-12-21'},{end:'2026-12-31'},{end:'2026-12-20 23:59'},
      {start:'2026-02-29 04:00'},{start:'2026-12-20 24:00'},{zone:'未核实'},
      {id:'abc\r\nATTENDEE:other'},{id:'abc/packs'},{title:' '},
      {title:42},{start:['2026-12-21 04:00']},{links:{}},{links:[null]},
      {links:[]},{links:[{url:'https://www.pokemonsleep.net.example.org/zh/news/123/'}]}]){
    assert.equal(exportRow({...holiday,...patch}),null,JSON.stringify(patch));
  }
});

test('中文、表情和标点按 UTF-8 折行，不允许文本创建额外属性',()=>{
  const title = '雪吞虫🌙'.repeat(20)+'\\,;\r\nBEGIN:VALARM\nEND:VEVENT\rATTENDEE:other\u0000';
  const file = exportRow({...pack,title});
  const raw = unfold(file);
  assert.ok(raw.includes('SUMMARY:'+'雪吞虫🌙'.repeat(20)+'\\\\\\,\\;\\nBEGIN:VALARM\\nEND:VEVENT\\nATTENDEE:other '));
  assert.equal((raw.match(/\r\nEND:VEVENT\r\n/g)||[]).length,1);
  assert.doesNotMatch(raw,/\r\n(?:BEGIN:VALARM|ATTENDEE:)|\u0000/);
  assert.doesNotMatch(file.name,/[<>:"/\\|?*\x00-\x1f]/);
  assert.ok(Buffer.byteLength(file.name)<255);
  assert.equal(Buffer.from(file.text,'utf8').toString('utf8'),file.text);
  for(const line of file.text.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75);
  assert.doesNotMatch(exportRow(pack,'file:///private/index.html').text,/private|file:|URL:/);
});

test('全量日历逐项检查是否可下载，文件只含一条透明日程和本站对应链接',()=>{
  const seen = new Set();
  for(const r of rows){
    const file = exportRow(r);
    const valid = ['event','pack'].includes(r.kind) && r.start.length===16 && r.end.length===16 &&
      r.start<r.end && ['当地时间','北京时间'].includes(r.zone) &&
      r.links.some(l=>l.url.startsWith('https://www.pokemonsleep.net/zh/news/'));
    assert.equal(!!file,valid,r.id);
    if(!valid)continue;
    const text = unfold(file);
    assert.ok(file.name.endsWith('.ics'));
    assert.ok(file.text.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
    assert.ok(file.text.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n'));
    assert.doesNotMatch(file.text.replace(/\r\n/g,''),/[\r\n]/);
    for(const line of file.text.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75);
    assert.equal((text.match(/\r\nBEGIN:VEVENT\r\n/g)||[]).length,1);
    assert.ok(text.includes('URL:https://example.org/sleep/#calendar/'+r.id+'\r\n'));
    assert.match(text,/\r\nTRANSP:TRANSPARENT\r\n/);
    assert.doesNotMatch(text,/keepPrivate|pokemon=|wrong|VALARM|RRULE:|ATTENDEE:|ORGANIZER:/);
    assert.ok(!seen.has(uid(file)),r.id);
    seen.add(uid(file));
  }
  assert.ok(seen.size>0);
});
