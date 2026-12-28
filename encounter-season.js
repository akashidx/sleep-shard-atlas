(() => {
  'use strict';
  // New Year 2027, official slight increases by area. No numeric rate was published.
  // https://www.pokemonsleep.net/zh/news/343732313738363533353737333437303737/
  const maps = ['','萌绿之岛','天青沙滩','灰褐洞窟','白花雪原','宝蓝湖畔','黄金旧发电厂','琥褐溪谷'];
  const turtwig = [387,388,389], chimchar = [390,391,392], piplup = [393,394,395];
  const hisui = [7045,7046], tinkatink = [957,958,959];
  const lists = {
    1: {
      1:[27,28,213,...turtwig,...chimchar,...piplup,696,697,714,715,742,743,780],
      2:[213,...piplup,742,743],
      3:[27,28,213,...turtwig,...chimchar,696,697,714,715],
      4:[...piplup],
      5:[...turtwig,780],
      6:[],
      7:[27,28,...chimchar,696,697,714,715,780],
      10002:[213,...piplup,742,743,780]
    },
    2: {
      1:[...hisui,200,...turtwig,...chimchar,...piplup,429,546,547,590,591,701,...tinkatink],
      2:[...piplup,546,547,701,...tinkatink],
      3:[...hisui,...turtwig,...chimchar],
      4:[...hisui,200,...piplup,429],
      5:[...turtwig,590,591,701],
      6:[200,429,...tinkatink],
      7:[...chimchar,546,547,590,591],
      10002:[...hisui,...piplup,546,547,590,591,701,...tinkatink]
    }
  };
  function list(week,area) {
    // Greengrass (both modes) contains the complete union each week.
    const name = String(area ?? '').replace(/\s/g,'');
    const key = !name || name==='萌绿之岛EX' || name==='10001' ? 1 :
      name==='天青沙滩EX' ? 10002 : Number(name) || maps.indexOf(name);
    return lists[Number(week)]?.[key] || [];
  }
  const ids = (week,area) => list(week,area).map(String);
  const boosted = (week,id,area) => list(week,area).includes(Number(id));
  const moonText = '1/7–1/9 新月日 · 所有营地和睡眠类型都有机会在每天首次睡眠研究时额外遇到达克莱伊。';
  const available = day => day >= '2026-12-16' && day <= '2027-01-10';
  function notice(id,week) {
    if (!boosted(week,id)) return '';
    const names = [...maps.slice(1),'萌绿之岛 EX','天青沙滩 EX'].filter(area=>boosted(week,id,area));
    const label = week===1 ? '12/28–1/3 小幅提升' : '1/4–1/10 小幅提升';
    return '<p class="enc-season-target"><b>'+label+'</b>'+
      names.map(area=>'<span>'+area+'</span>').join('')+'</p>';
  }
  function mount(id,before,controls,onChange) {
    if (!before || !window.AtlasSeason?.at) return;
    const panel = document.createElement('div');
    panel.id = id;
    panel.className = 'enc-season';
    panel.innerHTML = '<div class="enc-season-line"><strong>新年 2027</strong>' +
      '<div class="enc-season-tabs" role="group" aria-label="按新年活动周筛选">' +
      '<button type="button" data-season-week="0">不限活动</button>' +
      '<button type="button" data-season-week="1"><span>第 1 周</span><small>12/28–1/3</small></button>' +
      '<button type="button" data-season-week="2"><span>第 2 周</span><small>1/4–1/10</small></button></div></div>' +
      '<p class="enc-season-help" hidden></p><p class="enc-season-moon" hidden></p>';
    const tabs = panel.querySelectorAll('button'), help = panel.querySelector('.enc-season-help');
    const moon = panel.querySelector('.enc-season-moon');
    let selected = 0;
    help.textContent = controls==='dex-grid'
      ? '仅显示相遇概率小幅提升的宝可梦。选择岛屿可查看该岛名单。'
      : '仅筛选相遇概率小幅提升的宝可梦。活动期间可跨睡眠类型相遇，具体倍率未公布，概率仍按平时估算。';
    moon.textContent = moonText;
    function set(week,notify=false) {
      const today = window.AtlasSeason.at();
      panel.hidden = !available(today.day);
      selected = panel.hidden ? 0 : week;
      tabs.forEach((btn,i) => {
        btn.setAttribute('aria-pressed',String(i===selected));
        if (i && i===today.week) btn.setAttribute('aria-current','date');
        else btn.removeAttribute('aria-current');
      });
      help.hidden = !selected;
      moon.hidden = !(selected===2 || (!selected && today.newMoon));
      if (notify) onChange();
    }
    tabs.forEach((btn,i) => {
      btn.setAttribute('aria-controls',controls);
      btn.addEventListener('click',()=>set(i,true));
    });
    set(0);
    before.before(panel);
    document.addEventListener('atlas:camp-day',()=>set(selected,!!selected));
    return {set,get week(){return selected;},matches:(id,area)=>!selected || boosted(selected,id,area)};
  }
  window.AtlasSeasonEncounter = {ids,boosted,mount,available,moonText,notice};
})();
