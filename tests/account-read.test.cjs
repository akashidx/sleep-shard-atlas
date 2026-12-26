'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const client=readFileSync(require.resolve('../atlas-account.js'),'utf8');
function connect(){
 const nodes=new Map(),calls=[],writes=[],updates=[];
 const document=new EventTarget();
 document.getElementById=id=>{
  if(!nodes.has(id))nodes.set(id,{dataset:{},setAttribute(){}});
  return nodes.get(id);
 };
 const location=new URL('http://localhost/?previewBox=1#box');
 const fetch=(url,{method})=>new Promise(resolve=>{
   if(method!=='GET')writes.push(url);
   calls.push((data,status=200)=>resolve({ok:status===200,status,json:async()=>data}));
 });
 const window={};
 vm.runInNewContext(client,{window,document,location,Event,AbortController,URLSearchParams,
    fetch,setTimeout,clearTimeout,addEventListener(){}});
 const api=window.AtlasAccount;
 api.attach({deviceItems:()=>[],device:()=>updates.push('local'),parse:rows=>rows,replace:rows=>updates.push(rows)});
 return {api,document,calls,updates,writes};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('Two tools opened during sign-in both wait for the collection, with no writes',async()=>{
 const {api,calls,updates,writes}=connect();
 let finished=0;
 const done=Promise.all([api.whenReady(),api.whenReady()].map(p=>p.then(()=>finished++)));
 assert.equal(api.reading,true);assert.equal(api.available,false);
 calls.shift()({signedIn:true,tag:'synthetic'});await tick();
 assert.equal(finished,0);assert.equal(updates.length,0);
 calls.shift()({items:[{id:'1'}],revision:1});await done;
 assert.equal(finished,2);assert.equal(api.available,true);
 assert.deepEqual(updates,[[{id:'1'}]]);
 assert.deepEqual(writes,[]);
});
test('A failed first read releases pending UI without treating the list as empty',async()=>{
 const {api,calls,updates,writes}=connect();
 calls.shift()({signedIn:true,tag:'synthetic'});await tick();
 const done=api.whenReady();
 calls.shift()({},503);await done;
 assert.equal(api.available,false);assert.equal(api.reading,false);
 assert.deepEqual(updates,[]);assert.deepEqual(writes,[]);
});
test('A guest reads the device collection, a changed session clears the previous view',async()=>{
 const guest=connect();
 guest.calls.shift()({signedIn:false});await guest.api.whenReady();
 assert.equal(guest.api.remote,false);assert.equal(guest.api.available,true);
 assert.deepEqual(guest.updates,['local']);assert.deepEqual(guest.writes,[]);
 const {api,document,calls,updates,writes}=connect();
 calls.shift()({signedIn:true,tag:'synthetic'});await tick();
 calls.shift()({items:[{id:'1'}],revision:1});await api.whenReady();
 document.dispatchEvent(new Event('visibilitychange'));
 assert.equal(api.reading,true);
 calls.shift()({},401);await api.whenReady();
 assert.equal(api.available,false);assert.equal(updates.at(-1).length,0);
 assert.deepEqual(writes,[]);
});
