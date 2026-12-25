'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.env.ATLAS_DIST||path.join(__dirname,'..');
function load(ctx){
 ctx.window=ctx;
 for(const name of ['grade-letters','grade-effects']){
  vm.runInNewContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),ctx);
 }
 return ctx.AtlasGradeEffects;
}
test('未命中特效称号或设备缺少矢量绘图能力时保留文字',()=>{
 const fx=load({});
 for(const name of ['金帮毕业','金帮大毕业','超级毕业','邪修','金帮邪修','究极邪修','地上最強','待填写']){
  assert.equal(fx.share({},name,570),false);
  const node={data:name,nodeType:3};
  fx.decorate({firstChild:node},name);
  assert.equal(node.data,name);
 }
});
test('四档毕业、三种邪修和地上最強分享字效都能完成绘制，保留试算角标和头像的空间',()=>{
 const paths=[],rects=[];
 class Path2D{
   constructor(d){if(d)paths.push(d)}
   addPath(p,m){word=this;assert.ok(p instanceof Path2D);assert.equal(m.matrix[1],0)}
 }
 let script=true,clip;
 const stack=[];
 function draw(path){if(script&&!clip)assert.equal(path,word)}
 let word;
 const ctx=new Proxy({getTransform:()=>({a:3}),
   save(){stack.push(clip)},restore(){clip=stack.pop()},
   clip(path){if(script)assert.equal(path,word);clip=path},
   stroke:draw,fill:draw,fillRect(){draw(null)}},{get:(o,k)=>o[k]??(()=>({addColorStop(){}}))});
 const fx=load({Path2D,DOMMatrix:class{constructor(matrix){this.matrix=matrix}},matchMedia:()=>({matches:true}),
   document:{createElement:()=>({getContext:()=>ctx,style:{},setAttribute(){},append(...children){this.children=children}})}});
 for(const label of ['邪修','金帮邪修','究极邪修','地上最強']){
  const node={nodeType:3,data:label+' · Lv.80',replaceWith:(wrap,suffix)=>{
   assert.equal(wrap.className,'rt-lettering');
   assert.equal(wrap.children[0].textContent,label);
   assert.equal(wrap.children[1].width>0,true);
   node.data=suffix;
  }};
  fx.decorate({firstChild:node},label);
  assert.equal(node.data,' · Lv.80');
 }
 const dest={getTransform:()=>({a:3}),drawImage:(canvas,x,y,w,h)=>rects.push([x,y,w,h])};
 for(const label of ['大毕业','金帮大毕业','超级毕业','金帮超级毕业','邪修','金帮邪修','究极邪修','地上最強']){
  script=label.endsWith('邪修')||label==='地上最強';
  for(const width of [442,570])assert.ok(fx.share(dest,label,width),label);
 }
 assert.equal(stack.length,0);
 assert.equal(rects.length,16);
 assert.ok(rects.every(([x,y,w,h])=>x+w<690&&y+h<=368));
 assert.ok(paths.some(d=>/^M-?\d+ 61H.* 61H/.test(d)));
 assert.equal(fx.share(dest,'毕业',570),false);
});
