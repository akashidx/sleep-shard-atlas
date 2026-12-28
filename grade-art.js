// Local high-resolution stationery for both rating and team reports.
(()=>{
  'use strict';
  const $=s=>document.getElementById('ga-'+s);
  const dialog=$('dialog'),img=$('img'),save=$('save'),send=$('send');
  document.body.append(dialog);
  const V=AtlasGradeView,{num,labels}=V;
  const locale=window.AtlasShareLocale;
  const tr=locale?.t||(s=>s);
  let language,localized,english,fonts;
  const nameOf=p=>locale?.name(p)||p.name;
  const teamName=t=>locale?.teamName(t)||t.name;
  const counted=(value,unit)=>tr(unit)?value+' '+tr(unit):String(value);
  const periodTitle=(period,label)=>tr(period)+(localized?' · ':'')+tr(label);
  function setLanguage(){
    language=locale?.lang||'zh-Hans';
    localized=language!=='zh-Hans';
    english=language==='en';
    fonts=locale?.font||'"Nunito","Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    locale?.dialog(dialog);
  }
  setLanguage();
  const palette={
    dusk:{bg:['#101c4b','#343d85','#7074b6','#ebb7b4'],paper:'#fafbff',ink:'#1c2b53',quiet:'#566788',tint:'#edf1fc',blue:'#364f9d',accent:'#ffda87',sea:'#202e64',mist:'#b4c9ff',star:'#fff1bc',rule:'#d9e0f0'},
    dawn:{bg:['#114457','#247375','#68b9ab','#ffe59f'],paper:'#fffdf5',ink:'#173e43',quiet:'#506f70',tint:'#eaf4ed',blue:'#186861',accent:'#ffe19a',sea:'#145658',mist:'#b9f1df',star:'#fff6c4',rule:'#d4e9dd'}
  };
  let request=0,active,url,file,theme='dusk',faceSet;
  async function loadFaces(){
    if(window.AtlasFaces)return;
    // Optional larger originals. Use the smaller local illustration if the full-size original cannot be loaded.
    if(!faceSet)faceSet=new Promise(resolve=>{
      const script=document.createElement('script');
      script.src='./atlas-faces.js?v=5fad5c0afc60';
      const finish=()=>{
        clearTimeout(timer);
        script.onload=script.onerror=null;
        faceSet=null;
        resolve();
      };
      const timer=setTimeout(finish,5500);
      script.onload=script.onerror=finish;
      document.head.append(script);
    });
    await faceSet;
  }
  class MissingArt extends Error {}
  async function picture(src,label){
    if(!src)throw new MissingArt(label);
    const im=new Image();
    let timer;
    try{
      im.src=src;
      await Promise.race([
        im.decode(),
        new Promise((_,stop)=>{timer=setTimeout(stop,5500)})
      ]);
      if(!im.naturalWidth||!im.naturalHeight)throw Error('empty');
      return im;
    }catch{
      im.removeAttribute('src');
      throw new MissingArt(label);
    }finally{clearTimeout(timer)}
  }
  async function face(p){
    // Size variants share a form portrait. A costume must never load the regular species portrait.
    const original=window.AtlasFaces?.[p.id]||window.AtlasFaces?.[String(p.id).split('-')[0]];
    if(original){
      try{return await picture(original,'头像')}catch{}
    }
    return picture(AtlasArt.pokemon[p.id]||AtlasArt.pokemon[p.number],'头像');
  }
  function studio(c,scale){
    const surface=document.createElement('canvas');
    surface.width=1080*scale;surface.height=1440*scale;
    const g=surface.getContext('2d');
    if(!g)throw Error('canvas');
    g.scale(scale,scale);
    g.imageSmoothingEnabled=true;
    g.imageSmoothingQuality='high';
    const fill=color=>{g.fillStyle=color;g.fill()};
    function rect(x,y,w,h,color,r=0){
      g.beginPath();
      if(r&&g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);
      fill(color);
    }
    function gradient(x,y,u,v,colors){
      const a=g.createLinearGradient(x,y,u,v);
      colors.forEach((col,i)=>a.addColorStop(i/(colors.length-1),col));return a;
    }
    function dot(x,y,r,color){
      g.beginPath();g.arc(x,y,r,0,2*Math.PI);fill(color);
    }
    function ring(x,y,r,color,w=2){
      g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.lineWidth=w;g.strokeStyle=color;g.stroke();
    }
    function text(s,x,y,size,color=c.ink,weight=700,width=1000,align='left'){
      g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;
      g.font=weight+' '+size+'px '+fonts;
      if(localized){
        const measured=g.measureText(s).width;
        if(measured>width)g.font=weight+' '+Math.max(size*.78,size*width/measured)+'px '+fonts;
      }
      g.fillText(String(s),x,y,width);
    }
    const center=(s,x,y,size,col,weight,w)=>text(s,x,y,size,col,weight,w,'center');
    const right=(s,x,y,size,col,weight,w)=>text(s,x,y,size,col,weight,w,'right');
    function star(x,y,r,color=c.star){
      g.save();g.translate(x,y);g.beginPath();
      for(let i=0;i<4;i++){
        g.lineTo(0,-r);g.quadraticCurveTo(.14*r,-.14*r,r,0);g.rotate(Math.PI/2);
      }
      fill(color);g.restore();
    }
    function faceIn(im,x,y,r,bg='#fff8e9',glow=false,portrait=false){
      if(glow){
        const halo=g.createRadialGradient(x,y,r*.6,x,y,r*1.5);
        halo.addColorStop(0,'#ffeabda6');halo.addColorStop(1,'#fff2b100');
        dot(x,y,r*1.5,halo);ring(x,y,r+14,'#fff4c977',2);
        ring(x,y,r+28,'#fff4c936',2);
        dot(x+(r+14)*.8,y+(r+14)*.6,6,c.star);
      }
      dot(x,y,r,bg);
      if(im){
        g.save();g.clip();
        const f=portrait?2.01*r/Math.min(im.width,im.height):1.78*r/Math.max(im.width,im.height);
        g.drawImage(im,x-f*im.width/2,y+(portrait?0:r*.055)-f*im.height/2,im.width*f,im.height*f);g.restore();
      }
      ring(x,y,r,'#fffdf4',glow?6:3);
    }
    function backdrop(tag,solo=false,caption=''){
      rect(0,0,1080,1440,c.sea);
      rect(0,0,1080,650,gradient(0,0,solo?285:160,solo?515:620,c.bg));
      if(solo){
        // Darken the title area while keeping the sunrise behind the portrait.
        const wash=g.createLinearGradient(0,0,775,60);
        wash.addColorStop(0,c.bg[0]+'55');
        wash.addColorStop(.7,c.bg[1]+'91');
        wash.addColorStop(1,c.bg[1]+'00');
        rect(0,0,1080,470,wash);
      }
      let seed=1337;
      const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
      for(let i=0;i<(solo?105:195);i++){
        const x=1080*rand(),y=540*rand();
        if(x<580&&y>100&&y<395)continue;
        dot(x,y,rand()*2.5+.3,['#ffffff5c','#ffffff33','#fff8bba8'][i%3]);
      }
      for(const [x,y,r] of solo?[[470,60,6],[573,77,12],[1001,163,7],[27,234,6],[642,317,9],[384,94,4]]:[[472,69,9],[576,96,12],[990,201,13],[642,371,11],[1010,356,22],[589,247,7],[34,273,6],[528,38,8],[360,118,5]])star(x,y,r);
      for(const [x,y,n] of solo?[[522,96,137],[868,329,106]]:[[507,231,112],[879,363,160]]){
        g.save();g.translate(x,y);g.rotate(-.46);
        rect(0,0,n,2,gradient(0,0,n,0,['#fff6cd97','#fff6cd00']));dot(0,1,2.8,'#ffedce');g.restore();
      }
      // Layers of the island silhouette behind the foreground.
      for(let j=0;j<3;j++){
        g.beginPath();g.moveTo(0,680);
        for(let x=0;x<=1090;x+=12){
          let y=(solo?362:424)+j*48+20*Math.sin(x*.013+j)+12*Math.sin(x*.022-2*j)+14*rand()+28*Math.sin(x*.006+j);
          g.lineTo(x,y);
          if(j>0&&rand()>.58){const a=8+rand()*25;g.lineTo(x+6,y-a);g.lineTo(x+11,y+7);}
        }
        g.lineTo(1090,680);fill([c.sea+'3a',c.sea+'6d',c.sea][j]);
      }
      g.save();if(solo)g.translate(8,-12);
      g.beginPath();g.arc(78,65,22,Math.PI*.34,Math.PI*1.61);g.bezierCurveTo(62,69,86,78,100,71);fill(c.accent);
      star(93,55,11);
      const brand=tr('眠岛手记');
      text(brand,118,66,29,'#fff',780,185);
      const next=localized?130+Math.min(185,g.measureText(brand).width):251;
      if(solo)text(' /   '+tag,next,67,23,'#e4edff',720,445-next);
      else if(!english)text('S L E E P   A T L A S',next+6,68,18,c.mist,800,450-next);
      g.restore();
      if(!solo){
        right(tag,1017,65,23,'#fff',650,430);
        rect(36,470,1008,903,c.paper,44);
      }
      center(caption||'✦    P O K É M O N   S L E E P    ✦',540,1406,caption?24:20,'#e6edf7',700,975);
    }
    return {g,surface,rect,gradient,dot,ring,text,center,right,star,faceIn,backdrop};
  }
  // Use the actual harvested inventory, with duplicate slots already merged.
  // Weekly projections are daily totals in team mode and already scaled in solo mode.
  function harvest(ingredients,n=1){
    return Object.entries(ingredients||{}).filter(([,qty])=>qty>0)
      .map(([id,q])=>({id,qty:q*n})).sort((a,b)=>b.qty-a.qty||Number(a.id)-Number(b.id));
  }
  const foodIcons=new Map();
  async function foodIcon(id){
    if(!foodIcons.has(id)){
      foodIcons.set(id,picture(AtlasArt.food[id],'食材图标').catch(err=>{foodIcons.delete(id);throw err}));
    }
    return foodIcons.get(id);
  }
  const quantity=q=>q>0&&q<.05?'<0.1':num(q,1);
  function foodGrid(ctx,c,items,icons,y,solo=false){
    if(!items.length)return;
    const cols=solo?items.length:Math.min(5,items.length);
    const step=solo?225:Math.min(244,940/cols);
    const size=solo?65:52;
    const line=solo?62:56;
    if(solo){
      const w=(864-step*cols)/2;
      ctx.rect(108,y,w,2,c.rule);
      ctx.rect(972-w,y,w,2,c.rule);
    }
    items.forEach(({qty},i)=>{
      const row=Math.floor(i/cols),count=Math.min(cols,items.length-row*cols);
      const midX=540+((i%cols)-(count-1)/2)*step,midY=y+row*line;
      const value='× '+quantity(qty);
      const font=solo?31:28;
      ctx.g.font='800 '+font+'px "Nunito","Segoe UI",sans-serif';
      const width=Math.min(step-size-16,ctx.g.measureText(value).width);
      const left=midX-(size+6+width)*.5;
      ctx.g.drawImage(icons[i],left,midY-size/2,size,size);
      ctx.text(value,left+size+6,midY+1,font,c.ink,800,step-size-16);
    });
  }
  const rankName=key=>tr(key==='skills'?'技能发动数':labels[key]);
  function headline(ctx,c,d){
    const {rect,center,gradient}=ctx;
    const keys=Object.keys(d.ranks),pair=keys.length>1;
    const positions=pair?[208,544,876]:[287,785];
    const divide=pair?[383,708]:[540];
    const y=420;
    rect(33,367,1014,1009,c.paper,42);
    const shade=gradient(68,380,970,534,[c.tint,c.paper]);
    rect(33,367,1014,167,shade,42);
    rect(33,466,1014,69,shade);
    for(const x of divide)rect(x,409,2,84,c.rule);
    const triggers=d.primary==='skills';
    center(periodTitle(d.period,triggers?'技能发动次数':'总能量'),positions[0],y,27,c.quiet,680,pair?296:397);
    center(triggers?counted(num(d.skillCount,2),'次'):num(d.r.total),positions[0],y+59,pair?53:62,c.blue,900,pair?296:397);
    keys.forEach((key,index)=>{
      const row=d.ranks[key],x=positions[index+1];
      const title=rankName(key)+' · '+tr(d.tier?'同种档位':'同种排名');
      center(title,x,y,26,c.quiet,680,pair?286:405);
      if(row.rank==null){
        center(tr('全体并列'),x,y+58,38,c.ink,800,286);
        return;
      }
      // Match the chosen ranking method. The editor's percentile splits ties.
      const rank=d.tier?row.denseRank:row.rank;
      const total=d.tier?row.distinct:row.samples;
      const color=rank*10<=total?'#b07800':rank*5<=total?'#d33439':c.ink;
      let pct=Math.round(rank*10000/total)/100;
      // Keep tiny ranks and near misses at the title and colour boundaries unambiguous.
      const threshold=pct===.5&&!d.tier&&d.g?.strongest?.some(r=>r.key===key);
      if((pct===0||threshold||pct===10||pct===20)&&rank*100>pct*total)pct+=.01;
      const label=(row.estimated?'≈':'')+tr('前')+num(pct,2)+'%';
      center(label,x,y+59,pair?48:57,color,900,pair?285:420);
    });
  }
  function profile(ctx,c,d){
    const {center,right,text,rect,g}=ctx;
    const {nature,skills,c:cfg,r}=d;
    text(tr('性格'),80,591,28,c.quiet,650,localized?100:82);
    text(tr(nature.id==='neutral'&&!AtlasEval.neutralOnly(d.p)?'未指定':nature.name),localized?194:168,590,38,c.ink,840,189);
    const traits={H:'帮忙速度',V:'活力回复',F:'食材发现率',S:localized?'技能发动率':'技能发动数',E:'经验获取'};
    if(nature.up){
      for(const [x,up] of [[403,true],[716,false]]){
        const key=up?nature.up:nature.down;
        const ink=up?'#137461':'#b4483d';
        rect(x,563,282,55,up?'#dff5ec':'#fbeae5',28);
        center((up?'↑  ':'↓  ')+tr(traits[key]),x+141,591,28,ink,750,251);
      }
    }else right(tr('能力无加减'),997,590,28,c.quiet,650,560);
    rect(79,646,922,2,c.rule);
    text(tr('副技能'),80,699,33,c.ink,820,173);
    right(tr('主技能')+'   '+(locale?.summary(r)||r.skillSummary),998,700,26,c.quiet,640,726);
    skills.forEach((s,i)=>{
      const x=79+i*187,lv=AtlasEval.levels[i],locked=lv>cfg.level;
      const [bg,ink]=locked||!s.id?['#edf0f5','#728199']:s.rarity==='金'?['#ffefc5','#845217']:s.rarity==='蓝'?['#e2ecff','#284f9b']:['#e9e9f6','#525786'];
      rect(x,738,174,126,bg,22);
      const name=s.name;
      const lines=locale?.lines(name)||(name.length<=5?[name]:[name.slice(0,4),name.slice(4)]);
      const mid=x+87;
      if(locked){
        g.save();g.translate(mid-49,766);g.strokeStyle=ink;g.lineWidth=2.5;
        g.beginPath();g.arc(7,-3,5,Math.PI,0);g.stroke();rect(0,-3,14,12,ink,3);g.restore();
      }
      center('Lv.'+lv,mid+(locked?13:0),766,23,ink,820);
      lines.forEach((line,j)=>center(line,mid,lines.length===1?816:800+j*34,28,ink,790,151));
    });
  }
  function abilityPanel(ctx,c,d){
    const {text,right,rect,star}=ctx;
    const {c:cfg,r,normal}=d;
    const hb=cfg.hb+Number(r.active.includes('helperBonus'));
    const split=r.fullBag?302:240;
    text(tr(r.fullBag?'全天满包对比':'能力加成'),80,927,33,c.ink,830,split-96);
    const note=cfg.hours===3?'帮手哨不发动技能':r.fullBag?'发动数按无限持有，未计入满包能量':'发动数按无限持有';
    text(tr(note),split,928,23,c.quiet,630,(hb?819:998)-split);
    if(hb){
      star(849,927,13,'#e7a432');
      const helper=localized?tr('金帮')+(locale.lang==='zh-Hant'?' '+hb+' 層':' ×'+hb):'金帮 '+hb+' 层';
      right(helper,998,928,27,c.quiet,700,124);
    }
    const change=normal?.total?100*(r.total/normal.total-1):0;
    const fullDelta=Math.abs(change)<.005?'0%':V.delta(change,Math.abs(change)<.05?2:1);
    const rows=r.fullBag?[
      ['正常收取能量',num(normal.total)],['满包能量变化',fullDelta],
      ['多收树果',counted(num(r.berryCount-normal.berryCount,1),'颗')],['少收食材',counted(num(normal.foodCount,1),'份')],
      ['每次帮忙',counted(r.berryQty,'颗')],['每颗能量',num(r.unitBerry,2)],
      ['帮忙次数',num(r.helps,1)],['正常收取树果',counted(num(normal.berryCount,1),'颗')]
    ]:d.bonuses;
    rect(539,970,2,177,c.rule);
    rows.forEach(([label,value],i)=>{
      const x=i<4?82:589,y=985+(i%4)*50;
      if(/^[+-]0%$/.test(value))value='0%';
      const ink=value[0]==='-'?'#ba5145':value[0]==='+'?c.blue:c.ink;
      text(tr(label),x,y,27,c.quiet,640,localized?235:207);
      right(value,x+409,y,33,ink,820,localized?164:198);
    });
  }
  function outputs(ctx,c,d,{foods,icons}){
    const {center,rect,g}=ctx,r=d.r;
    const y=foods.length?1226:1256;
    rect(66,1180,948,foods.length?166:157,c.tint,27);
    // Swap the two values so each is shown once, even when the ranks change.
    const other=d.primary==='skills'?['总能量',num(r.total),'']:['技能发动数',num(d.skillCount,2),'次'];
    const cells=[['采集树果',num(r.berryCount,1),'颗'],['采集食材',quantity(r.foodCount),'份'],other];
    cells.forEach(([label,value,unit],i)=>{
      const x=[224,540,856][i];
      if(localized){
        // Keep long words legible on a narrow card by stacking label and value.
        const top=foods.length?1208:y-28;
        if(i)rect(x-159,top-5,2,foods.length?55:76,c.rule);
        center(tr(label),x,top,foods.length?23:26,c.quiet,660,278);
        center(counted(value,unit),x,top+(foods.length?37:55),foods.length?34:46,c.ink,850,278);
        return;
      }
      if(i)rect(x-159,y-(foods.length?19:38),2,foods.length?38:76,c.rule);
      const sz=foods.length?36:46,w=foods.length?(unit?125:158):217;
      g.font='850 '+sz+'px "Nunito","Segoe UI",sans-serif';
      const n=Math.min(w,g.measureText(value).width);
      const left=x-(n+(foods.length?119:0)+(unit?(foods.length?29:37):0))/2;
      center(label,foods.length?left+51:x,foods.length?y:y-28,26,c.quiet,660,109);
      const start=foods.length?left+119:left;
      ctx.text(value,start,foods.length?y:y+27,sz,c.ink,850,w);
      if(unit)ctx.text(unit,start+n+7,foods.length?y+2:y+31,23,c.quiet,630);
    });
    if(foods.length)foodGrid(ctx,c,foods,icons,1297,true);
  }
  function rating(ctx,c,d,art){
    const {p,g,kind,c:cfg,provisional}=d;
    const {text,center,rect,star,faceIn,backdrop,gradient}=ctx;
    const hero=art.images[0];
    const field=cfg.map?(window.AtlasLocale?.t(d.island,'rating')||d.island):tr(d.island);
    const stamp=[field,'+'+num(cfg.bonus,2)+'%',tr(cfg.favorite?'喜好树果':'非喜好树果')];
    if(cfg.camp)stamp.push(tr('好露营'));
    if(cfg.newYearSkills&&cfg.hours!==3)stamp.push(tr('新年 · 技能 ×1.25 / Lv.+1'));
    if(d.r.fullBag)stamp.push(tr('全天满包'));
    backdrop('No. '+String(p.number).padStart(3,'0'),true,'✦   '+stamp.join('   ·   ')+'   ✦');
    const species=nameOf(p),shiny=cfg.shiny?' ✦':'',name=species+shiny;
    const variant=localized&&name.length>15&&species.match(/^(.+?)\s*[（(](.+)[)）]$/);
    if(variant){
      text(variant[1]+shiny,67,128,54,'#fff',850,556);
      text(variant[2].replace(/[)）]\s*[（(]/g,' · '),71,173,26,c.star,710,556);
    }else text(name,67,141,localized?64:Math.min(64,556/name.length),'#fff',850,556);
    text('Lv.'+cfg.level+'   ·   '+tr(p.type+'系')+'   ·   '+tr(kind),71,variant?211:204,variant?26:29,'#edf2ff',660,570);
    const message=g.pending?tr(g.warning||'待补全个体信息'):'';
    const available=provisional?442:570;
    const font=localized?(message?61:74):Math.min(message?66:78,available/Math.max(1,g.grade.length));
    const gradeY=message?267:290;
    if(message || !window.AtlasGradeEffects?.share(ctx.g,g.grade,available)){
      text(tr(g.grade),65,gradeY,font,c.accent,900,available);
    }
    if(message)text(message,70,326,24,'#fff',650,608);
    if(provisional){rect(523,gradeY-23,95,46,'#fff2c031',14);center(tr('试算'),570,gradeY+1,25,'#fff8cc',700,86);}
    faceIn(hero,827,183,134,gradient(850,70,797,350,['#fffce8','#ffe5aa']),true,true);
    star(706,93,23);star(980,222,16);star(704,297,12);
    headline(ctx,c,d);
    profile(ctx,c,d);
    abilityPanel(ctx,c,d);
    outputs(ctx,c,d,art);
  }

  // Keep the distinguishing form or costume colour in the compact roster.
  // Never apply these abbreviations to the player's custom nicknames.
  function compactForm(value){
    const match=value.match(/^(.+?)\s*[（(](.+)[)）]$/);
    if(!match)return value;
    const variant=match[2].split(/[)）]\s*[（(]|[·・]/).pop()
      .replace(/(?: Variety| Form|[なの]すがた|의 모습|한 모습|的[样樣]子|[颗顆][种種])$/,'')
      .replace(/^(こ|ちゅう|おお|ギガ)だましゅ$/,(_,size)=>({こ:'小',ちゅう:'中',おお:'大',ギガ:'ギガ'})[size])
      .replace(/^(작은|보통|큰|특대) 사이즈$/,(_,size)=>({작은:'소',보통:'중',큰:'대',특대:'특대'})[size]);
    return match[1]+'·'+variant;
  }
  function middleEllipsis(value,measure,width){
    if(measure(value)<=width)return value;
    const units=typeof Intl.Segmenter==='function'?
      Array.from(new Intl.Segmenter(language,{granularity:'grapheme'}).segment(value),s=>s.segment):Array.from(value);
    // Preserve suffixes such as “#2” and emoji that disambiguate similar names.
    let best='…';
    for(let n=1;n<units.length;n++){
      const tail=Math.round(n*.4);
      const next=units.slice(0,n-tail).join('').trimEnd()+'…'+units.slice(units.length-tail).join('').trimStart();
      if(measure(next)>width)break;
      best=next;
    }
    return best;
  }
  function teamReport(ctx,c,{t,v,season},{rows,images,foods,icons}){
    const {text,center,right,star,rect,dot,faceIn,backdrop,gradient}=ctx;
    const {id,label,n,data,cooked,parts,total,scores,hours}=v;
    const whistle=id==='whistle',totals=data.totals;
    const colours=['#809ff1','#57caab','#ffbb50'];
    backdrop(tr('队伍分析')+'    /    '+tr(label)+'  '+hours+'h',false,season?'✦   '+tr(season)+'   ✦':'');
    // Avoid canvas maxWidth compressing long nicknames into illegible glyphs.
    function teamLabel(value,x,y,size,minSize,color,weight,width,species=false){
      const g=ctx.g;
      const measure=s=>g.measureText(s).width;
      g.font=weight+' '+minSize+'px '+fonts;
      if(species&&measure(value)>width)value=compactForm(value);
      if(species&&measure(value)>width&&measure(value)<=width*(localized?1.36:1.1)){
        // Canvas fits a short form at a minimum of 78% of the row font size.
        text(value,x,y,size,color,weight,width);
        return;
      }
      value=middleEllipsis(value,measure,width);
      size=Math.min(size,minSize*width/(measure(value)||1));
      text(value,x,y,size,color,weight,width);
    }
    teamLabel(teamName(t),60,152,56,38,'#fff',840,560);
    text(tr('上场伙伴')+'  ·  '+rows.length+(localized?'':' 只'),66,212,28,'#f1f6ff',630,590);
    text(num(total),59,313,99,c.accent,900,562);
    text(periodTitle(label,'预计能量'),67,392,30,'#fff',720,500);
    let offset=74;
    for(let i=0;i<3;i++){
      const w=total?parts[i]/total*932:0;
      if(w>0)rect(offset,488,Math.max(2,w-Math.min(w*.12,4)),17,colours[i],8);
      offset+=w;
    }
    const counts=[counted(num(totals.berryCount*n,1),'颗'),cooked?counted(num(v.mealCount,1),'餐'):counted(quantity(totals.foodCount*n),'份'),counted(num(totals.skills*n,2),'次')];
    for(let i=0;i<3;i++){
      const x=81+i*318;
      dot(x+10,540,10,colours[i]);
      text(tr(['树果',cooked?'料理':'食材','技能'][i]),x+30,540,26,c.quiet,670,localized?135:64);
      right(counts[i],x+280,540,26,c.blue,780,localized?105:185);
      text(num(parts[i]),x,585,42,c.ink,820,280);
      if(i)rect(x-21,527,2,75,c.rule);
    }
    const hero=rows.slice(0,5);
    const layouts=[[],[[843,256,128]],[[785,190,100],[912,318,88]],[[835,173,101],[738,327,78],[934,327,78]],[[744,177,85],[925,177,85],[755,352,81],[918,352,76]],[[748,162,76],[920,162,76],[739,355,75],[929,355,74],[838,260,93]]];
    const jewels=['#ffefc9','#e3f0ff','#ffdfcc','#d4f7e8','#fff2cc'];
    layouts[hero.length].forEach(([x,y,r],i)=>faceIn(images[(i+1)%hero.length],x,y,r,jewels[i],i===hero.length-1));
    star(676,258,17);star(990,110,15);
    rect(73,620,934,2,c.rule);
    text(tr('成员贡献'),77,655,29,c.ink,800,317);
    ['树果 / 颗','食材 / 份','技能 / 次','能量贡献'].forEach((l,i)=>right(tr(l),[534,671,801,995][i],655,24,c.quiet,690,i===3?168:120));
    const foodRows=Math.ceil(foods.length/5);
    const foodTop=foods.length?1254-foodRows*56:1196;
    const rowHeight=(foodTop-696)/Math.max(5,rows.length);
    const dense=rowHeight<64;
    if(!rows.length)center(tr('还没有上场的伙伴'),540,927,33,c.quiet,680);
    rows.forEach(({r,h,s},k)=>{
      const y=686+k*rowHeight,mid=y+(rowHeight-3)*.5;
      rect(67,y,946,rowHeight-3,k%2?c.paper:c.tint,15);
      faceIn(images[k],119,mid,Math.min(38,rowHeight*.39),jewels[k%5]);
      const flag=whistle?'':r.inventory==='full'?'满包':r.inventory==='infinite'?'无限':'';
      const species=!h.name||h.name===r.p.name;
      const info='Lv.'+h.config.level+(dense?'':' · '+tr(r.p.specialty))+(flag?' · '+tr(flag):'');
      ctx.g.font='630 18px '+fonts;
      const infoWidth=dense?Math.min(103,Math.ceil(ctx.g.measureText(info).width)):230;
      teamLabel(species?nameOf(r.p):h.name,dense?151:164,dense?mid:mid-13,dense?23:27,dense?19:22,c.ink,770,dense?239-infoWidth:234,species);
      text(info,dense?402-infoWidth:165,dense?mid:mid+16,dense?18:21,c.quiet,630,infoWidth);
      right(num(r.berryCount*n,1),534,mid,dense?23:27,c.ink,700,120);
      right(num(r.foodCount*n,1),671,mid,dense?23:27,c.ink,700,118);
      right(num(r.skills*n,2),801,mid,dense?23:27,c.ink,700,109);
      right(num(s),995,mid,dense?25:31,c.blue,830,176);
    });
    const totalScore=scores.reduce((a,b)=>a+b,0);
    rect(66,foodTop,948,1307-foodTop,c.tint,22);
    text(tr('食材产出'),87,foodTop+30,27,c.ink,800,210);
    const types=english&&foods.length===1?'type':tr('种');
    const totalFood=quantity(totals.foodCount*n);
    right((totals.skillFoodCount>0?tr('含技能获取')+'  ·  ':'')+foods.length+' '+types+'  ·  '+(english?totalFood+' total':counted(totalFood,'份')),987,foodTop+30,24,c.blue,720,675);
    if(foods.length)foodGrid(ctx,c,foods,icons,foodTop+80);
    else center(tr('该时段无食材产出'),540,foodTop+78,25,c.quiet,650);
    const shifts=english&&t.sessions.length===1?'shift':tr('个上场时段');
    const message=whistle?tr('当前时段  ·  帮忙 3 小时  ·  不发动技能，忽略背包上限'):
      tr(cooked?(id==='day'?'按排程日均料理，依原料贡献分摊':'按料理排程计算，依原料贡献分摊'):'按食材原料计算能量')+'  ·  '+t.sessions.length+' '+shifts+
      (Math.abs(totalScore-total)>1?'  ·  '+tr('未分摊')+' '+num(total-totalScore):'');
    center(message,540,1340,23,c.quiet,650,928);
  }
  // Resolve images before allocating a high-resolution canvas. Missing assets
  // must never turn into a successful download with blank portraits.
  async function artwork({team,payload}){
    const {p,r,t,v}=payload;
    const foods=team?harvest(v.data.totals.ingredients,v.n):harvest(r.ingredients);
    const {data,scores}=v||{};
    const rows=team?data.members.map((r,i)=>({r,h:t.members[i],s:scores[i]})).filter(a=>a.r.activeHours>0).sort((a,b)=>b.s-a.s):[];
    const units=team?rows.map(({r})=>r.p):[p];
    const [images,icons]=await Promise.all([
      Promise.all(units.map(face)),
      Promise.all(foods.map(({id})=>foodIcon(id)))
    ]);
    return {foods,icons,rows,images};
  }
  async function exportPng(style,task,scale,art){
    const ctx=studio(style,scale);
    try{
      (task.team?teamReport:rating)(ctx,style,task.payload,art);
      return await new Promise((resolve,reject)=>ctx.surface.toBlob(b=>b?resolve(b):reject(Error('encode')),'image/png'));
    }finally{ctx.surface.width=ctx.surface.height=1}
  }
  function release(){
    if(url)URL.revokeObjectURL(url);
    url=null;file=null;save.removeAttribute('href');img.removeAttribute('src');img.hidden=true;
  }
  async function draw(){
    const id=++request,task=active,style=palette[theme];
    const busy=$('busy');
    $('retry').hidden=true;
    save.hidden=false;
    $('note').textContent='';
    img.style.visibility='hidden';
    busy.textContent=tr(task.team?'正在绘制队伍图…':'正在绘制评价图…');busy.hidden=false;
    save.setAttribute('aria-disabled','true');save.removeAttribute('href');
    send.hidden=true;
    for(const b of $('styles').children)b.setAttribute('aria-pressed',String(b.dataset.theme===theme));
    try{
      await Promise.all([loadFaces(),document.fonts.ready]);
      if(request!==id)return;
      const art=await artwork(task);
      if(request!==id)return;
      let scale=3,blob;
      try{blob=await exportPng(style,task,scale,art)}catch{
        if(request!==id)return;
        scale=2;blob=await exportPng(style,task,scale,art);
      }
      if(request!==id)return;
      release();
      const fileName=task.title.replace(/[\/\\:*?"<>|]/g,'-')+(task.payload.primary==='skills'?'-'+tr('技能发动次数'):'')+'.png';
      url=URL.createObjectURL(blob);const d=task.payload,counts=task.team?d.v.data.totals:d.r,n=task.team?d.v.n:1;
      img.alt=[task.title,$('conditions').textContent,tr('预计能量')+' '+num(task.team?d.v.total:d.r.total),
        tr('树果')+' '+counted(num(counts.berryCount*n,1),'颗'),tr('食材')+' '+counted(num(counts.foodCount*n,1),'份'),
        tr('技能发动数')+' '+counted(num(task.team?counts.skills*n:d.skillCount,2),'次')].join(' · ');
      img.src=url;img.hidden=false;img.style.visibility='';
      save.href=url;save.download=fileName;save.removeAttribute('aria-disabled');
      busy.hidden=true;
      $('note').textContent=1080*scale+' × '+1440*scale+'  ·  '+tr('手机可长按图片保存');
      if(typeof File!=='undefined'&&navigator.share&&navigator.canShare){
        try{file=new File([blob],fileName,{type:'image/png'});send.hidden=!navigator.canShare({files:[file]})}catch{}
      }
    }catch(err){
      if(request!==id)return;
      release();
      save.hidden=true;
      $('retry').hidden=false;
      const missing=err instanceof MissingArt;
      busy.textContent=tr(missing?err.message+'未能加载':'图片生成失败');
      $('note').textContent=tr(missing?'请检查网络后重试，当前设置已保留。':'当前设置已保留，请重试。');
    }
  }
  const primaryPickers=[$('primary-total'),$('primary-skills')];
  const rankPickers=[$('rank-1'),$('rank-2')];
  function showRankPickers(d){
    const {options,slots}=d.ranking;
    $('rank-label').textContent=tr(d.tier?'同种档位':'同种排名');
    rankPickers.forEach((select,i)=>{
      const other=slots[1-i];
      select.replaceChildren(...['',...options].map(key=>{
        const option=new Option(key?rankName(key):tr('不显示'),key);
        // Keep at least one metric and prevent duplicate columns.
        option.disabled=key===other;
        return option;
      }));
      select.value=slots[i];
    });
  }
  function present(task){
    active=task;
    $('heading').textContent=tr(task.team?'分享队伍分析':'分享个体评价');
    const d=task.payload;
    task.title=task.team?
      [tr('眠岛手记'),teamName(d.t),tr(d.v.label)+(english||language==='ko'?' ':'')+tr('分析')].join('-'):
      [tr('眠岛手记'),nameOf(d.p),'Lv.'+d.c.level,tr(d.g.grade),tr(d.period)].join('-')+(d.r.fullBag?'-'+tr('全天满包'):'');
    $('field').hidden=!!task.team;
    if(!task.team){
      $('match').setAttribute('aria-pressed',String(!d.useEditor));
      $('editor').setAttribute('aria-pressed',String(d.useEditor));
      $('editor').textContent=tr('沿用评级页')+' · +'+num(task.source.c.bonus,2)+'%';
    }
    $('primary').hidden=!!task.team||d.c.hours===3;
    if(!$('primary').hidden)for(const button of primaryPickers){
      button.setAttribute('aria-pressed',String(button.value===d.primary));
    }
    $('ranks').hidden=!!task.team;
    if(!task.team)showRankPickers(d);
    const showBag=!task.team&&AtlasEval.canFullBag(d.p)&&d.c.hours!==3;
    $('bag').hidden=!showBag;
    $('bag').setAttribute('aria-pressed',String(showBag&&d.r.fullBag));
    const conditions=task.team?tr(d.v.label)+' · '+teamName(d.t):tr(d.period)+' · '+tr(d.c.hours===3?'不发动技能':'发动数按无限持有');
    $('conditions').textContent=conditions;
    if(!dialog.open)dialog.showModal();
    draw();
  }
  $('close').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog){
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  }};
  dialog.onclose=()=>{if(dialog.open)return;request++;release();active=null};
  $('retry').onclick=()=>{if(dialog.open&&active)draw()};
  $('styles').onclick=e=>{
    const choice=e.target.closest('[data-theme]')?.dataset.theme;
    if(choice&&choice!==theme){theme=choice;draw();}
  };
  send.onclick=async()=>{
    if(!file)return;
    try{await navigator.share({files:[file],title:active.title})}catch(e){
      if(e.name!=='AbortError')$('note').textContent=tr('此设备无法直接分享，请先下载图片。');
    }
  };
  function solo(source,fullBag=source.c.fullBag,selection,primary='total',useEditor=false){
    const d=V.shareData({...source,c:{...source.c,fullBag}},selection,useEditor);
    d.primary=primary==='skills'&&d.c.hours!==3?'skills':'total';
    present({source,payload:d});
  }
  for(const button of primaryPickers)button.onclick=()=>{
    if(!active?.source||active.payload.c.hours===3||button.value===active.payload.primary)return;
    present({...active,payload:{...active.payload,primary:button.value}});
  };
  function changeScene(patch){
    if(!active?.source)return;
    const {source,payload:d}=active;
    solo(source,patch.bag??d.c.fullBag,patch.ranks??d.ranking.slots,d.primary,patch.editor??d.useEditor);
  }
  $('ranks').onchange=()=>changeScene({ranks:rankPickers.map(s=>s.value)});
  $('bag').onclick=()=>changeScene({bag:!active?.payload.r?.fullBag});
  $('match').onclick=()=>{if(active?.payload.useEditor)changeScene({editor:false})};
  $('editor').onclick=()=>{if(!active?.payload.useEditor)changeScene({editor:true})};
  document.addEventListener?.('atlas:translated',()=>{
    if(!locale||language===locale.lang)return;
    setLanguage();
    if(dialog.open&&active)present(active);
  });
  window.AtlasGradeArt={
    open:solo,
    team:(t,v)=>{
      const event=window.AtlasProductionEvent;
      const season=v.id==='whistle'?'':event?.skills?'新年 · 技能 ×1.25 / Lv.+1':
        event?.cooking&&v.cooked?'新年 · 料理 ×1.25':'';
      present({team:true,payload:{t,v,season}});
    }
  };
})();
