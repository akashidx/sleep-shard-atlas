// Ingredient supply projections. This calculator never edits the roster or the pantry.
(() => {
  'use strict';
  function shortage(needs, stock, reserved={}) {
    const result={};
    for (const [key,n] of Object.entries(needs)) {
      const gap=n-Math.max(0,(stock[key]||0)-(reserved[key]||0));
      if(gap>0)result[key]=gap;
    }
    return result;
  }
  function project(gaps, picks, days) {
    const remaining={}, supplied={};
    let total=0, missing=0;
    for(const [id,n] of Object.entries(gaps)) {
      total+=n;
      supplied[id]=picks.reduce((sum,h)=>sum+(h.qty[id]||0)*days,0);
      remaining[id]=Math.max(0,n-supplied[id]);
      missing+=remaining[id];
    }
    return {remaining,supplied,total,missing};
  }
  // Each addition is scored against only the still-missing quantities. Compare all
  // legal ingredient slots, then collapse to one alternative per helper.
  function choices(pool, remaining, used, days, focus='') {
    const best=new Map();
    for (const h of pool) {
      if(used.has(h.key))continue;
      let fill=0, speed=0;
      for(const id in remaining) {
        if(!remaining[id])continue;
        const rate=h.qty[id]||0;
        fill+=Math.min(remaining[id],rate*days);
        speed+=rate;
      }
      const priority=focus?(h.qty[focus]||0):0;
      if(focus?!priority:!fill)continue;
      const prev=best.get(h.key);
      if(!prev||priority>prev.priority||priority===prev.priority&&(fill>prev.fill||fill===prev.fill&&speed>prev.speed))
        best.set(h.key,{...h,fill,speed,priority});
    }
    return [...best.values()].sort((a,b)=>b.priority-a.priority||b.fill-a.fill||b.speed-a.speed);
  }
  function suggest(pool,gaps,days,initial=[]) {
    const picks=initial.slice();
    while(picks.length<5) {
      const {remaining}=project(gaps,picks,days);
      const best=choices(pool,remaining,new Set(picks.map(h=>h.key)),days)[0];
      if(!best)break;
      picks.push(best);
    }
    return picks;
  }
  function population(gaps, box, level) {
    const engine=window.AtlasEval, dex=window.AtlasDex;
    const pool=[];
    const add=(p,key,nickname,c)=>{
      const v=engine.evaluate(p,c);
      if(!v.valid||!Object.keys(gaps).some(id=>v.ingredients[id]>0))return;
      const pattern=[1,30,60].filter(l=>l<=v.config.level).map((_,i)=>'ABC'[v.config.slots[i]]||'?').join('');
      pool.push({key,id:String(p.id),name:nickname||p.name,species:p.name,pattern,level:v.config.level,qty:v.ingredients});
    };
    if(box) {
      for(const item of box) {
        const p=dex.find(s=>String(s.id)===String(item.id));
        if(p)add(p,item.uid,item.name,{...item.config,hours:24});
      }
    } else for(const p of dex) {
      const config={...engine.ratingDefaults(p),level,hours:24};
      const sizes=[1,30,60].map(l=>l>level?1:p.ingredients[l]?.length||1);
      if(![1,30,60].some(l=>l<=level&&p.ingredients[l]?.some(([id])=>gaps[id])))continue;
      for(let i=0;i<sizes[0];i++)for(let j=0;j<sizes[1];j++)for(let k=0;k<sizes[2];k++)
        add(p,p.id,'',{...config,slots:[i,j,k]});
    }
    return pool;
  }
  function open(title, gaps) {
    const dialog=document.getElementById('supply-dialog');
    if(!Object.keys(gaps).length||dialog.open)return;
    const foods=window.KitchenData.foods, art=window.AtlasArt;
    const box=window.getAtlasHelpers?.()||[];
    let days=1, level=60, focus='', picks=[], pool=[], count=6;
    const $=id=>document.getElementById('supply-'+id);
    const node=(tag,cls='',text='')=>{
      const el=document.createElement(tag);
      el.className=cls;
      el.textContent=text;
      return el;
    };
    const decimal=n=>n>0&&n<.05?'<0.1':n.toLocaleString('zh-CN',{maximumFractionDigits:1});
    function pic(key,src,alt) {
      const img=node('img',key);img.alt=alt;img.src=src;img.decoding='async';return img;
    }
    function btn(cls,name,fn,label=name) {
      const b=node('button',cls,name);
      b.type='button';b.setAttribute('aria-label',label);b.onclick=fn;
      return b;
    }
    function reset() {
      focus='';count=6;
      pool=population(gaps,$('source').value==='box'?box:null,level);
      picks=suggest(pool,gaps,days);
      update();
    }
    function changeMax() {
      const usingBox=$('source').value==='box';
      $('level').hidden=usingBox;
      $('rule').textContent=(usingBox?'按盒中各自等级和已保存的配置，统一折算一天。':'图鉴采用满活力、中性性格、无副技能、无队友金帮，每 3 小时收取，睡眠 8.5 小时。每种只选一只，择优搭配已解锁食材。')
        +' A、B、C 表示各等级的食材选项顺序。只统计直接采集，不计技能送食材和队友互动。试排时每次选择能补最多剩余缺口的伙伴，最多 5 只。结果是期望值，实际产量会波动。';
      reset();
    }
    function update(moveFocus=false) {
      const {remaining,supplied,missing,total}=project(gaps,picks,days);
      const used=new Set(picks.map(h=>h.key));
      $('summary').textContent=days+' 天后预计'+(missing>0?'还缺 '+decimal(missing)+' 个':'可补齐');
      $('bar').max=total;$('bar').value=total-missing;
      $('amount').textContent='原缺 '+decimal(total)+' 个';
      const list=$('gaps');
      list.replaceChildren();
      for(const [key,n] of Object.entries(gaps)) {
        const row=node('div','su-gap');
        const food=node('span','su-food',foods[key]);
        food.prepend(pic('su-ico',art.food[key],''));
        const lack=node('strong',remaining[key]>0?'':'su-ok',remaining[key]>0?decimal(remaining[key]):'已齐');
        row.append(food,node('span','',decimal(n)),node('span','',decimal(supplied[key])),lack);
        list.append(row);
      }
      $('size').textContent=picks.length+' / 5';
      $('clear').disabled=!picks.length;
      const sel=$('chosen');sel.replaceChildren();
      for(const h of picks) {
        const name=h.name===h.species?h.name:h.species+' · '+h.name;
        const row=node('div','su-picked');
        const remove=btn('su-remove','−',()=>{
          picks=picks.filter(m=>m.key!==h.key);focus='';count=6;update(true);
        },'移除'+name+'，Lv.'+h.level+'，食材 '+h.pattern);
        remove.title='移除'+name+' · Lv.'+h.level+' '+h.pattern;
        const info=node('div','su-body');
        info.append(node('strong','',name),node('small','','Lv.'+h.level+' '+h.pattern));
        const qty=node('div','su-qty');
        for(const [key,n] of Object.entries(h.qty))if(gaps[key]&&n>0) {
          const v=node('span','',decimal(n));
          v.prepend(pic('su-ico',art.food[key],foods[key]));
          v.title=foods[key]+' '+decimal(n)+' 个/天';
          qty.append(v);
        }
        row.append(pic('su-face',art.pokemon[h.id],''),info,qty,remove);
        sel.append(row);
      }
      $('nothing').hidden=!!picks.length;
      if(picks.length===5||!missing)focus='';
      const results=choices(pool,remaining,used,days,focus);
      const area=$('candidates');
      $('target').value=focus;
      $('target').disabled=picks.length===5||!missing;
      const full=picks.length>=5;
      const note=full&&missing?'选择已满。点击上方头像移除一只，再试其他组合。':
        !missing?'已覆盖本次食材缺口。试排不会更改队伍或背包。':
        results.length?'':$('source').value==='box'?'盒中暂无可补该缺口的伙伴，可以切换到图鉴。':'没有其他可补该缺口的伙伴，试试调整等级或天数。';
      $('status').textContent=note;
      $('status').hidden=!note;
      area.replaceChildren();
      if(!note)for(const h of results.slice(0,count)) {
        const chosen=btn('su-candidate','',()=>{
          if(picks.length>=5||picks.some(v=>v.key===h.key))return;
          picks.push(h);focus='';count=6;update(true);
        },'选择'+h.name+'，Lv.'+h.level+'，食材 '+h.pattern+'，预计补足 '+decimal(h.fill)+' 个');
        const body=node('span','su-body');
        body.append(node('strong','',h.name),node('small','',(h.species!==h.name?h.species+' · ':'')+'Lv.'+h.level+' '+h.pattern));
        const qty=node('span','su-qty');
        for(const [key,n] of Object.entries(h.qty)) {
          if(!(n>0))continue;
          const v=node('span',gaps[key]?'':'su-muted',decimal(n));
          v.prepend(pic('su-ico',art.food[key],foods[key]));
          v.title=foods[key]+' '+decimal(n)+' 个/天';
          qty.append(v);
        }
        body.append(qty);
        chosen.append(pic('su-face',art.pokemon[h.id],''),body,node('b','','＋'));
        area.append(chosen);
      }
      $('more').hidden=!!note||count>=results.length;
      if(moveFocus) {
        $('selected').focus({preventScroll:true});
        $('selected').scrollIntoView({block:'nearest',behavior:'instant'});
      }
    }
    $('title').textContent=title;
    $('source').options[0].disabled=!box.length;
    $('source').options[0].textContent='我的盒子（'+box.length+'）';
    $('source').value=box.length?'box':'dex';
    $('target').replaceChildren(new Option('按剩余缺口',''));
    for(const key of Object.keys(gaps))$('target').add(new Option(foods[key],key));
    $('level').value='60';$('days').value='1';
    $('source').onchange=changeMax;
    $('level').onchange=()=>{level=+$('level').value;reset()};
    $('days').onchange=()=>{days=+$('days').value;focus='';update()};
    $('target').onchange=()=>{focus=$('target').value;count=6;update()};
    $('clear').onclick=()=>{picks=[];focus='';update()};
    $('auto').onclick=()=>{picks=suggest(pool,gaps,days);focus='';update()};
    $('more').onclick=()=>{const old=count;count+=8;update();$('candidates').children[old]?.focus({preventScroll:true})};
    $('close').onclick=()=>dialog.close();
    dialog.querySelector('details').open=false;
    changeMax();
    dialog.showModal();
    dialog.scrollTop=0;
  }
  window.AtlasRestock={shortage,project,choices,suggest,population,open};
})();
