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
  // Use the slowest ingredient, not a total that could mask an unmet ingredient.
  function coverageTime(gaps,picks) {
    const daily=project(gaps,picks,1).supplied;
    let longest=0, bottleneck=null;
    const uncovered=[];
    for (const [id,n] of Object.entries(gaps)) {
      if (!(n>0)) continue;
      if (!(daily[id]>0)) { uncovered.push(id);continue; }
      const duration=n/daily[id];
      if (duration>longest) {longest=duration;bottleneck=id;}
    }
    return uncovered.length ? {days:null,bottleneck:null,uncovered} :
      {days:Math.ceil(longest),bottleneck,uncovered};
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
    if(!window.getAtlasHelpers&&window.AtlasBoot)return AtlasBoot.run('tools',()=>open(title,gaps));
    const dialog=document.getElementById('supply-dialog');
    if(!Object.keys(gaps).length||dialog.open)return;
    const foods=window.KitchenData.foods, art=window.AtlasArt;
    let box=window.getAtlasHelpers?.()||[];
    let days=1, level=60, focus='', picks=[], pool=[], count=6;
    const $=id=>document.getElementById('supply-'+id);
    const node=(tag,cls='',text='')=>{
      const el=document.createElement(tag);
      el.className=cls;
      el.textContent=text;
      return el;
    };
    const decimal=n=>n>0&&n<.05?'<0.1':n.toLocaleString('zh-CN',{maximumFractionDigits:1});
    const timing=$('timing') || node('div','su-timing');
    timing.id='supply-timing';
    $('gaps').after(timing);
    function helperName(h,control,index) {
      const name=node('strong','',h.species);
      if (h.name!==h.species) {
        const nickname=node('span','',h.name);
        nickname.setAttribute('translate','no');
        nickname.id='supply-nickname-'+index;
        control.setAttribute('aria-describedby',nickname.id);
        name.append(' · ',nickname);
      }
      return name;
    }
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
      $('summary').textContent=days+' 天 · '+(missing>0?'预计还缺 '+decimal(missing)+' 个':'预计可补齐');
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
      timing.hidden=!picks.length;
      if (picks.length) {
        const eta=coverageTime(gaps,picks);
        if (eta.uncovered.length) {
          timing.replaceChildren(node('strong','','目前没人采集'),node('span','',eta.uncovered.map(k=>foods[k]).join('、')));
        } else {
          timing.replaceChildren(node('strong','','按日均量预计补齐'),node('b','',decimal(eta.days)+' 天'),
            node('span','','最晚备齐'),node('span','',foods[eta.bottleneck]));
        }
      }
      $('size').textContent=picks.length+' / 5';
      $('clear').disabled=!picks.length;
      const sel=$('chosen');sel.replaceChildren();
      for(const h of picks) {
        const row=node('div','su-picked');
        const remove=btn('su-remove','−',()=>{
          picks=picks.filter(m=>m.key!==h.key);focus='';count=6;update(true);
        },'移除'+h.species+'，Lv.'+h.level+'，食材 '+h.pattern);
        remove.title='移除'+h.species+' · Lv.'+h.level+' '+h.pattern;
        const info=node('div','su-body');
        info.append(helperName(h,remove,'chosen-'+sel.childElementCount),node('small','','Lv.'+h.level+' '+h.pattern));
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
      if(picks.length===5||!missing||!remaining[focus])focus='';
      const results=choices(pool,remaining,used,days,focus);
      const area=$('candidates');
      $('target').value=focus;
      for (const option of $('target').options) if (option.value) option.disabled=!remaining[option.value];
      $('target').disabled=picks.length===5||!missing;
      const full=picks.length>=5;
      const note=full&&missing?'已选满五只。点减号移除一只，再试其他组合。':
        !missing?'已覆盖本次食材缺口。试排不会更改队伍或背包。':
        results.length?'':$('source').value==='box'?'盒中暂无可补该缺口的伙伴，可以切换到图鉴。':'没有其他可补该缺口的伙伴，试试调整等级或天数。';
      $('status').textContent=note;
      $('status').hidden=!note;
      area.replaceChildren();
      if(!note)for(const h of results.slice(0,count)) {
        const chosen=btn('su-candidate','',()=>{
          if(picks.length>=5||picks.some(v=>v.key===h.key))return;
          picks.push(h);focus='';count=6;update(true);
        },'选择'+h.species+'，Lv.'+h.level+'，食材 '+h.pattern+'，预计补足 '+decimal(h.fill)+' 个');
        const body=node('span','su-body');
        body.append(helperName(h,chosen,'candidate-'+area.childElementCount),node('small','','Lv.'+h.level+' '+h.pattern));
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
    function syncBox(){
      const notice=window.atlasBoxNotice?.();
      const option=$('source').options[0];
      option.disabled=!box.length;
      option.textContent=!box.length&&notice?notice:'我的盒子（'+box.length+'）';
    }
    function replaceBox(){
      if(!dialog.open)return;
      box=window.getAtlasHelpers?.()||[];
      syncBox();
      if($('source').value==='box'){
        if(!box.length)$('source').value='dex';
        changeMax();
      }
    }
    syncBox();
    $('source').value=box.length?'box':'dex';
    document.addEventListener('atlas:box',replaceBox);
    document.addEventListener('atlas:box-state',syncBox);
    dialog.addEventListener('close',()=>{
      document.removeEventListener('atlas:box',replaceBox);
      document.removeEventListener('atlas:box-state',syncBox);
      if(!dialog.open){
        box=[];picks=[];pool=[];
        $('chosen').replaceChildren();$('candidates').replaceChildren();
      }
    },{once:true});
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
  window.AtlasRestock={shortage,project,coverageTime,choices,suggest,population,open};
})();
