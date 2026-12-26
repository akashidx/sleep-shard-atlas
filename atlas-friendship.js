/* friendship.js */
// One saved snapshot per explicit journal entry. Amounts are per entry.
// Friendship level, recruit count and the current gauge are independent.
(()=>{
  'use strict';
  const key='sleep-atlas.friendship.v1';
  const fields=['points','recruits','level','goal'];
  const badges={unknown:'未记录徽章',none:'未获徽章',bronze:'铜徽章',silver:'银徽章',gold:'金徽章'};
  const kinds=[
    ['poke','宝可沙布蕾',1],['great','超级沙布蕾',3],['ultra','高级沙布蕾',5],
    ['bonus','奖励沙布蕾',3],['premium','奖励沙布蕾+',4],['master','大师沙布蕾',Infinity],
    ['other','其他沙布蕾',null]
  ];
  function blank(row){
    const form={badge:row?.badge??'unknown'};
    for(const f of fields)form[f]=String(row?.[f]??'');
    for(const [f] of kinds)form[f]='';
    return form;
  }
  const integer=(n,min=0,max=999999)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  function number(raw,min,max){
    const s=String(raw??'').normalize('NFKC').trim();
    if(!s)return null;
    return /^\d{1,6}$/.test(s)&&integer(+s,min,max)?+s:NaN;
  }
  function inspect(form,limit,last=null){
    const invalid=[],row={badge:form.badge,used:{}};
    if(!Object.hasOwn(badges,row.badge))invalid.push('badge');
    let changed=row.badge!==(last?.badge??'unknown');
    for(const f of fields){
      const v=number(form[f],f==='level'||f==='goal'?1:0,f==='points'?limit:undefined);
      if(Number.isNaN(v))invalid.push(f);
      if(v!==(last?.[f]??null))changed=true;
      row[f]=v;
    }
    let count=0;
    for(const [f] of kinds){
      const v=number(form[f])??0;
      if(Number.isNaN(v))invalid.push(f);
      else if(v){count+=v;row.used[f]=v}
    }
    return {row,invalid,count,changed:changed||count>0};
  }
  function summary(records){
    const used={};
    let count=0;
    for(const row of records)for(const [f,n] of Object.entries(row.used)){
      count+=n;used[f]=(used[f]??0)+n;
    }
    return {count,used,last:records.at(-1)??null};
  }
  // Ordinary effects only. Never infer a point gain for custom biscuits.
  function plan(row,limit){
    const gap=row.points==null?null:Math.max(0,limit-row.points);
    const levels=row.level==null||row.goal==null?null:Math.max(0,row.goal-row.level);
    return {gap,levels,amounts:gap?kinds.slice(0,3).map(([, ,value])=>Math.ceil(gap/value)):[]};
  }
  function estimate(used,previous,limit){
    if(used.master)return limit;
    if(previous==null||previous>=limit||used.other)return null;
    let gain=0;
    for(const [id,,points] of kinds)if(used[id])gain+=used[id]*points;
    return gain?Math.min(limit,previous+gain):null;
  }
  function valid(row){
    return row&&integer(row.at,0,8640000000000000)&&Object.hasOwn(badges,row.badge)&&
      fields.every(f=>row[f]===null||integer(row[f],f==='level'||f==='goal'?1:0))&&
      row.used&&typeof row.used==='object'&&!Array.isArray(row.used)&&
      Object.entries(row.used).every(([f,v])=>kinds.some(([k])=>k===f)&&integer(v,1));
  }
  function read(storage){
    const raw=storage.getItem(key);
    if(raw===null)return {version:1,entries:{}};
    const book=JSON.parse(raw);
    if(book?.version!==1||!book.entries||Array.isArray(book.entries)||typeof book.entries!=='object'||
       !Object.entries(book.entries).every(([id,rows])=>/^\d+(?:-\d+)?$/.test(id)&&Array.isArray(rows)&&rows.every(valid)))
      throw Error('invalid journal');
    return book;
  }
  function update(storage,id,previous,row){
    if(!/^\d+(?:-\d+)?$/.test(id)||row!==null&&!valid(row))throw Error('invalid entry');
    const book=read(storage),rows=book.entries[id]||[];
    if(JSON.stringify(previous)!==JSON.stringify(rows))return null;
    if(row===null){
      if(!rows.length)return book;
      rows.pop();
    }else rows.push(row);
    if(rows.length)book.entries[id]=rows;
    else delete book.entries[id];
    storage.setItem(key,JSON.stringify(book));
    return book;
  }
  const clean=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s·.()]/g,'');
  function matches(p,query,translated){
    const term=clean(query).replace(/^(#|no)(?=\d)/,'').replace(/^0+(?=\d)/,'');
    if(!term)return true;
    if(/^\d+(?:-\d+)?$/.test(term))return term===String(p.number)||term===p.id;
    return [p.name,p.english,p.traditional,translated,...(p.aliases||[])].some(n=>n&&clean(n).includes(term));
  }
  if(typeof module!=='undefined'&&module.exports){
    module.exports={key,blank,inspect,summary,plan,estimate,read,update,matches};
    return;
  }
  const node=(tag,cls='',text)=>{
    const el=document.createElement(tag);el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  };
  function button(text,fn,cls=''){
    const b=node('button',cls,text);b.type='button';b.onclick=fn;return b;
  }
  function link(text,url){
    const a=node('a','',text);a.href=url;
    if(!url.startsWith('#')){a.rel='noopener noreferrer';a.target='_blank'}
    return a;
  }
  function line(label,value){
    const box=node('span','fr-metric');
    box.append(node('small','',label),node('b','',value??'—'));return box;
  }
  function portrait(p){
    const img=node('img','fr-icon');img.src=window.AtlasArt.pokemon[p.id];img.alt='';
    img.width=img.height=60;img.loading='lazy';img.decoding='async';return img;
  }
  function usage(amounts){
    const strip=node('div','fr-strip');
    for(const [f,label] of kinds)if(amounts[f]){
      const chip=node('span','');chip.append(node('span','',label),' × '+amounts[f]);strip.append(chip);
    }
    return strip;
  }
  const t=s=>window.AtlasLocale?.t(s,'friendship')??s;
  function badgeURL(){
    const cn='zh/news/323537323733323635393039363631363937/';
    const paths={en:'en/news/323537323733313434393837383737333737/',ja:'news/323537323733313137393338383130383831/',
      ko:'ko/news/323537323733323436393933333530363537/'};
    return 'https://www.pokemonsleep.net/'+(paths[window.AtlasLocale?.lang]||cn);
  }
  function mount(){
    const root=document.getElementById('friendship-body');
    if(!root||root.dataset.mounted)return;
    const species=document.getElementById('enc-species'),dex=window.AtlasDex;
    if(!dex?.length)return;
    root.dataset.mounted='true';
    const dexById=new Map(dex.map(p=>[p.id,p]));
    const drafts=new Map(),pageSize=6;
    let id=dexById.has(species?.value)?species.value:dex[0].id;
    let book={version:1,entries:{}},tab='all',page=0,historyPage=0,problem='';
    const picker=node('details','fr-picker'),toggle=node('summary'),tools=node('div','fr-picker-tools'),
      query=node('input'),modes=node('div','fr-modes'),choices=node('div','fr-choices'),pages=node('div','fr-pages'),
      banner=node('div','fr-banner'),notice=node('div','fr-status'),editor=node('div','fr-edit'),
      reports=node('div','fr-reports'),main=node('div','fr-main'),history=node('details','fr-history');
    query.type='search';query.autocomplete='off';query.placeholder='按名称或图鉴编号查找';
    query.setAttribute('aria-label',query.placeholder);query.id='fr-query';
    notice.setAttribute('role','status');
    banner.tabIndex=-1;tools.append(query,modes);
    picker.append(toggle,tools,choices,pages);main.append(editor,reports);
    root.replaceChildren(picker,banner,main,history,reference());
    const previous=()=>book.entries[id]||[];
    const current=()=>dexById.get(id);
    function notify(message){
      notice.hidden=!message;
      notice.replaceChildren();
      if(message)notice.append(node('span','',message));
      if(problem)notice.append(button('重新加载本地记录',()=>{
        if(load()){
          render();notify('已重新载入此宝可梦的记录。');
        }else notify(problem);
      }));
    }
    function load(){
      try{book=read(window.localStorage);problem='';return true}
      catch{problem='无法读取本地手账。原记录保持不变，请检查浏览器存储权限或数据。';return false}
    }
    function commit(entry,base){
      try{
        const saved=update(window.localStorage,id,base,entry);
        if(!saved){
          problem='另一个窗口已修改这只宝可梦的手账，请重新载入后核对草稿。';
          notify(problem);return;
        }
        book=saved;
      }catch{
        problem='未能保存。已保留当前草稿，请检查本地存储权限和剩余空间。';
        notify(problem);return;
      }
      problem='';drafts.delete(id);historyPage=0;render();
      notify(entry?'已保存到此浏览器。':'已撤销这只宝可梦的上一条记录。');
      if(!entry)history.querySelector('summary').focus({preventScroll:true});
    }
    function choose(next){
      if(next!==id){id=next;historyPage=0;render()}
      picker.open=false;banner.focus({preventScroll:true});
      banner.scrollIntoView({block:'nearest'});
    }
    function drawPicker(){
      const stored=Object.keys(book.entries).filter(n=>book.entries[n].length&&dexById.has(n));
      toggle.replaceChildren(node('span','','查找或更换宝可梦'),node('b','',stored.length+' / '+dex.length));
      if(!picker.open)return;
      modes.replaceChildren();
      for(const [k,label] of [['all','全部'],['saved','已记录'],['goals','目标未完成']]){
        const b=button(label,()=>{tab=k;page=0;drawPicker();modes.querySelector('[aria-pressed=true]').focus({preventScroll:true})});
        b.setAttribute('aria-pressed',String(tab===k));modes.append(b);
      }
      const rows=dex.filter(p=>{
        const row=book.entries[p.id]?.at(-1);
        if(tab==='saved'&&!row)return false;
        if(tab==='goals'&&!(row?.goal!=null&&(row.level==null||row.level<row.goal)))return false;
        return !query.value||matches(p,query.value,t(p.name));
      });
      if(tab!=='all')rows.sort((a,b)=>book.entries[b.id].at(-1).at-book.entries[a.id].at(-1).at||a.number-b.number);
      choices.replaceChildren();pages.replaceChildren();
      if(!rows.length){choices.append(node('p','fr-note','没有符合条件的宝可梦。'));return}
      const total=Math.ceil(rows.length/pageSize);page=Math.min(total-1,page);
      for(const p of rows.slice(page*pageSize,(page+1)*pageSize)){
        const b=button(null,()=>choose(p.id)),title=node('span'),r=book.entries[p.id]?.at(-1);
        const meta=node('small','','#'+p.number);
        if(drafts.has(p.id))meta.append(' · ',node('span','','草稿'));
        else if(r)meta.append(' · ',node('span','','已记录'));
        title.append(meta,node('b','',p.name));
        if(r)title.append(node('small','','Lv.'+(r.level??'—')+(r.goal?' → '+r.goal:'')+' · '+(r.points??'—')+' / '+p.friendship));
        if(window.AtlasArt?.pokemon?.[p.id])b.append(portrait(p));
        b.append(title);b.setAttribute('aria-pressed',String(id===p.id));choices.append(b);
      }
      if(total>1){
        const turn=step=>{page+=step;drawPicker();choices.querySelector('button').focus()};
        const prev=button('上一页',()=>turn(-1)),next=button('下一页',()=>turn(1));
        prev.disabled=!page;next.disabled=page===total-1;
        pages.append(prev,node('span','',(page+1)+' / '+total),next);
      }
    }
    query.oninput=()=>{page=0;drawPicker()};
    query.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing)choices.querySelector('button')?.click();
    };
    picker.ontoggle=drawPicker;
    function identity(p){
      const lead=node('div','fr-identity'),caption=node('div'),controls=node('div','fr-links');
      if(window.AtlasArt?.pokemon?.[id])lead.append(portrait(p));
      caption.append(node('small','','#'+p.number),node('h3','',p.name),node('span','',p.sleep));
      lead.append(caption);
      if(Array.from(species?.options||[]).some(o=>o.value===id)){
        controls.append(button('对比各岛相遇率',()=>{
          species.value=id;species.dispatchEvent(new Event('change',{bubbles:true}));
          document.getElementById('enc-analysis').scrollIntoView({block:'start',behavior:'instant'});
          species.focus({preventScroll:true});
        }));
      }
      if(window.AtlasStyles?.pokemon?.[id]&&p.maps?.length){
        const calc=link('前往相遇率计算','#spawn');
        calc.onclick=e=>{
          if(!(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey))window.atlasResearchTarget=id;
        };
        controls.append(calc);
      }
      if(!controls.children.length)controls.append(node('small','','此形态暂无常规相遇数据。'));
      banner.replaceChildren(lead,controls);
    }
    function render(){
      const p=current(),limit=p.friendship,draft=drafts.get(id),rows=previous(),base=draft?.base??rows;
      const {count,used,last}=summary(rows),values=draft?.values??blank(last),inputs={};
      identity(p);drawPicker();notify(problem);
      const grid=node('div','fr-fields'),biscuits=node('div','fr-fields fr-biscuits');
      function makeInput(f,label,parent,hint=''){
        const wrap=node('label',''),cap=node('span','fr-label'),el=node('input');
        cap.append(node('span','',label));
        if(hint)cap.append(node('small','',hint));
        el.type='text';el.inputMode='numeric';el.autocomplete='off';el.spellcheck=false;el.id='fr-'+f;
        el.placeholder=parent===biscuits?'0':'—';el.value=values[f];el.oninput=changed;
        el.setAttribute('aria-describedby','fr-advice');
        inputs[f]=el;wrap.append(cap,el);parent.append(wrap);
      }
      makeInput('points','当前友情点数',grid,'/ '+limit);
      makeInput('recruits','累计招募次数',grid);
      makeInput('level','当前友情等级',grid);
      makeInput('goal','目标友情等级',grid);
      const badgeLabel=node('label','fr-badge'),badge=node('select');
      badge.id='fr-badge';badge.onchange=changed;
      for(const [value,label] of Object.entries(badges))badge.add(new Option(label,value));
      badge.value=values.badge;badgeLabel.append(node('span','','当前友情徽章'),badge);inputs.badge=badge;
      for(const [f,label,points] of kinds)makeInput(f,label,biscuits,points===Infinity?'MAX':points?'+'+points:'');
      const save=button('保存本次记录',()=>{
        const info=inspect(values,limit,last);
        if(info.invalid.length||!info.changed)return;
        commit({...info.row,at:Date.now()},base);
      },'fr-save');
      const reset=button('放弃草稿',()=>{drafts.delete(id);render()});
      const advice=node('p','fr-advice'),actions=node('div','fr-actions'),hint=node('div','fr-estimate');
      advice.id='fr-advice';advice.setAttribute('role','status');
      actions.append(save,reset);
      editor.replaceChildren(node('h4','','本次记录'),node('p','fr-note','照游戏画面填写投喂后的数值，未知可留空。招募次数和友情等级分别记录。'),
        grid,badgeLabel,node('h4','','本次投入的沙布蕾'),biscuits,hint,advice,actions,notice);
      function changed(){
        for(const [f,el] of Object.entries(inputs))values[f]=el.value;
        if(!problem)notify('');
        refresh(true);
      }
      function refresh(edit=false){
        const {row,invalid,count:added,changed:dirty}=inspect(values,limit,last);
        const conflict=JSON.stringify(rows)!==JSON.stringify(base);
        if(edit){
          if(dirty||invalid.length)drafts.set(id,{values,base});
          else drafts.delete(id);
        }
        for(const [f,el] of Object.entries(inputs))el.setAttribute('aria-invalid',String(invalid.includes(f)));
        save.disabled=!!invalid.length||!dirty||conflict;
        reset.disabled=!drafts.has(id);
        const note=invalid.includes('points')?'点数须为零到该宝可梦上限之间的整数。':
          invalid.length?'等级从 1 开始，其余从 0 开始。请填写不超过六位的整数。':
          conflict?'这只宝可梦的记录已变更。请放弃旧草稿后再填写。':
          '仅点击保存才会写入此浏览器。刷新页面会清空草稿。';
        advice.textContent=note;advice.classList.toggle('fr-error',!!invalid.length||conflict);
        hint.replaceChildren();
        if(!invalid.length&&added){
          const after=estimate(row.used,last?.points,limit);
          if(after!==null){
            const preview=node('span');preview.append(node('b','','按上次点数估算'),' '+(last?.points??'—')+' → '+after);
            hint.append(preview,button('填入估算点数',()=>{inputs.points.value=String(after);changed()}));
          }else hint.append(node('span','','上次点数未知、已满或使用了其他沙布蕾，请手动填写当前点数。'));
        }
        const preview=node('section','fr-plan'),detail=node('div','fr-result'),saved=node('div','fr-saved');
        preview.append(node('h4','','下次目标'));
        if(invalid.length)preview.append(node('p','fr-note','请先检查标记的输入项。'));
        else{
          const {gap,amounts,levels}=plan(row,limit);
          const meter=node('progress');meter.max=limit;meter.setAttribute('aria-label','当前友情点数');
          const progress=node('div','fr-track');
          progress.append(node('span','','友情点数'),node('b','',(row.points??'—')+' / '+limit));
          if(gap!==null)meter.value=row.points;
          preview.append(progress);
          if(gap!==null)preview.append(meter);
          detail.append(line('距满槽还差',gap),line('距目标等级还差',levels));
          preview.append(detail);
          if(levels===0)preview.append(node('p','fr-good','已达目标等级。'));
          if(gap===0)preview.append(node('p','fr-good','友情点数已满。请核对招募结果和新一轮点数。'));
          else if(gap===null)preview.append(node('p','fr-note','填写当前友情点数后，可估算下次投喂所需数量。'));
          else{
            preview.append(node('b','','只用一种沙布蕾时，分别需要'));
            const counts=node('div','fr-strip');
            amounts.forEach((n,i)=>{const chip=node('span');chip.append(node('span','',kinds[i][1]),' × '+n);counts.append(chip)});
            preview.append(counts);
          }
          if(gap)preview.append(node('p','fr-note','按基础点数估算，未计入饥饿、大成功、活动或吃饱中断。实际进度以游戏为准。'));
        }
        saved.append(node('h4','','此形态的已存记录'));
        const totals=node('div','fr-result');
        totals.append(line('累计招募次数',last?.recruits),line('已记录沙布蕾',count));
        saved.append(totals);
        if(last&&last.badge!=='unknown')saved.append(line('当前友情徽章',badges[last.badge]));
        if(count)saved.append(usage(used));
        if(added&&!invalid.length){
          const pending=node('div','fr-pending');
          pending.append(node('span','','本次新增，待保存'),' +'+added);saved.append(pending);
        }
        reports.replaceChildren(preview,saved);
        showHistory(rows,dirty||!!invalid.length);
      }
      refresh();
    }
    function showHistory(rows,dirty){
      const heading=node('summary'),controls=node('div','fr-actions');
      heading.append(node('span','','本地历史记录'),node('b','',rows.length));
      history.replaceChildren(heading);
      if(!rows.length){history.append(node('p','fr-note','此形态还没有保存记录。'));return}
      const undo=button('撤销上一条',()=>{
        controls.replaceChildren(node('span','','撤销这只宝可梦的最近一次记录及本次投入？'),
          button('确认撤销',()=>commit(null,rows)),
          button('取消',()=>{showHistory(rows,false);history.querySelector('button')?.focus()}));
        controls.querySelector('button')?.focus();
      });
      undo.disabled=dirty;controls.append(undo);
      if(dirty)controls.append(node('span','','先保存或放弃草稿，再撤销记录。'));
      history.append(controls);
      const total=Math.ceil(rows.length/5);
      historyPage=Math.max(0,Math.min(historyPage,total-1));
      for(let i=rows.length-1-historyPage*5;i>=Math.max(0,rows.length-5-historyPage*5);i--){
        const row=rows[i],item=node('article','fr-item'),stats=node('div','fr-history-stats'),
          date=new Date(row.at),time=node('time');
        time.dateTime=date.toISOString();
        time.textContent=date.toLocaleString(window.AtlasLocale?.lang??'zh-Hans',{dateStyle:'medium',timeStyle:'short'});
        time.dataset.noTranslate='';
        stats.append(line('当前友情点数',row.points),line('累计招募次数',row.recruits),
          line('当前友情等级',row.level),line('目标友情等级',row.goal),line('当前友情徽章',badges[row.badge]));
        item.append(time,stats,usage(row.used));history.append(item);
      }
      if(total>1){
        const nav=node('div','fr-pages');
        const turn=n=>{historyPage+=n;showHistory(rows,dirty);history.querySelector('summary').focus()};
        const prev=button('上一页',()=>turn(-1)),next=button('下一页',()=>turn(1));
        prev.disabled=!historyPage;next.disabled=historyPage===total-1;
        nav.append(prev,node('span','',(historyPage+1)+' / '+total),next);history.append(nav);
      }
    }
    function reference(){
      const note=node('details','fr-reference'),links=node('div','fr-links');
      note.append(node('summary','','友情徽章与记录规则'));
      for(const text of [
        '友情徽章的等级门槛随宝可梦而异，请在游戏睡姿图鉴中确认。手账按图鉴形态分开记录，不推算共享进度。',
        '铜、银、金徽章分别为同种新伙伴的第一、第二、第三个副技能槽提供金色保证。银徽章起可按槽位开关。徽章也会提高同种异色的相遇机会。',
        '饼干数量只累计这里保存的投入，不会扣减背包。点数、招募次数和等级不会随估算自动更新。'
      ])note.append(node('p','fr-note',text));
      links.append(link('官方徽章说明',badgeURL()),
        link('沙布蕾基础点数','https://www.serebii.net/pokemonsleep/befriendingpokemon.shtml'));
      note.append(links);return note;
    }
    window.addEventListener('storage',e=>{
      if(e.key!==key&&e.key!==null)return;
      load();render();
    });
    document.addEventListener('atlas:translated',()=>{
      drawPicker();
      const badgeLink=root.querySelector('.fr-reference a');
      badgeLink.href=badgeURL();
      for(const time of history.querySelectorAll('time'))
        time.textContent=new Date(time.dateTime).toLocaleString(window.AtlasLocale.lang,{dateStyle:'medium',timeStyle:'short'});
    });
    load();render();
  }
  window.AtlasFriendship={mount,read};
})();
