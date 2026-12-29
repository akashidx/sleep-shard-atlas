'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
const text=name=>fs.readFileSync(path.join(root,name),'utf8');
const ctx={window:{}};
vm.runInNewContext(text('folio-data.js'),ctx);
const {AtlasPlates:plates,AtlasPrints:prints,AtlasPlateDetails:details}=ctx.window;
const thumbs=new Set(Object.values(plates));
test('every tool that can be pinned has art, and full sizes stay out of the default grid',()=>{
 const labels=vm.runInNewContext('('+text('atlas-nav.js').match(/const labels=(\{[\s\S]+?\})\s*let pins/)[1]+')');
 assert.ok(Object.keys(labels).length>=30);
 for(const key of [...Object.keys(labels),'camp','empty'])assert.ok(plates[key],key);
 assert.deepEqual(new Set(Object.keys(details)),thumbs);
 assert.equal(new Set(Object.values(details)).size,thumbs.size);
 for(const name of Object.values(details))assert.ok(!thumbs.has(name),name);
 assert.deepEqual(Object.keys(prints).sort(),['dawn','dusk']);
 assert.notEqual(prints.dawn,prints.dusk);
});
test('artwork variants are local, distinct WebP files named by content and free of EXIF and XMP',()=>{
 const all=[...thumbs,...Object.values(details),...Object.values(prints)];
 assert.equal(new Set(all).size,all.length);
 for(const name of all){
  assert.match(name,/^\.\/folio\/[0-9a-f]{16}\.webp$/);
  const data=fs.readFileSync(path.resolve(root,name));
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.toString('ascii',8,12),'WEBP');
  assert.equal(data.readUInt32LE(4)+8,data.length);
  for(let i=12;i<data.length;){
   const kind=data.toString('ascii',i,i+4),size=data.readUInt32LE(i+4);
   assert.ok(!['EXIF','XMP '].includes(kind),name);
   i+=8+size+(size%2);
   assert.ok(i<=data.length,name);
  }
  assert.equal(path.basename(name,'.webp'),createHash('sha256').update(data).digest('hex').slice(0,16));
 }
});
test('catalogue on a cold start includes its own main-skill styles',()=>{
 assert.match(text('atlas-catalog.css'),/#dex-sheet \.sk-main svg\s*\{[^}]*width:20px/);
 assert.doesNotMatch(text('atlas-events.css'),/\.sk-main/);
 assert.match(text('skill-view.js'),/<svg width="20" height="20"/);
});
