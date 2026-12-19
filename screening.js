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
