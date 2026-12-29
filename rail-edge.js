// Simulate the short curved lip of the compact tab bar. The map is never
// built on desktop, while scrolling, in high contrast, or on WebKit.
(()=>{
 'use strict'
 const bar=document.getElementById('atlas-navigation')
 if(!bar||!window.ResizeObserver||!/(?:Chrome|Chromium)\//.test(navigator.userAgent)||
    !window.CSS?.supports('backdrop-filter','url("#rail-lens") blur(10px)'))return
 const tight=matchMedia('(max-width:940px)')
 const flat=matchMedia('(prefers-reduced-transparency:reduce), (forced-colors:active), (prefers-contrast:more)')
 const ns='http://www.w3.org/2000/svg'
 let svg,frame=0,prev=''
 function element(parent,kind,props){
   const node=document.createElementNS(ns,kind)
   for(const [key,value] of Object.entries(props))node.setAttribute(key,String(value))
   parent.appendChild(node)
   return node
 }
 function draw(){
   if(!tight.matches||flat.matches){
     bar.classList.remove('has-edge')
     if(svg){svg.remove();svg=null}
     prev='';return
   }
   const w=bar.offsetWidth,h=bar.offsetHeight
   if(w<80||h<36||w>640||h>100||prev===w+'x'+h)return
   const canvas=document.createElement('canvas')
   canvas.width=w;canvas.height=h
   const ctx=canvas.getContext('2d')
   if(!ctx)return
   const map=ctx.createImageData(w,h),rgba=map.data,r=h/2-1
   for(let y=0,i=0;y<h;y++){
     for(let x=0;x<w;x++){
       const dx=x+.5-Math.min(w-h/2,Math.max(h/2,x+.5)),dy=y+.5-h/2
       const l=Math.sqrt(dx*dx+dy*dy)
       // A flat center prevents doubled text and shimmer under the labels.
       const t=Math.max(0,Math.min(1,(l-r+9)/9))
       const k=l===0?0:-101*t*t/l
       rgba[i++]=128+dx*k;rgba[i++]=128+dy*k;rgba[i++]=128;rgba[i++]=255
     }
   }
   ctx.putImageData(map,0,0)
   if(!svg)svg=element(document.body,'svg',{width:0,height:0,'aria-hidden':'true',focusable:'false',class:'rail-optics'})
   svg.replaceChildren()
   const bounds={x:0,y:0,width:w,height:h}
   const f=element(svg,'filter',{id:'rail-lens',...bounds,filterUnits:'userSpaceOnUse',primitiveUnits:'userSpaceOnUse','color-interpolation-filters':'sRGB'})
   element(f,'feImage',{...bounds,href:canvas.toDataURL(),preserveAspectRatio:'none',result:'edge'})
   element(f,'feDisplacementMap',{in:'SourceGraphic',in2:'edge',scale:16,xChannelSelector:'R',yChannelSelector:'G'})
   prev=w+'x'+h
   bar.classList.add('has-edge')
 }
 function queue(){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
 tight.addEventListener('change',queue);flat.addEventListener('change',queue)
 new ResizeObserver(queue).observe(bar)
 queue()
})()
