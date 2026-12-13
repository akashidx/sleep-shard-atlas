// Local high-resolution stationery for both rating and team reports.
(()=>{
  'use strict';
  const $=s=>document.getElementById('ga-'+s);
  const dialog=$('dialog'),img=$('img'),save=$('save'),send=$('send');
  document.body.append(dialog);
  const V=AtlasGradeView,{num,labels,boost}=V;
  const palette={
    dusk:{bg:['#101c4b','#343d85','#7074b6','#ebb7b4'],paper:'#fafbff',ink:'#1c2b53',quiet:'#566788',tint:'#edf1fc',blue:'#364f9d',accent:'#ffda87',sea:'#202e64',mist:'#b4c9ff',star:'#fff1bc',rule:'#d9e0f0'},
    dawn:{bg:['#114457','#247375','#68b9ab','#ffe59f'],paper:'#fffdf5',ink:'#173e43',quiet:'#506f70',tint:'#eaf4ed',blue:'#186861',accent:'#ffe19a',sea:'#145658',mist:'#b9f1df',star:'#fff6c4',rule:'#d4e9dd'}
  };
  let request=0,active,url,file,theme='dusk',faceSet;
  async function loadFaces(){
    if(window.AtlasFaces)return;
    // Optional larger originals. The atlas has embedded thumbnails for offline fallback.
    if(!faceSet)faceSet=new Promise(resolve=>{
      const script=document.createElement('script');
      script.src='./atlas-faces.js';
      script.onload=script.onerror=()=>resolve();
      setTimeout(resolve,5500);
      document.head.append(script);
    });
    await faceSet;
  }
  async function face(p){
    const src=window.AtlasFaces?.[p.id]||window.AtlasFaces?.[p.number];
    for(const key of [src,AtlasArt.pokemon[p.id]||AtlasArt.pokemon[p.number]]){
      if(!key)continue;
      const im=new Image();
      try{im.src=key;await im.decode();return im;}catch{}
    }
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
      g.font=weight+' '+size+'px "Nunito","Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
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
    function faceIn(im,x,y,r,bg='#fff8e9',glow=false){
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
        const f=1.78*r/Math.max(im.width,im.height);
        g.drawImage(im,x-f*im.width/2,y+r*.055-f*im.height/2,im.width*f,im.height*f);g.restore();
      }
      ring(x,y,r,'#fffdf4',glow?6:3);
    }
    function backdrop(tag){
      rect(0,0,1080,1440,c.sea);
      rect(0,0,1080,650,gradient(0,0,160,620,c.bg));
      let seed=1337;
      const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
      for(let i=0;i<195;i++){
        const x=1080*rand(),y=540*rand();
        if(x<580&&y>100&&y<395)continue;
        dot(x,y,rand()*2.5+.3,['#ffffff5c','#ffffff33','#fff8bba8'][i%3]);
      }
      for(const [x,y,r] of [[472,69,9],[576,113,15],[990,201,13],[660,345,12],[1010,356,22],[551,332,8],[34,273,6],[712,68,8],[360,118,5]])star(x,y,r);
      for(const [x,y,n] of [[507,205,180],[698,110,116],[879,363,160]]){
        g.save();g.translate(x,y);g.rotate(-.46);
        rect(0,0,n,2,gradient(0,0,n,0,['#fff6cd97','#fff6cd00']));dot(0,1,2.8,'#ffedce');g.restore();
      }
      // Layers of the island silhouette behind the foreground.
      for(let j=0;j<3;j++){
        g.beginPath();g.moveTo(0,680);
        for(let x=0;x<=1090;x+=12){
          let y=424+j*48+20*Math.sin(x*.013+j)+12*Math.sin(x*.022-2*j)+14*rand()+28*Math.sin(x*.006+j);
          g.lineTo(x,y);
          if(j>0&&rand()>.58){const a=8+rand()*25;g.lineTo(x+6,y-a);g.lineTo(x+11,y+7);}
        }
        g.lineTo(1090,680);fill([c.sea+'3a',c.sea+'6d',c.sea][j]);
      }
      g.beginPath();g.arc(78,65,22,Math.PI*.34,Math.PI*1.61);g.bezierCurveTo(62,69,86,78,100,71);fill(c.accent);
      star(93,55,11);
      text('眠岛手记',118,66,29,'#fff',780);
      text('S L E E P   A T L A S',257,68,18,c.mist,800);
      right(tag,1022,65,24,'#fff',650,430);
      rect(36,470,1008,903,c.paper,44);
      center('✦    P O K É M O N   S L E E P      /      眠 岛 手 记    ✦',540,1406,20,'#e6edf7',700);
    }
    return {g,surface,rect,gradient,dot,ring,text,center,right,star,faceIn,backdrop};
  }
  async function rating(ctx,c,d){
    const {p,r,g,tier,kind,criterion,ranks,bonuses,skills,nature,c:cfg,period,provisional}=d;
    const {text,center,right,dot,rect,star,faceIn,backdrop,gradient}=ctx;
    const picked=r.metricKey,rank=ranks[picked],hero=await face(p);
    backdrop('个体评价    /    No. '+String(p.number).padStart(3,'0'));
    text(p.name+(cfg.shiny?' ✦':''),64,160,70,'#fff',850,570);
    text('Lv.'+cfg.level+'   ·   '+p.type+'系   ·   '+p.specialty+'专长   /   '+kind,68,226,29,'#f1f5ff',650,570);
    const flagged=g.warning&&!g.pending;
    const compact=provisional||flagged;
    text(g.grade,60,318,82,c.accent,900,compact?445:555);
    if(flagged){rect(62,315,Math.min(g.grade.length*82,440),5,'#ffe6bd');}
    if(provisional){rect(524,283,94,48,'#fff2c030',16);center('试算',571,307,25,'#fff6d0',700);}
    text(g.gradeRatio==null?(g.warning||'待补全个体信息'):criterion+'  '+boost(g.gradeRatio)+'   ·   '+(g.basis!==p.name?g.basis+' ':'')+'Lv.'+(g.kind==='energy'?50:g.level)+' 基准',68,392,27,'#fff',650,610);
    faceIn(hero,832,255,149,gradient(870,100,799,400,['#fffce8','#ffe5aa']),true);
    star(696,121,23);star(985,292,16);star(708,388,10);
    rect(36,448,1008,154,c.tint,39);
    rect(36,545,1008,57,c.tint);
    const dotKey=[picked,...['total','foodEnergy','skillRate','berryEnergy'].filter(a=>a!==picked)].slice(0,3);
    if(cfg.hours===3)dotKey.splice(0,3,...[picked,...['total','berryEnergy','foodEnergy','foodCount'].filter(a=>a!==picked)].slice(0,3));
    dotKey.forEach((key,i)=>{
      const x=[233,570,878][i],row=ranks[key];
      if(i>0)rect([0,421,721][i],478,2,93,c.rule);
      center(labels[key]+(tier?' · 同种档位':' · 同种排名'),x,488,26,c.quiet,650,i?265:350);
      center(row.rank==null?'全体并列':(row.estimated?'≈':'')+num(tier?row.denseRank:row.rank)+' / '+num(tier?row.distinct:row.samples),x,548,i?36:43,i?c.ink:c.blue,850,i?268:347);
    });
    text('性格',77,663,29,c.quiet,650);
    text(nature.id==='neutral'?'未指定':nature.name,166,661,39,c.ink,800,176);
    const traits={H:'帮忙速度',V:'活力回复',F:'食材发现率',S:'技能发动率',E:'经验获取'};
    if(nature.up){
      rect(381,628,300,68,'#d9f4e8',19);rect(696,628,307,68,'#fce8e3',19);
      center('↑  '+traits[nature.up],531,662,29,'#116852',750);
      center('↓  '+traits[nature.down],850,662,29,'#b14336',750);
    }else right('能力无加减',996,665,30,c.quiet,600);
    rect(73,722,934,2,c.rule);
    text('副技能',77,770,32,c.ink,800);
    right('主技能  '+r.skillSummary,1001,770,24,c.quiet,650,715);
    skills.forEach((s,i)=>{
      const x=74+189*i,y=811,lv=AtlasEval.levels[i],locked=lv>cfg.level;
      const [bg,ink]=locked||!s.id?['#e9edf3','#62728c']:s.rarity==='金'?['#ffedbc','#79511c']:s.rarity==='蓝'?['#deeaff','#2855a5']:['#e6e9f7','#485787'];
      rect(x,y,175,154,bg,22);
      center((locked?'未开 ':'')+'Lv.'+lv,x+87,y+33,23,ink,800);
      const lines=s.name.length<=5?[s.name]:[s.name.slice(0,4),s.name.slice(4)];
      lines.forEach((s,j)=>center(s,x+87,y+(lines.length===1?95:76+j*37),29,ink,800,158));
    });
    text('能力加成',77,1024,32,c.ink,800);
    right('对照同种无修正个体',1002,1025,24,c.quiet,600);
    bonuses.forEach(([label,value],i)=>{
      const x=77+239*(i%4),y=1087+Math.floor(i/4)*96;
      if(i%4>0)rect(x-24,y-17,2,70,c.rule);
      text(label,x,y,24,c.quiet,650);
      text(value,x,y+42,37,value[0]==='-'?'#bb5746':value[0]==='+'?c.blue:c.ink,850,197);
    });
    rect(72,1262,936,2,c.rule);
    text(period+'总能量  '+num(r.total),77,1304,31,c.blue,780,456);
    right(labels[picked]+'同种百分位  '+(rank.percentile==null?'全部并列':num(rank.percentile,2)+'%'),1000,1304,26,c.ink,700,505);
    const note=[flagged?g.warning:'',g.notes.some(t=>t.includes('种子'))?'判定含种子推演':'',cfg.goldLocks?'前 '+cfg.goldLocks+' 槽锁金':'','排名按当前等级与实际副技能',cfg.level>70?'等级推演':''].filter(Boolean);
    text(note.join('  ·  '),78,1344,21,c.quiet,550,920);
  }
  async function teamReport(ctx,c,{t,v}){
    const {text,center,right,star,rect,dot,faceIn,backdrop,gradient}=ctx;
    const {id,label,n,data,cooked,parts,total,scores,hours}=v;
    const whistle=id==='whistle';
    const rows=data.members.map((r,i)=>({r,h:t.members[i],s:scores[i]})).filter(a=>a.r.activeHours>0).sort((a,b)=>b.s-a.s);
    const images=await Promise.all(rows.map(({r})=>face(r.p)));
    const island=AtlasEval.maps[t.env.map]?.name||'自选喜好';
    const colours=['#809ff1','#57caab','#ffbb50'];
    backdrop('队伍分析    /    '+label+'  '+hours+'h');
    text(t.name,60,152,56,'#fff',840,644);
    text(island+'    ·    场地 +'+t.env.bonus+'%'+(!whistle&&t.env.camp?'    ·    露营中':''),66,212,28,'#f1f6ff',630,590);
    text(num(total),59,313,99,c.accent,900,615);
    text(label+'预计能量',67,392,30,'#fff',720,500);
    let offset=66;
    for(let i=0;i<3;i++){
      const w=total?parts[i]/total*910:0;
      if(w>0)rect(offset,488,Math.max(2,w-Math.min(w*.12,4)),17,colours[i],8);
      offset+=w;
    }
    for(let i=0;i<3;i++){
      const x=85+i*317;
      dot(x+12,543,12,colours[i]);
      text(['树果',cooked?'料理':'食材','技能'][i],x+37,544,27,c.quiet,660);
      text(num(parts[i]),x,594,43,c.ink,820,280);
    }
    const hero=rows.slice(0,5);
    const layouts=[[],[[843,256,128]],[[785,190,100],[912,318,88]],[[835,173,101],[738,327,78],[934,327,78]],[[744,177,85],[925,177,85],[755,352,81],[918,352,76]],[[748,162,76],[920,162,76],[739,355,75],[929,355,74],[838,260,93]]];
    const jewels=['#ffefc9','#e3f0ff','#ffdfcc','#d4f7e8','#fff2cc'];
    layouts[hero.length].forEach(([x,y,r],i)=>faceIn(images[(i+1)%hero.length],x,y,r,jewels[i],i===hero.length-1));
    star(676,258,17);star(990,110,15);
    rect(73,638,934,2,c.rule);
    text('上场伙伴',77,688,30,c.ink,800);
    ['食材份数','技能次数','能量贡献'].forEach((l,i)=>right(l,[591,754,1000][i],689,25,c.quiet,690));
    const rowHeight=535/Math.max(5,rows.length);
    const dense=rows.length>7;
    if(!rows.length)center('还没有上场的伙伴',540,927,33,c.quiet,680);
    rows.forEach(({r,h,s},k)=>{
      const y=730+k*rowHeight,mid=y+(rowHeight-6)*.5;
      rect(67,y,946,rowHeight-7,k%2?c.paper:c.tint,15);
      faceIn(images[k],119,mid,Math.min(38,rowHeight*.36),jewels[k%5]);
      const flag=whistle?'':r.inventory==='full'?'满包':r.inventory==='infinite'?'无限':'';
      text(h.name,174,dense?mid:mid-15,dense?23:29,c.ink,770,dense?168:235);
      text('Lv.'+h.config.level+(dense?'':' · '+r.p.specialty)+(flag?' · '+flag:''),dense?351:175,dense?mid:mid+19,dense?19:21,c.quiet,600,dense?122:272);
      right(num(r.foodCount*n,1),591,mid,dense?23:29,c.ink,690,115);
      right(num(r.skills*n,1),754,mid,dense?23:29,c.ink,690,130);
      right(num(s),998,mid,dense?26:33,c.blue,830,214);
    });
    const totalScore=scores.reduce((a,b)=>a+b,0);
    text(whistle?'满活力帮忙 3 小时 · 不触发技能，不受背包上限影响':(cooked?'按三餐排程计入料理，依原料贡献分摊':'按食材原料计算能量')+'  ·  '+t.sessions.length+' 个上场时段',76,1300,25,c.blue,710,930);
    text('共 '+rows.length+' 只上场   ·   树果 '+num(data.totals.berryCount*n,1)+' 颗   ·   食材 '+num(data.totals.foodCount*n,1)+' 份'+(Math.abs(totalScore-total)>1?'   ·   未分摊 '+num(total-totalScore):''),76,1342,23,c.quiet,600,931);
  }
  async function exportPng(style,task,scale){
    const ctx=studio(style,scale);
    try{
      await (task.team?teamReport:rating)(ctx,style,task.payload);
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
    busy.textContent='正在绘制评价图…';busy.hidden=false;
    save.setAttribute('aria-disabled','true');save.removeAttribute('href');
    send.hidden=true;
    for(const b of $('styles').children)b.setAttribute('aria-pressed',String(b.dataset.theme===theme));
    try{
      await Promise.all([loadFaces(),document.fonts.ready]);
      if(request!==id)return;
      let scale=3,blob;
      try{blob=await exportPng(style,task,scale)}catch{
        if(request!==id)return;
        scale=2;blob=await exportPng(style,task,scale);
      }
      if(request!==id)return;
      release();
      const fileName=task.title.replace(/[\/\\:*?"<>|]/g,'-')+'.png';
      url=URL.createObjectURL(blob);img.alt=task.title;img.src=url;img.hidden=false;
      save.href=url;save.download=fileName;save.removeAttribute('aria-disabled');
      busy.hidden=true;
      $('note').textContent=1080*scale+' × '+1440*scale+'  ·  手机可长按图片保存';
      if(typeof File!=='undefined'&&navigator.share&&navigator.canShare){
        try{file=new File([blob],fileName,{type:'image/png'});send.hidden=!navigator.canShare({files:[file]})}catch{}
      }
    }catch(err){
      if(request===id){release();busy.textContent='生成失败，请切换主题重试。';$('note').textContent='无法导出图片。'}
    }
  }
  function present(task){
    active=task;
    $('heading').textContent=task.team?'分享队伍分析':'分享个体评价';
    if(!dialog.open)dialog.showModal();
    draw();
  }
  $('close').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog){
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  }};
  dialog.onclose=()=>{request++;release();active=null};
  $('styles').onclick=e=>{
    const choice=e.target.closest('[data-theme]')?.dataset.theme;
    if(choice&&choice!==theme){theme=choice;draw();}
  };
  send.onclick=async()=>{
    if(!file)return;
    try{await navigator.share({files:[file],title:active.title})}catch(e){
      if(e.name!=='AbortError')$('note').textContent='此设备无法直接分享，请先下载图片。';
    }
  };
  window.AtlasGradeArt={
    open:d=>present({title:'眠岛手记-'+d.p.name+'-Lv.'+d.c.level+'-'+d.g.grade,payload:d}),
    team:(t,v)=>present({team:true,title:'眠岛手记-'+t.name+'-'+v.label+'分析',payload:{t,v}})
  };
})();