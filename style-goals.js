// Local, rank-only sleep-style coverage. A pose has one stable identity across
// islands. Equal star ratings on different poses (notably Ditto) stay distinct.
(() => {
  'use strict';
  function create(data) {
    const keys=data.styles.map(([id,pose,grade])=>id+':'+grade+':'+pose);
    const indices=new Map(keys.map((k,i)=>[k,i]));
    const present=new Set();
    const areas=Object.entries(data.islands).map(([id,area])=>{
      const rows=[],seen=new Set();
      for(const [rank,[title,threshold,list]] of area.levels.entries()){
        for(const index of list){
          const style=indices.get(keys[index]);
          if(style==null||seen.has(style))continue;
          const [species,pose,grade]=data.styles[style];
          rows.push({style,id:species,grade,pose,sleepType:data.pokemon[species][1],rank,title,threshold});
          present.add(style);seen.add(style);
        }
      }
      return {id,name:area.name,levels:area.levels,rows};
    });
    const styles=[...present].sort((a,b)=>a-b);
    function compare({energy,sleep='',stars='',collected=new Set(),targets=null}){
      if(!Number.isSafeInteger(energy)||energy<0)throw RangeError('Invalid strength');
      const eligible=new Set(),now=new Set();
      let saved=0;
      for(const style of styles){
        if(collected.has(style)){saved++;continue}
        if(targets&&!targets.has(style))continue;
        const [species,,grade]=data.styles[style];
        if(sleep&&data.pokemon[species][1]!==sleep||stars&&grade!==+stars)continue;
        eligible.add(style);
      }
      const ranking=areas.map(area=>{
        const rank=area.levels.findLastIndex(([,threshold])=>threshold<=energy);
        const next=area.levels[rank+1];
        const missing=area.rows.filter(r=>eligible.has(r.style));
        const open=missing.filter(r=>r.threshold<=energy);
        const added=missing.filter(r=>r.rank===rank+1);
        const nearest=missing.find(r=>r.threshold>energy);
        for(const r of open)now.add(r.style);
        return {id:area.id,name:area.name,rank,missing,open,added,nearest,
          next:next?{title:next[0],threshold:next[1],gap:next[1]-energy}:null};
      });
      ranking.sort((a,b)=>b.open.length-a.open.length||b.added.length-a.added.length||
        (a.nearest?.threshold??Infinity)-(b.nearest?.threshold??Infinity)||Number(a.id)-Number(b.id));
      return {total:styles.length,saved,remaining:styles.length-saved,eligible:eligible.size,reachable:now.size,ranking};
    }
    return {keys,indices,areas,styles,compare};
  }
  const api={create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else window.AtlasStyleGoals=api;
})();
