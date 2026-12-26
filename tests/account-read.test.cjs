'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const client=readFileSync(require.resolve('../atlas-account.js'),'utf8');
function connect({local=[],confirm=()=>false,picker}={}){
 const nodes=new Map(),calls=[],writes=[],updates=[];
 const document=new EventTarget();
 document.getElementById=id=>{
  if(!nodes.has(id))nodes.set(id,{dataset:{},setAttribute(){},replaceChildren(){},close(){this.open=false}});
  return nodes.get(id);
 };
 const location=new URL('http://localhost/?previewBox=1#box');
 const fetch=(url,{method})=>new Promise(resolve=>{
   if(method!=='GET')writes.push(url);
   calls.push((data,status=200)=>resolve({ok:status===200,status,json:async()=>data}));
 });
 const window={};
 vm.runInNewContext(client,{window,document,location,Event,AbortController,URLSearchParams,
    fetch,confirm,TextEncoder,setTimeout,clearTimeout,addEventListener(){}});
 const api=window.AtlasAccount;
 const combine=(a,b)=>[...a,...b];
 api.attach({deviceItems:()=>local,combine,keepBoth:combine,picker,device:()=>updates.push('local'),parse:rows=>rows,replace:rows=>updates.push(rows)});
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

test('Selective merge requires confirmation and carries only checked rows into the cloud box',async()=>{
 const rows=[{id:'25',uid:'helper-1'},{id:'149',uid:'helper-2'}];
 let merge,allow=false;
 const {api,document,calls,updates,writes}=connect({local:rows,confirm:()=>allow,
   picker:(host,local,submit)=>{assert.deepEqual(local,rows);merge=submit;return {update(){}}}});
 calls.shift()({signedIn:true,tag:'synthetic'});await tick();
 calls.shift()({items:[],revision:0});await api.whenReady();
 document.getElementById('account-choose').onclick();
 for(const id of ['merge','refresh','device','logout','go','backup']){
   assert.equal(document.getElementById('account-'+id).hidden,true,id);
 }
 merge([rows[1]]);assert.deepEqual(writes,[]);
 allow=true;merge([rows[1]]);
 assert.equal(writes.length,1);
 assert.deepEqual(updates.at(-1),[rows[1]]);
 calls.shift()({revision:1,updatedAt:1});await tick();
 assert.equal(api.pending,false);
});
test('Too many local helpers or too many bytes never start an upload',async()=>{
 for(const local of [Array(2001).fill({}),[{value:'字'.repeat(500000)}]]){
  const {api,document,calls,writes}=connect({local,confirm:()=>true});
  calls.shift()({signedIn:true,tag:'synthetic'});await tick();
  calls.shift()({items:[],revision:0});await api.whenReady();
  document.getElementById('account-merge').onclick();
  assert.deepEqual(writes,[]);assert.equal(api.pending,false);
  assert.match(document.getElementById('account-status').textContent,/超出云端容量/);
 }
});
