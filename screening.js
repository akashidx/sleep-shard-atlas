(() => {
  const by=id=>document.getElementById(id), catalog=new Map(ENCOUNTER_CATALOG.map(x=>[String(x.id),x]));
  const dex=new Map(AtlasDex.map(x=>[String(x.id),x])), engine=AtlasEval;
  const fmt=(n,d=0)=>n.toLocaleString('zh-CN',{maximumFractionDigits:d});
  const panel=document.createElement('div');
  panel.className='ls-panel';
  panel.innerHTML='<div class="ls-links"><button type="button" id="ls-toggle" aria-expanded="false" aria-controls="ls-body">值得继续抓吗？ <span>⌄</span></button><button type="button" id="ls-compare">同种排名</button><button id="ls-team" type="button">加入队伍</button></div>'+
   '<div id="ls-body" hidden><h4>下一只超过当前个体的机会</h4><div class="ls-settings"><label>产出目标<select id="ls-goal"><option value="0">优于当前</option><option value="5">至少高 5%</option><option value="10">至少高 10%</option><option value="20">至少高 20%</option><option value="30">至少高 30%</option></select></label><label><input id="ls-bonus" type="checkbox">须有帮手奖励</label></div>'+
   '<div id="ls-result" role="status"></div><p id="ls-explain"></p>'+
   '<div id="ls-hunt"><h4>去哪里遇到它</h4><div class="ls-settings"><label>卡比兽能量<input id="ls-energy" inputmode="numeric" type="text"></label><button type="button" id="ls-sync">沿用单晚速查</button></div><p id="ls-hint"></p><div id="ls-pools"></div></div><p id="ls-nodata"></p></div>';
  let state=getRating(),p,entry;
  const toggle=byPanel('toggle'),body=byPanel('body'),energy=byPanel('energy');
  function byPanel(id){return panel.querySelector('#ls-'+id)}
  const setPanel=document.createElement('details');
  setPanel.id='rt-odds';
  setPanel.innerHTML='<summary>副技能组合概率</summary>'+
    '<div class="ls-set-content"><p>最多选择 5 项，须在同一只伙伴上同时解锁。顺序不限。</p>'+
    '<div class="ls-set-actions"><button type="button" id="ls-copy">沿用当前副技能</button>'+
    '<button type="button" id="ls-reset">清空选择</button><b id="ls-count"></b></div>'+
    '<div id="ls-skills" role="group" aria-label="目标副技能"></div>'+
    '<div class="ls-set-fields"><label>金色副技能保底<select id="ls-locks">'+
      '<option value="0">无保底</option><option value="1">第 1 个</option><option value="2">前 2 个</option><option value="3">前 3 个</option></select></label>'+
      '<label>招募只数<input id="ls-trials" type="text" inputmode="numeric" value="10" maxlength="5"></label></div>'+
    '<div id="ls-chance" role="status"></div>'+
    '<p>按本站金、蓝、白副技能权重逐槽抽取，不重复。每只独立，保底设置固定。仅估算副技能，不含性格、食材或相遇概率。</p>'+
    '<p>这里的试算不会改变评级。固定或自选副技能的伙伴不适用。</p></div>';
  panel.append(setPanel);
  const chosen=new Set(),buttons=new Map();
  const targetList=byPanel('skills'),locks=byPanel('locks'),trials=byPanel('trials'),output=byPanel('chance');
  function node(tag,text){
    const el=document.createElement(tag);el.textContent=text;return el;
  }
  for(const {id,name} of engine.subskills){
    if(!id)continue;
    const btn=node('button',name);
    btn.type='button';btn.dataset.oddsSkill=id;
    btn.onclick=()=>{if(!chosen.delete(id)&&chosen.size<5)chosen.add(id);drawOdds()};
    buttons.set(id,btn);targetList.append(btn);
  }
  const percent=v=>v===0?'0%':v<.000001?'<0.0001%':v>.999999?'>99.9999%':fmt(100*v,v<.001||v>.999?4:2)+'%';
  function drawOdds(){
    if(!setPanel.open)return;
    for(const [id,btn] of buttons){
      btn.disabled=chosen.size>=5&&!chosen.has(id);
      btn.setAttribute('aria-pressed',String(chosen.has(id)));
    }
    byPanel('count').textContent=chosen.size+' / 5';
    byPanel('reset').disabled=!chosen.size;
    byPanel('copy').disabled=!state.config.subskills.some(id=>buttons.has(id));
    output.replaceChildren();
    const value=trials.value.trim().normalize('NFKC');
    const ok=/^[0-9]{1,4}$/.test(value)&&Number(value)>0;
    trials.setAttribute('aria-invalid',String(!ok));
    if(!ok){output.append(node('p','招募只数请填 1 到 9999 的整数。'));return}
    if(!chosen.size){output.append(node('p','选中目标副技能后，查看各等级的概率。'));return}
    const table=document.createElement('table');
    const head=table.createTHead().insertRow();
    for(const key of ['解锁等级','单只命中','至少一只命中'])head.append(node('th',key));
    const rows=table.createTBody();
    for(const {level,single,repeat,reason} of engine.skillSetOdds([...chosen],+locks.value,+value)){
      const tr=rows.insertRow(),title=node('th','Lv.'+level);
      title.scope='row';tr.append(title);
      if(reason){
        const cell=tr.insertCell();cell.colSpan=2;
        cell.textContent=reason==='gold'?'保底占用了所需的非金色槽位':'已解锁槽位不足';
      }else{
        tr.insertCell().textContent=percent(single);
        tr.insertCell().textContent=percent(repeat);
      }
    }
    output.append(table);
  }
  function copySkills(){
    chosen.clear();
    for(const id of state.config.subskills)if(buttons.has(id))chosen.add(id);
    locks.value=String(state.config.goldLocks||0);drawOdds();
  }
  byPanel('copy').onclick=copySkills;
  byPanel('reset').onclick=()=>{chosen.clear();drawOdds()};
  locks.onchange=trials.oninput=drawOdds;
  let initialized=false;
  setPanel.ontoggle=()=>{
    if(!setPanel.open)return;
    if(!initialized){initialized=true;copySkills()}
    else drawOdds();
  };
  function sync(){
    energy.value=by('finder-strength').value;
    renderMap();
  }
  function renderMap(){
    if(!entry)return;
    const pools=byPanel('pools'),hint=byPanel('hint');
    pools.replaceChildren();
    const key=AtlasBoot.sleep[entry.sleep];
    if(!AtlasBoot.has(key)){
      hint.textContent='正在加载相遇概率…';
      const target=entry;
      AtlasBoot.need(key).then(()=>{
        if(entry===target&&!body.hidden)renderMap();
      },()=>{
        if(entry!==target)return;
        hint.textContent='相遇概率加载失败。';
        const b=document.createElement('button');b.type='button';b.textContent='重试';b.onclick=renderMap;
        pools.replaceChildren(b);
      });
      return;
    }
    const text=energy.value.replace(/[,， ]/g,'');
    const n=Number(text),first=entry.series[0].rows;
    if(!/^\d+$/.test(text)||n>first.at(-1)[0]){
      hint.textContent='请填写 0 至 '+fmt(first.at(-1)[0])+' 的整数能量。';return;
    }
    const best=entry.series.map(({island,rows,simulated})=>{
      const row=rows.reduce((a,b)=>Math.abs(a[0]-n)<=Math.abs(b[0]-n)?a:b);
      return {island,row,simulated};
    }).sort((a,b)=>b.row[1]-a.row[1]);
    hint.textContent=entry.name+' · '+entry.sleep+' · 睡眠 100 分，按最近采样点显示单晚相遇概率。';
    for(const {island,row,simulated} of best){
      const bar=document.createElement('div');
      bar.className='ls-island';
      const title=document.createElement('span'),value=document.createElement('strong'),mark=document.createElement('small'),track=document.createElement('i');
      title.textContent=island;value.textContent=row[1].toFixed(2)+'%';mark.textContent=(simulated?'模拟':'原表')+' · '+fmt(row[0]);
      track.style.setProperty('--chance',row[1]+'%');
      bar.append(title,mark,value,track);pools.append(bar);
    }
  }
  function renderTarget(){
    const higher=Number(byPanel('goal').value),hb=byPanel('bonus').checked;
    const r=engine.screening(p,state.config,higher,hb);
    if(!r)return;
    const goal=byPanel('goal');
    for(const o of goal.options)o.disabled=o.value!=='0'&&!r.relativeAvailable;
    if(!r.relativeAvailable)goal.value='0';
    const msg=byPanel('result'),note=byPanel('explain');
    const val=document.createElement('b');val.textContent=r.probability>0&&r.probability<0.0001?'<0.01%':(100*r.probability).toFixed(2)+'%';
    msg.replaceChildren(val,'　'+fmt(r.count)+' / '+fmt(r.samples)+' 组符合');
    note.textContent=(r.relativeAvailable?'':'当前值为 0，无法按百分比提升，只比较是否更高。')+'同种、同食材组合与同等培养条件下，'+r.label+(higher&&r.relativeAvailable?'至少达到 ':'超过 ')+fmt(r.threshold,2)+(hb?' 且已解锁帮手奖励':'')+'。概率按金蓝白技能的抽取权重估算，不含遇见、捕获或抽到指定食材的概率。';
  }
  function update(){
    p=dex.get(state.id);
    entry=catalog.get(state.id.split('-')[0]);
    const dest=document.querySelector('#rt-results .rt-verdict');
    if(!dest)return;
    dest.append(panel);
    if(initialized)drawOdds();
    if(body.hidden)return;
    byPanel('hunt').hidden=!entry;
    byPanel('nodata').hidden=!!entry;
    byPanel('nodata').textContent=entry?'':'该形态没有常规岛屿相遇表。';
    renderTarget();renderMap();
  }
  toggle.onclick=()=>{
    body.hidden=!body.hidden;
    toggle.setAttribute('aria-expanded',String(!body.hidden));
    if(!energy.value)energy.value=by('finder-strength').value;
    update();
  };
  byPanel('goal').onchange=byPanel('bonus').onchange=renderTarget;
  energy.oninput=renderMap;
  energy.onblur=()=>{const v=energy.value.replace(/[,， ]/g,'');if(/^\d+$/.test(v)&&Number.isSafeInteger(+v))energy.value=fmt(+v)};
  byPanel('sync').onclick=sync;
  byPanel('team').onclick=()=>window.addTeamMember(state.id,state.config);
  byPanel('compare').onclick=()=>by('sr-matrix')?.scrollIntoView({block:'start'});
  document.addEventListener('atlas:rating',event=>{state=event.detail;update()});
  update();
})();
