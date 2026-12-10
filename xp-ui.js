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
    const fields = ['group','level','remaining','banked','nature','continue','prior-days','prior-ticket','anchor','source','goal','target-mode'];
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
    function gameDay(t) {
      const d = new Date(t);
      if (d.getHours() < 4) d.setDate(d.getDate()-1);
      return local(d.getTime()).slice(0,10);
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
    const makeStep = kind => kind==='nap' ? {kind,timing:'days',days:'7',start:'',end:'',tickets:'0'} : {kind:'candy',qty:'10',mode:'normal',at:''};
    let steps = [], calcTimes = [], orderMsg = '';
    $('anchor').value = local(Date.now());
    $('level').max = $('goal').max = X.cap;
    try {
      const saved=JSON.parse(localStorage.getItem(key));
      if (saved && saved.fields && Array.isArray(saved.steps)) {
        for (const f of fields) {
          if (f==='continue') $(f).checked=saved.fields[f]===true;
          else if(typeof saved.fields[f]==='string') $(f).value=saved.fields[f];
        }
        steps=saved.steps.filter(s=>s && (s.kind==='nap'||s.kind==='candy')).map(s=>{
          const copy=makeStep(s.kind);
          for(const k of Object.keys(copy)) if(k!=='kind' && typeof s[k]==='string') copy[k]=s[k];
          if(copy.kind==='nap' && copy.timing!=='dates') copy.timing='days';
          return copy;
        });
      }
    } catch {}
    function save(){
      try {const data={}; for(const f of fields)data[f]=f==='continue' ? $(f).checked : $(f).value; localStorage.setItem(key,JSON.stringify({fields:data,steps}));}catch{}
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
          body='<label>糖果数量<input type="number" min="0" step="1" inputmode="numeric" data-field="qty"></label><label>喂糖方式<select data-field="mode">'+modes+'</select></label><label class="xp-wide">使用时间（选填）<input type="datetime-local" data-field="at"><small>留空接上一步</small></label>';
        }
        return '<li class="xp-step" data-index="'+i+'" data-kind="'+s.kind+'"><div class="xp-step-head"><span class="xp-step-number">'+pad(i+1)+'</span><h4>'+title+'</h4><div class="xp-step-tools"><button type="button" data-action="up" aria-label="上移第 '+(i+1)+' 步" '+(i?'':'disabled')+'>↑</button><button type="button" data-action="down" aria-label="下移第 '+(i+1)+' 步" '+(i<steps.length-1?'':'disabled')+'>↓</button><button type="button" data-action="remove" aria-label="移除第 '+(i+1)+' 步">移除</button></div></div><div class="xp-fields">'+body+'</div><div class="xp-step-result" aria-live="polite"></div></li>';
      }).join('');
      $('steps').innerHTML=html;
      Array.from($('steps').children).forEach((li,i)=>{for(const el of li.querySelectorAll('[data-field]')) el.value=steps[i][el.dataset.field];});
      $('empty').hidden=steps.length>0; $('sort').disabled=steps.length<2;
    }
    function times(s,prev) {
      const raw=s.kind==='candy' ? s.at : s.start;
      const start=raw ? time(raw) : prev;
      if(start===null || start===undefined) throw Error('请设置计划起始时间或填写这一步的开始时间。');
      if(s.kind==='candy') return {start,end:start,mins:0};
      let mins;
      if(s.timing==='dates'){if(!raw)throw Error('请填写寄放开始时间。');mins=N.minutesBetween(s.start,s.end);}
      else mins=N.minutesFromDays(s.days);
      const end=start+mins*60000;
      local(end);
      return {start,end,mins};
    }
    function resultFor(el,heading,detail,bad=false) {
      el.classList.toggle('xp-error',bad); el.textContent='';
      if (heading) { const b=document.createElement('strong');b.textContent=heading;el.append(b); }
      el.append(document.createTextNode(detail));
    }
    function calculate() {
      const nature=$('nature').value, cont=$('continue').checked;
      $('cont-fields').hidden=!cont;
      $('banked-hint').textContent=cont ? '填写岛上面板显示的累计 EXP' : '填实际可领取、尚未计入等级的 EXP。空白为 0。';
      const rows=Array.from($('steps').querySelectorAll('.xp-step-result'));
      let initState=null,raw=null,state=null,prior=0,bank=0,carry=0,shards=0,used=0,valid=true,last=null,anchor=null;
      const daily=new Map();
      try {anchor=time($('anchor').value);}catch{}
      $('start').classList.remove('xp-error');
      $('remaining-hint').textContent='刚升级可留空'; $('remaining').placeholder='';
      try {
        const level=whole($('level').value,'当前等级',1), group=$('group').value;
        const full=X.need(group,level);
        $('remaining').max=full;
        $('remaining').placeholder=String(full);
        $('remaining-hint').textContent=level===X.cap?'已满级，填 0 或留空':'留空按刚升级的 '+fmt(full)+' EXP 计算';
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
        state=initState;
      }catch(e){valid=false;$('start').classList.add('xp-error');$('start').textContent=e.message;}
      calcTimes=[];
      steps.forEach((s,i)=>{
        const el=rows[i];
        if(!valid){resultFor(el,'',i===0?'请先检查培养起点。':'等待前面的步骤填写正确。');return;}
        try {
          const t=times(s,last===null?anchor:last);calcTimes[i]=t;
          if(last!==null && t.start<last)throw Error('开始时间早于上一步结束时间。请按时间排序，或调整重叠的步骤。');
          let detail;
          if(s.kind==='nap'){
            const continuing=cont&&i===0;
            const r=N.calculate({minutes:t.mins,nature,tickets:whole(s.tickets,'午睡券张数'),carryMinutes:carry,priorMinutes:continuing?prior:0,priorXp:continuing?bank:0});
            const before=continuing?raw:state;
            state=X.applyExp(before,r.xp);carry=r.ticketMinutesLeft;
            detail=nice(t.start)+' → '+nice(t.end)+'。'+(continuing?'本次连续寄放（含已过时长）':'连续寄放')+duration(r.totalMinutes)+(r.early?'，未满 7 天，取回经验减半':'')+'，共领取 '+fmt(r.xp)+' EXP。';
            if(r.boostedMinutes)detail+=' 新增时长中有 '+duration(r.boostedMinutes)+' 得到午睡券强化。';
            if(carry)detail+=' 券剩余 '+duration(carry)+'。';
            if(r.capped)detail+=' 超过一年的时长不再产生经验。';
            if(r.xpUpper>r.xp)detail+=' 面板省略小数，实际可能多 1 EXP。';
            if(state.total-before.total<r.xp)detail+=' 已到等级上限，实际计入 '+fmt(state.total-before.total)+' EXP。';
          } else {
            const r=X.candy(state,whole(s.qty,'糖果数量'),nature,s.mode), limit=X.modes[s.mode].daily;
            const k=gameDay(t.start)+s.mode, previous=daily.get(k)||0;
            if(limit && previous+r.used>limit)throw Error(labels[s.mode]+'每个游戏日上限 '+limit+' 颗。本日此前已用 '+fmt(previous)+' 颗，请减少数量或分到其他日期。');
            daily.set(k,previous+r.used);used+=r.used;shards+=r.shards;state=r.state;
            detail=nice(t.start)+' · '+labels[s.mode]+' '+fmt(r.used)+' 颗，获得 '+fmt(r.exp)+' EXP，消耗 '+fmt(r.shards)+' 梦之碎片。';
            if(r.unused)detail+=' 已满级，剩余 '+fmt(r.unused)+' 颗未使用。';
            if(limit)detail+=' 本游戏日剩余增强额度 '+fmt(limit-previous-r.used)+' 颗。';
          }
          last=t.end;resultFor(el,stateText(state),detail);
        } catch(e){valid=false;resultFor(el,'',e.message,true);}
      });
      $('end-level').textContent=valid?'Lv. '+state.level:'—';
      $('end-remaining').textContent=valid?nextText(state):'请检查标出的输入或步骤';
      $('used').textContent=valid?fmt(used)+' 颗':'—';$('shards').textContent=valid?fmt(shards):'—';
      $('order-note').textContent=orderMsg;
      $('target-note').classList.remove('xp-error');
      try {
        const fromStart=$('source').value==='start', base=fromStart?initState:(valid?state:null);
        if(!base)throw Error(fromStart?'请先检查培养起点。':'请先检查培养计划，或从培养起点反算。');
        const goal=whole($('goal').value,'目标等级',1),mode=$('target-mode').value,r=X.target(base,goal,nature,mode);
        $('target-candy').textContent=fmt(r.used)+' 颗';$('target-shards').textContent=fmt(r.shards);
        let note=r.used?'从 Lv. '+base.level+' 喂到 Lv. '+r.state.level+'。'+nextText(r.state)+'。':'已达到或超过目标等级。';
        const limit=X.modes[mode].daily;
        if(limit && r.used){
          const when=(!fromStart && last!==null)?last:anchor;
          const spent=(!fromStart && when!==null)?(daily.get(gameDay(when)+mode)||0):0;
          const days=1+Math.ceil(Math.max(0,r.used-Math.max(0,limit-spent))/limit);
          note+=' 该模式每日最多 '+limit+' 颗，'+(spent?'计入当天已用额度，':'')+'从起算日至少跨 '+days+' 个游戏日（须在活动期间）。';
        }
        $('target-note').textContent=note;
      }catch(e){$('target-candy').textContent=$('target-shards').textContent='—';$('target-note').textContent=e.message;$('target-note').classList.add('xp-error');}
      save();
    }
    function rerender() { renderSteps();calculate(); }
    function reposition(index,newIndex) {const [s]=steps.splice(index,1);steps.splice(newIndex,0,s);}
    function sortSteps(){
      let prev=null;
      try {prev=time($('anchor').value);}catch{}
      try {
        const items=steps.map((s,i)=>{const t=times(s,prev);prev=t.end;return {s,i,t};});
        items.sort((a,b)=>a.t.start-b.t.start || a.i-b.i);
        // Anchor implicit steps to their resolved times when they move across explicitly dated actions.
        // This prevents an undated action from unexpectedly jumping inside a different visit.
        const changed=items.some((item,i)=>item.i!==i);
        if(changed)for(const {s,t} of items){
          const k=s.kind==='candy'?'at':'start';
          if(!s[k])s[k]=local(t.start);
        }
        steps=items.map(item=>item.s);orderMsg=changed?'已按开始时间排序，并保留了各步原先对应的日期。':'步骤已按时间排列。';
        rerender();
      }catch(e){orderMsg='暂时无法排序。'+e.message;calculate();}
    }
    function click(ev){
      const btn=ev.target.closest('button');if(!btn || !root.contains(btn))return;
      let focus=null;
      if(btn===$('sort')){sortSteps();return;}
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
    +'<p>每颗糖果按喂食当时的等级结算经验和碎片。正常性格在 Lv. 1–24、25–29、30 以上分别获得 40、35、25 EXP。增强模式按所选活动规则模拟，活动日期请自行确认。糖果增强为 2 倍经验、5 倍碎片，每日 500 颗。迷你增强为 2 倍经验、4 倍碎片，每日 50 颗。每日额度于当地时间凌晨 4 点重置，默认你的其他宝可梦未占用额度。<a href="https://www.pokemonsleep.net/en/news/343734363633303739343036323036393830/" target="_blank" rel="noopener">糖果增强公告</a> · <a href="https://www.pokemonsleep.net/en/news/343537393639393336313131373633343537/" target="_blank" rel="noopener">迷你增强公告</a> · <a href="https://wiki.pokesleep.com/en/candy" target="_blank" rel="noopener">性格与糖果经验对照</a></p>'
    +'<p>午睡岛每 24 小时提供 150 EXP，午睡券生效时共 600 EXP。每张券生效 168 小时，取回后暂停剩余时间。加经验性格增加 18%，减经验性格不扣减岛上经验。每次寄放未满 7 天取回，整段经验减半。累计满 7 天可领全额，单次最多累计 365 天。<a href="https://www.pokemonsleep.net/zh/news/343231333934393334303030353137313236/" target="_blank" rel="noopener">午睡岛官方说明</a></p>'
    +'<p>如果已领取的经验已经反映在当前等级与经验条中，请将「午睡岛已获得经验」留空。仍在岛上时可勾选「继续当前寄放」，输入面板累计值和已经过的天数，再用首段午睡模拟延后取回。<a href="https://skypenguin.net/2026/07/20/post-159252/" target="_blank" rel="noopener">查看岛上累计值示例</a></p>';
    renderSteps();calculate();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
