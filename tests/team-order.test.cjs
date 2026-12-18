'use strict';
const path = require('node:path');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const dist = process.env.ATLAS_DIST || path.resolve(__dirname, '..');
global.window = global;
for (const module of ['dex-data','eval-engine','team-engine','kitchen-data','team-meals']) {
  require(path.resolve(dist, module + '.js'));
}
const T = AtlasTeam;
const make = (id, startEnergy = 100) => ({
  id: String(id), startEnergy, inventory: 'infinite',
  config: {level: 70, skillLevel: 7, nature: 'neutral'}
});
const hour = {sleepHours: 23, checkHours: 1, meals: [], bonus: 0};
const close = (actual, expected, message = '') => {
  assert.ok(Number.isFinite(actual) && Number.isFinite(expected) &&
    Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected)),
    message + ' ' + actual + ' ≠ ' + expected);
};
const activityAtOne = m => m.hourly[1].energy;

test('小拉达、六尾同期发动，最低活力按发动前判定', () => {
  for (const gap of [0, 5e-12, 1]) {
    const [self, cheer] = T.analyze([make(19, 100 + gap), make(37)], hour).members;
    // Both lose six activity units in hour one. Six equal ticks cannot break
    // a tie. With a real gap only the lowest target receives the weighted half.
    const selfGain = self.awake.skills * 43, cheerGain = cheer.awake.skills * 44;
    const selfShare = gap === 1 ? .25 : .5;
    close(activityAtOne(self), 94 + gap + selfGain + selfShare * cheerGain);
    close(activityAtOne(cheer), 94 + (1 - selfShare) * cheerGain);
    close(self.awake.healing, selfGain);
    close(cheer.awake.healing, cheerGain);
  }
});

test('两次随机回复取同一目标快照，最低者不会因第一次回复失去权重', () => {
  const [a,b,c] = T.analyze([make(37,99),make(79),make(25)], hour).members;
  const combined = a.awake.healing + b.awake.healing;
  assert.ok(combined > 2);
  close(activityAtOne(a), 93 + combined * 2 / 3);
  close(activityAtOne(b), 94 + combined / 6);
  close(activityAtOne(c), 94 + combined / 6);
});

test('回复与梦魇先求净变化，再统一应用 0 和 150 的界限，保留恶属性免扣', () => {
  const opts = {...hour, camp: true, skillBoost: 1.5};
  const low = T.analyze([491,491,491,491,19].map(id => make(id,2)),opts).members;
  const drain = low.slice(0,4).reduce((s,m)=>s+12*m.awake.skills,0);
  assert.ok(drain > low[4].awake.healing && low[4].awake.healing > 0);
  close(activityAtOne(low[4]),0);
  const [a,b,c,d,e] = T.analyze([19,700,37,491,37].map(id => make(id,150)),opts).members;
  const other = (b.awake.healing+c.awake.healing+e.awake.healing)/5;
  const common = 144 + other - d.awake.skills * 12;
  assert.ok(common < 150 && common+a.awake.healing>150);
  close(activityAtOne(a),150);
  close(activityAtOne(b),common);
  close(activityAtOne(c),common);
  close(activityAtOne(e),common);
  close(activityAtOne(d),Math.min(150,144+other));
});

test('额外发动单独结算，读到首轮活力，仍遵循一人仅一次额外发动', () => {
  const [a,b,c] = T.analyze([19,37,777].map(id=>make(id)),hour).members;
  const primary = m => m.awake.skills - m.awake.bonusSkills;
  const bonus = m => m.awake.bonusSkills;
  for (const m of [a,b,c]) {
    const chance = 1-Math.pow(1-m.skillRate/100,7);
    close(bonus(m), 1-Math.pow(1-chance/3,primary(c)));
    assert.ok(bonus(m)>0 && bonus(m)<=1);
  }
  const everyone = (44*primary(b)+35*primary(c))/3;
  const extra = 44*bonus(b)+35*bonus(c);
  // Rattata lifted itself above the other two helpers in the first batch.
  close(activityAtOne(a),94+everyone+43*a.awake.skills+extra/6);
  close(activityAtOne(b),94+everyone+extra*(1/6+1/4));
  close(activityAtOne(c),94+everyone+extra*(1/6+1/4));
});

test('固定活力、无技能帮手、入睡与醒来边界保持原规则', () => {
  const fixed = T.analyze([19,37,491,777].map(id=>make(id,45)),{dynamicEnergy:false});
  assert.ok(fixed.totals.healing>0);
  for(const m of fixed.members) {
    assert.ok(m.hourly.every(x=>x.energy===45));
    close(m.energyAvg,45);
  }
  const untouched = T.analyze([make(25)],{meals:[]}).members[0];
  assert.ok(untouched.hourly.every((x,i)=>x.energy===Math.max(0,100-i*6)));
  const night = T.analyze([make(19),make(79)],hour);
  for(const m of night.members){
    assert.ok(m.asleep.skills>0);
    close(m.endEnergy,0);
    close(m.skills,m.awake.skills+m.asleep.skills);
    close(m.healing,m.awake.healing+m.asleep.healing);
    close(m.total,m.hourly[24].total);
  }
});

function* permutations(list) {
  if (!list.length) yield [];
  for (let i=0;i<list.length;i++){
    for (const rest of permutations([...list.slice(0,i),...list.slice(i+1)])) yield [list[i], ...rest];
  }
}

test('五人 120 种位置含金帮、性格、复制、额外发动与满包，逐小时明细和 21 餐保持一致', () => {
  const members = [19,37,777,132,491].map((id,i)=>({
    ...make(id), inventory:i===0?'full':i===3?'infinite':'normal',
    config:{...make(id).config, nature:['Quiet','Modest','neutral','Adamant','neutral'][i],
      subskills:i%2?['fruitS','helperBonus','speedM','skillM','invM']:['speedS','ingM','speedM','ingS','invL']}
  }));
  const env = {checkHours:2,sleepHours:8.5,bonus:95,dynamicEnergy:true,camp:true};
  const ref = T.analyze(members,env);
  const cook = TeamMeals.normalize({fill:true});
  const plan = TeamMeals.plan(ref,env,cook);
  let compared=0;
  for (const order of permutations([0,1,2,3,4])) {
    const data=T.analyze(order.map(i=>members[i]),env);
    assert.deepEqual(data.bonuses,ref.bonuses);
    close(data.totals.total,ref.totals.total);
    data.members.forEach((m,i)=>{
      const r=ref.members[order[i]];
      assert.equal(m.id,r.id);
      assert.equal(m.index,i);
      for (const k of ['skills','bonusSkills','healing','total','foodEnergy','berryEnergy','extraHelps','energyAvg','energyMultiplier']) close(m[k],r[k],k);
      m.hourly.forEach((point,j)=>{
        for (const k of ['energy','helps','total','ready','skills']) close(point[k],r.hourly[j][k],k);
      });
    });
    const actual=TeamMeals.plan(data,env,cook);
    close(actual.mean,plan.mean);
    assert.deepEqual(actual.slots.map(s=>s.r?.id),plan.slots.map(s=>s.r?.id));
    compared++;
  }
  assert.equal(compared,120);
});
