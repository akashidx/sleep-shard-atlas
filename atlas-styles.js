/* collection-store.js */
// Merge one explicit choice with the newest saved set. In-memory choices survive failed writes.
(() => {
  'use strict';
  window.AtlasCollection = function createCollection(key, valid, status, label) {
    const rescueKey = key + '.recovery';
    const pending = new Map();
    let last = new Set();
    function notice(message, original) {
      status.hidden = !message;
      status.textContent = message;
      if (original == null) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '下载原始记录';
      btn.onclick = () => {
        const data = JSON.stringify({category:label, original}, null, 2);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([data], {type:'application/json'}));
        const name='眠岛手记-'+label+'-原始记录';
      a.download = (window.AtlasLocale?.filename?.(name)||name)+'.json';
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      };
      status.append(' ', btn);
    }
    function read(save) {
      let raw, backup, broken = false;
      try {
        raw = localStorage.getItem(key);
        backup = localStorage.getItem(rescueKey);
        let values = [];
        if (raw !== null) {
          try {
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) broken = true;
            else for (const id of parsed) {
              if ((typeof id === 'string' || Number.isSafeInteger(id)) && valid(String(id))) values.push(String(id));
              else broken = true;
            }
          } catch { broken = true; }
        }
        last = new Set(values);
      } catch {
        raw = undefined;
      }
      for (const [id, selected] of pending) {
        if (selected) last.add(id);
        else last.delete(id);
      }
      if (save && raw !== undefined) {
        try {
          if (broken) {
            if (backup !== null && backup !== raw) throw Error('已有另一份原始记录');
            if (backup === null) localStorage.setItem(rescueKey, raw);
            backup = raw;
          }
          if (localStorage.getItem(key) !== raw) throw Error('记录已更新');
          localStorage.setItem(key, JSON.stringify([...last]));
          pending.clear();
          broken = false;
        } catch { /* Keep pending choices until a later user edit succeeds. */ }
      }
      if (pending.size || raw === undefined) {
        notice(label + '未能保存。当前修改仅在本页有效，请检查存储权限和剩余空间。', broken ? raw : backup);
      } else if (broken) {
        notice(label + '部分记录无法识别。下次修改时会先备份原始记录。', raw);
      } else if (backup != null) {
        notice('已保留' + label + '的原始记录，建议下载核对。', backup);
      } else notice('');
      return new Set(last);
    }
    return {
      load: () => read(false),
      set(id, selected) {
        if (!valid(id)) throw RangeError('未知条目');
        pending.set(id, selected);
        return read(true);
      }
    };
  };
})();

;
/* style-goals.js */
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

