'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const window={};
for(const f of ['calendar-data.js','calendar-bonuses.js']){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),{window});
}
const rows=Array.from(window.SleepCalendarData.rows);
const bonus=window.AtlasEventBonuses;
const byId=id=>rows.find(r=>r.id===id);
const marked=flag=>rows.filter(r=>r.start<'2026-12-29' && bonus(r)[flag]).map(r=>r.start.slice(0,10)).sort();

test('开服至新年 2027 公告，闪光标记覆盖全部新月日以及三个中秋好眠日',()=>{
  assert.deepEqual(marked('shiny'),[
    '2023-11-20','2023-12-18',
    '2024-02-12','2024-04-22','2024-06-17','2024-09-17','2024-11-18','2024-12-23',
    '2025-02-10','2025-05-26','2025-06-23','2025-06-24','2025-07-24','2025-08-22',
    '2025-09-21','2025-10-06','2025-10-20','2025-11-19','2025-12-19','2025-12-22',
    '2026-01-18','2026-02-09','2026-02-16','2026-03-18','2026-04-16','2026-05-16',
    '2026-06-14','2026-07-13','2026-08-10','2026-08-12','2026-09-10','2026-09-26',
    '2026-10-10','2026-11-08','2026-12-08','2026-12-21'
  ]);
  assert.equal(bonus(byId('n313119959326654465')).shiny,true);
  assert.equal(bonus(byId('n440221704728346637')).shiny,true);
});

test('只标迷你糖果增强，普通糖果增强、糖果倍增和迷你龙均不计入',()=>{
  assert.deepEqual(marked('mini'),[
    '2024-03-11','2024-05-06','2024-07-15','2024-08-19',
    '2025-01-20','2025-03-17','2025-04-21','2025-06-09','2025-07-14','2025-08-11',
    '2025-08-25','2025-09-29','2025-10-06','2025-12-01',
    '2026-01-19','2026-03-16','2026-03-23','2026-05-11','2026-05-25','2026-07-13',
    '2026-08-31','2026-10-05','2026-11-09','2026-11-23','2026-12-07'
  ]);
  assert.equal(bonus(byId('n474663079292960771')).mini,false);
});

test('周年庆整场可搜到，活动日仅第二周标记，截止日 03:59 归前一天',()=>{
  for(const [id,lastFirst,firstSecond] of [
    ['old25','2024-07-21','2024-07-22'],
    ['n286584535137648641','2025-07-20','2025-07-21'],
    ['n418862259897368580','2026-07-19','2026-07-20']
  ]){
    const r=byId(id);
    assert.equal(bonus(r).mini,true);
    assert.equal(bonus(r,lastFirst).mini,false);
    assert.equal(bonus(r,firstSecond).mini,true);
    assert.equal(bonus(r,r.end.slice(0,10)).mini,false);
  }
});

test('支持双标记、繁体摘要和明确预测，礼包及非活动信息不带标记',()=>{
  const event={kind:'event',details:[{title:'迷你糖果增強',items:['幸運的話，還能遇見特定的異色寶可夢。']}]};
  assert.deepEqual({...bonus(event)},{shiny:true,mini:true});
  assert.deepEqual({...bonus({...event,bonuses:{mini:true,miniStart:'2027-07-19'}},'2027-07-18')},{shiny:false,mini:false});
  const disclaimer={kind:'event',details:[{title:'注意事项',items:['若同时有其他活动提供容易遇见异色宝可梦的奖励，仅最高效果生效。']}]};
  assert.equal(bonus(disclaimer).shiny,false);
  for(const kind of ['gift','debut','extra','pack']){
    assert.deepEqual({...bonus({...event,kind})},{shiny:false,mini:false});
  }
});
