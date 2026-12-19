// Normal prices are for the whole listed lot. Never value an exchange-only item in points.
(() => {
 'use strict';
 const key = value => String(value??'').normalize('NFKC').toLowerCase().replaceAll('薰','熏').replace(/[\s·.,!「」:、/－-]/g,'');
 const special = s => /^主技能种子\([^)]+\)$/.test(key(s));
 function unitPrices(items){
   const prices=new Map();
   for(const item of items){
     if(!(Number.isFinite(item.price)&&item.price>0&&Number.isSafeInteger(item.qty)&&item.qty>0))continue;
     for(const name of [item.name,...(item.aliases||[])])prices.set(key(name),item.price/item.qty);
   }
   for(const name of ['主技能种子','副技能种子'])prices.set(name,900);
   return prices;
 }
 // The six regional starter bundles have the same Japanese reference price.
 // The package does not cost diamonds. Never present the equivalent as its actual price.
 const cashRef={cost:300,base:300,diamonds:150};
 function equivalent(quote){
   if(!quote||![quote.cost,quote.base,quote.diamonds].every(n=>Number.isFinite(n)&&n>0&&n<=1e8))return null;
   return quote.cost*quote.diamonds/quote.base;
 }
 function value(pack,prices,options={}){
   const cash=pack.unit==='当地商店定价';
   const reference=cash&&/^尝鲜搭售包\s*vol\.[1-6]$/i.test(pack.name);
   const quote=options.cash??(reference?cashRef:null);
   const paid=cash?equivalent(quote):pack.unit==='钻石'&&Number.isFinite(pack.price)&&pack.price>=0?pack.price:null;
   const lines=pack.items.map(({name,qty})=>{
     const exclusive=special(name);
     const unit=exclusive&&options.exclusive?900:prices.get(key(name))??null;
     return {name,qty,unit,exclusive,subtotal:unit!==null&&Number.isSafeInteger(qty)&&qty>0?unit*qty:null};
   });
   const total=lines.reduce((n,l)=>n+(l.subtotal??0),0);
   const ok=total>0&&paid!==null&&!lines.some(l=>l.unit!==null&&l.subtotal===null);
   return {paid,total,ratio:ok?paid/total:null,saved:ok?total-paid:null,lines,cash,reference:!!(reference&&!options.cash)};
 }
 function status(pack,now=Date.now()){
   if(pack.monthly)return 'monthly';
   if(!pack.startAt||!pack.endAt)return 'permanent';
   const toMs=(s,last)=>Date.parse(s.slice(0,10)+'T'+(s.slice(11,16)||(last?'23:59':'00:00'))+':00'+(pack.zone==='北京时间'?'+08:00':''));
   if(now<toMs(pack.startAt,false))return 'later';
   return now>=toMs(pack.endAt,true)+60000?'past':'live';
 }
 // Ratios stay unrounded until display. In Chinese, paying 80% is 8 折.
 function discount(ratio){
   if(!Number.isFinite(ratio)||ratio<0)return '待换算';
   if(ratio===0)return '免费';
   if(ratio<.0005)return '低于 0.01 折';
   const units=Math.round((ratio+Number.EPSILON)*1000)/100;
   return units.toLocaleString('zh-CN',{maximumFractionDigits:2})+' 折';
 }
 const api={key,special,unitPrices,cashRef,equivalent,value,status,discount};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.AtlasShopMath=api;
})();
