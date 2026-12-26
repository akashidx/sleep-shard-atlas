(()=>{
'use strict';
// Defer vector construction until a matching grade is displayed.
const labels=['大毕业','金帮大毕业','超级毕业','金帮超级毕业','邪修','金帮邪修','究极邪修','地上最強'];
let paths;
function outlines(){
 return paths ||= Object.fromEntries(Object.entries(window.AtlasGradeGlyphs).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([c,d])=>[c,new Path2D(d)]))]));
}
const palettes=[
 {light:'#edffff',mid:'#6287c9',dark:'#234675',ink:'#172459',glow:'#97c9ff',pale:'#ebfcff',hot:'#97d8ff',shade:'#aebffd'},
 {light:'#ffe3b7',mid:'#d86368',dark:'#86324f',ink:'#391d3a',glow:'#ffa585',pale:'#fff7c9',hot:'#ffccaa',shade:'#ff9a97'},
 {light:'#c1ffff',mid:'#8073fa',dark:'#392398',ink:'#140f4b',glow:'#6ef6ff',pale:'#c2ffff',hot:'#d0deff',shade:'#faaaff'},
 {light:'#fff69b',mid:'#e47714',dark:'#8b330b',ink:'#3c1736',glow:'#ffba23',pale:'#fffbd7',hot:'#ffe275',shade:'#ffb02a'}
];
function metrics(n,i,small){
 const step=i===7?123:i>=4?112:small?103:[105,105,105,106][i];
 const L=(n-1)*step+100;
 const left=i===7?19:i>=4?15:(small?[0,0,66,62]:[0,0,92,79])[i];
 const right=i<2?(small?64:73):left;
 return {step,L,left,span:L+left+right};
}
function paint(g,label,i,x,y,w,h,phase=-1,small=false){
 const silver=i===0,rose=i===1,ice=i===2,royal=i===3,superior=i>=2;
 const {step,L,left,span}=metrics(label.length,i,small),mid=L*.5;
 const s=Math.min(h/100,w/span),p=palettes[i],glint=phase>=0&&phase<1;
 g.save();g.translate(x+left*s,y);g.scale(s,s);g.lineJoin='round';g.lineCap='round';
 const path=d=>typeof d==='string'?new Path2D(d):d;
 const line=(d,c,t=1)=>{g.strokeStyle=c;g.lineWidth=t;g.stroke(path(d))};
 const fill=(d,c)=>{g.fillStyle=c;g.fill(path(d))};
 const linear=(x0,y0,x1,y1,points)=>{
   const a=g.createLinearGradient(x0,y0,x1,y1);
   points.forEach(([v,c])=>a.addColorStop(v,c));return a
 };
 const vertical=points=>linear(0,-46,0,46,points);
 function dot(a,b,r,color){g.beginPath();g.arc(a,b,r,0,7);g.fillStyle=color;g.fill()}
 function halo(a,b,r,color){
   const q=g.createRadialGradient(a,b,0,a,b,r);
   q.addColorStop(0,color+'e9');q.addColorStop(.28,color+'6e');q.addColorStop(1,color+'00');
   g.fillStyle=q;g.fillRect(a-r,b-r,r*2,r*2)
 }
 function shine(a,b,r,c=p.light,ratio=.71){
   if(glint)r*=1+.42*Math.sin(phase*6.28+a*.08);
   g.save();g.translate(a,b);g.scale(r*ratio/10,r/10);
   halo(0,0,18,c);
   fill('M0 -12 Q1 -1 12 0 Q1 .8 0 12 Q-1 1 -12 0 Q-1 -1 0 -12','#fffff9');
   g.restore()
 }
 function gem(a,b,r,colors=[p.light,p.glow,p.mid],rim=''){
   g.save();g.translate(a,b);g.scale(r/10,r/10);
   const d='M0 -12 9 0 0 12 -9 0Z';
   if(rim)line(d,rim,3);
   fill(d,colors[1]);fill('M0 -12L-9 0H0Z','#fffffa');fill('M0 -12L9 0H0Z',colors[0]);
   fill('M-9 0L0 12V0Z',colors[2]);fill('M0 -6L4 0 0 5 -4 0Z',colors[0]);g.restore()
 }
 function reflect(f){
   for(const sign of [1,-1]){g.save();g.translate(sign===1?0:L,0);g.scale(sign,1);f();g.restore()}
 }
 const ruby=['#ffb088','#ed4967','#921d43'],aqua=['#d8ffff','#47d5ff','#7853e9'];
 const glyphs=outlines();
 const word=new Path2D();
 const font=i>=4?'script':small?'micro':royal?'serif':'sans';
 [...label].forEach((ch,k)=>{
   word.addPath(glyphs[font][ch],new DOMMatrix([1,0,i>=4?-.095:0,1,k*step,0]));
 });
 function contour(c,t,dy=0){g.save();g.translate(0,dy);line(word,c,t);g.restore()}
 function sweep(){
  if(glint){
   const q=(L+250)*phase-125;
   g.fillStyle=linear(q-74,-32,q+46,32,[[0,'#ffffff00'],[.38,'#ffffff36'],[.54,'#fffffffc'],[.77,'#ffffff44'],[1,'#ffffff00']]);
   g.fillRect(-20,-55,L+50,110)
  }
 }
 // 地上最強: platinum faces, gold bevels and a hot reflection in the
 // downstrokes. All facets, glints and the moving sheen stay inside the text.
 if(i===7){
   const ink='#0d0820',gilt=vertical([[0,'#ffebe1'],[.18,'#fffbc7'],[.37,'#fbab3d'],[.53,'#fff6be'],[.76,'#af4415'],[1,'#ffe784']]);
   g.lineJoin='miter';g.miterLimit=2.35;
   contour(ink,small?10:10,4.5);
   contour(ink,small?7:6);
   contour(small?'#ca5508':gilt,small?5:7.1,3);
   contour('#411432',small?3:5,1.7);
   if(!small)contour('#ffe393',2.25);
   fill(word,vertical(small?
     [[0,'#fffdb6'],[.34,'#ffffff'],[.5,'#fff5c1'],[.65,'#ffaf3d'],[1,'#ffec66']]:
     [[0,'#ffda76'],[.17,'#ffffff'],[.31,'#fff9d9'],[.5,'#ffda78'],[.65,'#ff9d17'],[.87,'#fff076'],[1,'#fff8d1']]));
   g.save();g.clip(word);
   if(!small){
     const plane='M-18 26Q195 -21 483 -10V-1Q200 -10 -18 39Z';
     fill(plane,linear(0,0,L,0,[[0,'#d76204'],[.14,'#86275b'],[.25,'#693695'],[.38,'#fa502b'],[.51,'#ff9f32'],[.6,'#c5231a'],[.73,'#662279'],[.85,'#ec2903'],[1,'#ba2332']]));
     line(plane,'#fffccb',1.5);
     // Polished cuts follow the main verticals and the raised ends of the strokes.
     const cuts=[
       ['M10 -49L20 -33L14 18L4 33L-12 15L11 15ZM55 -52L62 -28L54 32ZM31 -11L44 30L61 37L32 44Z',
        'M-5 17L14 15L35 6L13 22ZM46 -10L90 -36L53 -9ZM50 35L91 26L104 9L92 32Z'],
       ['M22 -52L43 -29L34 32L28 36ZM35 32L85 16L62 34L2 48L-10 29Z',
        'M37 -44L59 -42L49 -38L39 31ZM50 -14L84 -32L77 -17ZM-12 35L73 26L85 15L83 30L5 39Z'],
       ['M10 -51L20 -38L12 -6ZM41 -6L49 10L39 56ZM-6 31L47 23L17 36ZM57 10L78 19L111 32L92 38Z',
        'M27 -44L81 -49L72 -40ZM-8 -6L99 -14L79 -6ZM55 46L91 -5L82 18Z'],
       ['M-5 0L8 0L33 -7L27 5L20 36L11 49ZM41 -16L53 -4L43 27ZM64 -22L72 -12L63 37ZM35 32L95 27L60 40Z',
        'M-4 -44L32 -50L22 -39ZM45 -26L75 -48L56 -26ZM74 31L99 29L101 43ZM28 1L37 -4L26 36Z']
     ];
     cuts.forEach(([shadow,light],k)=>{
       g.save();g.translate(k*step,0);g.transform(1,0,-.095,1,0,0);
       fill(shadow,'#88333d8a');fill(light,'#fffdf6cb');g.restore()
     });
     for(let x=-35;x<L;x+=132){
       fill('M'+x+' 54l76 -111h18l-84 111Z','#ffffff42');
       fill('M'+(x+24)+' 54l82 -112 -32 51Z','#fffaff77')
     }
     shine(19,-20,14,'#fff7a1');shine(160,31,18,'#ffef6b');
     shine(305,-39,15,'#ffffc5');shine(414,13,14,'#ffc178')
   }
   sweep();g.restore();g.restore();return
 }
 // Only the glyphs carry the colour. Keep the inner facets and the moving
 // highlight clipped to the ink, including the tapered stroke endings.
 if(i>=4){
   const plain=i===4,ultimate=i===6;
   const ink='#10070a';
   const metal=!small&&linear(0,-48,L,48,[[0,'#ffb944'],[.18,'#ffec98'],[.37,'#ad5620'],[.55,'#fff5bf'],[.7,'#ffb03b'],[.9,'#ce7431'],[1,'#ffeb88']]);
   const vermilion=!small&&vertical([[0,'#ff9761'],[.18,'#ff4521'],[.42,'#de040c'],[.66,'#830107'],[1,'#ff4620']]);
   const gold=!small&&vertical([[0,'#ff9e19'],[.22,'#fffbc6'],[.38,'#ffe989'],[.72,'#f8a321'],[.92,'#fff195'],[1,'#ffa326']]);
   const face=plain?vermilion:gold;
   if(small){
     contour(ink,9,3);
     contour(ultimate?'#f3280e':'#8b0005',5,3);
     fill(word,plain?vertical([[0,'#ffb467'],[.48,'#ff5830'],[1,'#ff3725']]):
       ultimate?vertical([[0,'#fff8ae'],[.53,'#ffc851'],[1,'#ffec92']]):
         vertical([[0,'#fff69e'],[.36,'#ffca60'],[.75,'#ff6b36'],[1,'#ff4a22']]))
   }else{
     g.lineJoin='miter';g.miterLimit=2.2;
     contour(ink,7,3);contour(ink,6);
     contour(ultimate?'#ff370a':'#b50009',5,2.6);
     contour(ink,4,1);contour(metal,1.9);
     fill(word,face)
   }
   g.save();g.clip(word);
   if(!small){
     const facet='M-12 21Q'+mid+' -14 '+(L+12)+' -7V62H-12Z';
     fill(facet,plain?vertical([[.4,'#130b10'],[.58,'#480007'],[.89,'#dc0b0b'],[1,'#ff5c2e']]):
       ultimate?vertical([[.4,'#2d0c0a'],[.57,'#8b0402'],[.7,'#d9220b'],[.87,'#ff7b0e'],[1,'#ffdc6a']]):vermilion);
     if(ultimate){
       const bevel='M-9 37Q'+mid+' 2 '+(L+12)+' 5V62H-9Z';
       fill(bevel,vertical([[.55,'#d76b10'],[.74,'#ffbd33'],[.95,'#fff6aa'],[1,'#fff9e0']]));
       line(bevel,'#ffcf5e',1.25);
     }
     line(facet,metal,1.5);
     for(let x=-16;x<L;x+=step){
       fill('M'+x+' 55l64 -112h15l-63 112Z','#fff6ba2b');
       fill('M'+(x+38)+' 55l66 -112 -14 41Z','#fffaaf59')
     }
   }
   sweep();
   g.restore();
   g.restore();return
 }
 const base=vertical([
  [[0,'#deeeff'],[.18,'#ffffff'],[.43,'#cdf7ff'],[.535,'#aedfff'],[.55,'#8ea5f0'],[.82,'#bee7ff'],[1,'#effbff']],
  [[0,'#fff4d0'],[.31,'#fff7dc'],[.52,'#ffd2a2'],[.545,'#ff8574'],[.82,'#ffbc8d'],[1,'#fff2c2']],
  [[0,'#ffffff'],[1,'#6cdaff']],
  [[0,'#fffad0'],[.16,'#fffef1'],[.30,'#fff482'],[.53,'#ffcd39'],[.545,'#ff9c0b'],[.78,'#ffcc37'],[1,'#fff7a0']]
 ][i]);
 const prism=linear(0,0,L,0,[[0,'#fab3ff'],[.18,'#bda3ff'],[.32,'#8aefff'],[.47,'#9affe9'],[.61,'#92c7ff'],[.72,'#d1abff'],[.87,'#ffb4ec'],[1,'#ffdfa9']]);
 if(small){
  if(superior){
    g.save();g.shadowColor=p.glow+'86';g.shadowBlur=13*g.getTransform().a;contour(p.ink,6,4);g.restore()
  }
  contour(p.ink,8,4);
  fill(word,vertical([[0,p.pale],[.48,p.hot],[.62,superior?p.shade:p.hot],[1,superior?p.hot:p.shade]]))
 }else{
  const edge=vertical([[0,'#ffffff'],[.31,p.light],[.84,p.shade],[1,p.light]]);
  g.save();g.shadowColor=p.glow+(superior?'a8':'59');g.shadowBlur=(superior?20:13)*g.getTransform().a;
  contour(p.ink,royal?10:11,4);g.restore();
  contour(p.ink,royal?8:10);
  contour(edge,royal?7:8,4);
  contour(p.dark,royal?6:7,4);
  contour(p.mid,royal?4.5:6,2);
  contour(p.dark,royal?3.8:5,.7);
  contour(edge,royal?2.35:2.75);
  fill(word,ice?prism:base);
 }
 g.save();g.clip(word);
 if(!small){
  if(ice){
   g.fillStyle=vertical([[0,'#ffffffed'],[.36,'#ffffff70'],[.515,'#ffffff26'],[.53,'#4158c53d'],[.84,'#6268e826'],[1,'#ffffff6e']]);g.fillRect(-2,-55,L+5,110);
   for(let j=-38;j<L+100;j+=105){
    fill('M'+j+' 55 l68 -110 h35 Z','#ffffff6e');
    fill('M'+(j+7)+' 55 l75 -56 -10 56Z','#4e60e92e');
    fill('M'+(j+10)+' 55 l66 -81 -9 31Z','#ffffffe0')
   }
  }else for(let j=-20;j<L+100;j+=royal?184:162){
    fill('M'+j+' 55 l60 -108 h26 l-56 108Z','#ffffe544');
    fill('M'+(j+33)+' 55 l60 -108 h5 l-60 108Z','#ffffed5a')
  }
 }
 sweep();
 g.restore();

 // Every ornament is aligned to the same horizontal guide in glyph space.
 if(!small){
  const rule=61,space=superior?30:19,end=superior?-8:0;
  const metal=linear(end,0,L-end,0,[[0,p.glow+'22'],[.21,p.glow],[.46,p.light],[.5,'#fff'],[.54,p.light],[.79,p.glow],[1,p.glow+'22']]);
  const d='M'+end+' '+rule+'H'+(mid-space)+' M'+(mid+space)+' '+rule+'H'+(L-end);
  line(d,p.ink+'75',3.4);line(d,metal,superior?2.4:2);
  if(!superior){
    gem(mid,rule,5.8);dot(mid-13,rule,1.9,p.light);dot(mid+13,rule,1.9,p.light)
  }else{
    for(const j of [-1,1]){
      gem(mid+j*16,rule,4.4);dot(mid+j*24,rule,1.7,p.light)
    }
    halo(mid,rule,18,p.glow);
    gem(mid,rule,8.2,ice?aqua:ruby,p.light);
    shine(mid*.57,rule,4.7,p.light,1.8);
    shine(L-mid*.56,rule,4.7,p.light,1.8)
  }
 }
 function crown(a,b,scale){
  g.save();g.translate(a,b);g.scale(scale,scale);
  const shape='M-33 -15L-15 -2 0 -27 15 -2 33 -15 24 14 -24 14Z';
  line(shape,p.ink,5);
  fill(shape,linear(0,-23,0,15,[[0,'#ffffe5'],[.47,p.light],[1,p.mid]]));
  fill('M-33 -15L-10 13H-24ZM33 -15L10 13H24Z',p.mid);
  fill('M0 -26L11 12H0Z',p.glow);line(shape,p.light,2.8);
  line('M-22 20H22',p.dark,9);line('M-22 20H22',p.light,5);
  for(const [u,v,r] of [[0,-27,4.4],[-33,-15,3.7],[33,-15,3.7]])dot(u,v,r,p.light);
  if(!small)gem(0,3,7.3,ruby,p.light);
  g.restore()
 }
 if(silver){
   g.save();g.translate(L+34,-10);g.scale(.93,.93);
   const moon='M6 -29 A30 30 0 1 0 29 9 A24 24 0 0 1 6 -29Z';
   line(moon,p.ink,5);fill(moon,linear(0,-29,0,29,[[0,'#f2ffff'],[.34,'#ffffff'],[.68,'#90d4fc'],[1,'#8e9bec']]));line(moon,p.light,2.2);
   shine(17,-12,13,'#baffff');if(!small)dot(31,-26,2,'#f9feff');
   g.restore()
 }
 if(rose)crown(L+36,-10,small?.76:.9);
 if(ice){
  if(small)reflect(()=>{
    fill('M-64 -41L-23 -26 -7 9 -41 -8Z','#b3f6ff');
    fill('M-64 -41L-7 9 -23 -26Z','#baa5ff');
    fill('M-52 -4L-21 7 -7 25 -36 16Z','#e4fcff');
    fill('M-37 24L-17 27 -8 42 -29 37Z','#a0ceff');
    gem(-15,-11,12,aqua,'#ffffff');shine(-53,-34,10);shine(-22,38,5)
  });
  else reflect(()=>{
    // Three cut-crystal plumes and a central kite.
    const cut=(d,s1,s2,a,b)=>{
      line(d,'#25247f',4);
      fill(d,linear(-74,-31,-15,38,[[0,'#fcf7ff'],[.29,a],[.62,b],[1,'#6854f5']]));
      fill(s1,'#ffffff9e');fill(s2,'#6555eb73');line(d,'#d9fdff',1.8)
    };
    halo(-24,0,58,'#758aff');
    cut('M-12 13L-56 -10 -83 -43 -43 -34 -22 -23Z','M-83 -43L-12 13 -43 -34Z','M-43 -34L-12 13 -22 -23Z','#bda0ff','#92feff');
    cut('M-14 28L-53 17 -71 -4 -31 4Z','M-71 -4L-14 28 -31 4Z','M-54 10L-14 28 -53 17Z','#b3ffff','#98aaff');
    cut('M-12 44L-41 39 -54 24 -23 29Z','M-54 24L-12 44 -23 29Z','M-41 39L-12 44 -36 38Z','#e7b5ff','#94b2ff');
    gem(-20,-6,17,aqua,'#fbfbff');gem(-25,-40,6.5,['#ffffff','#f7aaff','#a691ff']);
    gem(-66,34,4.6);shine(-77,-40,10);shine(-18,-23,6.8);
    dot(-57,-50,2,p.light);dot(-44,51,1.9,p.light)
  })
 }
 if(royal){
  reflect(()=>{
    g.save();g.translate(small?-4:-6,0);g.scale(small?.765:1,small?.94:1);
    const gold=linear(-67,-42,-4,48,[[0,'#fffde4'],[.27,'#ffda52'],[.52,'#ffd32e'],[.77,'#ffc552'],[1,'#fff5b3']]);
    const stem='M-1 50Q-53 37 -45 -33';
    line(stem,p.dark,5.2);line(stem,gold,3.2);
    const leaf=(px,py,ang,sc)=>{
      g.save();g.translate(px,py);g.rotate(ang);g.scale(sc,sc);
      const d='M0 0Q-14 -9 0 -29 Q13 -13 0 0Z';
      line(d,'#9b460e',1.65);fill(d,gold);
      fill('M0 0Q-14 -9 0 -29Z','#fff8a9');fill('M0 0Q12 -13 0 -29Z','#f99a0d88');
      line(d,'#ffe88e',1.15);g.restore()
    };
    leaf(-45,-25,.02,1.04);
    for(const [px,py,a] of [[-45,-8,-.21],[-43,9,-.43],[-37,24,-.7],[-27,37,-.97],[-14,46,-1.25]]){
      leaf(px,py,a-.65,1.04);leaf(px,py,a+.76,.85)
    }
    g.restore();
    if(small)shine(-40,-43,9);else{gem(-20,-38,6.6);shine(-49,-45,9);shine(-55,30,7);dot(-64,-37,2.2,p.light);dot(-28,53,1.8,p.light)}
  });
  if(small){crown(mid,-64,.65)}else{
    halo(mid,-64,40,'#ee961d');
    crown(mid,-69,.76);
    reflect(()=>{
     const a=mid-32;gem(a,-63,4.6);
     dot(a-11,-63,1.7,p.light);
     shine(a-19,-61,4.2)
    })
  }
 }
 if(small){
   line('M-1 60H'+(mid-16)+' M'+(mid+16)+' 60H'+(L+1),linear(0,0,L,0,[[0,p.light+'15'],[.4,p.light+'ed'],[.6,p.light+'ed'],[1,p.light+'15']]),superior?4:3.3);
   gem(mid,60,superior?8:6.5);if(superior)shine(19,-42,9)
 }
 if(!small){
  const pts=superior?[[9,-39,11],[L*.25,33,7.4],[L*.65,-39,9],[L-5,25,8.5]]:[[22,-42,10],[L*.48,32,6.7],[L-9,-44,9.6]];
  for(const pt of pts)shine(...pt);
  if(royal)shine(mid,-91,8.8)
 }
 g.restore()
}

