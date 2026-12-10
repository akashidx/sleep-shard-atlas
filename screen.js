(()=>{
const panel=document.querySelector('#explore'),btn=document.querySelector('#expandchart'), label=btn.querySelector('span');
let scrollBack=0, on=false;
function paint(v){on=v;panel.classList.toggle('focuschart',v);document.body.classList.toggle('chart-open',v);btn.setAttribute('aria-pressed',String(v));label.textContent=v?'退出放大':'放大图表';window.dispatchEvent(new Event('resize'));if(!v){requestAnimationFrame(()=>window.scrollTo({top:scrollBack,behavior:'instant'}));btn.focus({preventScroll:true});}}
async function closeView(){if(document.fullscreenElement===panel){try{await document.exitFullscreen()}catch{} }paint(false);}
btn.addEventListener('click',async()=>{if(on){await closeView();return}scrollBack=window.scrollY;paint(true);if(panel.requestFullscreen){try{await panel.requestFullscreen()}catch{/* fixed panel stays active where fullscreen unavailable */}}});
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&on)paint(false);else if(document.fullscreenElement===panel)paint(true)});
document.addEventListener('keydown',e=>{if(on&&e.key==='Escape'){e.preventDefault();closeView()}});
})();
