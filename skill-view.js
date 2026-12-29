(() => {
  'use strict';
  const {lookup,table}=window.SleepSkills;
  const record=id=>table[lookup[id]];
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const pins='<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11 1 8.3 8.3 1 11l7.3 2.7L11 21l2.7-7.3L21 11l-7.3-2.7L11 1ZM20 14l-1.4 3.6L15 19l3.6 1.4L20 24l1.4-3.6L25 19l-3.6-1.4Z"/></svg>';
  const conditional=s=>/^(蓄力|帮手加速|新月祈祷|流星群)/.test(s.name);
  function conditionalEffect(s,text,n){
    if(!conditional(s))return text;
    if(s.name.startsWith('蓄力'))return '释放能量 +'+text.split(' / ')[n];
    if(s.name.startsWith('帮手加速'))return '每只帮忙 '+text.match(/\d+/g)[n-1]+' 次';
    const [self,ally]=[...text.matchAll(/(\d+)\+(\d+)/g)][n-1].slice(1);
    const bonus=text.match(/再 \+(\d+)/);
    return (bonus?'':text.split('，')[0]+'，')+'自身 '+self+' 颗，其他每只 '+ally+' 颗'+(bonus&&n>=2?'，拉帝亚斯在队时自身再 +'+bonus[1]:'');
  }
  function conditions(p,s){
    if(!conditional(s))return '';
    const stock=s.name.startsWith('蓄力');
    return '<label class="sk-choice">'+(stock?'释放时的蓄力层数':'队中'+esc(p.type)+'属性宝可梦种类')+'<select id="sk-condition" data-owner="'+p.id+'">'+
      Array.from({length:stock?11:5},(_,i)=>'<option value="'+(stock?i:i+1)+'">'+(stock?i+' 层':(i+1)+' 种（含自身）')+'</option>').join('')+'</select></label>';
  }
  const levelRows=(s,other,n)=>s.levels.map((text,i)=>{
    text=conditionalEffect(s,text,n);
    const effect=other?other.levels[Math.min(i,other.levels.length-1)]:'';
    return '<tr><th scope="row">Lv.'+(i+1)+'</th><td>'+esc(text)+(other?'<span>'+esc(other.name)+' · '+esc(effect)+'</span>':'')+'</td></tr>';
  }).join('');
  function body(s,other,n=s.name.startsWith('蓄力')?0:1){
    const sources=[...s.sources,...(other?other.sources.map(x=>({...x,label:other.name+' · '+x.label})):[])];
    return (other?'<p class="sk-extra">'+esc(other.summary)+'</p>':'')+
      '<table class="sk-levels" aria-label="'+esc(s.name)+'逐级效果"><tbody>'+levelRows(s,other,n)+'</tbody></table>'+
      '<div class="sk-refs">资料来源 '+sources.filter((x,i)=>sources.findIndex(v=>v.url===x.url||v.label===x.label)===i).map(x=>'<a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.label)+'</a>').join('')+'</div>';
  }
  window.AtlasSkillPanel=function(p){
    const s=record(p.id);
    if(!s)return '';
    const summary=s.summary.replace(/下表[^。]*。/g,'').replace('每组为「自身 + 其他每只」。','').replace('按队中 1～5 种龙属性宝可梦依次列出树果数','树果数量随队中龙属性宝可梦的种类数变化').replace('按队中 1～5 种超能力属性宝可梦依次列出树果数','树果数量随队中超能力属性宝可梦的种类数变化');
    return '<section class="sk-panel" id="sk-panel" aria-labelledby="sk-title"><div class="sk-main">'+pins+
      '<h3 id="sk-title">'+esc(s.name.replace('(X~Y)','（范围值）').replace('(X)','（固定值）'))+'</h3><b>最高 Lv.'+s.levels.length+'</b></div><p>'+esc(summary)+'</p>'+conditions(p,s)+
      (s.choices?'<label class="sk-choice">已设置的技能<select id="sk-choice"><option value="">只看十项全能</option>'+s.choices.map(o=>'<option value="'+o.speciesId+'">'+esc(o.name)+'</option>').join('')+'</select></label>':'')+
      '<div id="sk-body">'+body(s)+'</div></section>';
  };
  document.getElementById('dex-sheet').addEventListener('change',e=>{
    if(e.target.id==='sk-choice')document.getElementById('sk-body').innerHTML=body(record('151'),record(e.target.value));
    if(e.target.id==='sk-condition')document.getElementById('sk-body').innerHTML=body(record(e.target.dataset.owner),null,Number(e.target.value));
  });
  document.getElementById('dex-sheet').addEventListener('click',e=>{
    if(e.target.closest('[data-skill-jump]')){
      const el=document.getElementById('sk-panel');
      el?.scrollIntoView({block:'start',behavior:'instant'});
      if(el){el.tabIndex=-1;el.focus({preventScroll:true})}
    }
  });
})();
