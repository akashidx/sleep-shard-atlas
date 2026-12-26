/* Ordinary + one 2x event. Prices and per-Candy EXP come from SleepXP, not a copied level table. */
(function (root) {
  'use strict';

  // Split at every change of EXP per Candy. Within a band a boost advances exactly two
  // normal units. If k units reach the boundary, the crossing step ends at k or k+1.
  // k+1 must be a boost starting at k-1. At the final goal its overshoot is dominated
  // by a normal last Candy. This enumerates all other possible cross-band carries.
  function paths(X,start,goal,nature,mode) {
    const table=[];
    for (let lv=start.level;lv<goal;lv++){
      const s=X.create(start.group,lv);
      const n=X.candy(s,1,nature,'normal'), b=X.candy(s,1,nature,mode);
      const unit=n.exp+n.overflow;
      if(b.exp+b.overflow!==2*unit)throw new RangeError('Unsupported EXP ratio');
      table[lv]={xp:s.total,unit,normal:n.shards,boost:b.shards};
    }
    table[goal]={xp:X.create(start.group,goal).total};
    const paths=[];
    function visit(level,total,prefix){
      const unit=table[level].unit;
      let end=level+1;
      while(table[end].unit===unit)end++;
      const prices=[];
      for(let xp=total,lv=level;xp<table[end].xp;xp+=unit){
        while(xp>=table[lv+1].xp)lv++;
        prices.push(table[lv]);
      }
      const k=prices.length;
      const exact=[...prefix,{prices}];
      if(end===goal){paths.push(exact);return;}
      visit(end,total+k*unit,exact);
      visit(end,total+(k+1)*unit,[...prefix,{prices:prices.slice(0,-1),forced:prices[k-1]}]);
    }
    visit(start.level,start.total,[]);
    return paths;
  }

  // On each path, replacing two adjacent normal units with one boost costs a
  // non-negative premium. We want exactly k disjoint pairs with minimum total premium.
  // For a cheapest edge e an optimum either takes e or takes BOTH its neighbors:
  // otherwise exchanging the sole conflicting edge (or any edge) for e never costs more.
  // Charge e now and contract that triple. The new edge L+R-e can undo e and take
  // L,R instead. Removing a boundary pair needs no undo edge. This proves the
  // recurrence for all cardinalities. Trace undo edges backwards to recover the steps.
  function match(parts,needed,wallet) {
    const edges=[],heap=[];
    function earlier(a,b){
      const diff=edges[a].cost-edges[b].cost;
      return diff<0 || (diff===0 && a<b);
    }
    function insert(edge){
      const id=edges.push(edge)-1;
      let i=heap.length;
      while(i>0){
        const parent=(i-1)>>1;
        if(!earlier(id,heap[parent]))break;
        heap[i]=heap[parent];i=parent;
      }
      heap[i]=id;
      if(edge.left>=0)edges[edge.left].right=id;
      if(edge.right>=0)edges[edge.right].left=id;
      return id;
    }
    function pop(){
      const id=heap[0],last=heap.pop();
      if(heap.length){
        let i=0;
        while(i*2+1 < heap.length){
          let j=i*2+1;
          if(j+1<heap.length && earlier(heap[j+1],heap[j]))j++;
          if(!earlier(heap[j],last))break;
          heap[i]=heap[j];i=j;
        }
        heap[i]=last;
      }
      return id;
    }
    let units=0,forced=0,cost=0,capacity=0;
    for(const {prices,forced:last} of parts){
      let left=-1;
      for(let j=0;j<prices.length;j++){
        const p=prices[j];
        cost+=p.normal;
        if(j+1===prices.length)continue;
        const premium=p.boost-p.normal-prices[j+1].normal;
        if(premium<0)throw new RangeError('Unsupported price ratio');
        left=insert({cost:premium,left,right:-1,index:units+j});
      }
      units+=prices.length;
      capacity+=Math.floor(prices.length/2);
      if(last){forced++;cost+=last.boost;}
    }
    const {stock,limit}=needed;
    const required=stock===undefined?0:Math.max(0,units+forced-stock);
    const extra=Math.min(capacity,limit-forced,stock===undefined?Infinity:required);
    const feasibility={
      minCandy:units+forced-capacity,
      requiredLimit:required<=capacity?required+forced:Infinity
    };
    if(forced>limit)return feasibility;
    let pairs=0;
    while(heap.length && pairs<extra){
      const id=pop(),e=edges[id];
      if(e.deleted)continue;
      if(stock===undefined && cost+e.cost>wallet)break;
      cost+=e.cost;pairs++;
      e.selected=true;e.deleted=true;
      const l=edges[e.left],r=edges[e.right];
      if(l)l.deleted=true;
      if(r)r.deleted=true;
      if(l&&r){
        insert({cost:l.cost+r.cost-e.cost,left:l.left,right:r.right,undo:[e.left,id,e.right]});
      }else{
        if(l && l.left>=0)edges[l.left].right=-1;
        if(r && r.right>=0)edges[r.right].left=-1;
      }
    }
    const chosen=new Uint8Array(units);
    for(let i=edges.length-1;i>=0;i--){
      const edge=edges[i];
      if(!edge.selected)continue;
      if(edge.undo){
        for(const j of edge.undo)edges[j].selected=!edges[j].selected;
      }else chosen[edge.index]=1;
    }
    return {...feasibility,chosen,cost,boost:pairs+forced,count:units+forced-pairs};
  }

  function optimise(X,{start,goal,nature='normal',mode='mini',stock,wallet,limit,used=0,shards=0}) {
    if(!['mini','boost'].includes(mode))throw new TypeError('Unknown boost');
    for(const n of [stock,wallet,limit,used,shards]){
      if(n!==undefined && (!Number.isSafeInteger(n)||n<0))throw new RangeError('Invalid budget');
    }
    start=X.create(start.group,start.level,start.remaining);
    if(!Number.isInteger(goal) || goal<=start.level || goal>X.cap)throw new RangeError('Invalid goal');
    const budget=wallet===undefined?Infinity:wallet-shards;
    const needed={stock:stock===undefined?undefined:stock-used,limit:limit??Infinity};
    let best,minCandy=Infinity,requiredLimit=Infinity;
    const better=(r,b)=>{
      if(stock===undefined)return r.shardGap-b.shardGap || r.count-b.count || r.cost-b.cost;
      return r.candyGap-b.candyGap || r.cost-b.cost || r.count-b.count;
    };
    for (const parts of paths(X,start,goal,nature,mode)){
      const r=match(parts,needed,budget);
      minCandy=Math.min(minCandy,r.minCandy);
      requiredLimit=Math.min(requiredLimit,r.requiredLimit);
      if(!r.chosen)continue;
      r.candyGap=stock===undefined?0:Math.max(0,r.count-needed.stock);
      r.shardGap=Math.max(0,r.cost-budget);
      if(!best || better(r,best)<0)best={...r,parts};
    }
    const {chosen,count,cost,boost,candyGap,shardGap}=best;
    const steps=[];
    function take(key){
      const last=steps.at(-1);
      if(last && last.mode===key)last.qty++;
      else steps.push({mode:key,qty:1});
    }
    let pos=0;
    for(const {prices,forced} of best.parts){
      const end=pos+prices.length;
      while(pos<end){
        if(chosen[pos]){take(mode);pos+=2;}
        else {take('normal');pos++;}
      }
      if(forced)take(mode);
    }
    // Replay every recommended batch through the actual calculator before display.
    let current=start,actualCost=0,actualCandy=0;
    for(const batch of steps){
      const run=X.candy(current,batch.qty,nature,batch.mode);
      batch.from=current.level;batch.to=run.state.level;batch.cost=run.shards;
      current=run.state;actualCost+=run.shards;actualCandy+=run.used;
    }
    if(current.level<goal || actualCost!==cost || actualCandy!==count){
      throw new Error('Training replay mismatch');
    }
    const normal=X.target(start,goal,nature,'normal');
    const boosted=X.target(start,goal,nature,mode);
    return {count,cost,boost,regular:count-boost,candyGap,shardGap,possible:!candyGap&&!shardGap,steps,
      state:current,normal,boosted,minCandy,requiredLimit:Number.isFinite(requiredLimit)?requiredLimit:null};
  }


  function mount(X,anchor,plan) {
    const t=s=>root.AtlasLocale?.t(s,'xp')||s;
    const fmt=n=>n.toLocaleString(root.AtlasLocale?.lang||'zh-Hans');
    const delta=n=>(n>0?'+':n<0?'−':'±')+fmt(Math.abs(n));
    const node=(tag,cls='',value='')=>{
      const e=document.createElement(tag);
      if(cls)e.className=cls;
      if(value!=='')e.textContent=String(value);
      return e;
    };
    const label=(tag,cls,key)=>{
      const e=node(tag,cls,t(key));
      e.dataset.xmText=key;return e;
    };
    const box=node('details','xp-compare xm');
    box.id=plan?'xp-plan-mix':'xp-q-mix';
    box.setAttribute('translate','no');box.dataset.noTranslate='';
    const summary=node('summary'),head=node('small');
    summary.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 6h2c6 0 6 12 12 12h3m-3-3 3 3-3 3M4 18h2c2 0 3-1 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3"/></svg>';
    summary.append(label('span','','糖果增强优化'),head);
    const body=node('div','xp-compare-body xm-body');
    const feedback=node('p','xm-feedback');
    const section=node('div','xm-section');
    const intro=label('p','',plan?
      '从计划结束时继续。下方费用只列追加用量，缺口包含原计划花费。':
      '沿用上方的等级、剩余 EXP 和经验性格。这里单独选择一种活动与普通糖果混用。');
    const balance=node('p','xm-balance');
    const fields=node('div','xm-fields');
    const wrap=(field,title,key)=>{
      const l=node('label');
      field.id=box.id+'-'+key;
      l.append(label('span','',title),field);fields.append(l);
      return field;
    };
    const number=(title,key)=>{
      const f=node('input');
      f.type='number';f.min='0';f.step='1';f.max=String(Number.MAX_SAFE_INTEGER);f.inputMode='numeric';
      return wrap(f,title,key);
    };
    const event=wrap(node('select'),'增强方式','mode');
    for(const [key,title] of [['mini','迷你糖果增强'],['boost','糖果增强']]){
      const opt=label('option','',title);opt.value=key;event.append(opt);
    }
    const quota=number('剩余可增强颗数','limit');
    const candies=plan?null:number('可用糖果','stock');
    const funds=plan?null:number('可用梦之碎片','wallet');
    const inputs=[quota,candies,funds].filter(Boolean);
    const rate=node('p','xm-rates');
    const priority=label('p','','填糖果库存时，先满足库存限制，再省碎片。糖果留空时，在碎片预算内优先少用糖果。碎片或额度留空表示不限。');
    const note=label('p','','增强仅在对应活动开放。请填达到目标前还能增强的总颗数，分天执行时自行核对每日上限。');
    const submit=label('button','xm-submit','计算混合方案');
    submit.type='button';
    const output=node('div','xm-output');output.setAttribute('aria-live','polite');
    section.append(intro,balance,fields,rate,priority,note,submit,output);
    body.append(feedback,section);
    box.append(summary,body);anchor.after(box);
    let request=null,key='',choice=false,last=null;
    const option=()=>event.value==='mini'?'迷你糖果增强':'糖果增强';
    const error=key=>output.replaceChildren(label('p','xm-short',key));
    function invalidate(){
      last=null;output.replaceChildren();
      for(const field of inputs)field.removeAttribute('aria-invalid');
    }
    function layout(){
      const done=request && request.start.level>=request.goal;
      head.textContent=request?'Lv.'+(done?request.goal:request.start.level+' → '+request.goal):'';
      section.hidden=!request||done;feedback.hidden=!section.hidden;
      const lacksBudget=request && (request.used>request.stock || request.shards>request.wallet);
      feedback.textContent=done?t(lacksBudget?'完整计划可以达标，但库存不足以执行已有步骤。请先查看计划缺口。':'完整计划已达目标，无需追加糖果。'):!request?
        t(plan?'请先检查培养计划。':'请先检查输入。'):'';
      for(const field of inputs)field.placeholder=t('不限');
      if(plan&&request){
        const left=(n,spent)=>n==null?t('不限'):fmt(Math.max(0,n-spent));
        balance.textContent=t('可用糖果')+' '+left(request.stock,request.used)+' · '+
          t('可用梦之碎片')+' '+left(request.wallet,request.shards);
      }
      balance.hidden=!plan;
      rate.textContent=t(option())+' · EXP ×'+X.modes[event.value].xp+' / '+t('梦之碎片')+' ×'+X.modes[event.value].shards;
    }
    const block=(key,value)=>{
      const item=node('div');
      item.append(label('dt','',key),node('dd','',fmt(value)));
      return item;
    };
    function render(){
      if(!last)return;
      const r=last;
      output.replaceChildren();
      const row=node('div','xm-head');
      row.append(label('strong',r.possible?'xm-good':'xm-short',r.possible?'可达目标':'预算不足'),
        node('span','','Lv.'+request.start.level+' → '+r.state.level));
      const costs=node('dl','xm-costs');
      costs.append(block('糖果合计',r.count),block('梦之碎片',r.cost),block('普通糖果',r.regular),block(option(),r.boost));
      output.append(row,costs);
      if(!r.possible){
        const missing=[];
        if(r.candyGap)missing.push(t('糖果')+' '+fmt(r.candyGap));
        if(r.shardGap)missing.push(t('梦之碎片')+' '+fmt(r.shardGap));
        output.append(node('p','xm-short',t('缺口')+' · '+missing.join(' / ')));
        if(r.candyGap && r.requiredLimit!=null){
          output.append(node('p','',t('按当前糖果数达标，至少需要的增强额度')+' · '+fmt(r.requiredLimit)));
        }else if(r.candyGap){
          output.append(node('p','',t('不限增强额度时的最低糖果用量')+' · '+fmt(r.minCandy)));
        }
      }
      const vs=(title,baseline)=>node('p','xm-diff',
        t(title)+' · '+t('糖果')+' '+delta(r.count-baseline.used)+' / '+t('梦之碎片')+' '+delta(r.cost-baseline.shards));
      output.append(vs('相比全程普通',r.normal),vs('相比全程增强（不限额度）',r.boosted));
      const steps=node('ol','xm-steps');
      steps.id=box.id+'-steps';
      r.steps.forEach(({mode,from,to,qty,cost},i)=>{
        const step=node('li');
        step.append(node('span','xm-index',i+1),
          node('strong','',t(mode==='normal'?'普通糖果':option())+' × '+fmt(qty)),
          node('span','xm-stage','Lv.'+from+(to!==from?' → '+to:'')+' · '+t('梦之碎片')+' '+fmt(cost)));
        steps.append(step);
      });
      const title=node('h4');
      title.append(label('span','',r.possible?'按此顺序手动喂糖':'补足缺口后按此顺序操作'));
      if(r.steps.length>5)title.append(' · '+fmt(r.steps.length));
      output.append(title,steps);
      if(r.steps.length>5){
        const toggle=label('button','xm-all','展开全部步骤');
        toggle.type='button';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',steps.id);
        steps.classList.add('xm-fold');
        toggle.onclick=()=>{
          const folded=steps.classList.toggle('xm-fold');
          toggle.setAttribute('aria-expanded',String(!folded));
          toggle.textContent=t(folded?'展开全部步骤':'收起步骤');
          if(folded)steps.scrollIntoView({block:'nearest'});
        };
        output.append(toggle);
      }
      output.append(label('p','xm-foot','按每颗糖喂下时的等级计价，可多次切换普通与增强。仅比较这两种方式，不计中途获得的其他经验。'));
    }

    function calculate(){
      if(!request || section.hidden)return;
      invalidate();
      const invalid=inputs.filter(f=>!f.validity.valid);
      if(invalid.length){
        for(const field of invalid)field.setAttribute('aria-invalid','true');
        error('库存和增强额度请填非负整数，或留空。');invalid[0].focus();return;
      }
      const read=f=>f.value===''?undefined:f.valueAsNumber;
      try{
        last=optimise(X,{...request,mode:event.value,limit:read(quota),
          stock:plan?request.stock:read(candies),wallet:plan?request.wallet:read(funds)});
      }catch{error('无法计算，请重新检查目标与库存。');return;}
      render();
    }
    submit.onclick=calculate;
    // Keep these transient controls out of the quick and planner event handlers.
    for(const type of ['click','input','change']){
      body.addEventListener(type,e=>{
        e.stopPropagation();
        if(type==='click')return;
        if(e.target===event)choice=true;
        invalidate();layout();
      });
    }
    fields.addEventListener('keydown',e=>{
      if(e.key==='Enter' && e.target.matches('input')){e.preventDefault();calculate();}
    });
    if(!plan)document.getElementById('xp-reset-quick')?.addEventListener('click',()=>{
      choice=false;key='';event.value='mini';
      for(const input of inputs)input.value='';
      invalidate();layout();
    });
    document.addEventListener('atlas:translated',()=>{
      for(const el of box.querySelectorAll('[data-xm-text]'))el.textContent=t(el.dataset.xmText);
      layout();render();
    });
    return data=>{
      request=data;
      const next=JSON.stringify([data?.start,data?.goal,data?.nature,data?.stock,data?.wallet,data?.used,data?.shards]);
      const mode=data?.mode==='boost'?'boost':'mini';
      if(key!==next || (!choice && mode!==event.value))invalidate();
      if(!choice)event.value=mode;
      key=next;layout();
    };
  }

  const api={optimise,mount};
  if(root)root.AtlasXPMix=api;
  if(typeof module==='object' && module.exports)module.exports=api;
})(typeof window==='object'?window:null);
