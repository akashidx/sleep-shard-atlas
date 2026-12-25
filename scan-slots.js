// Browser-only numeral and ingredient recognition for a Sleep details screenshot.
// Coordinates are anchored to the floating panel and section bar in a 1280-wide frame.
(()=>{
  'use strict';
  const clamp=v=>Math.max(0,Math.min(1,v));
  const missing=()=>({value:null,confidence:0});
  // Hand-drawn 8×10 stroke patterns. Width gives extra evidence for a narrow 1.
  const digits=[
    [0x3c,0x7e,0xe7,0xc3,0xc3,0xc3,0xc3,0xe7,0x7e,0x3c],
    [0xff,0xff,0x0f,0x0f,0x0f,0x0f,0x0f,0x0f,0x0f,0x0f],
    [0x7c,0xfe,0x87,0x07,0x0e,0x1c,0x38,0x70,0xff,0xff],
    [0xfe,0xfe,0x0c,0x18,0x3e,0x0f,0x03,0x07,0xfe,0xfc],
    [0x0c,0x18,0x18,0x30,0x66,0x66,0xff,0xff,0x06,0x06],
    [0x7f,0x7f,0xe0,0xe0,0xfe,0xff,0x03,0x03,0xff,0x7e],
    [0x3e,0x7e,0xe0,0xc0,0xfe,0xff,0xc3,0xe3,0x7e,0x3c],
    [0xff,0xff,0x07,0x06,0x0c,0x0c,0x18,0x18,0x30,0x30],
    [0x3c,0x7e,0xe7,0xe7,0x7e,0x7e,0xc3,0xc3,0xff,0x7e],
    [0x3c,0x7e,0xc7,0xc3,0xff,0x7f,0x03,0x07,0x7e,0x7c]
  ];
  function numeral(image,scale,x0,x1,y,skill,bounds){
    if(!Number.isFinite(y)||!(scale>0))return missing();
    const {width,height,data}=image;
    const left=Math.round(x0*scale),right=Math.min(width,Math.round(x1*scale));
    const top=Math.max(0,Math.round(y-24*scale)),bottom=Math.min(height,Math.round(y+24*scale));
    const w=right-left,h=bottom-top;
    if(w<4||h<5)return missing();
    const a=new Float32Array(w*h),cols=new Float32Array(w);
    let xMin=w,xMax=-1,yMin=h,yMax=-1,peak=0;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const k=((j+top)*width+i+left)*4;
      const r=data[k],g=data[k+1],b=data[k+2];
      const v=skill?(250-g)/177:g-r<13?0:(250-.33*r-.55*g-.12*b)/116;
      a[j*w+i]=clamp(v);
      peak=Math.max(peak,v);
    }
    if(peak<.27)return missing();
    const threshold=.55*Math.min(1,peak);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const v=a[j*w+i];
      cols[i]+=v;
      if(v<threshold)continue;
      xMin=Math.min(xMin,i);xMax=Math.max(xMax,i);
      yMin=Math.min(yMin,j);yMax=Math.max(yMax,j);
    }
    // Very small glyphs may end in an anti-aliased row below the threshold.
    if(yMax-yMin+1<6&&yMax-yMin+1<(skill?28:24)*scale-.8&&yMax+1<h){
      const next=a.subarray((yMax+1)*w,(yMax+2)*w);
      if(next.some(v=>v>.65*threshold))yMax++;
    }
    const H=yMax-yMin+1;
    if(cols[xMin-1]>.09*H&&cols[xMin]>.68*H)xMin--;
    const W=xMax-xMin+1;
    if(H<Math.max(5,15*scale)||H>scale*37||W<2)return missing();
    // Soft occupancy matching preserves anti-aliased strokes after JPEG resizing.
    const cache=new Map();
    function digit(l,r){
      const key=l*w+r;
      if(cache.has(key))return cache.get(key);
      while(l<r&&cols[l]<(H<=8&&cols[l+1]<.72*H ? .22 : .14)*H)l++;
      while(l<r&&cols[r]<.14*H)r--;
      const ratio=(r-l+1)/H;
      if(ratio<.18||ratio>1.14)return null;
      const vector=[];
      for(let row=0;row<10;row++)for(let col=0;col<8;col++){
        let sum=0;
        for(let dy=0;dy<3;dy++)for(let dx=0;dx<3;dx++){
          const x=l+Math.floor((col+(dx+.5)/3)*(r-l+1)/8);
          const y=yMin+Math.floor((row+(dy+.5)/3)*H/10);
          sum+=a[y*w+x];
        }
        vector.push(clamp((sum/9/peak-.07)*1.25));
      }
      // Distinguish the upper left stem of a 5 from the diagonal of a 3.
      let turn=0,foot=0;
      for(let j=2;j<=3;j++)for(let i=1;i<=3;i++)turn+=(vector[8*j+i]-vector[8*j+3+i])/6;
      for(let j=6;j<=7;j++)for(let i=0;i<=2;i++)foot+=vector[8*j+i]*(j===6 ? .24 : 1/3-.24);
      let caps=0;
      for(let i=0;i<16;i++)caps+=(vector[i]+vector[64+i])/32;
      const candidates=digits.map((rows,n)=>{
        let e=0;
        for(let i=0;i<80;i++)e+=(vector[i]-((rows[i>>3]>>(7-i%8))&1))**2;
        const expected=n===1 ? .42 : n===4 ? .90 : .785;
        // A blurred 3 can look narrow, but its bottom-left stroke rules out a 1.
        if(n===1&&skill)e+=25*clamp((vector[64]+vector[65]+vector[72]+vector[73])/4-.22);
        if(n===4)e+=22*clamp(caps-.33);
        if(n===3)e+=14*clamp(turn+.02);
        if(n===5)e+=17*clamp(foot-.32)-9*clamp(turn-.04)*clamp(1.6-3*foot);
        const real=(r-l+1)/scale/(skill?28:24);
        return {n,cost:e/80+.6*(expected-ratio)**2+1.05*(expected-real)**2};
      }).sort((a,b)=>a.cost-b.cost);
      const first=candidates[0];
      if(bounds)first.runnerUp=candidates[1];
      first.margin=candidates[1].cost-first.cost;
      cache.set(key,first);
      return first;
    }
    const options=[];
    function attempt(parts){
      const found=parts.map(([l,r])=>digit(l,r));
      if(found.some(c=>!c)||found[0].n===0)return;
      const value=found.reduce((sum,c)=>sum*10+c.n,0);
      if(value>(skill?9:100))return;
      const sep=parts.slice(1).reduce((v,[l])=>v+Math.min(cols[l-1],cols[l])/H,0);
      const cost=found.reduce((v,c)=>v+c.cost,0)/parts.length+.15*sep;
      const margin=Math.min(...found.map(c=>c.margin));
      options.push({value,cost,margin});
      // Compare only close alternatives. A lock alone cannot identify a digit.
      if(bounds)found.forEach((d,i)=>{
        if(d.margin>.075)return;
        const other=value+(d.runnerUp.n-d.n)*10**(found.length-i-1);
        if(other>=bounds.min&&other<=bounds.max&&(i||d.runnerUp.n))
          options.push({value:other,cost:cost+d.margin/found.length,margin:0});
      });
    }
    attempt([[xMin,xMax]]);
    if(!skill&&W>=.71*H){
      for(let x=xMin+Math.floor(.27*H);x<=xMax-.25*H;x++)
        attempt([[xMin,x-1],[x,xMax]]);
      if(W>1.7*H)for(let x=xMin+Math.floor(.35*H);x<=xMin+.55*H;x++){
        const z=x+Math.round((xMax-x+1)/2);
        attempt([[xMin,x-1],[x,z-1],[z,xMax]]);
      }
    }
    options.sort((a,b)=>a.cost-b.cost);
    if(!options.length||options[0].cost>.35)return missing();
    if(bounds&&(options[0].value<bounds.min||options[0].value>bounds.max)){
      const next=options.find(c=>c.value>=bounds.min&&c.value<=bounds.max);
      if(next&&next.cost<=Math.min(.35,options[0].cost+.045))return {value:next.value,confidence:.49};
      return {value:options[0].value,confidence:.25};
    }
    const {value,cost,margin}=options[0],second=options.find(c=>c.value!==value);
    const evidence=Math.min(margin,second?2*(second.cost-cost):1);
    const confidence=clamp((.33-cost)*4.9)*(.61+.39*clamp(evidence*17))*(H<7 ? .73 : 1);
    return {value,confidence};
  }
  // 9×9 RGB absorption features, 4 bits/channel, from AtlasArt.food IDs 1–20.
  // Average (255 - channel) * alpha over each block of each local icon.
  const encoded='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';
  let food;
  function templates(){
    if(!food){
      const packed=atob(encoded);
      food=new Uint8Array(packed.length*2);
      for(let i=0;i<packed.length;i++){
        food[2*i]=packed.charCodeAt(i)>>4;
        food[2*i+1]=packed.charCodeAt(i)&15;
      }
    }
    return food;
  }
  function ingredient(image,scale,cy,center,choices,hiddenBelow){
    if(!choices?.length)return missing();
    if(choices.length===1)return {value:0,confidence:1};
    if(!Number.isFinite(cy)||!(scale>0))return missing();
    const {width,height,data}=image,library=templates();
    // Estimate the local cream background for locked, white-veiled ingredients.
    const x=center*scale;
    const score=choices.map(()=>0);
    for(const size of [142,151,160]){
      for(const shift of [-5,0,5]){
        const step=size*scale/9;
        const target=new Float32Array(243);
        let norm=0,start=0;
        for(let j=0;j<9;j++){
          const top=cy+shift*scale+(j-4.5)*step;
          if(top<hiddenBelow||j===0){start=(j+1)*27;continue;}
          for(let i=0;i<9;i++){
            const left=x+(i-4.5)*step;
            const at=(j*9+i)*3;
            for(let iy=0;iy<4;iy++)for(let ix=0;ix<4;ix++){
              const sx=Math.floor(left+(ix+.5)*step/4),sy=Math.floor(top+(iy+.5)*step/4);
              if(sx<0||sx>=width||sy<0||sy>=height)continue;
              const q=(sy*width+sx)*4;
              target[at]+=Math.max(0,250-data[q]);
              target[at+1]+=Math.max(0,250-data[q+1]);
              target[at+2]+=Math.max(0,229-data[q+2]);
            }
            norm+=target[at]**2+target[at+1]**2+target[at+2]**2;
          }
        }
        if(start>=216||norm<2e5)continue;
        for(let a=0;a<choices.length;a++){
          const offset=(choices[a][0]-1)*243;
          if(offset<0||offset+243>library.length)continue;
          let dot=0,ref=0;
          for(let j=start;j<243;j++){
            const v=library[offset+j];
            ref+=v*v;dot+=v*target[j];
          }
          if(ref)score[a]=Math.max(score[a],dot/Math.sqrt(ref*norm));
        }
      }
    }
    const order=score.map((_,i)=>i).sort((a,b)=>score[b]-score[a]);
    const value=order[0],best=score[value],margin=best-score[order[1]];
    if(best<.58)return missing();
    const confidence=clamp((best-.68)*4.4)*(.4+.6*clamp(margin*8));
    return {value,confidence:hiddenBelow>cy-60*scale?Math.min(confidence,.49):confidence};
  }
  function read(image,layout,p,bounds){
    const {scale:s,top,main}=layout;
    const level=numeral(image,s,328,386,top+s*141,false,bounds);
    const skillLevel=numeral(image,s,1133,1167,main+s*237,true);
    const cy=main-s*553;
    const slots=[1,30,60].map((lv,i)=>ingredient(image,s,cy,635+i*211,p?.ingredients?.[lv],i?-Infinity:top+215*s));
    return {level,skillLevel,slots};
  }
  window.AtlasScanSlots={read};
})();
