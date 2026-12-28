'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
global.window={};
for (const name of ['encounter-season','calendar-data','dex-data','encounter-index']) require(path.join(root,name+'.js'));
const {AtlasSeasonEncounter:event,AtlasDex:dex,ENCOUNTER_CATALOG:catalog,SleepCalendarData:calendar}=window;
const islands = {1:'萌绿之岛',2:'天青沙滩',3:'灰褐洞窟',4:'白花雪原',5:'宝蓝湖畔',6:'黄金旧发电厂',7:'琥褐溪谷',10001:'萌绿之岛 EX',10002:'天青沙滩 EX'};

test('新年相遇 · 两周九座营地与官方活动日历逐项一致，全部能查到图鉴和概率曲线',()=>{
  const details=calendar.rows.find(r=>r.id==='n472178653577347077').details
    .filter(d=>d.title.includes('各营地相遇概率小幅提升'));
  assert.equal(details.length,2);
  for (const [index,week] of details.entries()) {
    const number=index+1, byName=new Map();
    for (const line of week.items) {
      const [locations,names]=line.split(' · ');
      for (const area of locations.split('、')) byName.set(area,names==='本周无概率提升对象'?[]:names.split('、'));
    }
    assert.equal(byName.size,9);
    assert.equal(event.ids(number).length,index===0?19:21);
    const union=new Set();
    for (const [id,area] of Object.entries(islands)) {
      const ids=event.ids(number,area);
      assert.deepEqual(ids,event.ids(number,Number(id)));
      assert.deepEqual(ids,event.ids(number,area.replace(' ','')));
      assert.deepEqual(ids.map(pid=>dex.find(p=>p.id===pid)?.name),byName.get(area.replace(' ','')),area);
      for (const pid of ids) {
        union.add(pid);
        assert.ok(dex.find(p=>p.id===pid).maps.includes(Number(id)));
        assert.ok(catalog.find(p=>String(p.id)===pid).series.some(s=>s.island===area));
        assert.ok(event.boosted(number,pid,area));
      }
    }
    assert.deepEqual([...union],event.ids(number));
  }
});

test('新年相遇 · 洗翠形态、天青 EX 差异、空名单与新月日特殊出现',()=>{
  assert.deepEqual(event.ids(1,6),[]);
  assert.equal(event.boosted(2,7045,10002),true);
  assert.equal(event.boosted(2,7045,2),false);
  assert.equal(event.boosted(2,58),false);
  assert.equal(event.boosted(1,780,'天青沙滩 EX'),true);
  assert.equal(event.boosted(1,780,'天青沙滩'),false);
  assert.equal(event.boosted(2,491),false);
  assert.match(event.moonText,/1\/7–1\/9.*每天首次.*达克莱伊/);
  assert.equal(event.notice(491,2),'');
  assert.match(event.notice(7046,2),/1\/4–1\/10.*天青沙滩 EX/);
  assert.equal(event.available('2027-01-10'),true);
  assert.equal(event.available('2027-01-11'),false);
  assert.deepEqual(event.ids(0),[]);
  assert.deepEqual(event.ids(2,'未开放岛屿'),[]);
});
