(() => {
  'use strict';
  function init() {
    const root = document.getElementById('experience');
    if (!root || root.dataset.xpReady) return;
    const X = window.SleepXP, N = window.SleepNap;
    const $ = key => document.getElementById('xp-' + key);
    if (!X || !N) { $('start').textContent = '计算模块未能载入，请刷新后重试。'; return; }
    root.dataset.xpReady = 'true';
    const key = 'sleep-atlas.training.v2';
    const fields = ['group','level','remaining','banked','nature','continue','prior-days','prior-ticket','anchor','source','goal','target-mode','stock'];
    const labels = {normal:'普通糖果',boost:'糖果增强',mini:'迷你糖果增强'};
    const modes = '<option value="normal">普通糖果</option><option value="boost">糖果增强</option><option value="mini">迷你糖果增强</option>';
    const fmt = n => n.toLocaleString('zh-CN');
    const pad = n => String(n).padStart(2,'0');
    function local(t) {
      const d = new Date(t);
      if (!Number.isFinite(d.getTime()) || d.getFullYear() < 1 || d.getFullYear() > 9999) throw Error('日期超出可表示的范围。');
      return String(d.getFullYear()).padStart(4,'0') + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
    function time(raw) {
      if (!raw || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(raw)) throw Error('请填写完整的日期和时间。');
      const n = new Date(raw).getTime();
      if (!Number.isFinite(n) || local(n) !== raw) throw Error('日期或时间无效。');
      return n;
    }
    function whole(raw, label, min=0) {
      if (String(raw).trim()==='' || !Number.isSafeInteger(Number(raw)) || Number(raw) < min) throw Error(label+'须为'+(min ? '正' : '非负')+'整数。');
      return Number(raw);
    }
    const duration = m => {
      const d=Math.floor(m/1440), h=Math.floor(m%1440/60), min=m%60;
      return (d ? d+'天' : '') + (h ? h+'小时' : '') + (min ? min+'分钟' : '') || '0分钟';
    };
    const nextText = st => st.level === X.cap ? '已达等级上限' : '距下一级还需 ' + fmt(st.remaining) + ' EXP';
    const stateText = st => 'Lv. ' + st.level + ' · ' + nextText(st);
    const nice = t => local(t).replace('T',' ');
    const makeStep = kind => kind==='nap' ? {kind,timing:'days',days:'7',start:'',end:'',tickets:'0'} : {kind:'candy',qty:'10',mode:'normal'};
    let steps = [], calcTimes = [], orderMsg = '', targetStep = null;
    $('anchor').value = local(Date.now());
    $('level').max = $('goal').max = X.cap;
    try {
      const saved=JSON.parse(localStorage.getItem(key));
      if (saved && saved.fields && Array.isArray(saved.steps)) {
        for (const f of fields) {
          if (f==='continue') $(f).checked=saved.fields[f]===true;
          else if(typeof saved.fields[f]==='string') $(f).value=saved.fields[f];
        }
        // Older plans used candy timestamps to position later duration-only stays.
        let formerCandyTime=null;
        steps=saved.steps.filter(s=>s && (s.kind==='nap'||s.kind==='candy')).map(s=>{
          const copy=makeStep(s.kind);
          for(const k of Object.keys(copy)) if(k!=='kind' && typeof s[k]==='string') copy[k]=s[k];
          if(copy.kind==='nap' && copy.timing!=='dates') copy.timing='days';
          if (saved.version!==3) {
            if(copy.kind==='candy' && s.at) {
              try {formerCandyTime=time(s.at);}catch {formerCandyTime=null;}
            } else if(copy.kind==='nap') {
              if(copy.timing==='days' && !copy.start && formerCandyTime!==null)copy.start=local(formerCandyTime);
              formerCandyTime=null;
            }
          }
          return copy;
        });
      }
    } catch {}
    function save(){
      try {const data={}; for(const f of fields)data[f]=f==='continue' ? $(f).checked : $(f).value; localStorage.setItem(key,JSON.stringify({version:3,fields:data,steps}));}catch{}
    }
    function renderSteps() {
      const html=steps.map((s,i)=>{
        const isNap=s.kind==='nap', title=isNap?'午睡岛寄放':'使用糖果';
        let body='';
        if(isNap) {
          body='<label>时长输入方式<select data-field="timing"><option value="days">直接填天数</option><option value="dates">按起止日期</option></select></label>';
          if(s.timing==='days')body+='<label>寄放天数<input type="number" min="0" step="any" data-field="days" placeholder="例如 7 或 1.5"></label><label class="xp-wide">开始时间（选填）<input type="datetime-local" data-field="start"><small>留空接上一步</small></label>';
          else body+='<label>开始时间<input type="datetime-local" data-field="start"></label><label>取回时间<input type="datetime-local" data-field="end"></label>';
          body+='<label class="xp-wide">新开启的午睡券（张）<input min="0" step="1" inputmode="numeric" type="number" data-field="tickets"><small>0 张不开券。每张可强化 7 天，剩余时长可带到下次寄放。</small></label>';
        } else {
          body='<label>糖果数量<input type="number" min="0" step="1" inputmode="numeric" data-field="qty"></label><label>喂糖方式<select data-field="mode">'+modes+'</select></label>';
        }
        return '<li class="xp-step" data-index="'+i+'" data-kind="'+s.kind+'"><div class="xp-step-head"><span class="xp-step-number">'+pad(i+1)+'</span><h4>'+title+'</h4><div class="xp-step-tools"><button type="button" data-action="up" aria-label="上移第 '+(i+1)+' 步" '+(i?'':'disabled')+'>↑</button><button type="button" data-action="down" aria-label="下移第 '+(i+1)+' 步" '+(i<steps.length-1?'':'disabled')+'>↓</button><button type="button" data-action="remove" aria-label="移除第 '+(i+1)+' 步">移除</button></div></div><div class="xp-fields">'+body+'</div><div class="xp-step-result" aria-live="polite"></div></li>';
      }).join('');
      $('steps').innerHTML=html;
      Array.from($('steps').children).forEach((li,i)=>{for(const el of li.querySelectorAll('[data-field]')) el.value=steps[i][el.dataset.field];});
      const napCount=steps.filter(s=>s.kind==='nap').length;
      $('empty').hidden=steps.length>0; $('anchor-row').hidden=napCount===0; $('sort').hidden=napCount<2;
    }
    function napTimes(s,prev) {
      const start=s.start ? time(s.start) : prev;
      if (s.timing==='dates' && !s.start) throw Error('请填写寄放开始时间。');
      const mins=s.timing==='dates'?N.minutesBetween(s.start,s.end):N.minutesFromDays(s.days);
      // A pure duration can be simulated without anchoring it to the calendar.
      if(start===null || start===undefined)return {start:null,end:null,mins};
      const end=start+mins*60000;
      local(end);
      return {start,end,mins};
    }
    function resultFor(el,heading,detail,bad=false) {
      el.classList.toggle('xp-error',bad); el.textContent='';
      if (heading) { const b=document.createElement('strong');b.textContent=heading;el.append(b); }
      el.append(document.createTextNode(detail));
    }
    function stockNote(el, stock, cost, context) {
      el.hidden = stock === null || cost === null;
      if (el.hidden) return;
      const difference = stock - cost;
      el.classList.toggle('xp-shortage', difference < 0);
      el.textContent = context + (difference < 0 ? '还缺 ' : '剩余 ') + fmt(Math.abs(difference)) + ' 颗糖果';
    }
    function updateProgress(state, goal) {
      $('progress').hidden = !state;
      if (!state) return;
      const required = X.create(state.group, goal).total;
      const shortfall = Math.max(0, required - state.total);
      $('progress-title').textContent = '目标 Lv. ' + goal;
      $('progress-detail').textContent = shortfall ? '还差 ' + fmt(shortfall) + ' EXP' : '已达目标';
      $('progress-bar').value = shortfall ? state.total / required * 100 : 100;
    }
    function updateTarget(start, end, nature, used, stock) {
      const fromStart = $('source').value === 'start';
      const mode = $('target-mode').value;
      const base = fromStart ? start : end;
      const estimates = {};
      const note = $('target-note');
      const apply = $('apply');
      targetStep = null;
      note.classList.remove('xp-error');
      apply.disabled = true;
      apply.textContent = '加入培养计划';
      $('target-stock').hidden = true;
      $('progress').hidden = true;
      for (const button of $('milestones').children) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.goal) === $('goal').valueAsNumber));
      }
      try {
        const goal = whole($('goal').value, '目标等级', 1);
        if (goal > X.cap) throw Error('目标等级最高为 Lv. ' + X.cap + '。');
        if (!base) throw Error(fromStart ? '请先检查培养起点。' : '请先检查培养计划，或从培养起点反算。');
        updateProgress(end, goal);
        for (const key of Object.keys(labels)) estimates[key] = X.target(base, goal, nature, key);
        const r = estimates[mode];
        if (!r) throw Error('请选择喂糖方式。');
        note.textContent = r.used
          ? '从 Lv. ' + base.level + ' 升至 Lv. ' + r.state.level + '，' + nextText(r.state) + '。'
          : '已达到目标等级。';
        // An estimate from the starting state replaces no steps and precedes every existing cost.
        const priorUsed = fromStart ? 0 : used;
        stockNote($('target-stock'), stock, priorUsed + r.used, fromStart || !steps.length ? '按此方式喂糖后，' : '含已有计划，');
        if (r.used) {
          targetStep = { kind:'candy', qty:String(r.used), mode };
          apply.disabled = false;
          const location = !steps.length ? '加入培养计划' : fromStart ? '插入计划首步' : '追加到计划末尾';
          apply.textContent = location + ' · ' + fmt(r.used) + ' 颗';
        } else apply.textContent = '无需再喂糖';
      } catch (e) {
        note.textContent = e.message;
        note.classList.add('xp-error');
      }
      for (const button of root.querySelectorAll('[data-mode]')) {
        const key = button.dataset.mode, selected = key === mode, estimate = estimates[key];
        const [candy, shards] = button.querySelectorAll('b');
        button.setAttribute('aria-pressed', String(selected));
        candy.textContent = estimate ? fmt(estimate.used) : '—';
        shards.textContent = estimate ? fmt(estimate.shards) : '—';
        button.setAttribute('aria-label', labels[key] + (estimate ? '，需 ' + candy.textContent + ' 颗糖果及 ' + shards.textContent + ' 梦之碎片' : '，待计算'));
        if (selected) {
          candy.id = 'xp-target-candy';
          shards.id = 'xp-target-shards';
        } else {
          candy.removeAttribute('id');
          shards.removeAttribute('id');
        }
      }
    }
    function calculate() {
      const nature=$('nature').value, cont=$('continue').checked;
      $('cont-fields').hidden=!cont;
      $('banked-hint').textContent=cont ? '填岛上面板累计 EXP' : '填尚未计入等级的可领取值';
      const rows=Array.from($('steps').querySelectorAll('.xp-step-result'));
      let initState=null,raw=null,state=null,prior=0,bank=0,carry=0,shards=0,used=0,valid=true,last=null,anchor=null;
      let bankGain=0,napGain=0,candyGain=0;
      try {anchor=time($('anchor').value);}catch{}
      $('start').classList.remove('xp-error');
      $('remaining-hint').textContent='刚升级可留空'; $('remaining').placeholder='';
      try {
        const level=whole($('level').value,'当前等级',1), group=$('group').value;
        const full=X.need(group,level);
        $('remaining').max=full;
        $('remaining').placeholder=String(full);
        $('remaining-hint').textContent=level===X.cap?'已满级，填 0 或留空':'刚升级可留空';
        raw=X.create(group,level,$('remaining').value===''?undefined:whole($('remaining').value,'剩余经验'));
        bank=whole($('banked').value||'0','已获得经验');
        let credited=bank;
        if(cont){
          prior=N.minutesFromDays($('prior-days').value);
          if(prior<1)throw Error('继续当前寄放时，请填写已经过的寄放天数（可填小数）。');
          const hours=$('prior-ticket').value||'0';
          carry=Math.floor(Number(hours)*60);
          if(!Number.isSafeInteger(carry)||carry<0)throw Error('午睡券剩余小时须为非负数。');
          const r=N.calculate({minutes:0,priorMinutes:prior,priorXp:bank,carryMinutes:carry,nature});
          credited=r.xp;
        }
        initState=X.applyExp(raw,credited);
        $('start').textContent=(cont?'现在取回可领取 '+fmt(credited)+' EXP，':'培养起点'+(bank?'计入 '+fmt(bank)+' EXP 后':'')+'为 ')+stateText(initState)+(cont?'。首步继续寄放时，会按整段时长重新结算。':bank?'。后续步骤只填新增时长。':'。');
        state=initState;bankGain=initState.total-raw.total;
      }catch(e){valid=false;$('start').classList.add('xp-error');$('start').textContent=e.message;}
      calcTimes=[];
      steps.forEach((s,i)=>{
        const el=rows[i];
        if(!valid){resultFor(el,'',i===0?'请先检查培养起点。':'等待前面的步骤填写正确。');return;}
        try {
          let detail;
          if(s.kind==='nap'){
            const t=napTimes(s,last===null?anchor:last);calcTimes[i]=t;
            if(last!==null && t.start!==null && t.start<last)throw Error('本次寄放开始时间早于上一次取回时间。请按寄放时间排序，或调整重叠的日期。');
            const continuing=cont&&i===0;
            const r=N.calculate({minutes:t.mins,nature,tickets:whole(s.tickets,'午睡券张数'),carryMinutes:carry,priorMinutes:continuing?prior:0,priorXp:continuing?bank:0});
            const before=continuing?raw:state;
            state=X.applyExp(before,r.xp);carry=r.ticketMinutesLeft;
            const gain=state.total-before.total;
            if(continuing) {
              bankGain=Math.min(gain,r.early?Math.ceil(bank/2):bank);
              napGain+=gain-bankGain;
            } else napGain+=gain;
            last=t.end;
            detail=(t.start===null?'':nice(t.start)+' → '+nice(t.end)+'。')+(continuing?'本次连续寄放（含已过时长）':'连续寄放')+duration(r.totalMinutes)+(r.early?'，未满 7 天，取回经验减半':'')+'，共领取 '+fmt(r.xp)+' EXP。';
            if(r.boostedMinutes)detail+=' 新增时长中有 '+duration(r.boostedMinutes)+' 得到午睡券强化。';
            if(carry)detail+=' 券剩余 '+duration(carry)+'。';
            if(r.capped)detail+=' 超过一年的时长不再产生经验。';
            if(r.xpUpper>r.xp)detail+=' 面板省略小数，实际可能多 1 EXP。';
            if(state.total-before.total<r.xp)detail+=' 已到等级上限，实际计入 '+fmt(state.total-before.total)+' EXP。';
          } else {
            const r=X.candy(state,whole(s.qty,'糖果数量'),nature,s.mode);
            used+=r.used;shards+=r.shards;candyGain+=r.exp;state=r.state;
            detail=labels[s.mode]+' '+fmt(r.used)+' 颗，获得 '+fmt(r.exp)+' EXP，消耗 '+fmt(r.shards)+' 梦之碎片。';
            if(r.unused)detail+=' 已满级，剩余 '+fmt(r.unused)+' 颗未使用。';
          }
          resultFor(el,stateText(state),detail);
        } catch(e){valid=false;resultFor(el,'',e.message,true);}
      });
      $('recap-count').textContent=steps.length+' 个步骤';
      const hasStart=Boolean(raw);
      $('base-level').textContent=hasStart?'Lv. '+raw.level:'—';
      $('base-remaining').textContent=hasStart?nextText(raw):'—';
      $('base-total').textContent=hasStart?'累计 '+fmt(raw.total)+' EXP':'—';
      $('end-level').textContent=valid?'Lv. '+state.level:'—';
      $('end-remaining').textContent=valid?nextText(state):'—';
      $('end-total').textContent=valid?'累计 '+fmt(state.total)+' EXP':'—';
      for(const [id,value] of [['gain',valid?state.total-raw.total:0],['bank-gain',bankGain],['nap-gain',napGain],['candy-gain',candyGain]])$(id).textContent=valid?fmt(value)+' EXP':'—';
      $('used').textContent=valid?fmt(used)+' 颗':'—';$('shards').textContent=valid?fmt(shards):'—';
      $('recap-note').classList.toggle('xp-error',!valid);
      $('recap-note').textContent=!valid?'请检查上方标出的输入。修正后会重新汇总。':state.level===X.cap?'已达等级上限。汇总只计入实际获得的经验和用掉的糖果。':'';
      $('order-note').textContent=orderMsg;
      let stock = null;
      $('stock').removeAttribute('aria-invalid');
      $('stock-hint').textContent = '用于核算还缺多少颗';
      try {
        if ($('stock').value !== '') stock = whole($('stock').value, '糖果数量');
      } catch (e) {
        $('stock').setAttribute('aria-invalid', 'true');
        $('stock-hint').textContent = e.message;
      }
      stockNote($('stock-result'), stock, valid ? used : null, '执行计划后，');
      updateTarget(initState, valid ? state : null, nature, used, stock);
      save();
    }
    function rerender() { renderSteps();calculate(); }
    function reposition(index,newIndex) {const [s]=steps.splice(index,1);steps.splice(newIndex,0,s);}
    function sortSteps(){
      let prev=null;
      try {prev=time($('anchor').value);}catch{}
      try {
        const dated=[];
        steps.forEach((s,index)=>{
          if(s.kind!=='nap')return;
          const t=napTimes(s,prev);prev=t.end;
          if(t.start!==null)dated.push({s,index,t});
        });
        const sorted=dated.slice().sort((a,b)=>a.t.start-b.t.start || a.index-b.index);
        const changed=sorted.some((item,i)=>item.index!==dated[i].index);
        if(changed)sorted.forEach((item,i)=>{
          if(!item.s.start)item.s.start=local(item.t.start);
          steps[dated[i].index]=item.s;
        });
        orderMsg=changed?'已按开始时间排列寄放步骤，喂糖位置保持不变。':dated.length<2?'需要至少两段可确定日期的寄放才能按时间排序。':'寄放步骤已按时间排列。';
        rerender();
      }catch(e){orderMsg='暂时无法排序。'+e.message;calculate();}
    }
    function click(ev){
      const btn=ev.target.closest('button');if(!btn || !root.contains(btn))return;
      let focus=null;
      if(btn===$('sort')){sortSteps();return;}
      if(btn.dataset.goal || btn.dataset.mode) {
        if (btn.dataset.goal) $('goal').value = btn.dataset.goal;
        if (btn.dataset.mode) $('target-mode').value = btn.dataset.mode;
        orderMsg = '';
        calculate();
        return;
      }
      if (btn === $('apply') && targetStep) {
        const index = $('source').value === 'start' ? 0 : steps.length;
        steps.splice(index, 0, targetStep);
        orderMsg = '第 ' + (index + 1) + ' 步已加入' + labels[targetStep.mode] + ' ' + fmt(Number(targetStep.qty)) + ' 颗。';
        $('source').value = 'end';
        rerender();
        const row = $('steps').children[index];
        row.querySelector('[data-field="qty"]').focus({preventScroll:true});
        row.scrollIntoView({block:'nearest',behavior:'instant'});
        return;
      }
      if(btn===$('add-nap') || btn===$('add-candy')){steps.push(makeStep(btn===$('add-nap')?'nap':'candy'));focus=steps.length-1;}
      else if(btn.dataset.action){
        const i=Number(btn.closest('.xp-step').dataset.index);
        if(btn.dataset.action==='remove'){steps.splice(i,1);}
        else {const dest=i+(btn.dataset.action==='up'?-1:1);if(dest<0||dest>=steps.length)return;reposition(i,dest);focus=dest;}
      }else return;
      orderMsg='';rerender();
      if(focus!==null)$('steps').children[focus]?.querySelector('[data-field]')?.focus({preventScroll:true});
    }
    function input(ev){
      const el=ev.target;
      if(!el.matches('input,select'))return;
      const isStep=el.hasAttribute('data-field');
      if(isStep) {
        const index=Number(el.closest('.xp-step').dataset.index),s=steps[index],field=el.dataset.field;
        if (!s || s[field]===el.value) return;
        s[field]=el.value;
        if(field==='timing'){
          if(s.timing==='dates'){
            const t=calcTimes[index];let a;
            try{a=t?.start??time(s.start||$('anchor').value);}catch{a=Date.now();}
            if(!s.start)s.start=local(a);
            if(!s.end)s.end=local(t?.end??a+7*86400000);
          }
          renderSteps();$('steps').children[index]?.querySelector('[data-field=timing]')?.focus({preventScroll:true});
        }
      }else if(!fields.includes(el.id.replace(/^xp-/,'')))return;
      orderMsg='';calculate();
    }
    root.addEventListener('click',click);root.addEventListener('input',input);root.addEventListener('change',input);
    $('rules-copy').innerHTML='<p>当前上限为 Lv. '+X.cap+'。普通、大器晚成、传说和幻兽的累计经验倍率依次为 1、1.5、1.8、2.2。填写距离下一级还差的经验即可从半条经验开始。<a href="https://wiki.pokesleep.com/en/level" target="_blank" rel="noopener">查看等级与碎片表</a></p>'
    +'<p>每颗糖果按喂食当时的等级结算经验和碎片。正常性格在 Lv. 1–24、25–29、30 以上分别获得 40、35、25 EXP。糖果增强为 2 倍经验、5 倍碎片，迷你增强为 2 倍经验、4 倍碎片。计划按输入数量和步骤顺序估算总花费，两种增强均不设每日喂糖上限。游戏内当期活动规则见公告。<a href="https://www.pokemonsleep.net/en/news/343734363633303739343036323036393830/" target="_blank" rel="noopener">糖果增强公告</a> · <a href="https://www.pokemonsleep.net/en/news/343537393639393336313131373633343537/" target="_blank" rel="noopener">迷你增强公告</a> · <a href="https://wiki.pokesleep.com/en/candy" target="_blank" rel="noopener">性格与糖果经验对照</a></p>'
    +'<p>午睡岛每 24 小时提供 150 EXP，午睡券生效时共 600 EXP。每张券生效 168 小时，取回后暂停剩余时间。加经验性格增加 18%，减经验性格不扣减岛上经验。每次寄放未满 7 天取回，整段经验减半。累计满 7 天可领全额，单次最多累计 365 天。<a href="https://www.pokemonsleep.net/zh/news/343231333934393334303030353137313236/" target="_blank" rel="noopener">午睡岛官方说明</a></p>'
    +'<p>如果已领取的经验已经反映在当前等级与经验条中，请将「午睡岛已获得经验」留空。仍在岛上时可勾选「继续当前寄放」，输入面板累计值和已经过的天数，再用首段午睡模拟延后取回。<a href="https://skypenguin.net/2026/07/20/post-159252/" target="_blank" rel="noopener">查看岛上累计值示例</a></p>';
    renderSteps();calculate();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
