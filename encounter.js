(() => {
  'use strict';
  function init(){
    const section=document.getElementById('encounter'); if(!section) return;
    const el=id=>document.getElementById('enc-'+id);
    const rows=window.BAGON_ROWS||[];
    const island=el('island'), unit=el('unit'), input=el('value'),plot=el('plot'),svg=el('canvas');
    const main=el('main'),missing=el('missing'),fmt=v=>Math.round(v).toLocaleString('en-US');
    const ns='http://www.w3.org/2000/svg';
    function node(type,attrs,parent,content){
      const n=document.createElementNS(ns,type);
      for(const [k,v] of Object.entries(attrs)){n.setAttribute(k,String(v));}
      if(content!==undefined)n.textContent=content;
      parent.appendChild(n);return n;
    }
    const available=()=>island.value==='琥褐溪谷' && rows.length>0;
    let index=0,requested=null,layout=null,marker=null,editUnit=unit.value;
    const peak=rows.reduce((best,row,i)=>row[1]>rows[best][1]?i:best,0);
    const isPower=()=>unit.value==='power', xValue=row=>row[0]*100;
    function closest(p){
      let l=0,h=rows.length-1;
      while(l<h){const m=Math.floor((l+h)/2);if(xValue(rows[m])<p)l=m+1;else h=m;}
      if(l>0 && p-xValue(rows[l-1])<=xValue(rows[l])-p)return l-1;
      return l;
    }
    const parse=v=>{const s=v.trim().normalize('NFKC');if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s))return null;const n=Number(s.replace(/,/g,''));return Number.isSafeInteger(n)?n:null;};
    const compact=n=>n>=1e8 && n%1e8===0?fmt(n/1e8)+'亿':n>=1e4 && n%1e4===0?fmt(n/1e4)+'万':fmt(n);
    function setMessage(s){if(el('match').textContent!==s)el('match').textContent=s;}
    function position(){
      if(!marker || !layout || !available())return;
      marker.group.setAttribute('visibility',index<0?'hidden':'visible');
      if(index<0)return;
      const row=rows[index],x=layout.x(xValue(row)),y=layout.y(row[1]);
      marker.line.setAttribute('x1',x);marker.line.setAttribute('x2',x);
      marker.dot.setAttribute('cx',x);marker.dot.setAttribute('cy',y);
    }
    function display(idx,msg){
      index=idx;position();
      if(idx<0){
        for(const k of ['chance','power','energy','count'])el(k).textContent='—';
        plot.removeAttribute('aria-valuenow');plot.setAttribute('aria-valuetext','尚未选中采样点');
      }else{
        const r=rows[idx],pc=fmt(r[1])+'%';
        el('chance').textContent=pc;el('power').textContent=fmt(xValue(r));el('energy').textContent=fmt(r[0]);el('count').textContent=fmt(r[2]*100)+' 只';
        plot.setAttribute('aria-valuenow',idx+1);plot.setAttribute('aria-valuetext','睡意之力 '+fmt(xValue(r))+'，出现概率 '+pc);
      }
      setMessage(idx===peak && idx>=0?msg+' · 已收录采样点中最高':msg);
    }
    function selectAt(idx){
      if(!available())return;
      idx=Math.min(rows.length-1,Math.max(0,idx));
      requested=xValue(rows[idx]);input.value=fmt(isPower()?requested:rows[idx][0]);input.setAttribute('aria-invalid','false');
      display(idx,'原表采样点');
    }
    function refreshInput(){
      if(!available())return;
      const n=parse(input.value),p=isPower()?n:n===null?null:n*100;
      if(n===null || !Number.isSafeInteger(p)){
        requested=null;input.setAttribute('aria-invalid','true');display(-1,'请输入非负整数。');return;
      }
      requested=p;
      if(p<xValue(rows[0])||p>xValue(rows[rows.length-1])){
        input.setAttribute('aria-invalid','true');display(-1,'超出已收录的范围，暂无此次查询的概率。');return;
      }
      input.setAttribute('aria-invalid','false');const idx=closest(p);
      display(idx,p===xValue(rows[idx])?'原表采样点':'输入值位于两个采样点之间，显示最近的原表采样点。');
    }
    function render(){
      if(!available() || plot.clientWidth<1)return;
      const w=plot.clientWidth,h=plot.clientHeight,left=w<540?39:50,right=w<540?10:18,top=14,bottom=h-48;
      const a=xValue(rows[0]),b=xValue(rows[rows.length-1]),dx=w-left-right,sx=p=>left+dx*(p-a)/(b-a||1),sy=v=>bottom-(bottom-top)*v/100;
      layout={left,right:w-right,top,bottom,x:sx,y:sy,w};svg.replaceChildren();svg.setAttribute('viewBox','0 0 '+w+' '+h);
      const g=node('g',{'font-family':'inherit','font-size':w<540?10:12,fill:'#675e74'},svg);
      [0,25,50,75,100].forEach(v=>{const y=sy(v);node('line',{x1:left,x2:w-right,y1:y,y2:y,stroke:'#e2ddec','stroke-dasharray':v?'3 4':'none'},g);node('text',{x:left-7,y:y+4,'text-anchor':'end'},g,v+'%');});
      const n=w<480?3:w<900?5:7;
      const raw=(b-a)/(n-1)||1,mag=10**Math.floor(Math.log10(raw)),step=([1,2,2.5,5,10].find(v=>v*mag>=raw)||10)*mag;
      const label=(p,anchor)=>{const x=sx(p);node('line',{x1:x,x2:x,y1:top,y2:bottom,stroke:'#e9e4ef','stroke-dasharray':'3 5'},g);node('text',{x,y:bottom+17,'text-anchor':anchor},g,compact(p));};
      label(a,'start');for(let p=(Math.floor(a/step)+1)*step;p<b;p+=step)if(sx(p)-left>55 && w-right-sx(p)>63)label(p,'middle');
      if(b>a)label(b,'end');
      node('text',{x:(left+w-right)/2,y:h-7,'text-anchor':'middle','font-weight':'600'},g,'睡意之力');
      const shape=rows.map((r,i)=>(i?'L':'M')+sx(xValue(r)).toFixed(2)+' '+sy(r[1]).toFixed(2)).join(' ');
      const grad=node('linearGradient',{id:'enc-fill',x1:'0%',y1:'0%',x2:'0%',y2:'100%'},node('defs',{},svg));
      node('stop',{offset:'0%','stop-color':'#9472b3','stop-opacity':'.18'},grad);node('stop',{offset:'100%','stop-color':'#9472b3','stop-opacity':'.025'},grad);
      node('path',{d:shape+' L '+sx(b)+' '+bottom+' L '+sx(a)+' '+bottom+' Z',fill:'url(#enc-fill)'},svg);
      node('path',{d:shape,fill:'none',stroke:'#79559e','stroke-width':w<540?1.9:2.4,'stroke-linejoin':'round','stroke-linecap':'round'},svg);
      const group=node('g',{},svg);marker={group,line:node('line',{y1:top,y2:bottom,stroke:'#684388','stroke-width':1.25,'stroke-dasharray':'4 4'},group),dot:node('circle',{r:5,stroke:'white','stroke-width':2,fill:'#714a96'},group)};position();
    }
    function coverage(){
      const ok=available();main.hidden=!ok;missing.hidden=ok;input.disabled=!ok;unit.disabled=!ok;
      if(!ok){missing.textContent=island.value==='琥褐溪谷'?'宝贝龙数据暂未加载，请刷新页面。':island.value+'暂未收录宝贝龙的出现概率。当前仅有琥褐溪谷的数据，其他岛屿的概率未知。';return;}
      const from=rows[0][0],to=rows[rows.length-1][0];
      el('range').textContent='已收录 '+fmt(rows.length)+' 个采样点，睡意之力 '+fmt(from*100)+' 至 '+fmt(to*100)+'，对应 100 分时卡比兽能量 '+fmt(from)+' 至 '+fmt(to)+'。';
      plot.setAttribute('aria-valuemin','1');plot.setAttribute('aria-valuemax',rows.length);
      if(!input.value)selectAt(closest(Math.min(to*100,Math.max(from*100,100000000))));else refreshInput();
      render();
    }
    function pick(e){
      if(!available()||!layout)return;const bounds=plot.getBoundingClientRect();
      const t=Math.max(0,Math.min(1,(e.clientX-bounds.left-layout.left)/(layout.right-layout.left)));
      const a=xValue(rows[0]),b=xValue(rows[rows.length-1]);selectAt(closest(a+t*(b-a)));
    }
    plot.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.buttons)pick(e);});plot.addEventListener('pointerdown',pick);
    plot.addEventListener('keydown',e=>{if(!available())return;const limits={'ArrowLeft':index-1,'ArrowDown':index-1,'ArrowRight':index+1,'ArrowUp':index+1,'Home':0,'End':rows.length-1,'PageUp':index+10,'PageDown':index-10};if(Object.hasOwn(limits,e.key)){e.preventDefault();selectAt(limits[e.key]);}});
    el('peak').addEventListener('click',()=>selectAt(peak));
    island.addEventListener('change',coverage);input.addEventListener('input',refreshInput);input.addEventListener('blur',()=>{const n=parse(input.value);if(n!==null)input.value=fmt(n);});
    unit.addEventListener('change',()=>{
      if(unit.value===editUnit)return;editUnit=unit.value;
      el('input-label').textContent=isPower()?'输入睡意之力':'输入卡比兽能量';
      input.placeholder=isPower()?'例如 100,000,000':'例如 1,000,000';
      if(!isPower() && requested!==null && requested%100!==0){
        if(index>=0){selectAt(index);setMessage('输入的睡意之力不能换算成整数能量，已定位到刚才显示的同一采样点。'+(index===peak?'此点为已收录采样点中最高。':''));}
        else{requested=null;input.value='';input.setAttribute('aria-invalid','true');display(-1,'当前输入超出范围且不能换算成整数能量，请重新输入。');}
        return;
      }
      if(requested!==null)input.value=fmt(isPower()?requested:requested/100);
      refreshInput();
    });
    if('ResizeObserver' in window)new ResizeObserver(render).observe(plot);else window.addEventListener('resize',render);
    coverage();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
