(() => {
  'use strict';
  const titles={chance:'至少遇见一次',targetCount:'预计只数',targetCandy:'目标糖果',shards:'梦之碎片',total:'碎片 + 研究 EXP',exp:'研究 EXP',candy:'全体糖果',items:'活动研究物品',stars:'睡姿稀有度',usage:'睡意之力使用率',count:'研究只数'};
  const stars=['一星','二星','三星','四星'];
  const starColors=['#5076da','#099a88','#e38c22','#a563c9'];
  const language=()=>window.AtlasLocale?.lang||'zh-Hans';
  const tr=s=>window.AtlasLocale?.t?.(s,'charts')??s;
  const original=s=>s;
  const compact=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2});
  const file=(parts,ext)=>parts.filter(Boolean).join('-').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_')+'.'+ext;
  const csvRow=values=>values.map(value=>{
    // Commas in translated names and localized incense schedules belong
    // inside a single cell. Never localize machine IDs or numeric fields.
    const s=String(value??'');
    return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
  }).join(',');
  const download=(name,blob)=>{
    const a=document.createElement('a');
    const url=URL.createObjectURL(blob);
    a.download=name;a.href=url;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  const top=(rows,value)=>rows.reduce((p,r)=>!p||value(r)>value(p)?r:p,null);
  function spread(rows,get){
    const bins=new Map();
    for(const r of rows){
      const key=get(r);
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(r);
    }
    return bins;
  }
  const isPercent=k=>k==='chance'||k==='usage';
  const raw=(r,k,s)=>k==='stars'?r.stars[s]:r[k];
  const pair=r=>r.first+(r.second?' + '+r.second:'');
  const csvKeys=['map','energy','first','second','power','count','reduced','chance','targetCount','targetCandy','shards','total','exp','candy','items','usage'];
  const labels={...titles,map:'地图',reduced:'折减只数',energy:'能量',first:'一睡',second:'二睡',power:'睡意之力'};
  window.AtlasResearchChart=(root,spawn,H)=>{
    const {svg,f,icon,mapName,maps,mapColors,models,byId,tab,types,names}=H;
    const $=s=>root.querySelector(s);
    const color=m=>mapColors[maps.indexOf(m)];
    const dot=m=>'<i class="rs-dot" style="--dot:'+color(m)+'"></i>';
    const metrics=spawn?['chance','targetCount','targetCandy','shards','exp','candy','items','stars','count']:['shards','total','candy','exp','items','stars','count'];
    let metric=metrics[0],star=3,usage=false,rows=[],q,partial,axes=[],axis='energy',slice='best',index=0,point=null,selected,grouped,visible=[];
    let hidden=new Set(),limit=50,allRows=false,sort='',desc=true;
    const value=r=>raw(r,metric,star);
    const display=(r,k=metric)=>{
      const n=raw(r,k,star)*(isPercent(k)?100:1);
      if(n>0&&n<.005)return '＜0.01'+(isPercent(k)?'%':'');
      if(isPercent(k)&&n>99.995&&n<99.99999999)return '＞99.99%';
      return f(n,['shards','exp','total'].includes(k)?1:2)+(isPercent(k)?'%':'');
    };
    const itemName=()=>window.AtlasResearchData.itemNames[q.opts.itemId]||'自定义研究物品';
    const title=(t=original)=>metric==='stars'?t(stars[star]+'预计只数'):t(metric==='items'?itemName():titles[metric]);
    const days=()=>q.weekly?[1,2,3,4,5,6,7]:[1];
    const applicable=()=>!q.holiday||[1,10001].includes(q.maps[0]);
    const schedule=(key,second=false)=>days().map(d=>window.AtlasSeries.sessionRates(q,q.maps[0],d,second)[key]);
    const powers=()=>new Set(schedule('dp'));
    const incenseLabel=(s,t=original)=>{
      const list=[s.incense?byId.get(s.incense)?.name:'',s.luck?'幸运':'',s.focus?'专注':''].filter(Boolean).map(t);
      if(!list.length||!q.weekly)return list.join(' + ');
      const latin=t!==original&&['en','ko'].includes(language());
      const date=s.days.length===7?t('全周'):s.days.map(n=>t('周'+'一二三四五六日'[n-1])).join(latin?', ':'、');
      return list.join(' + ')+(latin?' ('+date+')':'（'+date+'）');
    };
    const scents=(t=original)=>q.incenses.map((s,i)=>{
      const label=incenseLabel(s,t);
      return label&&q.incenses.length>1?t(i?'二睡':'一睡')+' '+label:label;
    }).filter(Boolean).join('  ·  ');
    const metricIcon=k=>svg(({chance:'target',targetCount:'people',targetCandy:'candy',shards:'diamond',total:'energy',exp:'sheet',candy:'candy',items:'bag',stars:'star',count:'people'})[k]);
    const summary=(t=original)=>[
      t(names[types.indexOf(q.opts.sleep)])+(q.sleep2&&q.sleep2!==q.opts.sleep?' / '+t(names[types.indexOf(q.sleep2)]):''),
      q.opts.targetStar?q.opts.targetStar+'★':'',
      powers().size>1?t('睡意按日变化'):t('睡意')+' ×'+f(schedule('dp')[0],2),
      q.weekly&&t('全周'),q.opts.camp&&t('露营券'),q.opts.mixed&&applicable()&&t('混池'),
      q.holiday&&applicable()?t('佳节'):q.newYear?t('新年'):''
    ].filter(Boolean).join(' · ');
    const card=(r,k,label)=>'<span><small>'+label+'</small><b>'+display(r,k)+'</b></span>';
    const xKey=r=>axis==='score'?r.first:r.energy;
    const zKey=r=>axis==='score'?r.energy:r.first;
    const formatEnergy=n=>language()==='en'?compact.format(n):n>=1e8?f(n/1e8,2)+tr('亿'):n>=10000?f(n/10000,2)+tr('万'):f(n);
    // A score point and a minute both use 分 in Chinese.
    const scoreUnit=()=>({en:'pts',ja:'点',ko:'점'})[language()]||'分';
    const formatX=x=>axis==='score'?x+' '+scoreUnit():formatEnergy(x);
    const mainLabel=r=>mapName(r.map)+' · '+f(r.energy)+' 能量 · '+pair(r)+' 分';
    const drawButton=(r,n=1)=>'<a data-draw="'+n+'" href="#draw">'+svg('dice')+(r.second?(n===1?'试抽一睡':'试抽二睡'):'试抽一次')+' '+svg('arrow')+'</a>';
    let listener,resizeFrame=0,drawnWidth=0;
    function empty(message){
      listener?.disconnect();
      cancelAnimationFrame(resizeFrame);
      root.innerHTML=message?'<p class="rs-placeholder"></p>':'';
      if(message)root.firstChild.textContent=message;
    }
    function render(result,settings,incomplete){
      empty('');
      rows=result;q=settings;partial=incomplete;point=null;axis='energy';slice='best';hidden.clear();limit=50;allRows=false;sort='';desc=true;
      const energies=spread(rows,r=>r.energy),scores=spread(rows,r=>r.first);
      if(scores.size>1&&energies.size===1)axis='score';
      root.innerHTML='<article class="rs-dashboard"><header><div><h2><i>'+svg('chart')+'</i>'+(spawn?'相遇结果':q.weekly?'全周研究收益':'单晚研究收益')+'</h2></div><div class="rs-export">'+tab('edit',svg('sliders')+'修改条件')+tab('save',svg('save')+(rows.length===1?'存图':'曲线图'))+tab('sheet',svg('sheet')+'长图')+tab('csv',svg('table')+'CSV')+'</div></header>'+
        '<div class="rs-hilight"></div>'+
        (partial?'<p class="rs-warn">计算已中断，仅展示已完成的 '+f(rows.length)+' 组。峰值仅供参考。</p>':'')+
        '<div class="rs-metrics">'+metrics.map(k=>tab('metric:'+k,metricIcon(k)+'<span>'+({chance:'相遇率',targetCount:'预计只数',targetCandy:'目标糖果',shards:'梦之碎片',total:'碎片 + EXP',exp:'研究 EXP',candy:'全部糖果',items:'活动物品',stars:'星级分布',count:'研究只数'})[k]+'</span>')).join('')+'</div>'+
        '<div class="rs-stars" hidden>'+stars.map((s,i)=>tab('star:'+i,s)).join('')+'</div>'+
        '<div class="rs-key"></div>'+
        '<div class="rs-controls"><div class="rs-axis" '+(scores.size<=1||energies.size===1?'hidden':'')+'>'+tab('axis:energy','按能量')+tab('axis:score','按一睡分数')+'</div><select class="rs-slice" aria-label="切换图表分组"></select>'+
        '<label class="rs-check"><input type="checkbox" class="rs-usage" '+(usage?'checked':'')+'><span>显示使用率</span></label></div>'+
        '<div class="rs-graph" role="slider" aria-label="当前采样点" tabindex="0" aria-valuemin="1"></div>'+
        '<div class="rs-cursor">'+tab('prev','‹<i>上一档</i>')+'<span></span>'+tab('next','›<i>下一档</i>')+'</div>'+
        '<div class="rs-read"></div>'+
        '<div class="rs-caption">'+models[q.opts.model]+' · '+({atlas:'公开数据',rice:'宝睡计算器规则',reference:'旧图对照'}[q.opts.profile])+' · '+f(rows.length)+' 组'+(q.opts.model==='mc'?' · 每组 '+f(q.opts.samples)+' 次':'')+
        '<a href="#'+(spawn?'map-rewards':'spawn')+'" data-carry>'+(spawn?'同条件算地图奖励':'同条件查出现率')+' '+svg('arrow')+'</a></div></article>'+
        '<article class="rs-table-card"><header><h3>'+svg('table')+'数据明细</h3><label class="rs-check"><input class="rs-showall" type="checkbox"><span>全部分组</span></label></header>'+
        '<div class="rs-table-wrap" tabindex="0"></div><div class="rs-foot">'+tab('more','加载更多')+'</div></article>';
      $('.rs-usage').onchange=e=>{usage=e.target.checked;refresh(false)};
      $('.rs-showall').onchange=e=>{allRows=e.target.checked;limit=50;table()};
      $('.rs-showall').parentElement.hidden=scores.size<=1||energies.size<=1;
      $('.rs-slice').onchange=e=>{slice=e.target.value;refresh()};
      const graph=$('.rs-graph');
      graph.onkeydown=e=>{
        if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
          e.preventDefault();move(e.key==='Home'?0:e.key==='End'?axes.length-1:index+(e.key==='ArrowRight'?1:-1));
        }
      };
      function seek(e){
        const b=graph.getBoundingClientRect(),x=(e.clientX-b.left-53)/(b.width-(usage?102:68));
        move(Math.round(x*(axes.length-1)));
      }
      graph.onpointerdown=e=>{if(e.button===0){graph.setPointerCapture?.(e.pointerId);seek(e)}};
      graph.onpointermove=e=>{if(e.buttons===1)seek(e)};
      if(window.ResizeObserver){
        listener=new ResizeObserver(()=>{
          cancelAnimationFrame(resizeFrame);
          resizeFrame=requestAnimationFrame(()=>{
            if(graph.isConnected&&graph.clientWidth>80&&graph.clientWidth!==drawnWidth&&axes.length)plot();
          });
        });
        listener.observe(graph);
      }
      refresh();
    }
    function refresh(pick=true){
      for(const b of root.querySelectorAll('[data-cmd*=":"]')){
        const [k,v]=b.dataset.cmd.split(':');
        if(['metric','star','axis'].includes(k))b.setAttribute('aria-pressed',String({metric,star,axis}[k])===v);
      }
      $('.rs-stars').hidden=metric!=='stars';
      const groups=spread(rows,zKey),select=$('.rs-slice');
      select.hidden=groups.size<=1;
      select.innerHTML='<option value="best">'+(axis==='energy'?'每档选最佳分数':'每档选最佳能量')+'</option>'+[...groups].map(([k,v])=>'<option value="'+k+'">'+(axis==='energy'?pair(v[0])+' 分':f(k)+' 能量')+'</option>').join('');
      select.value=slice;
      const shown=rows.filter(r=>!hidden.has(r.map)&&(slice==='best'||+slice===zKey(r)));
      if(!shown.length){hidden.clear();slice='best';refresh();return}
      grouped=new Map();visible=[];
      for(const [m,series] of spread(shown,r=>r.map)){
        const line=new Map();grouped.set(m,line);
        for(const [k,data] of spread(series,xKey)){
          const r=top(data,value);line.set(k,r);visible.push(r);
        }
      }
      axes=[...new Set(visible.map(xKey))].sort((a,b)=>a-b);
      const best=top(visible,value);
      $('.rs-dashboard').classList.toggle('rs-single',rows.length===1);
      const art=spawn?icon(q.opts.target,84):metric==='shards'||metric==='exp'?'<img width="78" height="78" src="./assets/shop/research-'+metric+'.png" alt="">':
        '<span class="rs-reward-icon ri-'+metric+'">'+metricIcon(metric)+'</span>';
      $('.rs-hilight').innerHTML='<div><small>'+(spawn?byId.get(q.opts.target).name+' · ':'')+title()+(visible.length===1?'':' · 最高')+'</small><strong>'+display(best)+'</strong><b>'+mainLabel(best)+'</b>'+
        '<span>'+summary()+'</span>'+(scents()?'<span>熏香 · '+scents()+'</span>':'')+'</div>'+
        '<aside><div class="rs-orbit">'+art+'</div>'+(visible.length===1?'':tab('peak',svg('target')+'定位峰值'))+'</aside>';
      const isMissing=metric==='items'&&!q.opts.itemId&&!Object.keys(q.opts.itemOverrides).length&&!q.opts.itemRates.some(Boolean);
      $('.rs-key').textContent=isMissing?'未选择活动研究物品。可展开「奖励加成与研究物品」设置。':
        spawn&&best.chance===0&&metric==='chance'?'没有算出相遇机会。请检查解锁段位、睡眠类型、活动覆写和模拟次数。':
        (metric==='items'?'仅计每天首次研究，缺少掉落记录时按 0 计。':'')+(slice==='best'&&groups.size>1?'每个点取该岛在当前指标下的最高值。':'')+(rows.length>1&&(metric==='usage'||usage)?'虚线表示平均睡意之力使用率。':'')+
        (q.weekly?'试抽使用周日的能量。':'')+(metric==='total'?'假设研究等级已满，研究 EXP 等额转换。':'');
      $('.rs-key').hidden=!$('.rs-key').textContent;

      if(pick||!axes.includes(point)){point=xKey(best);selected=best.map}
      index=axes.indexOf(point);
      limit=50;plot();readout();table();
    }
    function activeRows(){
      return [...grouped.values()].map(m=>m.get(point)).filter(Boolean).sort((a,b)=>value(b)-value(a));
    }
    function current(){const hits=activeRows();return hits.find(r=>r.map===selected)||hits[0]}
    function move(v,m){
      index=Math.min(axes.length-1,Math.max(0,v));
      point=axes[index];
      selected=m||activeRows()[0].map;
      plot();readout();
    }
    function plot(){
      const graph=$('.rs-graph'),W=Math.max(225,Math.round(graph.clientWidth)),H=W<450?220:265;
      drawnWidth=graph.clientWidth;
      const x0=53,x1=W-(usage?49:15),y0=18,y1=H-34;
      const x=i=>axes.length===1?(x0+x1)/2:x0+(x1-x0)*i/(axes.length-1);
      const peak=Math.max(0.001,value(top(visible,value)));
      const step=10**(Math.floor(Math.log10(peak))-1);
      const ymax=Math.min(isPercent(metric)?1:Infinity,Math.ceil(peak/step/4)*4*step);
      const y=(v,secondary=false)=>y1-v/(secondary?1:ymax)*(y1-y0);
      const parts=['<svg width="100%" viewBox="0 0 '+W+' '+H+'" aria-hidden="true" data-no-translate>'];
      for(let i=0;i<=4;i++){
        const v=ymax*i/4,h=y(v);
        parts.push('<path d="M'+x0+' '+h+'H'+x1+'" stroke="#e0e7f4" stroke-dasharray="3 3"/>',
          '<text x="'+(x0-6)+'" y="'+(h+4)+'" text-anchor="end">'+(isPercent(metric)?f(v*100,2)+'%':v>=10000?formatEnergy(v):f(v,v<1?3:1))+'</text>');
        if(usage)parts.push('<text x="'+(x1+6)+'" y="'+(h+4)+'">'+(25*i)+'%</text>');
      }
      const ticks=Math.min(axes.length,Math.max(2,Math.floor((x1-x0)/82)+1));
      for(let j=0;j<ticks;j++){
        const i=ticks===1?0:Math.round((axes.length-1)*j/(ticks-1));
        const anchor=ticks===1?'middle':!j?'start':j===ticks-1?'end':'middle';
        parts.push('<text x="'+x(i)+'" y="'+(H-9)+'" text-anchor="'+anchor+'">'+formatX(axes[i])+'</text>');
      }
      const coords=(line,get,secondary)=>axes.map((k,i)=>line.has(k)?x(i).toFixed(1)+','+y(get(line.get(k)),secondary).toFixed(2):'').filter(Boolean).join(' ');
      parts.push('<path stroke="#8096c4" d="M'+x(index)+' '+y0+'V'+y1+'" stroke-dasharray="4 3"/>');
      for(const [m,line] of grouped){
        const c=color(m);
        if(grouped.size===1)parts.push('<polygon points="'+x(0)+','+y1+' '+coords(line,value)+' '+x(axes.length-1)+','+y1+'" fill="'+c+'" opacity=".085"/>');
        if(usage)parts.push('<polyline fill="none" points="'+coords(line,r=>r.usage,true)+'" stroke="'+c+'" stroke-dasharray="4 4" stroke-width="1.75" opacity=".7"/>');
        parts.push('<polyline fill="none" points="'+coords(line,value)+'" stroke="'+c+'" stroke-width="2.65" stroke-linecap="round" stroke-linejoin="round"/>');
        for(let i=0;i<axes.length;i++){
          const r=line.get(axes[i]);
          if(!r||i!==index&&axes.length>16)continue;
          parts.push('<circle cx="'+x(i)+'" cy="'+y(value(r))+'" r="'+(i===index?5.5:2.7)+'" stroke="white" stroke-width="'+(i===index?2:1)+'" fill="'+c+'"/>');
        }
      }
      graph.innerHTML=parts.join('')+'</svg>';
      graph.setAttribute('aria-valuemax',axes.length);
      graph.setAttribute('aria-valuenow',index+1);
      graph.setAttribute('aria-valuetext',formatX(point)+' '+mapName(current().map)+' '+display(current()));
    }
    // Only the axis labels use language-specific units. Keep selection,
    // filters, table order, scroll position and loaded row count intact.
    document.addEventListener('atlas:translated',()=>{
      if(root.isConnected&&axes.length&&$('.rs-graph'))plot();
    });
    function readout(){
      const items=activeRows(),r=current();
      $('.rs-cursor span').innerHTML='<b>'+f(r.energy)+'</b> 能量 · '+pair(r)+' 分';
      $('[data-cmd="prev"]').disabled=index===0;
      $('[data-cmd="next"]').disabled=index===axes.length-1;
      const sum=r.stars.reduce((a,b)=>a+b,0);
      const starBar='<div class="rs-stack">'+r.stars.map((x,i)=>'<i style="width:'+(x/sum*100)+'%;background:'+starColors[i]+'"></i>').join('')+'</div>';
      $('.rs-read').innerHTML='<div class="rs-selected"><span>'+metricIcon(metric)+title()+'</span><strong>'+display(r)+'</strong></div>'+
        '<div class="rs-detail"><div class="rs-detail-head"><b>'+dot(r.map)+mapName(r.map)+'</b><span>'+f(r.power)+' 睡意之力</span></div>'+
        '<div class="rs-data">'+(spawn?card(r,'chance','相遇率')+card(r,'targetCount','预计只数')+card(r,'targetCandy','目标糖果'):card(r,'shards','梦之碎片')+card(r,'exp','研究 EXP')+card(r,'candy','糖果'))+
        card(r,'usage','平均使用率')+'</div>'+
        (spawn?'<div class="rs-data rs-secondary">'+card(r,'shards','梦之碎片')+card(r,'exp','研究 EXP')+card(r,'candy','全体糖果')+card(r,'count','研究只数')+'</div>':'<div class="rs-data rs-secondary">'+card(r,'total','碎片 + EXP')+card(r,'count','研究只数')+card(r,'items','活动物品')+card(r,'used','消耗睡意之力')+'</div>')+
        (metric==='stars'||!spawn?starBar+'<div class="rs-star-line">'+stars.map((s,i)=>'<span><i class="rs-dot" style="--dot:'+starColors[i]+'"></i>'+s+' '+f(r.stars[i],2)+'</span>').join('')+'</div>':'')+
        '<div class="rs-drill"><span>'+((q.weekly?'周日试抽':'单次随机模拟')+(r.reduced?' · 第 11 只起折减，共 '+r.reduced+' 只':''))+'</span>'+drawButton(r)+(r.second?drawButton(r,2):'')+'</div></div>';
    }
    function table(){
      let list=allRows?rows:visible;
      const cols=['energy','map','first',...(spawn?['chance','targetCount','targetCandy']:[]),'shards','exp','total','candy','items','count',...stars,'usage'];
      if(sort)list=list.slice().sort((a,b)=>{
        const v=r=>stars.includes(sort)?r.stars[stars.indexOf(sort)]:r[sort];
        return (desc?-1:1)*(v(a)-v(b));
      });
      const max=top(list,value);
      const header=cols.map(k=>'<th scope="col"'+(k===sort?' aria-sort="'+(desc?'descending':'ascending')+'"':'')+'>'+tab('sort:'+k,(k==='first'?'分数':labels[k]||k)+(sort===k?desc?' ↓':' ↑':''))+'</th>').join('');
      const cell=(r,k)=>k==='energy'?f(r.energy):k==='first'?pair(r):k==='map'?dot(r.map)+mapName(r.map):stars.includes(k)?f(r.stars[stars.indexOf(k)],2):display(r,k);
      const body=list.slice(0,limit).map(r=>'<tr>'+cols.map(k=>'<td'+((k===metric||metric==='stars'&&k===stars[star])&&value(r)===value(max)?' class="rs-high"':'')+'>'+cell(r,k)+'</td>').join('')+'</tr>').join('');
      $('.rs-table-wrap').innerHTML='<table><caption>按表头排序 · '+f(Math.min(limit,list.length))+' / '+f(list.length)+' 组 · 横滑查看更多</caption><thead><tr>'+header+'</tr></thead><tbody>'+body+'</tbody></table>';
      $('.rs-foot').hidden=list.length<=limit;
    }
    function csv(){
      const keys=csvKeys.filter(k=>spawn||!['targetCount','chance','targetCandy'].includes(k));
      const pack=(k,second=false)=>schedule(k,second).join(' / ');
      const plans=q.incenses.map(s=>incenseLabel(s,tr));
      const data=rows.map(r=>csvRow([...keys.map(k=>k==='map'?tr(mapName(r.map)):isPercent(k)?(r[k]*100).toFixed(6)+'%':Number(r[k].toFixed(6))),...r.stars.map(v=>Number(v.toFixed(6))),
        tr(spawn?byId.get(q.opts.target).name:'全体'),q.opts.targetStar||tr('全部'),tr(q.opts.sleep),r.second?tr(q.sleep2||q.opts.sleep):'',pack('dp'),
        tr(q.weekly?'每周':'单日'),q.opts.profile,q.opts.model,tr(q.opts.camp?'是':'否'),tr(q.opts.mixed&&applicable()?'是':'否'),
        tr(itemName()),q.opts.asOf||'',tr(q.newYear?(q.newYear===14?'新年第二周':'新年第一周'):q.holiday&&applicable()?'佳节':'自定义'),
        plans[0],plans[1]||'',pack('shards'),pack('exp'),r.second?pack('shards',true):'',r.second?pack('exp',true):'',q.candyBonus*(q.newYear&&q.newYear!==14?1.5:1),r.second?q.candyBonus:'',
        q.opts.model==='mc'?q.opts.samples:'',q.opts.model==='mc'?q.seed:'']));
      data.unshift(csvRow([...keys.map(k=>labels[k]),...stars,'对象','星级','一睡类型','二睡类型','睡意倍率','范围','规则','模型','露营券','混池','物品','对照日期','活动','一睡熏香','二睡熏香','一睡碎片倍率','一睡研究经验倍率','二睡碎片倍率','二睡研究经验倍率','一睡糖果倍率','二睡糖果倍率','模拟次数','随机种子'].map(tr)));
      const filename=file([tr('眠岛手记'),tr(spawn?byId.get(q.opts.target).name:'地图奖励'),partial&&tr('部分')],'csv');
      download(filename,new Blob(['\ufeff'+data.join('\r\n')],{type:'text/csv;charset=utf-8'}));
    }
    async function png(detailed=false){
      const r=current(),lines=activeRows();
      const filename=file([tr('眠岛手记'),title(tr),tr(mapName(r.map)),detailed&&tr('明细')],'png');
      const includeChoice=slice==='best'&&new Set(visible.map(zKey)).size>1;
      const fields=spawn?['chance','targetCount','targetCandy']:['shards','exp','candy'];
      if(!fields.includes(metric))fields[2]=metric;
      if(grouped.size>4)fields.splice(0,3,metric);
      // Three metrics per island would leave 62 px per value in a four-way
      // comparison. Stack the metrics, keeping one column per island instead.
      const stacked=grouped.size>=3&&fields.length>1;
      const rowHeight=stacked?(includeChoice?92:72):includeChoice?56:40;
      const base=795+Math.ceil(lines.length/2)*58;
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),w=960;
      const fallback=({'zh-Hant':'"PingFang TC", "Microsoft JhengHei"',ja:'"Hiragino Sans", "Yu Gothic"',ko:'"Apple SD Gothic Neo", "Malgun Gothic"'})[language()]||'"PingFang SC", "Microsoft YaHei"';
      const font=(size,bold)=>bold+' '+size+'px Nunito, '+fallback+', sans-serif';
      const measure=(s,size,bold=800)=>{ctx.font=font(size,bold);return ctx.measureText(String(s)).width};
      const split=(s,size)=>{
        const rows=[];
        for(const part of s.split(/\s+·\s+/)){
          const last=rows.length-1,combined=rows[last]+' · '+part;
          if(last>=0&&measure(combined,size)<=860)rows[last]=combined;
          else rows.push(part);
        }
        return rows;
      };
      const info=split(summary(tr)+' · '+tr(models[q.opts.model]),22);
      const shortSunday=({en:'Sun',ja:'日曜'})[language()];
      const incense=scents(s=>s==='周日'&&shortSunday?shortSunday:tr(s));
      const perfume=incense?split(tr('熏香')+' · '+incense,20):[];
      const extra=Math.max(0,info.length+perfume.length-2)*31;
      const h=base+extra+(detailed?150+axes.length*rowHeight:0);
      // Stay below mobile canvas area limits on a grid of up to 201 rows.
      const scale=Math.min(2,Math.sqrt(14000000/(w*h)),15000/h);
      canvas.width=Math.floor(w*scale);canvas.height=Math.floor(h*scale);
      ctx.scale(scale,scale);
      const paint=(x,y,w,h,c,r=24)=>{ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()};
      const text=(s,x,y,size=24,c='#23345c',bold=800,align='left',width=w-90)=>{
        const natural=measure(s,size,bold);
        if(natural>width)ctx.font=font(Math.max(size*.72,size*width/natural),bold);
        ctx.fillStyle=c;ctx.textAlign=align;ctx.fillText(s,x,y,width);
      };
      // Keep the legend and table in sync even when one name fits in full.
      const areaName=m=>tr(mapName(m)).replace(/\s*\(Expert\)$/,' EX');
      // Balance up to two lines before shrinking text. Keep EX attached to
      // the island name and avoid splitting Latin words.
      const heading=(s,x,y,size,ink,width)=>{
        let parts=[s],widest=measure(s,size,900);
        if(widest>width){
          // CJK island names have no spaces. Wrap the terrain descriptor
          // as a unit so ワカクサ and ラピスラズリ stay intact.
          const place=s.match(/^(.+?)(本島|砂浜|洞窟|雪原|湖畔|旧発電所|渓谷|旧发电厂|舊發電廠)(?: EX)?$/);
          const words=place?[place[1],s.slice(place[1].length)]:s.includes(' ')?s.split(/\s+/):/[A-Za-z]/.test(s)?[s]:Array.from(s);
          const sep=!place&&s.includes(' ')?' ':'';
          for(let i=1;i<words.length;i++){
            const pair=[words.slice(0,i).join(sep),words.slice(i).join(sep)];
            const max=Math.max(...pair.map(v=>measure(v,size,900)));
            if(max<widest){widest=max;parts=pair}
          }
        }
        const fit=Math.min(size,size*width/(widest||1));
        parts.forEach((line,i)=>text(line,x,y+(i-(parts.length-1)/2)*(fit+3),fit,ink,900,'center',width));
      };
      const sky=ctx.createLinearGradient(0,0,w,240+extra);
      sky.addColorStop(0,'#132859');sky.addColorStop(.65,'#3b58c5');sky.addColorStop(1,'#6389dd');
      paint(0,0,w,h,'#eff4ff',0);paint(0,0,w,250+extra,sky,0);
      text(tr('眠岛手记')+'     /     '+tr('睡眠研究'),48,54,23,'#c5d9ff');
      text([spawn&&tr(byId.get(q.opts.target).name),title(tr),partial&&tr('部分')].filter(Boolean).join(' · '),48,118,42,'white',900,'left',860);
      const firstLine=info.length+perfume.length>1?155:172;
      info.forEach((s,i)=>text(s,48,firstLine+i*31,22,'#e3edff'));
      perfume.forEach((s,i)=>text(s,48,firstLine+(info.length+i)*31,20,'#ffeaab'));
      const label=tr(axis==='score'?'一睡分数':'卡比兽能量');
      ctx.translate(0,extra);
      paint(30,206,900,h-extra-282,'white');
      text(tr(mapName(r.map))+'   ·   '+f(r.energy)+' '+tr('能量')+'   ·   '+pair(r)+' '+scoreUnit(),63,260,24,'#23345c',800,'left',570);
      text(display(r),897,264,36,'#2c55be',950,'right',254);
      const b=[114,305,859,610];
      const mkx=i=>axes.length===1?(b[0]+b[2])/2:b[0]+(b[2]-b[0])*i/(axes.length-1);
      const ymax=Math.min(isPercent(metric)?1:Infinity,Math.max(.0001,value(top(visible,value))*1.06));
      const mky=n=>b[3]-(b[3]-b[1])*n/ymax;
      for(let i=0;i<5;i++){
        const z=ymax*i/4;
        paint(b[0],mky(z),b[2]-b[0],1,'#d1dff1',0);
        text(isPercent(metric)?f(z*100,2)+'%':z>=1e4?formatEnergy(z):f(z,2),b[0]-8,mky(z)+6,17,'#435783',700,'right',76);
      }
      for(let i=0;i<Math.min(axes.length,6);i++){
        const j=axes.length===1?0:Math.round(i*(axes.length-1)/Math.min(5,axes.length-1));
        text(formatX(axes[j]),mkx(j),b[3]+32,18,'#526890',700,'center',124);
      }
      for(const [m,line] of grouped){
        ctx.lineWidth=4;ctx.strokeStyle=color(m);ctx.beginPath();
        axes.forEach((k,i)=>{if(line.has(k))ctx.lineTo(mkx(i),mky(value(line.get(k))))});
        ctx.stroke();
        if(line.has(point))paint(mkx(index)-7,mky(value(line.get(point)))-7,14,14,color(m),7);
      }
      text(label+(includeChoice?'   ·   '+tr('各档最优'):''),480,686,19,'#536687',700,'center');
      lines.forEach((a,i)=>{
        const x=i%2?501:64,y=733+Math.floor(i/2)*58;
        paint(x,y-18,18,18,color(a.map),9);
        const space=322-Math.min(160,measure(display(a),24,900));
        text(areaName(a.map),x+33,y,22,'#354776',800,'left',space);
        text(display(a),x+368,y,24,color(a.map),900,'right',160);
      });
      if(detailed){
        const left=stacked?317:164,area=(916-left)/grouped.size,cw=area/fields.length;
        const members=Array.from(grouped.keys());
        const y=base-50,head=y+88+rowHeight/2;
        const description=k=>tr(k==='chance'?'相遇率':k==='items'?'研究物品':k==='total'?'碎片 + EXP':k===metric?title():titles[k]);
        const single=fields.length===1,choiceLabel=tr(axis==='score'?'能量':'一睡分数');
        const mid=j=>left+(j+.5)*area;
        heading(label,103,y+51,16,'#405680',106);
        if(single){
          text(title(tr),left+6,y+12,18,'#274782',900,'left',435);
          if(includeChoice)text(tr('各档最优')+' · '+choiceLabel,912,y+12,15,'#536687',700,'right',296);
        }
        members.forEach((m,j)=>{
          const size=single?15:stacked?18:21;
          heading(areaName(m),mid(j),y+(single?54:stacked?49:25),size,color(m),area-8);
          if(!stacked&&!single)fields.forEach((k,i)=>heading(description(k),left+area*j+cw*(i+.5),y+61,16,'#546489',cw-9));
          paint(left+j*area+6,y+78,area-12,3,color(m),1.5);
        });
        axes.forEach((x,i)=>{
          const lineY=head+i*rowHeight;
          if(i%2===0)paint(46,lineY-rowHeight/2,868,rowHeight,'#f0f5ff',5);
          text(axis==='score'?formatX(x):f(x),152,lineY+6,17,'#3f537f',800,'right',100);
          const rowY=n=>lineY-rowHeight/2+20+n*21;
          if(stacked){
            fields.forEach((k,n)=>text(description(k),168,rowY(n),15,'#42567b',k===metric?900:700,'left',142));
            if(includeChoice)text(choiceLabel,168,rowY(3),14,'#657597',700,'left',142);
          }
          members.forEach((m,j)=>{
            const row=grouped.get(m).get(x);
            if(!row)return;
            fields.forEach((k,n)=>text(display(row,k),stacked?mid(j):left+area*j+cw*(n+.5),
              stacked?rowY(n):lineY+(includeChoice?-3:6),18,k===metric?color(m):'#293a61',k===metric?950:700,'center',(stacked?area:cw)-8));
            if(includeChoice)text(axis==='score'?f(row.energy)+(stacked||single?'':' '+tr('能量')):pair(row)+' '+scoreUnit(),
              mid(j),stacked?rowY(3):lineY+17,14,'#657597',700,'center',area-8);
          });
        });
      }
      text(tr('按公开数据估算   ·   游戏实际结果可能不同'),48,h-extra-30,18,'#5b6c8d',800,'left',660);
      text('SLEEP  ATLAS',904,h-extra-30,20,'#3753b0',950,'right');
      canvas.toBlob(b=>{if(b)download(filename,b)},'image/png');
    }
    root.addEventListener('click',e=>{
      const a=e.target.closest('a[data-draw]');
      if(a){
        if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey)window.atlasDrawOptions=window.AtlasSeries.drawOptions(q,current(),a.dataset.draw==='2');
        return;
      }
      const b=e.target.closest('button[data-cmd]');if(!b)return;
      const [cmd,k]=b.dataset.cmd.split(':');
      switch(cmd){
        case 'metric':metric=k;refresh();break;
        case 'star':star=+k;refresh();break;
        case 'axis':axis=k;slice='best';refresh();break;

        case 'peak':{const r=top(visible,value);move(axes.indexOf(xKey(r)),r.map);break}
        case 'next':move(index+1);break;
        case 'prev':move(index-1);break;
        case 'sort':desc=sort!==k||!desc;sort=k;table();break;
        case 'more':limit+=100;table();break;
        case 'save':png();break;
        case 'sheet':png(true);break;
        case 'csv':csv();break;
      }
    });
    return {render,empty};
  };
})();
