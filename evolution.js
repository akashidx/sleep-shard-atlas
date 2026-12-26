/* Evolution requirements, keyed by the destination form used in AtlasDex.
   Level and Candy references: https://pokemongo-raku.com/post93513
   Sleep, day/night and special cases: https://wikiwiki.jp/poke_sleep/育成/進化
   https://wikiwiki.jp/poke_sleep/ニューラ  https://wikiwiki.jp/poke_sleep/ユキハミ
   https://wikiwiki.jp/poke_sleep/ピンプク  https://wikiwiki.jp/poke_sleep/エレズン/エレズンの進化
   No game state, player inventory or time of day is assumed. */
(function(root){
  'use strict';
  const rules=new Map();
  function add(candy,level,targets,extra={}){
    for(const target of targets){
      const id=String(target);
      if(rules.has(id))throw Error('Duplicate evolution '+id);
      rules.set(id,{id,candy,level,items:[],...extra});
    }
  }
  add(20,11,[202]);
  add(20,12,[185]);
  add(20,0,[25,35,39,176],{hours:50});
  for(const [level,ids] of [
    [5,[11]],[11,[156,180,391,404]],[12,[2,5,8,153,253,256,259,394,122,907,910,913]],
    [14,[159,288,388,922]],[15,[20,195,980,281,737]],[16,[70]],[17,[24,28]],[18,[229,958]],
    [19,[75,93,178,743]],[20,[51,317,760]],[21,[53,57,105,426]],[23,[82,85,148,247,372]],
    [24,[305,364]],[25,[55]],[26,[329,334,558]],[28,[80,354,454]],[29,[591]],
    [30,[460]],[36,[715]],[41,[628]]
  ])add(40,level,ids);
  for(const [level,ids] of [
    [8,[12]],[23,[160,181,282,405]],[24,[3,154,389]],
    [27,[6,9,157,254,257,260,289,392,395,908,911,914]],[29,[959]],[32,[306]],[33,[365]],[34,[330]]
  ])add(80,level,ids);
  add(100,38,[373]);
  add(100,41,[149,248]);
  add(80,0,[242,700,923],{hours:150});
  add(80,0,[196,448],{hours:150,when:'day'});
  add(80,0,[197,873],{hours:150,when:'night'});
  add(80,29,[697],{when:'day'});
  for(const [item,ids] of [
    ['雷之石',[26,135,462,738]],['月之石',[36,40,518]],['火之石',[38,59,7046,136]],
    ['冰之石',[7007,471,975]],['水之石',[134]],['叶之石',[71,470]],['日之石',[547]],
    ['光之石',[468]],['暗之石',[430,429]],['联系绳',[76,94,711,'711-2','711-3','711-4']]
  ])add(80,0,ids,{items:[item]});
  add(80,0,[199],{items:['王者之证','联系绳']});
  add(80,0,[208],{items:['金属膜','联系绳']});
  add(80,0,[113],{items:['浑圆之石'],when:'day'});
  add(80,0,[461],{items:['锐利之爪'],when:'night'});
  add(80,0,[475],{items:['觉醒之石'],male:true});
  add(80,23,[849],{natures:['固执','顽皮','勇敢','淘气','乐天','马虎','自大','急躁','爽朗','天真','勤奋','坦率','浮躁']});
  add(80,23,[8001],{natures:['怕寂寞','大胆','悠闲','内敛','慢吞吞','冷静','温和','温顺','慎重','胆小','害羞','认真']});
  const source='https://pokemongo-raku.com/post93513';
  const wiki='https://wikiwiki.jp/poke_sleep/';
  function reference(step){
    return step.natures?wiki+'エレズン/エレズンの進化':step.id==='461'?wiki+'ニューラ':step.id==='873'?wiki+'ユキハミ':
      step.id==='113'?wiki+'ピンプク':step.hours?wiki+'育成/進化':source;
  }
  function path(from,id,dex){
    const steps=[],seen=new Set();
    let current=String(id);
    while(current!==String(from)){
      const mon=dex.get(current),step=rules.get(current);
      if(!step||!mon?.previous||seen.has(current))return null;
      seen.add(current);steps.unshift(step);
      current=String(mon.previous);
    }
    if(!steps.length)return null;
    return {id:String(id),steps,level:Math.max(...steps.map(s=>s.level)),
      candy:steps.reduce((sum,s)=>sum+s.candy,0),items:steps.flatMap(s=>s.items)};
  }
  function targets(p,dex){
    const ids=new Set(p.next);
    for(const id of ids)for(const next of dex.get(id)?.next||[])ids.add(next);
    return [...ids].map(id=>path(p.id,id,dex)).filter(Boolean);
  }
  function requirements(s,t=v=>v){
    const parts=[t('糖果')+' ×'+s.candy];
    if(s.level)parts.push('Lv.'+s.level);
    parts.push(...s.items.map(k=>t(k)));
    if(s.hours)parts.push(t('共同睡眠')+' '+s.hours+' h');
    if(s.when)parts.push(s.when==='day'?'06:00–17:59':'18:00–05:59');
    if(s.male)parts.push(t('仅限雄性'));
    if(s.natures)parts.push(t('所需性格')+' · '+s.natures.map(k=>t(k)).join(' / '));
    return parts;
  }
  const api={path,targets,requirements,reference,source};
  if(root)root.AtlasEvolution=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:null);
