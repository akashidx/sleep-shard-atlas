/* base-stats.js */
// Independent views of AtlasDex base parameters. Simulated encounter curves
// and team production rankings are intentionally outside this model.
(()=>{
  'use strict';
  const fields={seconds:'帮忙间隔',carry:'基础背包',foodRate:'食材率',skillRate:'技能率'};
  const metrics=Object.keys(fields);
  const clean=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/[\s·・()'’]/g,'');
  const isRate=k=>k==='foodRate'||k==='skillRate';
  const skillName=name=>name.replace('(X)','（固定值）').replace('(X~Y)','（范围值）');
  function index(dex,{carry,foods={},translate=s=>s}={}){
    return dex.map(p=>{
      const values={},estimates=new Set();
      for(const field of metrics){
        const v=field==='carry'?(carry?carry(p):p.previous?null:p.carry):p[field];
        values[field]=Number.isFinite(v)&&(isRate(field)?v>=0&&v<=100:v>0)?v:null;
        if(values[field]!==null&&(p.simulated===true||p.simulated?.[field]===true))estimates.add(field);
      }
      const terms=[p.name,p.type,p.specialty,p.skill,p.skill&&skillName(p.skill),p.fruit,p.sleep,
        ...new Set(Object.values(p.ingredients||{}).flat().map(([k])=>foods[k]))].filter(Boolean);
      const words=[...terms,...terms.map(translate),p.english,p.traditional,...(p.aliases||[])].filter(Boolean).map(clean);
      return {id:String(p.id),p,values,estimates,words};
    });
  }
  function select(rows,{keyword='',type='',specialty='',skill='',stage='',by='seconds',desc=false}={}){
    const search=clean(keyword),number=search.match(/^(?:#|no\.?|图鉴|编号|全国图鉴)?0*(\d+)(-\d+)?$/);
    const result=rows.filter(({p,id,words})=>{
      if(type&&p.type!==type||specialty&&p.specialty!==specialty||skill&&p.skill!==skill)return false;
      if(stage==='final'&&p.next?.length||stage==='evolves'&&!p.next?.length)return false;
      if(number)return (!number[2]&&p.number===+number[1])||id===number[1]+(number[2]||'');
      return !search||words.some(s=>s.includes(search));
    });
    const get=r=>metrics.includes(by)?r.values[by]:r.p.number;
    return result.sort((a,b)=>{
      const x=get(a),y=get(b);
      if((x==null)!==(y==null))return x==null?1:-1;
      return (desc?y-x:x-y)||a.p.number-b.p.number||(a.id<b.id?-1:a.id>b.id?1:0);
    });
  }
  function difference(value,base){
    if(!Number.isFinite(value)||!Number.isFinite(base))return null;
    return Math.round((value-base)*1e4)/1e4;
  }
  function display(field,value){
    if(value===null)return '暂无数据';
    if(isRate(field))return value+'%';
    if(field==='seconds')return [Math.floor(value/3600),Math.floor(value/60)%60,value%60]
      .map(n=>String(n).padStart(2,'0')).join(':');
    return String(value);
  }
  function extend(current,incoming){
    const unique=new Set([...current,...incoming]);
    return unique.size<=4?[...unique]:null;
  }
  if(typeof module!=='undefined'&&module.exports){
    module.exports={index,select,difference,display,extend};
    return;
  }
  function tag(name,cls='',text){
    const n=document.createElement(name);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  }
  function button(text,run,cls=''){
    const b=tag('button',cls,text);b.type='button';b.onclick=run;return b;
  }
  const t=s=>window.AtlasLocale?.t(s,'base-stats')??s;
  function mount(){
    const root=document.getElementById('base-stats-body'),dex=window.AtlasDex;
    if(!root||root.dataset.ready||!dex?.length)return;
    root.dataset.ready='true';
    const makeIndex=()=>index(dex,{carry:window.AtlasEval?.baseCarry,foods:window.KitchenData?.foods,translate:t});
    let rows=makeIndex(),page=0,chosen=[],base=null;
    const data=new Map(rows.map(r=>[r.id,r])),size=12;
    const tray=tag('section','bs-tray'),trayTop=tag('div','bs-tray-top'),cards=tag('div','bs-cards'),
      note=tag('p','bs-note'),status=tag('p','bs-status'),filters=tag('div','bs-filters'),
      query=tag('input'),labels=tag('div','bs-summary'),count=tag('b'),list=tag('div','bs-list'),
      pages=tag('div','bs-pages'),summary=tag('div','bs-summary'),filtersTitle=tag('b','','筛选基础数值');
    tray.id='bs-comparison';tray.tabIndex=-1;
    count.setAttribute('role','status');status.setAttribute('role','status');status.hidden=true;
    function jump(element){
      element.focus({preventScroll:true});element.scrollIntoView({block:'start',behavior:'instant'});
    }
    const selected=tag('b'),goSelected=button('查看已选',()=>jump(tray),'bs-accent');
    const reset=button('重置筛选',()=>{clear();refresh();query.focus({preventScroll:true})});
    const existing=()=>Array.from(document.querySelectorAll('#dex-picks [data-drop]'),n=>n.dataset.drop)
      .filter(id=>data.has(id)&&!chosen.includes(id));
    const importPicks=button('读入图鉴已选',()=>{
      const next=extend(chosen,existing());
      if(!next){tell('最多选择四个形态，请先移除一个再读入。');return}
      change(next);jump(tray);
    });
    function offer(){
      importPicks.hidden=!existing().length;
    }
    const source=document.getElementById('dex-picks');
    if(source)new MutationObserver(offer).observe(source,{childList:true});
    const trayButtons=tag('div','bs-buttons');
    trayButtons.append(importPicks,button('清空已选',()=>{change([]);jump(tray)},'bs-clear'));
    const caption=tag('h3','','基准对比');caption.append(selected);
    trayTop.append(caption,trayButtons);
    tray.append(trayTop,note,status,cards);
    function tell(message){
      status.textContent=message;status.hidden=!message;
    }
    const controls={};
    function control(key,label,pairs){
      const box=tag('label','bs-field'),el=tag('select'),wrap=tag('span','bs-choice'),name=tag('span');
      el.id='bs-'+key;
      for(const [value,text] of pairs)el.add(new Option(text,value));
      const update=()=>{name.textContent=pairs[el.selectedIndex][1]};
      controls[key]={el,update};
      el.onchange=()=>{
        if(key==='sort'){
          controls.direction.el.value=['carry','foodRate','skillRate'].includes(el.value)?'desc':'asc';
          controls.direction.update();
        }
        update();refresh();
      };
      name.setAttribute('aria-hidden','true');
      wrap.append(name,el);box.append(tag('span','',label),wrap);filters.append(box);update();
    }
    function entries(key,all){
      return [['',all],...Array.from(new Set(dex.map(p=>p[key]))).filter(Boolean)
        .map(s=>[s,key==='skill'?skillName(s):s])];
    }
    const search=tag('label','bs-field bs-search');
    query.id='bs-query';query.type='search';query.autocomplete='off';query.placeholder='名称、编号、树果或食材';
    query.oninput=()=>refresh();
    search.append(tag('span','','关键词'),query);filters.append(search);
    control('type','属性',entries('type','全部属性'));
    control('specialty','专长',entries('specialty','全部专长'));
    control('skill','主技能',entries('skill','全部主技能'));
    control('stage','进化状态',[['','全部形态'],['final','最终形态与无进化'],['evolves','尚可进化']]);
    control('sort','排序指标',[...Object.entries(fields),['number','图鉴编号']]);
    control('direction','排序方向',[['asc','从小到大'],['desc','从大到小']]);
    function clear(){
      query.value='';
      for(const {el,update} of Object.values(controls)){el.selectedIndex=0;update()}
    }
    function refresh(){page=0;renderTable()}
    function setMetric(k){
      const {sort,direction}=controls;
      if(sort.el.value===k)direction.el.selectedIndex=1-direction.el.selectedIndex;
      else{sort.el.value=k;direction.el.value=['carry','foodRate','skillRate'].includes(k)?'desc':'asc'}
      sort.update();direction.update();refresh();
      list.querySelector('[data-bs-column="'+k+'"]')?.focus({preventScroll:true});
    }
    const description=tag('p','bs-note','帮忙间隔按时、分、秒显示。背包已含进化阶段加成。食材率和技能率是图鉴基础值，未计入性格、副技能或队伍效果。每日产量请查看个体评级。');
    labels.append(filtersTitle,reset);
    summary.tabIndex=-1;summary.append(count,goSelected);
    root.replaceChildren(description,tray,labels,filters,summary,list,pages);
    function pick(id,fromList=false){
      const next=chosen.includes(id)?chosen.filter(n=>n!==id):extend(chosen,[id]);
      if(!next)return;
      const active=fromList?list.querySelector('[data-bs-choice="'+id+'"]'):null;
      const top=active?.getBoundingClientRect().top;
      change(next);
      // The tray expands above the table. Keep the invoking button in place.
      if(active)window.scrollBy({top:active.getBoundingClientRect().top-top,behavior:'instant'});
      else jump(tray);
    }
    function change(next){
      chosen=next;
      if(!chosen.includes(base))base=chosen[0]??null;
      tell('');drawTray();syncButtons();
    }
    function profile(r,id){
      const p=r.p,b=button(null,()=>window.openAtlasDex?.(r.id),'bs-entry');
      if(window.AtlasArt?.pokemon?.[r.id]){
        const image=tag('img');
        image.width=image.height=43;image.alt='';image.loading='lazy';image.decoding='async';
        image.src=window.AtlasArt.pokemon[r.id];b.append(image);
      }
      const text=tag('span','bs-name'),name=tag('strong','',p.name),meta=tag('small');
      if(id)name.id=id;
      meta.append('#'+String(p.number).padStart(3,'0')+' · ',tag('span','',p.type),' · ',tag('span','',p.specialty));
      text.append(name,meta);b.title='查看图鉴';b.append(text);
      return b;
    }
    function action(text,fn,cls,id,labelId){
      const el=button(text,fn,cls);el.id=id;
      el.setAttribute('aria-labelledby',id+' '+labelId);return el;
    }
    function rate(r,where){
      return action('个体评级',()=>{
        const current=window.getRating?.();
        window.visitRating(r.id,current?.id===r.id?current.config:undefined);
      },'bs-rate',where+'-rate-'+r.id,where+'-name-'+r.id);
    }
    function value(r,k){
      const box=tag('span','bs-value');
      const val=r.values[k];
      box.append(tag('b',val==null?'bs-none':'',display(k,val)));
      if(r.estimates.has(k))box.append(tag('small','bs-approx','模拟估算'));
      return box;
    }
    function metric(r,ref,k){
      const cell=tag('div','bs-metric');
      cell.append(tag('small','',fields[k]),value(r,k));
      if(ref&&ref!==r){
        const diff=difference(r.values[k],ref.values[k]);
        const amount=tag('span','bs-delta');
        if(diff===null)amount.textContent='—';
        else if(diff===0)amount.textContent='相同';
        else{
          amount.append((diff>0?'+':'−')+Math.abs(diff));
          if(isRate(k))amount.append(' ',tag('span','','百分点'));
          if(k==='seconds')amount.append(' s');
        }
        cell.append(amount);
      }
      return cell;
    }
    function drawTray(){
      selected.textContent=chosen.length+' / 4';
      offer();trayButtons.querySelector('.bs-clear').hidden=!chosen.length;
      note.textContent=chosen.length<2?'从下表选 2 至 4 个形态。切换筛选时保留已选，点击名称可查看图鉴。':
        '差值为该形态减去基准。间隔用秒，概率用百分点。间隔越短，帮忙越快。';
      if(chosen.length===4)note.append(' ',tag('span','','已选满四个形态。如需替换，请先移除一个。'));
      goSelected.hidden=!chosen.length;
      goSelected.replaceChildren(tag('span','','查看已选'),tag('b','',chosen.length));
      cards.replaceChildren();cards.style.setProperty('--bs-size',String(Math.max(1,chosen.length)));
      for(const id of chosen){
        const r=data.get(id),p=r.p,box=tag('article','bs-card'),active=base===id;
        box.classList.toggle('bs-base',active);
        const top=tag('div','bs-top'),row=tag('div','bs-values'),foot=tag('div','bs-buttons');
        top.append(profile(r,'bs-ref-name-'+id),action('移除',()=>pick(id),'bs-remove','bs-remove-'+id,'bs-ref-name-'+id));
        const ref=chosen.length<2?null:data.get(base);
        for(const k of metrics)row.append(metric(r,ref,k));
        const set=action(active?'当前基准':'设为基准',()=>{
          base=id;drawTray();document.getElementById('bs-base-'+id).focus({preventScroll:true});
        },'bs-base-choice','bs-base-'+id,'bs-ref-name-'+id);
        set.setAttribute('aria-pressed',String(active));
        foot.append(set);
        if(typeof window.visitRating==='function')foot.append(rate(r,'bs-ref'));
        const skill=action(skillName(p.skill),()=>{
          clear();controls.skill.el.value=p.skill;controls.skill.update();refresh();
          jump(controls.skill.el);
        },'bs-same','bs-same-'+id,'bs-ref-name-'+id);
        skill.prepend(tag('small','','筛同主技能'));
        box.append(top,skill,row,foot);cards.append(box);
      }
    }
    function syncButtons(){
      for(const b of list.querySelectorAll('[data-bs-choice]')){
        const active=chosen.includes(b.dataset.bsChoice);
        b.textContent=active?'已选':'加入比较';
        b.disabled=!active&&chosen.length===4;
        b.setAttribute('aria-pressed',String(active));
      }
    }
    function renderTable(){
      const values=Object.fromEntries(Object.entries(controls).map(([k,c])=>[k,c.el.value]));
      const found=select(rows,{...values,by:values.sort,desc:values.direction==='desc',keyword:query.value});
      count.replaceChildren(tag('span','','符合筛选'),tag('span','',found.length+' / '+rows.length));
      list.replaceChildren();pages.replaceChildren();
      if(!found.length){
        list.append(tag('p','bs-empty','没有符合条件的形态，请调整筛选。'));
        return;
      }
      const total=Math.ceil(found.length/size);
      page=Math.max(0,Math.min(page,total-1));
      const table=tag('table'),head=tag('thead'),titles=tag('tr'),body=tag('tbody');
      table.setAttribute('aria-label','基础数值比较');
      for(const [k,label] of [['number','图鉴条目'],...Object.entries(fields),['','操作']]){
        const cell=tag('th');cell.scope='col';
        if(k){
          const b=button(label,()=>setMetric(k));
          if(values.sort===k){
            cell.setAttribute('aria-sort',values.direction==='asc'?'ascending':'descending');
            b.append(tag('span','',values.direction==='asc'?'↑':'↓'));
          }
          b.dataset.bsColumn=k;cell.append(b);
        }else cell.textContent=label;
        titles.append(cell);
      }
      head.append(titles);
      for(const r of found.slice(page*size,(page+1)*size)){
        const tr=tag('tr'),identity=tag('th'),ops=tag('td','bs-ops');
        identity.scope='row';
        identity.append(profile(r,'bs-row-name-'+r.id),tag('span','bs-skill',skillName(r.p.skill)));
        tr.append(identity);
        for(const k of metrics){
          const td=tag('td',k===values.sort?'bs-sorted':'');
          td.append(tag('span','bs-mobile-label',fields[k]),value(r,k));tr.append(td);
        }
        const btn=action('',()=>pick(r.id,true),'bs-choice-btn','bs-choice-'+r.id,'bs-row-name-'+r.id);
        btn.dataset.bsChoice=r.id;
        const group=tag('div','bs-buttons');group.append(btn);
        if(typeof window.visitRating==='function')group.append(rate(r,'bs-row'));
        ops.append(group);tr.append(ops);body.append(tr);
      }
      table.append(head,body);list.append(table);syncButtons();
      if(total===1)return;
      const jumpPage=n=>{page=n;renderTable();jump(summary)};
      const prev=button('上一页',()=>jumpPage(page-1)),next=button('下一页',()=>jumpPage(page+1));
      prev.disabled=!page;next.disabled=page+1===total;
      const sel=tag('select');
      sel.setAttribute('aria-label','选择页码');
      for(let i=0;i<total;i++)sel.add(new Option((i+1)+' / '+total,i));
      sel.selectedIndex=page;sel.onchange=()=>jumpPage(sel.selectedIndex);
      pages.append(prev,sel,next);
    }
    document.addEventListener('atlas:translated',()=>{
      rows=makeIndex();
      if(query.value)renderTable();
    });
    drawTray();renderTable();
  }
  window.AtlasBaseStats={mount};
})();
