(() => {
  'use strict';
  // The archived summaries omit the Harvest Moon bonus for Cleffa, Clefairy
  // and Clefable. Each official announcement covers all three nights.
  const harvest = new Set([
    'n313119959326654465', // https://www.pokemonsleep.net/zh/news/333133313139393539333236363534343635/
    'n440221704728346637'  // https://www.pokemonsleep.net/zh/news/343430323231373034373238333436363337/
  ]);
  // Anniversary festivals offer Mini Candy Boost only during week two.
  const miniFrom = new Map([
    ['old25', '2024-07-22'],
    ['n286584535137648641', '2025-07-21'],
    ['n418862259897368580', '2026-07-20']
  ]);
  // Read bonus descriptions only. Encounter-rate disclaimers, gifts, EX areas,
  // packs and ordinary Candy Boost do not confer these event bonuses.
  const shiny = /(?:有[机機][会會]|可(?:能)?|[还還]能|容易)(?:遇[见見到]|以)(?:特定的?)?(?:[异異]色|[闪閃]光)|(?:[闪閃]光|[异異]色)(?:出[现現]|相遇)?(?:率|概率|機率)(?:提升|提高|加成)/;
  const mini = /^(?:迷你糖果增[强強]|Mini Candy Boost)|(?:[开開]放|可(?:以)?使用|[启啟]用)(?:期[间間]限定的?)?[「“]?迷你糖果增[强強]/i;
  const excluded = /(?:其他|不同)活[动動]|最高效果|效果最大|不[会會]|不可|未[开開]放|[无無]法/;
  const cache = new WeakMap();
  function fromDetails(event){
    if(cache.has(event))return cache.get(event);
    const lines = (event.details || []).flatMap(group=>[group.title,...(group.items || [])])
      .filter(line=>line && !excluded.test(line));
    const flags = {
      shiny:harvest.has(event.id) || lines.some(s=>shiny.test(s)),
      mini:lines.some(s=>mini.test(s))
    };
    cache.set(event,flags);
    return flags;
  }

  // An omitted day describes the whole event. A day is a local YYYY-MM-DD
  // game date (the period beginning at 04:00), as used by the calendar grid.
  window.AtlasEventBonuses = (event, day) => {
    if(event?.kind!=='event')return {shiny:false,mini:false};
    const given=event.bonuses || fromDetails(event);
    if(day){
      const begin=event.begin || event.start?.slice(0,10);
      const end=event.end?.slice(0,10);
      if(day<begin || day>end || (day===end && day!==begin && event.end?.endsWith(' 03:59'))){
        return {shiny:false,mini:false};
      }
    }
    const start=given.miniStart || miniFrom.get(event.id);
    return {shiny:given.shiny===true,mini:given.mini===true && (!day || !start || day>=start)};
  };
})();
