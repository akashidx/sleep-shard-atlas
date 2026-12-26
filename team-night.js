(() => {
'use strict';
const A=TeamUI,{f,esc,opt,dex}=A;
const get=id=>document.getElementById(id);
const at=k=>get('tn-'+k),finder=k=>get('finder-'+k);

const source=o=>window.AtlasLocale?.source?.(o)??o.textContent;
const maps=A.E.maps;
const integer=s=>{
 const v=String(s).normalize('NFKC').trim();
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(v))return NaN;
 const n=Number(v.replaceAll(',',''));return Number.isSafeInteger(n)?n:NaN;
};
const tidy=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s#·.()・-]/g,'');
const species=ENCOUNTER_CATALOG.map(p=>{
 const h=dex.get(String(p.id));
 const num=p.dexNumber||p.dex||h?.number||p.id;
 return {p,num,keys:[p.name,h?.name,h?.traditional,h?.english,...(h?.aliases||[])].map(tidy)};
});
function matchSpecies(x,query){
 const number=query.replace(/^no(?=\d)/,'');
 if(/^\d+$/.test(number))return Number(number)===Number(x.num)||Number(number)===Number(x.p.id);
 // The language may change after this module was loaded.
 return x.keys.some(k=>k.includes(query))||tidy(window.AtlasLocale?.t(x.p.name)).includes(query);
}
// Match the night finder: each row uses the power corresponding to a score of 100.
// Outside its own range a series has no estimate, even if others continue.
function nearest(rows,power){
 if(!rows?.length||power<rows[0][0]*100||power>rows.at(-1)[0]*100)return null;
 let i=0,j=rows.length-1;
 while(i<j){const k=(i+j)>>1;if(rows[k][0]*100>=power)j=k;else i=k+1}
 return i&&power-rows[i-1][0]*100<=rows[i][0]*100-power?rows[i-1]:rows[i];
}
function field(id,label,value,attrs=''){
 return '<label>'+label+'<input id="tn-'+id+'" inputmode="numeric" autocomplete="off" value="'+esc(value)+'" '+attrs+'></label>';
}
const metric=(label,val)=>'<div><span>'+label+'</span><b>'+val+'</b></div>';
function open(){
 const sets={balanced:{shards:DATA,research:RESEARCH,combined:COMBINED},dozing:DOZING,snoozing:SNOOZING,slumbering:SLUMBERING};
 const base=Math.round(A.total()),home=A.team().env.map;
 const selected=maps[home]?home:+finder('island').value===8?10001:+finder('island').value;
 const type=finder('type').value,score=integer(finder('score').value);
 const options=Object.entries(maps).map(([k,v])=>opt(k,v.name,selected)).join('');
 const types=[...finder('type').options].map(o=>opt(o.value,source(o),type==='balanced'?'dozing':type)).join('');
 A.modal('今晚能遇见谁','<div class="tn-wrap"><div class="tn-form">'+
 '<label>研究岛屿<select id="tn-map">'+options+'</select></label><label>睡眠类型<select id="tn-type">'+types+'</select></label>'+
 field('energy','卡比兽能量',f(base),'placeholder="当前或目标能量"')+field('score','睡眠分数',score>0&&score<=100?score:100,'placeholder="1–100"')+
 '</div><div class="tn-baseline"><button id="tn-reset" type="button">用队伍'+A.periodView.label+'预估 '+f(base)+'</button><small id="tn-rank"></small></div>'+
 '<div id="tn-info" aria-live="polite"></div><div id="tn-links"><small id="tn-basis"></small><div><a href="#styles" id="tn-styles">本岛睡姿</a><a href="#finder" id="tn-finder">详细收益</a></div></div>'+
 '<div id="tn-filters"><input id="tn-search" type="search" placeholder="搜索名字或编号" aria-label="筛选相遇宝可梦" autocomplete="off"><select id="tn-source" aria-label="相遇数据来源"><option value="">全部来源</option><option value="rx">RaenonX 原表</option><option value="sim">本站模拟</option></select></div>'+
 '<small id="tn-results" role="status"></small><div id="tn-list"></div><button id="tn-more" type="button" hidden>展开全部</button></div>');
 let state=null,list=[],limit=8;
 function draw(){
   const query=tidy(at('search').value),source=at('source').value;
   const filtered=list.filter(x=>(!source||x.src===source)&&(query?matchSpecies(x,query):x.row?.[1]>0));
   const note=at('results');
   note.textContent=!state?'':state.type==='balanced'?'选择具体的睡眠类型，即可查看相遇概率。':
    !filtered.length?(query?'本岛和当前睡眠类型下没有匹配记录。':'暂无非零相遇记录，可更换睡眠类型或能量。'):
    filtered.length+' 种 · 概率按最近采样点显示，点选可查看曲线';
   const items=filtered.slice(0,limit);
   at('list').innerHTML=items.map(({p,num,row,src},i)=>{
     const art=A.art.pokemon[p.id]||p.portrait||A.art.pokemon[num];
     const icon=art?'<img loading="lazy" decoding="async" alt="" width="38" height="38" src="'+esc(art)+'">':'<i></i>';
     const tag='<small class="tn-'+src+'">'+(src==='rx'?'RaenonX 原表':'本站模拟')+'</small>';
     const body=icon+'<div><b>'+esc(p.name)+'</b>'+tag+'</div>';
     return row?'<a href="#enc-analysis" title="采样睡意之力 '+f(row[0]*100)+'" data-tn="'+i+'">'+body+'<strong>'+row[1].toFixed(2)+'%</strong></a>':
     '<div>'+body+'<small>超出范围</small></div>';
   }).join('');
   at('list').onclick=e=>{
     const link=e.target.closest('[data-tn]');if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
     const {p}=items[link.dataset.tn];
     for(const [id,value] of [['species',p.id],['island',state.island],['unit','power'],['value',f(state.power)]]){
       const node=get('enc-'+id);node.value=value;node.dispatchEvent(new Event(id==='value'?'input':'change',{bubbles:true}));
     }
     A.close();
   };
   at('more').hidden=filtered.length<=limit;
   at('more').textContent='查看全部 '+filtered.length+' 种';
 }
 function render(){
   const energy=integer(at('energy').value),score=integer(at('score').value),map=+at('map').value;
   const island=maps[map].name,power=energy*score,type=at('type').value,sleep=source(at('type').selectedOptions[0]);
   const column=[...finder('island').options].find(o=>source(o)===island)?.value;
   const scoreOk=score>=1&&score<=100,valid=Number.isSafeInteger(power)&&scoreOk;
   at('score').setAttribute('aria-invalid',String(!scoreOk));at('energy').setAttribute('aria-invalid',String(!Number.isFinite(energy)||scoreOk&&!valid));
   state=valid?{energy,score,island,power,map,type,column}:null;
   at('links').hidden=!valid;at('filters').hidden=!valid||type==='balanced';
   at('rank').textContent=valid?A.rank(energy,map).name:'';
   limit=8;list=[];
   if(!valid){at('info').textContent=!scoreOk?'睡眠分数应为 1 至 100 的整数。':'请输入有效的非负整数能量。';draw();return}
   const bonus={event:+finder('event').value,incense:finder('incense').value};
   let shards='—',research='—',basis='该岛暂无收益采样';
   if(column)try{
     const r=WEEK_ENGINE.night(sets,type,+column,power,bonus);
     shards=r.shards.toLocaleString('zh-CN');research=r.research.toLocaleString('zh-CN');
     basis=[r.interpolated?'收益为插值估算':'收益取自采样点',bonus.incense==='none'?'':source(finder('incense').selectedOptions[0]),bonus.event===1?'':'碎片 ×'+bonus.event].filter(Boolean).join(' · ');
   }catch(e){basis=e.message}
   at('info').innerHTML=metric('睡意之力',f(power))+metric('梦之碎片',shards)+metric('研究 EXP',research);
   at('basis').textContent=basis;at('finder').hidden=!column;
   for(const x of species){
     if(x.p.sleep!==sleep)continue;
     const c=x.p.series.find(s=>s.island===island);
     if(c)list.push({...x,src:c.simulated?'sim':'rx',row:nearest(c.rows,power)});
   }
   list.sort((a,b)=>(b.row?.[1]??-1)-(a.row?.[1]??-1)||a.num-b.num);
   draw();
 }
 at('filters').oninput=()=>{limit=8;draw()};
 at('more').onclick=()=>{limit=Infinity;draw()};
 at('reset').onclick=()=>{at('energy').value=f(base);at('map').value=selected;render()};
 at('energy').onblur=()=>{const n=integer(at('energy').value);if(Number.isFinite(n))at('energy').value=f(n)};
 for(const k of ['map','type','energy','score'])at(k).oninput=render;
 at('styles').onclick=()=>{if(state){setStyleSearch(state.map,state.energy);A.close()}};
 at('finder').onclick=()=>{
   if(!state?.column)return;
   const {energy,score,column,type}=state;
   finder('island').value=column;finder('type').value=type;finder('strength').value=f(energy);finder('score').value=score;
   finder('strength').dispatchEvent(new Event('input',{bubbles:true}));
   A.close();
 };
 render();
}
A.actions.night=()=>AtlasBoot.run('night',open,'正在加载睡眠收益与相遇曲线…');
})();
