// Draft state belongs only to the modal. No box or editor writes until Confirm.
window.AtlasScanReview=function(session){
  'use strict';
  const {dialog,content,get,confirm,close,source,pixels,layout,matches,text,values,current}=session;
  let p=session.p;
  const E=AtlasEval,art=AtlasArt,foods=KitchenData.foods;
  const opt=(id,label)=>'<option value="'+id+'">'+label+'</option>';
  const pic=(src)=>src?'<img alt="" decoding="async" loading="lazy" src="'+src+'">':'';
  const portrait=m=>pic(art.pokemon[m.id]||art.pokemon[m.number]);
  const species=id=>AtlasDex.find(m=>m.id===String(id));
  const levels=E.foodLevels;
  const weak=new Set();
  const flag=(k,b)=>b?weak.add(k):weak.delete(k);
  const uncertain=(item,min=.76)=>!(item?.confidence>=min);
  const subskills=E.levels.map((_,i)=>{
    const item=text.subskills?.[i];
    flag('sub'+i,uncertain(item)||!item?.id);
    return item?.id||'';
  });
  const draft={level:values.level?.value||'',skillLevel:values.skillLevel?.value||'',
    nature:text.nature?.id||'neutral',subskills,slots:[],shiny:false,skillId:''};
  const colorOnly=!!p&&matches[1]?.id===p.id&&E.canShine(p);
  flag(colorOnly?'shiny':'species',uncertain(matches[0],.75));
  flag('nature',uncertain(text.nature)||!text.nature?.id);
  flag('level',uncertain(values.level)||!draft.level);
  flag('skill',uncertain(values.skillLevel)||!draft.skillLevel);
  const label=(id,title,html,cls='')=>'<label class="sc-field '+cls+'" data-field="'+id+'"><span>'+title+'</span>'+html+'</label>';
  const select=(id,title,options)=>'<select id="scan-'+id+'" aria-label="'+title+'">'+options+'</select>';
  const options=E.subskills.map(s=>opt(s.id,s.name||'未识别')).join('');
  const levelInput='<input id="scan-level" aria-label="宝可梦等级" type="number" min="1" max="100" step="1" inputmode="numeric" required>';
  dialog.dataset.mode='review';
  get('title').textContent='确认识别结果';
  content.innerHTML=`
    <div class="sc-preview">
      <button id="scan-zoom" type="button" aria-label="查看原图" aria-expanded="false"><img src="${source}" alt="待核对的游戏截图"><span>查看原图</span></button>
    </div>
    <div class="sc-fields">
      <div id="scan-build">
        <div class="sc-who">
          <button type="button" id="scan-species" data-field="species" aria-label="更换宝可梦"></button>
          <label id="scan-color" data-field="shiny"><input type="checkbox" id="scan-shiny"><span>✦ 异色</span></label>
        </div>
        <div class="sc-basics">
          ${label('level','等级',levelInput)}
          ${label('nature','性格',select('nature','性格',''))}
          ${label('skill','主技能等级',select('skill','主技能等级',''))}
        </div>
        <div id="scan-effects"></div>
        <div id="scan-main"></div>
        <div id="scan-skill-hint"></div>
        <h3>食材组合<small id="scan-food-note"></small></h3>
        <div class="sc-foods">${levels.map((lv,i)=>label('food'+i,'Lv.'+lv,'<b></b>'+select('food'+i,'Lv.'+lv+' 食材',''))).join('')}</div>
        <h3>副技能<small>按解锁顺序排列</small></h3>
        <div class="sc-grid">${E.levels.map((lv,i)=>label('sub'+i,'Lv.'+lv,select('sub'+i,'Lv.'+lv+' 副技能',options))).join('')}</div>
      </div>
      <div id="scan-choose" hidden>
        <button type="button" id="scan-back">‹ 返回确认</button>
        <input type="search" id="scan-query" placeholder="搜索名称、英文名或编号" aria-label="搜索宝可梦" autocomplete="off">
        <div id="scan-list"></div>
      </div>
    </div>`;
  const scroll=()=>{content.scrollTop=0;};
  const message=get('message'),locate=get('locate');
  let lastCheck,returnScroll=0;
  locate.onclick=()=>{
    const rows=[...content.querySelectorAll('.sc-bad')];
    if(!rows.length)rows.push(...content.querySelectorAll('.sc-low'));
    const row=rows[(rows.indexOf(lastCheck)+1)%rows.length];
    if(!row)return;
    lastCheck=row;
    const control=row.querySelector('input,select')||row;
    control.focus({preventScroll:true});
    row.scrollIntoView({block:'center',behavior:'instant'});
  };
  const draftInput=id=>get(id).value;
  function update(){
    const bad=new Set();
    if(!E.neutralOnly(p)&&draft.nature==='neutral')bad.add('nature');
    let repeated=false;
    if(!Number.isInteger(draft.level)||draft.level>100||draft.level<1)bad.add('level');
    draft.subskills.forEach((id,i)=>{
      if(!id)bad.add('sub'+i);
      if(id&&draft.subskills.indexOf(id)!==i){repeated=true;bad.add('sub'+i);bad.add('sub'+draft.subskills.indexOf(id));}
      const el=get('sub'+i).closest('label');
      el.dataset.rarity=E.subskills.find(x=>x.id===id)?.rarity||'';
      const locked=draft.level&&draft.level<E.levels[i];
      el.querySelector('span').textContent='Lv.'+E.levels[i]+(locked?' · 未解锁':'');
    });
    const n=E.natures.find(n=>n.id===draft.nature);
    get('effects').textContent=n?.description||'性格无加减';
    // A repeated level-up sub skill must not flag a second, fictitious error
    // on the displayed Main Skill. Recheck the bonus once duplicates are fixed.
    const info=AtlasScanLayout.skillBase(draft.level,draft.skillLevel,draft.subskills,E.skillCap(p,draft.skillId));
    if(!draft.skillLevel||(!repeated&&Number.isInteger(draft.level)&&!info.valid))bad.add('skill');
    get('skill-hint').textContent=!repeated&&!bad.has('level')&&info.extra&&info.valid?'面板已含副技能 +'+info.extra+'，按基础 Lv.'+info.base+' 计算。':'';
    for(let i=0;i<3;i++){
      const field=get('food'+i).closest('label');
      const choice=p.ingredients[levels[i]][draft.slots[i]];
      field.querySelector('b').innerHTML=choice?pic(art.food[choice[0]])+' ×'+choice[1]:'待选择';
      if(!choice)bad.add('food'+i);
    }
    for(const el of content.querySelectorAll('[data-field]')){
      const key=el.dataset.field;
      el.classList.toggle('sc-low',weak.has(key)&&!bad.has(key));
      el.classList.toggle('sc-bad',bad.has(key));
      const control=el.querySelector('select,input')||el;
      control.setAttribute('aria-invalid',String(bad.has(key)));
      if(bad.has(key)||(!bad.size&&weak.has(key)))control.setAttribute('aria-describedby',key==='species'?'scan-name scan-message':'scan-message');
      else if(key==='species')control.setAttribute('aria-describedby','scan-name');
      else control.removeAttribute('aria-describedby');
    }
    const issue=bad.has('level')?'请输入 1 到 100 的整数等级':
      repeated?'副技能重复，请核对标红的栏位':
      bad.has('skill')?'请核对主技能等级和已解锁的等级提升':
      bad.size?'请补全标红的栏位后再评级':'';
    message.dataset.state=bad.size?'error':weak.size?'warn':'ok';
    message.textContent=issue||(weak.size===1&&weak.has('shiny')?'请对照原图确认是否为异色':weak.size?'有 '+weak.size+' 项标黄，请对照原图核对':'仅在本机处理，可直接修改下方信息');
    locate.hidden=!(bad.size||weak.size);
    confirm.disabled=!!bad.size;
  }
  function refreshSkill(){
    const cap=E.skillCap(p,draft.skillId);
    if(draft.skillLevel>cap){draft.skillLevel='';weak.add('skill');}
    get('skill').innerHTML=opt('','请选择')+Array.from({length:cap},(_,i)=>opt(i+1,'Lv.'+(i+1))).join('');
    get('skill').value=draft.skillLevel;
  }
  function updatePortrait(){
    const btn=get('species');
    btn.querySelector('img,canvas')?.remove();
    if(draft.shiny&&matches[0]?.shiny&&p.id===matches[0].id){
      // Only the current review may use this small region of the local image.
      const canvas=document.createElement('canvas'),s=layout.scale;
      canvas.width=canvas.height=Math.round(160*s);
      canvas.setAttribute('aria-hidden','true');
      canvas.getContext('2d').putImageData(pixels,-Math.round(81*s),-Math.round(layout.top+20*s));
      btn.prepend(canvas);
    }else btn.insertAdjacentHTML('afterbegin',portrait(p));
  }
  function applySpecies(mon,v,first){
    p=mon;
    const fixed=E.neutralOnly(p);
    get('nature').innerHTML=E.naturesFor(p).map(n=>opt(n.id,!fixed&&n.id==='neutral'?'未指定':n.name)).join('');
    draft.nature=E.natureFor(p,draft.nature).id;
    get('nature').value=draft.nature;
    if(fixed)weak.delete('nature');
    draft.skillId=E.ratingDefaults(p).skillId;
    draft.shiny=E.canShine(p)&&!!(first?matches[0]:matches.find(item=>String(item.id)===p.id))?.shiny;
    get('shiny').checked=draft.shiny;
    get('color').hidden=!E.canShine(p);
    get('species').innerHTML='<span id="scan-name"><small>#'+String(p.number).padStart(3,'0')+' · '+p.type+'系</small><strong>'+p.name+'</strong></span><b>更换 ›</b>';
    updatePortrait();
    get('main').innerHTML=p.id==='151'?'主技能 '+select('mew','梦幻主技能',E.mew.map(m=>opt(m.id,m.name)).join('')):'主技能 · '+p.skill;
    if(!first)flag('shiny',E.canShine(p)&&!matches.some(m=>m.id===p.id&&m.confidence>=.75));
    if(p.id==='151')get('mew').value=draft.skillId;
    flag('mew',p.id==='151');
    get('main').dataset.field='mew';
    get('food-note').textContent=p.ingredients[1].length===1?'首格按图鉴补全':'首格有多种选择，请核对';
    levels.forEach((lv,i)=>{
      const list=p.ingredients[lv],control=get('food'+i);
      const item=v.slots?.[i];
      const value=list.length===1?0:Number.isInteger(item?.value)&&list[item.value]?item.value:'';
      draft.slots[i]=value;
      flag('food'+i,list.length>1&&(i===0||uncertain(item,.65)||value===''));
      control.innerHTML=(list.length>1?opt('','请选择'):'')+list.map(([id],index)=>opt(index,foods[id]||'随机食材')).join('');
      control.value=value;
      control.disabled=list.length===1;
    });
    refreshSkill();
    update();
  }
  function list(){
    const filter=s=>String(s).normalize('NFKC').replace(/[\s#()]/g,'').toLowerCase();
    const q=filter(draftInput('query'));
    const browse=window.AtlasRatingBrowse||AtlasDex;
    const candidates=[...new Set([...matches.map(m=>species(m.id)),...browse])].filter(Boolean);
    const rows=candidates.filter(m=>[m.id,m.name,m.traditional,m.english,window.AtlasLocale?.t(m.name),...(m.aliases||[]),m.number,String(m.number).padStart(3,'0'),m.number===390?'小火猴':m.number===778?'谜拟丘 迷拟q 迷拟丘':''].some(v=>v&&filter(v).includes(q)));
    get('list').innerHTML=rows.map(m=>'<button type="button" data-mon="'+m.id+'" aria-pressed="'+(m===p)+'">'+portrait(m)+'<span>'+m.name+'</span></button>').join('')||'<p>未找到匹配的宝可梦</p>';
  }
  function picker(on){
    get('choose').hidden=!on;
    get('build').hidden=on;
    dialog.dataset.mode=on?'choose':'review';
    get('title').textContent=on?'选择宝可梦':'确认识别结果';
    if(on){
      get('back').hidden=!p;
      message.textContent=!p?'没认出头像，请选择宝可梦。已识别的信息会保留。':
        matches.length?'头像最相似的候选排在前面':'搜索名称、英文名或编号';
      message.dataset.state=p?'ok':'warn';
      get('query').value='';
      list();
    }else update();
    scroll();
    // Do not cover the recent forms with the software keyboard on entry.
    if(!on||p||!window.matchMedia('(pointer:coarse)').matches)get(on?'query':'species').focus({preventScroll:true});
  }
  content.onclick=async e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if(btn===get('species'))picker(true);
    if(btn===get('back')&&p)picker(false);
    if(btn===get('zoom')){
      if(!dialog.classList.contains('sc-zoom'))returnScroll=content.scrollTop;
      const expanded=dialog.classList.toggle('sc-zoom');
      btn.setAttribute('aria-expanded',String(expanded));
      btn.querySelector('span').textContent=expanded?'返回核对':'查看原图';
      btn.setAttribute('aria-label',btn.querySelector('span').textContent);
      content.scrollTop=expanded?0:returnScroll;
    }
    if(btn.dataset.mon){
      const next=species(btn.dataset.mon);
      if(!next)return;
      if(next!==p){
        const v=await AtlasScanSlots.read(pixels,layout,next,text.levelBounds);
        if(!current())return;
        applySpecies(next,v,false);
      }
      weak.delete('species');
      picker(false);
    }
  };
  content.oninput=e=>{
    if(e.target===get('query')){list();return;}
    if(e.target===get('level')){
      draft.level=e.target.valueAsNumber;
      weak.delete('level');update();
    }
  };
  content.onchange=e=>{
    const el=e.target,key=el.id.replace('scan-','');
    if(key==='query'||key==='level')return;
    if(key==='shiny'){draft.shiny=el.checked;updatePortrait();}
    if(key==='nature')draft.nature=el.value;
    if(key==='mew'){draft.skillId=el.value;refreshSkill();}
    if(key==='skill')draft.skillLevel=Number(el.value);
    if(key.startsWith('sub'))draft.subskills[Number(key[3])]=el.value;
    if(key.startsWith('food'))draft.slots[Number(key[4])]=el.value===''?'':Number(el.value);
    weak.delete(key);
    update();
  };
  get('level').value=draft.level;
  draft.subskills.forEach((id,i)=>get('sub'+i).value=id);
  // Keep the OCR draft even when the small portrait is unreadable. Read
  // species-dependent food slots only after a species is known.
  if(p){applySpecies(p,values,true);scroll();}
  else{confirm.disabled=true;picker(true);}
  confirm.onclick=()=>{
    if(!current()||!p||confirm.disabled)return;
    const config=AtlasScanLayout.config(p,draft,getRating().config);
    close();
    openRating(p.id,config);
    document.getElementById('rt-grade').scrollIntoView({block:'nearest'});
  };
};
