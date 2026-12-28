// Dream Coins are a separate currency. Never enter them in the diamond ledger.
// Public price reference: https://www.serebii.net/pokemonsleep/events/newyears2027.shtml
((w)=>{
 'use strict';
 // [item, coins per item, regular stock, promotional price, extra stock from Jan 4]
 const goods=[
   ['主技能种子',300,1],['宝可沙布蕾',20,7,15,3],['超级沙布蕾',60,5],
   ['万能糖果S',12,10,10,5],['友好熏香',45,3,35,1],['成长熏香',60,3,50,1],
   ['专注熏香',45,3,35,1],['梦之块S',10,5],['食材券S',15,5],
   ['草苗龟的糖果',5,999],['小火焰猴的糖果',5,999],['波加曼的糖果',5,999]
 ];
 const qty=(n,max)=>Math.min(max,Math.max(0,Math.floor(Number(n)||0)));
 const limit=(row,promo)=>row[2]+(promo&&row[4]||0);
 function budget(coins,counts,promo){
   let cost=0,saved=0;
   const amounts=goods.map((row,i)=>{
     const n=qty(counts[i],limit(row,promo)),deal=promo?Math.min(row[4]||0,n):0;
     cost+=n*row[1];
     if(deal)saved+=deal*(row[1]-row[3]);
     return n;
   });
   cost-=saved;
   return {amounts,cost,saved,left:qty(coins,999999)-cost};
 }
 // Marginal shard costs rise each day. Fill every day's first use before any second use.
 // Historical costs: https://game8.jp/pokemonsleep/614009
 const costs=[1000,5000,15000,40000];
 function cram(candy,shards,first=4,used=0){
   const from=Math.max(4,qty(first,10)),skip=qty(used,4);
   const uses=Array(11-from).fill(0);
   let spend=0,total=0;
   for(let i=0;i<costs.length;i++){
     for(let d=0;d<uses.length;d++){
       if(!d&&i<skip)continue;
       if((total+1)*40>qty(candy,999999)||spend+costs[i]>qty(shards,99999999))break;
       spend+=costs[i];uses[d]++;total++;
     }
   }
   return {uses,spend,total,candy:total*40};
 }
 if(!w){module.exports={goods,budget,cram};return}
 const root=document.getElementById('sh-dream-body');
 if(!root)return;
 const t=k=>w.AtlasLocale.t(k,'events'),find=k=>root.querySelector('[data-coin="'+k+'"]');
 let phase=w.AtlasSeason.at(),promo=phase.day>='2027-01-04',coins=0,counts=[],manual=false;
 const machine=document.getElementById('sh-cram-body');
 const plan={candy:560,shards:42000,used:0};
 const firstDay=()=>phase.week===2?Number(phase.day.slice(-2)):4;
 function estimate(){
   const from=firstDay(),v=cram(plan.candy,plan.shards,from,plan.used);
   const el=machine.querySelector('output');
   el.innerHTML='<span>'+t('可扭次数')+'<b>'+v.total+'</b></span><span>'+t('消耗糖果')+'<b>'+v.candy+'</b></span><span>'+t('消耗碎片')+'<b>'+v.spend.toLocaleString(w.AtlasLocale.lang)+'</b></span>';
   machine.querySelector('.cram-days').innerHTML=v.uses.map((n,i)=>'<span>1/'+(i+from)+'<b>× '+n+'</b></span>').join('');
 }
 function drawCram(){
   if(!machine)return;
   const field=(key,name,max)=>'<label>'+t(name)+'<input data-cram="'+key+'" type="number" inputmode="numeric" min="0" max="'+max+'" value="'+plan[key]+'"></label>';
   const title=phase.week===2?'第 2 周':phase.day<'2027-01-04'?'尚未开始':'已结束';
   machine.innerHTML='<div class="coin-top"><b>'+t(title)+'</b><span>2027/1/4 04:00 – 1/11 03:59</span><a href="#calendar/n472178653577347077">'+t('活动规则')+' ↗</a></div>'+
     '<p>'+t('每次投入 40 颗糖果，随机得到 1 颗属性糖果 M，漂亮成功时为 2 颗。每天最多 4 次，凌晨 4 点重置。')+'</p>'+
     '<div class="cram-inputs">'+field('candy','可用糖果',999999)+field('shards','碎片预算',99999999)+field('used',phase.week===2?'今天已扭次数':'首日已扭次数',4)+'</div>'+
     '<output aria-live="polite"></output><div class="cram-days"></div>'+
     '<p>'+t('优先安排每天消耗较少的次数。按往期每次消耗 1,000 / 5,000 / 15,000 / 40,000 碎片估算，以游戏内为准。')+' <a href="https://game8.jp/pokemonsleep/614009" target="_blank" rel="noopener noreferrer">Game8 ↗</a></p>';
   estimate();
 }
 machine?.addEventListener('input',e=>{
   const el=e.target,key=el.dataset.cram;
   if(!Object.hasOwn(plan,key))return;
   plan[key]=qty(el.value,Number(el.max));
   if(el.value!==''&&el.value!==String(plan[key]))el.value=plan[key];
   estimate();
 });
 function update(){
   const plan=budget(coins,counts,promo),short=plan.left<0;
   find('cost').textContent=plan.cost;
   find('label').textContent=t(short?'还差美梦币':'剩余美梦币');
   find('left').textContent=Math.abs(plan.left);
   find('left').classList.toggle('coin-short',short);
   find('saved').textContent=plan.saved;
 }
 function draw(){
   const state=phase.week===1?'第 1 周':phase.week===2?'第 2 周':phase.exchange?'仅可兑换':phase.day<'2026-12-28'?'尚未开始':'已结束';
   const amounts=budget(coins,counts,promo).amounts;
   root.innerHTML='<div class="coin-top"><b>'+t(state)+'</b><span>'+t('兑换截止')+' · 2027/1/15 03:59</span><a href="#calendar/n472178653577347077">'+t('活动规则')+' ↗</a></div>'+
     '<div class="coin-overview"><label>'+t('持有美梦币')+'<input data-coin="funds" type="number" inputmode="numeric" min="0" max="999999" placeholder="0" value="'+(coins||'')+'"></label>'+
     '<div role="status"><span>'+t('预计花费')+'<b data-coin="cost"></b></span><span><span data-coin="label"></span><b data-coin="left"></b></span><span>'+t('优惠节省')+'<b data-coin="saved"></b></span></div></div>'+
     '<div class="coin-mode"><label><input data-coin="promo" type="checkbox" '+(promo?'checked':'')+'>'+t('计入 1/4 新增优惠，优先按优惠价兑换')+'</label><button type="button" data-clear-plan>'+t('清空数量')+'</button></div>'+
     '<div class="coin-grid">'+goods.map((row,i)=>{
       const [name,price,stock,deal,extra]=row;
       return '<label>'+w.AtlasShop.icon(name)+'<span>'+t(name)+'<small>'+(promo&&extra?'<b>'+deal+' × '+extra+'</b> + ':'')+price+' × '+stock+'</small></span>'+
         '<input data-item="'+i+'" aria-label="'+t(name)+'" type="number" inputmode="numeric" min="0" max="'+limit(row,promo)+'" value="'+(amounts[i]||'')+'" placeholder="0"></label>';
     }).join('')+'</div><p>'+t('单价 × 可兑换数量。按未兑换时的库存试算，以游戏内为准。')+' <a href="https://www.serebii.net/pokemonsleep/events/newyears2027.shtml" target="_blank" rel="noopener noreferrer">Serebii ↗</a></p>';
   update();
 }
 root.addEventListener('input',e=>{
   const el=e.target;
   if(el.dataset.coin==='promo'){
     manual=true;
     promo=el.checked;
     draw();find('promo').focus({preventScroll:true});return;
   }
   if(el.type!=='number')return;
   const n=qty(el.value,Number(el.max));
   if(el.value!==''&&el.value!==String(n))el.value=n;
   if(el.dataset.coin==='funds')coins=n;
   else counts[+el.dataset.item]=n;
   update();
 });
 root.addEventListener('click',e=>{
   if(!e.target.closest('[data-clear-plan]'))return;
   counts=[];
   root.querySelectorAll('[data-item]').forEach(el=>el.value='');
   update();
 });
 function render(){draw();drawCram()}
 document.addEventListener('atlas:camp-day',()=>{
   const before=phase;
   phase=w.AtlasSeason.at();
   if(phase.week===2&&before.week!==2&&!manual)promo=true;
   if(before.week===2)plan.used=0;
   render();
 });
 document.addEventListener('atlas:translated',render);
 render();
})(typeof window==='object'?window:null);