;
/* style-book.js */
(() => {
  'use strict';
  const root = document.getElementById('styles');
  if (!root) return;
  const get = key => document.getElementById('sb-' + key);
  const data = window.AtlasStyles;
  if (!data) {
    get('error').hidden = false;
    get('error').textContent = '睡姿数据尚未加载，请刷新后重试。';
    return;
  }
  const format = value => value.toLocaleString('en-US');
  const clean = value => String(value).normalize('NFKC').toLowerCase().replace(/[\s·()]/g, '');
  const dex = new Map((window.AtlasDex || []).map(p => [String(p.id), p]));
  const island = get('island');
  const energy = get('energy');
  const rank = get('rank');
  const search = get('search');
  const sleep = get('sleep');
  const stars = get('stars');
  const order = get('order');
  const collection = get('collection');
  const storageKey = 'sleep-atlas.styles.collected.v1';
  // Use the global style index in memory, and a stable key on disk so that reordering
  // the table does not reassign checks. Ditto has several different four-star poses.
  const routes = window.AtlasStyleGoals.create(data);
  const {keys,indices} = routes;
  // Visible option labels can change language while filters are active.
  ['','浅浅入眠','安然入眠','深深入眠'].forEach((type,i)=>sleep.options[i].value=type);
  const records = AtlasCollection(storageKey, key => indices.has(key), get('save-error'), '已收集睡姿');
  let collected = readCollection();
  const states = [...root.querySelectorAll('[data-status]')];
  const pageSize = 12;
  let levels, entries, strength, rankIndex, matches;
  let exactForm = null;
  let page = 0;
  let status = 'all';
  const goalKey='sleep-atlas.styles.goals.v1';
  const goals=make('details','sb-goals'),heading=make('summary','sg-title'),body=make('div','sg-body');
  const warning=make('p','sg-warning');
  goals.id='sb-goals';warning.setAttribute('role','status');
  goals.append(heading,warning,body);root.querySelector('.sb-tools').after(goals);
  const plans=AtlasCollection(goalKey,key=>indices.has(key),warning,'睡姿目标');
  function readPlans(){return new Set(Array.from(plans.load(),key=>indices.get(key)))}
  let targets=readPlans(),view='missing',area='',detail='open',routePage=0,query='',lastMarked=null;
  goals.ontoggle=()=>{if(goals.open)showGoals()};

  function readCollection() {
    return new Set(Array.from(records.load(), key => indices.get(key)));
  }

  function updateProgress() {
    const count = entries.filter(row => collected.has(row.style)).length;
    get('collected').textContent = '本岛已收集 ' + count + ' / ' + entries.length;
    get('collected-progress').max = entries.length;
    get('collected-progress').value = count;
  }

  function markStyle(event) {
    const input = event.target;
    if (!input.matches('input[data-style-id]')) return;
    const style = Number(input.dataset.styleId);
    if(lastMarked===style)lastMarked=null;
    const result = records.set(keys[style], input.checked);
    collected = new Set(Array.from(result, key => indices.get(key)));
    updateProgress();
    showGoals();
    if (!collection.value) {
      input.checked = collected.has(style);
      input.nextElementSibling.textContent = input.checked ? '已收集' : '未收集';
      return;
    }
    const index = [...get('list').querySelectorAll('[data-style-id]')].indexOf(input);
    filter(true);
    const next = get('list').querySelectorAll('[data-style-id]');
    (next[index] || next[next.length - 1] || collection).focus();
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function readStrength(value) {
    const text = String(value).normalize('NFKC').trim();
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) return null;
    const number = Number(text.replace(/,/g, ''));
    return Number.isSafeInteger(number) ? number : null;
  }

  function buildRows() {
    levels = data.islands[island.value].levels;
    rank.replaceChildren();
    entries = [];
    levels.forEach(([title], index) => {
      rank.add(new Option(title, index));
    });
    entries=routes.areas.find(a=>a.id===island.value).rows.map(row=>{
      const {style,id}=row,pokemon=dex.get(String(id));
      const [,,,shards,exp,candy]=data.styles[style];
      return {...row,shards,exp,candy,name:pokemon?.name||data.pokemon[id][0],number:String(pokemon?.number??id)};
    });
    updateProgress();
    recalculate();
  }

  function recalculate() {
    strength = readStrength(energy.value);
    const valid = strength !== null;
    energy.setAttribute('aria-invalid', String(!valid));
    get('error').hidden = valid;
    get('error').textContent = valid ? '' : '请填写非负整数能量，例如 1,000,000。';
    get('results').hidden = !valid;
    get('jump').hidden = true;
    rankIndex = valid ? levels.findLastIndex(level => level[1] <= strength) : -1;
    rank.selectedIndex = rankIndex;
    if (valid) {
      const current = levels[rankIndex][1];
      const next = levels[rankIndex + 1];
      get('jump').hidden = !next;
      get('next').textContent = next ? '距' + next[0] + ' 还差 ' + format(next[1] - strength) : '已达本岛最高段位';
      get('progress').value = next ? 100 * (strength - current) / (next[1] - current) : 100;
    } else {
      get('next').textContent = '等待输入能量';
      get('progress').value = 0;
    }
    refreshGoals();filter();
  }

  function filter(keepPage = false) {
    for (const tab of states) tab.setAttribute('aria-pressed', String(status === tab.dataset.status));
    get('reset').hidden = !search.value && !stars.value && !sleep.value && !collection.value && status === 'all' && order.value === 'near';
    if (strength === null) {
      for (const key of ['all','open','locked']) get(key).textContent = '—';
      return;
    }
    const term = clean(search.value);
    const number = term.replace(/^(?:#|no\.?|全国图鉴|图鉴|编号)0*/, '').replace(/^0+/, '');
    const candidates = entries.filter(row => {
      if (collection.value && collected.has(row.style) !== (collection.value === 'saved')) return false;
      if (stars.value && row.grade !== Number(stars.value)) return false;
      if (sleep.value && row.sleepType !== sleep.value) return false;
      if (exactForm !== null) return String(row.id) === exactForm;
      if (!term) return true;
      if (/^\d+$/.test(number)) return row.number === number || String(row.id) === number;
      return searchStyle(row.style,term);
    });
    const unlocked = candidates.filter(row => row.threshold <= strength);
    const locked = candidates.filter(row => row.threshold > strength);
    get('all').textContent = candidates.length;
    get('open').textContent = unlocked.length;
    get('locked').textContent = locked.length;
    matches = {all: candidates, open: unlocked, locked}[status];
    const choice = order.value;
    matches.sort((a, b) => {
      if (choice === 'near') return Math.abs(a.threshold - strength) - Math.abs(b.threshold - strength);
      if (choice === 'rank') return a.threshold - b.threshold;
      return b[choice] - a[choice] || a.threshold - b.threshold;
    });
    page = keepPage === true ? Math.max(0, Math.min(page, Math.ceil(matches.length / pageSize) - 1)) : 0;
    render();
  }

  function searchStyle(style,term){
    const [id,pose]=data.styles[style],p=dex.get(String(id));
    const name=data.pokemon[id][0],t=window.AtlasLocale?.t;
    return [p?.name,p?.english,p?.traditional,name,pose,t?.(name,'sleep'),t?.(pose,'sleep'),...(p?.aliases||[])]
      .some(value=>value&&clean(value).includes(term));
  }
  function button(text,fn,cls=''){
    const b=make('button',cls,text);b.type='button';b.onclick=fn;return b;
  }
  function metric(label,value){
    const cell=make('span','sg-metric');cell.append(make('small','',label),make('b','',value));return cell;
  }
  function meter(value,total){
    const rail=make('span','sg-meter'),fill=make('i','');
    rail.setAttribute('aria-hidden','true');fill.style.width=(total?100*value/total:0)+'%';
    rail.append(fill);return rail;
  }
  function focus(node){
    if(!node)return;
    node.focus({preventScroll:true});
    if(node.getBoundingClientRect().top<154||node.getBoundingClientRect().bottom>innerHeight-20)
      node.scrollIntoView({block:'center',behavior:'instant'});
  }
  function setGoalButton(b){
    const style=Number(b.dataset.goal),active=targets.has(style);
    b.textContent=active?'移除目标':'加入目标';b.setAttribute('aria-pressed',String(active));
  }
  function updateGoalButtons(){
    for(const b of get('list').querySelectorAll('[data-goal]'))setGoalButton(b);
  }
  function goalButton(style,where){
    const b=button('',()=>{
      const saved=plans.set(keys[style],!targets.has(style));
      targets=new Set(Array.from(saved,key=>indices.get(key)));
      updateGoalButtons();showGoals();
      if(where!=='sb')focus(body.querySelector('[data-goal="'+style+'"]')||body.querySelector('[data-view="find"]'));
    },'sg-pin');
    b.dataset.goal=String(style);b.id=where+'-goal-'+style;
    b.setAttribute('aria-labelledby',b.id+' '+where+'-summary-'+style);
    setGoalButton(b);return b;
  }
  function refreshGoals(){
    routePage=0;showGoals();
  }
  function go(viewName,map='',section='open'){
    area=map;detail=section;view=viewName;refreshGoals();
    focus(body.querySelector('.sg-back')||body.querySelector('[data-view="'+view+'"]'));
  }
  function tabs(rows,selected,choose,key){
    const wrap=make('div','sg-tabs');
    for(const [id,label,count] of rows){
      const b=button(label,()=>choose(id));
      b.dataset[key]=id;b.setAttribute('aria-pressed',String(selected===id));
      if(count!=null)b.append(make('b','',count));
      wrap.append(b);
    }
    return wrap;
  }
  function pageOf(rows,renderRow,parent){
    const size=6,total=Math.ceil(rows.length/size);
    routePage=Math.max(0,Math.min(routePage,total-1));
    const list=make('div','sg-rows');
    for(const row of rows.slice(routePage*size,(routePage+1)*size))list.append(renderRow(row));
    parent.append(list);
    if(total<2)return;
    const pages=make('div','sg-pages');
    const turn=step=>{
      routePage+=step;showGoals();
      focus(body.querySelector('.sg-rows button'));
    };
    const prev=button('上一页',()=>turn(-1)),next=button('下一页',()=>turn(1));
    prev.disabled=!routePage;next.disabled=routePage+1>=total;
    pages.append(prev,make('span','',(routePage+1)+' / '+total),next);parent.append(pages);
  }
  function routeRow(style,local){
    const [id,pose,grade]=data.styles[style],p=dex.get(String(id));
    const row=make('div','sg-row'),text=make('span','sg-name'),name=make('b','',p?.name||data.pokemon[id][0]);
    const label=make('span','sg-pose');
    label.append(make('span','',pose),make('span','sg-stars','★'.repeat(grade)));
    text.id='sg-summary-'+style;
    text.append(name,label);
    const who=make('div','sg-who');
    if(window.AtlasArt?.pokemon?.[id]){
      const image=make('img','');image.src=AtlasArt.pokemon[id];image.width=image.height=42;
      image.alt='';image.loading='lazy';image.decoding='async';who.append(image);
    }
    who.append(text);row.append(who);
    if(!local){
      const meta=make('span','sg-sub');
      meta.append(make('small','',data.pokemon[id][1]),make('small','',collected.has(style)?'已收集':'未收集'));
      row.append(meta,goalButton(style,'sg'));
      return row;
    }
    const enough=local.threshold<=strength;
    const requirement=make('div','sg-sub');
    requirement.append(make('b','',local.title+' · '+format(local.threshold)));
    if(enough)requirement.append(make('small','sg-hit','已达门槛'));
    else requirement.append(make('small','sg-away','还差 '+format(local.threshold-strength)));
    row.append(requirement);
    const controls=make('div','sg-actions');
    const check=button('标记已收集',()=>{
      const saved=records.set(keys[style],true);
      collected=new Set(Array.from(saved,key=>indices.get(key)));
      lastMarked=style;
      updateProgress();filter(true);showGoals();
      focus(body.querySelector('.sg-undo button')||body.querySelector('[data-view="'+view+'"]'));
    });
    check.id='sg-mark-'+style;check.setAttribute('aria-labelledby',check.id+' '+text.id);
    controls.append(check,goalButton(style,'sg'));
    const energy=Math.max(strength,local.threshold);
    if(energy<=1e9){
      const calc=make('a','sg-calc',enough?'按当前能量计算':'按门槛能量计算');
      calc.href='#spawn';calc.id='sg-calc-'+style;
      calc.setAttribute('aria-labelledby',calc.id+' '+text.id);
      calc.onclick=e=>{
        if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
        window.atlasStylePreset={target:Number(id),star:grade,energy,island:Number(area)};
      };
      controls.append(calc);
    }else controls.append(make('small','sg-away','超出计算范围'));
    row.append(controls);return row;
  }
  let pinnedOnly=false;
  function finder(){
    const strip=make('div','sg-search'),field=make('input',''),label=make('label',''),check=make('input','');
    field.type='search';field.placeholder='按名称、编号或睡姿找目标';field.setAttribute('aria-label',field.placeholder);
    field.value=query;field.autocomplete='off';field.id='sb-target-search';
    check.type='checkbox';check.checked=pinnedOnly;label.append(check,'只看已加目标');
    strip.append(field,label);
    const output=make('div','sg-find');
    function populate(){
      const term=clean(query),number=term.replace(/^(?:#|no\.?|全国图鉴|图鉴|编号)0*/,'').replace(/^0+(?=\d)/,'');
      const rows=routes.styles.filter(style=>{
        if(pinnedOnly&&!targets.has(style))return false;
        const [id,,grade]=data.styles[style];
        if(!pinnedOnly&&(sleep.value&&sleep.value!==data.pokemon[id][1]||stars.value&&grade!==+stars.value))return false;
        if(!term)return true;
        if(/^\d+$/.test(number))return String(id)===number||String(dex.get(String(id))?.number)===number;
        return searchStyle(style,term);
      });
      rows.sort((a,b)=>Number(collected.has(a))-Number(collected.has(b))||
        data.styles[a][0]-data.styles[b][0]||data.styles[a][2]-data.styles[b][2]||a-b);
      const note=make('p','sg-note');
      note.append(make('span','',pinnedOnly?'列出已加目标，包含已收集记录。':'跨岛查找，沿用上方的睡眠类型和星级。'),make('b','',format(rows.length)));
      output.replaceChildren(note);
      if(!rows.length){output.append(make('p','sg-empty','没有符合条件的睡姿。'));return}
      pageOf(rows,style=>routeRow(style),output);
    }
    field.oninput=()=>{query=field.value;routePage=0;populate()};
    check.onchange=()=>{pinnedOnly=check.checked;routePage=0;populate()};
    body.append(strip,output);populate();
  }
  function showGoals(){
    const saved=routes.styles.filter(s=>collected.has(s)).length;
    const title=make('span','sg-label');
    title.append(make('strong','','睡姿补全路线'),make('small','','常规睡姿跨岛去重'));
    const all=metric('全岛进度',saved+' / '+routes.styles.length);
    all.append(meter(saved,routes.styles.length));
    heading.replaceChildren(title,all,metric('待收集',routes.styles.length-saved),metric('本地目标',targets.size));
    if(!goals.open)return;
    body.replaceChildren(tabs([['missing','所有缺口'],['goals','目标选岛',targets.size],['find','查找与管理'] ],view,id=>go(id),'view'));
    if(lastMarked!==null&&collected.has(lastMarked)){
      const style=lastMarked,[id,pose,grade]=data.styles[style];
      const undo=make('div','sg-undo'),message=make('span','');
      message.setAttribute('role','status');
      message.append(make('b','',data.pokemon[id][0]),' · ',make('span','',pose),' '+'★'.repeat(grade)+' · ',make('span','','已收集'));
      undo.append(message,button('撤销收集',()=>{
        const saved=records.set(keys[style],false);
        lastMarked=null;collected=new Set(Array.from(saved,key=>indices.get(key)));
        updateProgress();filter(true);showGoals();
        focus(document.getElementById('sg-mark-'+style)||body.querySelector('[data-view="'+view+'"]'));
      }));
      body.append(undo);
    }
    if(view==='find'){finder();return}
    if(strength===null){body.append(make('p','sg-empty','请先修正上方的卡比兽能量。'));return}
    if(view==='goals'&&!targets.size){
      body.append(make('p','sg-empty','先把想收集的睡姿加入目标，再比较哪座岛适合一次补齐多个目标。'),
        button('跨岛找目标',()=>{pinnedOnly=false;query='';go('find')},'sg-primary'));return;
    }
    const report=routes.compare({energy:strength,sleep:sleep.value,stars:stars.value,collected,targets:view==='goals'?targets:null});
    const context=make('div','sg-context');
    context.append(metric('当前能量',format(strength)),metric('睡眠类型',sleep.value||'全部睡眠类型'),
      metric('星级',stars.value?'★'.repeat(+stars.value):'全部星级'),metric('跨岛已达门槛',report.reachable+' / '+report.eligible));
    body.append(context);
    if(!report.eligible){
      body.append(make('p','sg-empty',view==='goals'?'当前条件下没有待收集目标。已收集的目标仍可在管理中查看。':'当前条件下没有待收集的常规睡姿。'));
      if(sleep.value||stars.value)body.append(button('清除睡眠类型和星级',()=>{sleep.value=stars.value='';refreshGoals();filter()}));
      return;
    }
    if(area){
      const selected=report.ranking.find(r=>r.id===area);
      const head=make('div','sg-detail-head');
      head.append(button('返回选岛',()=>go(view),'sg-back'),make('strong','',selected.name));
      body.append(head);
      const list=tabs([['open','已达门槛',selected.open.length],['added','下一段新增',selected.added.length],['missing','全部待收集',selected.missing.length]],detail,id=>{
        detail=id;refreshGoals();focus(body.querySelector('[data-section="'+id+'"]'));
      },'section');
      body.append(list,make('p','sg-note','按宝可梦和星级试算相遇率，同星不同睡姿合并。沿用计算页的睡眠分数和活动设置。'));
      if(!selected[detail].length)body.append(make('p','sg-empty','这组没有待收集的睡姿。'));
      else pageOf(selected[detail],r=>routeRow(r.style,r),body);
      return;
    }
    body.append(make('p','sg-note','沿用上方的睡眠类型和星级，只比较未收集睡姿。达到段位门槛不代表一定遇到，也不等于相遇概率。'));
    const cards=make('div','sg-areas');
    for(const [n,map] of report.ranking.entries()){
      const card=button(null,()=>go(view,map.id,map.open.length?'open':map.added.length?'added':'missing'),'sg-area');
      card.dataset.island=map.id;card.disabled=!map.missing.length;
      const head=make('span','sg-map-name');
      head.append(make('span','sg-index',String(n+1).padStart(2,'0')),make('strong','',map.name));
      if(map.id===island.value)head.append(make('small','','本岛'));
      const figures=make('span','sg-figures');
      figures.append(metric('已达门槛',map.open.length),metric('下一段新增','+'+map.added.length),metric('待收集',map.missing.length));
      const foot=make('span','sg-foot');
      if(!map.missing.length)foot.append(make('span','','本岛无匹配缺口'));
      else if(map.next){
        foot.append(make('span','',map.next.title),make('span','','还差 '+format(map.next.gap)));
        if(!map.added.length&&map.nearest){
          const target=make('span','sg-nearest');
          target.append(make('b','','最近的未收集睡姿'),' · ',make('span','',map.nearest.title),
            ' · ',make('span','','还差 '+format(map.nearest.threshold-strength)));
          foot.append(target);
        }
      }else foot.append(make('span','','已达本岛最高段位'));
      card.append(head,figures,meter(map.open.length,map.missing.length),foot);cards.append(card);
    }
    body.append(cards,make('p','sg-note','先按已达门槛的睡姿数排序，再比下一段新增数、距最近缺口的能量差，最后按岛屿编号排序。'));
    if(view==='goals')body.append(button('管理我的目标',()=>{pinnedOnly=true;query='';go('find')}));
  }
  function result(row) {
    const item = make('li', 'sb-row');
    const canOpen = dex.has(String(row.id)) && typeof window.openAtlasDex === 'function';
    const who = make(canOpen ? 'button' : 'div', 'sb-who');
    if (canOpen) {
      who.type = 'button';
      who.title = '查看' + row.name + '的图鉴资料';
      who.addEventListener('click', () => window.openAtlasDex(String(row.id)));
    }
    const src = window.AtlasArt?.pokemon?.[row.id];
    if (src) {
      const image = document.createElement('img');
      image.width = image.height = 42;
      image.alt = '';
      image.loading='lazy';image.decoding='async';image.src = src;
      who.append(image);
    }
    const caption = make('span', 'sb-caption');
    caption.id='sb-summary-'+row.style;
    caption.append(make('strong', '', row.name), make('small', '', row.sleepType));
    who.append(caption);
    const pose = make('div', 'sb-pose');
    const rating = make('span', 'sb-grade', '★'.repeat(row.grade));
    rating.setAttribute('aria-label', row.grade + ' 星');
    pose.append(make('b', '', row.pose), rating);
    const unlocked = row.threshold <= strength;
    const unlock = make('div', 'sb-unlock');
    unlock.append(make('strong', '', row.title + ' · ' + format(row.threshold)));
    unlock.append(make('small', unlocked ? 'sb-unlocked' : 'sb-deficit', unlocked ? '已解锁' : '还差 ' + format(row.threshold - strength)));
    item.append(who, pose, unlock);
    for (const [key, label] of [['shards','碎片'], ['exp','研究 EXP'], ['candy','糖果']]) {
      const number = make('span', 'sb-prize');
      number.append(make('small', '', label), make('strong', '', format(row[key])));
      item.append(number);
    }
    const check = make('label', 'sb-check');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.dataset.styleId = row.style;
    input.checked = collected.has(row.style);
    input.setAttribute('aria-label', '收集' + row.name + '的' + row.grade + '星' + row.pose);
    check.append(input, make('span', '', input.checked ? '已收集' : '未收集'));
    const actions=make('div','sb-actions');
    actions.append(check,goalButton(row.style,'sb'));
    item.append(actions);
    return item;
  }

  function render() {
    const start = page * pageSize;
    const count = matches.length;
    get('list').replaceChildren(...matches.slice(start, start + pageSize).map(result));
    get('empty').hidden = !!count;
    root.querySelector('.sb-head').hidden = !count;
    root.querySelector('.sb-pagination').hidden = !count;
    if (!count) {
      get('empty').textContent = Number(get('all').textContent)
        ? '该状态下没有匹配的睡姿，切换至「全部」查看。'
        : '当前岛屿没有匹配的睡姿，可换一座岛或清除筛选。';
      return;
    }
    get('prev').disabled = page === 0;
    get('more').disabled = start + pageSize >= count;
    get('page').textContent = (page + 1) + ' / ' + Math.ceil(count / pageSize);
    get('total').textContent = (start + 1) + '–' + Math.min(start + pageSize, count) + ' 条，共 ' + count + ' 条';
  }

  function turnPage(delta) {
    page += delta;
    render();
    get('results').scrollIntoView({block: 'start',behavior:'instant'});
  }
  function resetFilters() {
    exactForm = null;
    search.value = sleep.value = stars.value = collection.value = '';
    order.value = 'near';
    status = 'all';
  }
  function goToRank(index) {
    if (!levels[index]) return;
    energy.value = format(levels[index][1]);
    recalculate();
  }
  for (const [id, map] of Object.entries(data.islands)) island.add(new Option(map.name,id));
  island.addEventListener('change',buildRows);
  rank.addEventListener('change',() => goToRank(rank.selectedIndex));
  get('jump').addEventListener('click',() => goToRank(rankIndex + 1));
  energy.addEventListener('input',recalculate);
  energy.addEventListener('blur',() => { if (strength !== null) energy.value = format(strength); });
  search.addEventListener('input',()=>{exactForm=null;filter();});
  for (const control of [sleep,stars,order,collection]) control.addEventListener('change',()=>{
    if(control===sleep||control===stars)refreshGoals();
    filter();
  });
  document.addEventListener('atlas:translated',()=>{
    if(search.value)filter(true);
    if(goals.open&&query)showGoals();
  });
  get('list').addEventListener('change', markStyle);
  window.addEventListener('storage', event => {
    if(event.key===goalKey||event.key===null){targets=readPlans();updateGoalButtons();showGoals()}
    if (event.key !== storageKey && event.key !== null) return;
    lastMarked=null;
    collected = readCollection();
    updateProgress();
    showGoals();filter(true);
  });
  for (const tab of states) tab.addEventListener('click',() => { status = tab.dataset.status; filter(); });
  get('reset').addEventListener('click',() => { resetFilters(); refreshGoals(); filter(); });
  get('prev').addEventListener('click',() => turnPage(-1));
  get('more').addEventListener('click',() => turnPage(1));
  window.setStyleSearch = (islandId, value, form, star) => {
    const parsed = readStrength(value);
    if (!Object.hasOwn(data.islands, islandId) || parsed === null) return false;
    island.value = String(islandId);
    energy.value = format(parsed);
    resetFilters();
    if (dex.has(String(form))) {
      exactForm = String(form);
      search.value = dex.get(exactForm).name;
      if (/^[1-4]$/.test(star)) stars.value = String(star);
    }
    buildRows();
    return true;
  };
  buildRows();
})();
