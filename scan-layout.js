// Game detail screens have two moving section dividers and a fixed SP badge.
// Locate them independently: the text in the main skill can occupy several lines.
(() => {
  'use strict';
  function bands(height, matches, min, max) {
    const out=[];
    for(let y=0;y<height;){
      if(!matches(y)){y++;continue;}
      const start=y++;
      while(y<height&&matches(y))y++;
      if(y-start>=min&&y-start<=max)out.push(start);
    }
    return out;
  }
  function locate({width:w,height:h,data}){
    if(w<270||h<w*1.15||h>w*3.8||data.length!==w*h*4)return null;
    const scale=w/1280;
    const green=i=>data[i]<105&&data[i+1]>140&&data[i+1]>data[i+2]+42&&data[i+2]>57;
    const coral=i=>data[i]>211&&data[i+1]>63&&data[i+1]<173&&data[i+2]<140;
    const sections=bands(h,y=>{
      let hits=0;
      for(let n=0;n<22;n++)if(green(4*(y*w+Math.round(w*(.09+.039*n)))))hits++;
      return hits>=15;
    },38*scale,110*scale);
    const badges=bands(Math.floor(Math.min(h,.95*w)),y=>{
      const i=y*w;
      return coral((i+Math.round(.014*w))*4)&&coral((i+Math.round(.025*w))*4);
    },145*scale,260*scale);
    for(const main of sections){
      const top=badges.find(y=>main>y+140*scale&&main<y+1680*scale);
      if(top==null)continue;
      const detail=sections.find(y=>y-main>1000*scale&&y-main<1680*scale);
      // The nature may be off screen. Still allow review of the upper half.
      if(detail==null&&main+483*scale>h)continue;
      return {scale,top,main,detail:detail??null};
    }
    return null;
  }
  // In game the shown level includes the already-unlocked subskills. The
  // evaluator takes the base level and applies those bonuses itself.
  function skillBase(level,shown,skills,cap){
    const extra=skills.reduce((n,k,i)=>n+(level>=AtlasEval.levels[i]?(k==='lvM'?2:k==='lvS'?1:0):0),0);
    const base=Math.max(1,shown-extra);
    return {extra,base,valid:shown===Math.min(cap,base+extra)};
  }
  function config(p,draft,current){
    const c=AtlasEval.ratingDefaults(p);
    for(const key of ['camp','favorite','bonus','energy','sleepHours','checkHours','hb','goldLocks','map',
      'favTypes','exFood','exBerry','exChance','instant','fullBag','hours','skillBoost','judge','pityMode','pityOn','seed']){
      if(current[key]!==undefined)c[key]=current[key];
    }
    const {level,nature,shiny,subskills,slots,skillId,skillLevel}=draft;
    const {base,valid}=skillBase(level,skillLevel,subskills,AtlasEval.skillCap(p,skillId));
    if(!valid)throw Error('主技能等级与已解锁的副技能不一致，请核对。');
    // A caught evolution can have fewer skill levels than one raised from its first stage.
    c.evolutions=Math.min(c.evolutions,base-1);
    return AtlasEval.normalize(p,{...c,level,nature,shiny,subskills,slots,skillId,skillLevel:base});
  }
  window.AtlasScanLayout={locate,skillBase,config};
})();
