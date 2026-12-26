(() => {
 'use strict';
 // Calendar pack rows are the single source of truth. Other events link back
 // to them via .bundles and must not introduce another copy of the offer.
 function amount(text){
   if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text))return null;
   const n=Number(text.replaceAll(',',''));
   return Number.isSafeInteger(n)?n:null;
 }
 function item(text){
   const match=text.match(/^(.+?)\s*[×xX]\s*([\d,，]+)$/u);
   const qty=match&&amount(match[2].replaceAll('，',','));
   // Retain unfamiliar lines verbatim instead of assuming a quantity of one.
   return qty?{name:match[1],qty}:{name:text,qty:null};
 }
 function parse(pack,row,index){
   const monthly=!row||row.kind==='monthly';
   const eventId=monthly?'monthly':row.id;
   const siblings=monthly?(window.AtlasOfferData||window.SleepCalendarData)?.monthly:row.packs;
   const position=index??Math.max(0,siblings?.indexOf(pack)??0);
   const startAt=monthly?'':row.start,endAt=monthly?'':row.end;
   const raw=pack.price?.trim()||'';
   const match=raw.normalize('NFKC').match(/^([\d,]+)\s*(钻石|睡眠点数)$/);
   const price=raw==='免费'?0:match?amount(match[1]):null;
   const unit=raw==='免费'?'钻石':match?match[2]:raw;
   const link=row?.links?.[0];
   return {
     id:eventId+'-'+(position+1),eventId,parentId:row?.parent||'',monthly,
     name:pack.name,start:startAt.slice(0,10),end:endAt.slice(0,10),
     startAt,endAt,zone:monthly?'北京时间':row.zone,
     price,unit,items:pack.items.map(item),limit:pack.limit,
     source:pack.sourceUrl||link?.url||'',sourceLabel:pack.sourceLabel||link?.label||'',
     notes:pack.notes?.join(' ')||row?.note||''
   };
 }
 function bundles(data=window.AtlasOfferData||window.SleepCalendarData){
   const out=[],seen=new Set();
   for(const row of data?.rows||[]){
     if(row.kind!=='pack'||seen.has(row.id))continue;
     seen.add(row.id);
     row.packs.forEach((pack,i)=>out.push(parse(pack,row,i)));
   }
   data?.monthly?.forEach((pack,i)=>out.push(parse(pack,null,i)));
   return out;
 }
 bundles.parse=parse;
 window.AtlasShopBundles=bundles;
})();
