'use strict';
self.onmessage=({data:q})=>{
  let then=performance.now(),batch=[];
  function flush(value){
    if(performance.now()-then<100&&batch.length<512)return;
    postMessage({value,batch});
    batch=[];
    then=performance.now();
  }
  try{
    for(const row of self.AtlasSeries.run(q,flush))batch.push(row);
    postMessage({batch,done:true});
  }catch(error){
    postMessage({batch,error:error.message||'计算中断，请重试。'});
  }
};