function supported(){
 return window.AtlasGradeGlyphs && typeof DOMMatrix==='function' &&
  typeof Path2D==='function' && typeof Path2D.prototype.addPath==='function';
}
// The custom Chinese outlines cover only the original glyphs. Build the
// localized lettering from measured glyphs, keeping the light on the strokes.
const translation=label=>window.AtlasShareLocale?.t(label)||label;
function typeset(g,word,i,x,y,w,h,phase=-1,small=false){
 const rogue=i>=4&&i<=6,champion=i===7;
 const p=champion?{ink:'#201049',dark:'#7b351f',mid:'#ffa831',light:'#fff8bd',pale:'#fff',hot:'#ffdd85'}:
    rogue?{ink:'#160b17',dark:'#64081c',mid:i===4?'#ce152a':'#e13621',light:i===4?'#ffad7b':'#ffda65',pale:'#fff7c8',hot:i===6?'#ffe182':'#ff856c'}:palettes[i];
 g.save();
 g.textBaseline='alphabetic';g.textAlign='left';g.lineJoin='round';
 const latin=/^[A-Za-z]/.test(word);
 g.font=(latin?'italic 950 ':'900 ')+'120px '+(latin?'"Arial Black","Segoe UI","Arial",':'')+window.AtlasShareLocale.font;
 const m=g.measureText(word);
 const asc=m.actualBoundingBoxAscent||94,desc=m.actualBoundingBoxDescent||14;
 const left=m.actualBoundingBoxLeft||0,length=(m.actualBoundingBoxRight||m.width)+left;
 const max=Math.min(h/(asc+desc),w/(length+25)*(latin?1.22:1.08));
 const sx=Math.min(max,w/(length+25)),sy=max;
 g.translate(x+sx*12,y-(asc+desc)*sy/2);g.scale(sx,sy);
 const grad=g.createLinearGradient(0,0,0,asc+desc);
 const tones=rogue?[p.pale,p.light,p.mid,'#8b0617','#20121b',p.mid,p.light]:
    [p.pale,p.light,champion?'#fff':p.hot,p.mid,champion?'#ed8523':p.dark,p.hot,p.pale];
 [0,.21,.449,.46,.62,.89,1].forEach((pos,n)=>grad.addColorStop(pos,tones[n]));
 const edge=(width,colour,dy=0)=>{
   g.lineWidth=width;g.strokeStyle=colour;g.strokeText(word,left,asc+dy);
 };
 edge(16,p.ink,4);edge(12,p.dark,3);edge(9,p.hot);edge(6,p.ink);
 g.fillStyle=grad;g.fillText(word,left,asc);
 if(champion||i===6||phase>=0){
   const at=(phase<0 ? .32 : phase*1.4-.2)*length;
   const shine=g.createLinearGradient(at-46,0,at+34,28);
   [[0,'#ffffff00'],[.45,'#fff1a7a0'],[.52,'#fff'],[.69,'#fff0d055'],[1,'#ffffff00']].forEach(([k,v])=>shine.addColorStop(k,v));
   g.fillStyle=shine;g.fillText(word,left,asc);
 }
 if(!small){
   g.lineWidth=1.4;g.strokeStyle='#fff6d28c';g.strokeText(word,left,asc);
 }
 g.restore();
}
// Draw into a separate transparent surface, so an older browser can safely
// fall back to the ordinary label without disturbing the rest of the report.
function share(g,label,available){
 const i=labels.indexOf(label),word=translation(label),localized=label!==word;
 if(i<0||(!localized&&!supported()))return false;
 try{
  const canvas=document.createElement('canvas');
  const scale=g.getTransform().a;
  canvas.width=600*scale;canvas.height=158*scale;
  const ctx=canvas.getContext('2d');
  ctx.scale(scale,scale);
  if(localized)typeset(ctx,word,i,8,79,available-4,i===7?94:77);
  else paint(ctx,label,i,13,i===3?87:79,available-4,i===3?73:i===7?109:i>=4?103:85);
  g.drawImage(canvas,55,210,600,158);
  return true;
 }catch{return false}
}
let lastGrade='';
function decorate(host,label){
 const i=labels.indexOf(label),node=host.firstChild;
 const word=translation(label),localized=label!==word;
 const changed=lastGrade!==label;
 lastGrade=label;
 if(i<0||(!localized&&!supported())||node?.nodeType!==3||!node.data.startsWith(label))return;
 try{
  const wrap=document.createElement('span'),text=document.createElement('span');
  const canvas=document.createElement('canvas');
  wrap.className='rt-lettering';
  text.textContent=word;
  if(window.AtlasShareLocale){
    wrap.setAttribute('data-no-translate','');
    wrap.setAttribute('data-grade',label);
    wrap.setAttribute('lang',window.AtlasShareLocale.lang);
  }
  canvas.setAttribute('aria-hidden','true');
  // Reserve just the stroke width and the overhang for the ingredient script.
  const width=localized?Math.min(158,18+word.length*(/^[A-Za-z]/.test(word)?10:17)):
    i>=4?metrics(label.length,i,true).span*.185:17*(label.length+(i>=2?1.80:1.10)),height=31;
  canvas.width=Math.ceil(width*3);canvas.height=height*3;
  wrap.style.width=(width/17)+'em';
  const ctx=canvas.getContext('2d');
  ctx.scale(3,3);
  const draw=(phase=-1)=>{
   ctx.clearRect(0,0,width+1,height);
   if(localized)typeset(ctx,word,i,0,height/2,width,18,phase,true);
   else paint(ctx,label,i,0,height/2,width,19,phase,true);
  };
  draw();
  wrap.append(text,canvas);
  node.replaceWith(wrap,node.data.slice(label.length));
  if(changed && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   const start=performance.now();
   const shine=t=>{
    if(!canvas.isConnected)return;
    const phase=(t-start)/1080;
    if(phase>=1){draw();return}
    draw(Math.max(0,phase));requestAnimationFrame(shine);
   };
   requestAnimationFrame(shine);
  }
 }catch{/* Keep the text and the jump control usable without canvas. */}
}
if(typeof document!=='undefined')document.addEventListener?.('atlas:translated',()=>{
 const locale=window.AtlasShareLocale;
 if(!locale)return;
 for(const wrap of document.querySelectorAll('.rt-lettering[data-grade]')){
   if(wrap.lang===locale.lang)continue;
   const host=wrap.parentNode,label=wrap.getAttribute('data-grade');
   if(!host||host.firstChild!==wrap)continue;
   const source=document.createTextNode(label);
   wrap.replaceWith(source);
   decorate(host,label);
   if(source.isConnected)source.data=translation(label);
 }
});
window.AtlasGradeEffects={decorate,share};
})();
