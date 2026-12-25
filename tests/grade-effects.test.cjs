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
test('未命中四档或设备缺少矢量绘图能力时保留文字',()=>{
 const fx=load({});
 for(const name of ['金帮毕业','金帮大毕业','超级毕业','待填写']){
  assert.equal(fx.share({},name,570),false);
  const node={data:name,nodeType:3};
  fx.decorate({firstChild:node},name);
  assert.equal(node.data,name);
 }
});
test('四档分享字效能完成绘制，保留试算角标和头像的空间',()=>{
 const paths=[],rects=[];
 class Path2D{
   constructor(d){if(d)paths.push(d)}
   addPath(p,m){assert.ok(p instanceof Path2D);assert.equal(m.matrix[1],0)}
 }
 const ctx=new Proxy({getTransform:()=>({a:3})},{get:(o,k)=>o[k]??(()=>({addColorStop(){}}))});
 const fx=load({Path2D,DOMMatrix:class{constructor(matrix){this.matrix=matrix}},document:{createElement:()=>({getContext:()=>ctx})}});
 const dest={getTransform:()=>({a:3}),drawImage:(canvas,x,y,w,h)=>rects.push([x,y,w,h])};
 for(const label of ['大毕业','金帮大毕业','超级毕业','金帮超级毕业']){
  for(const width of [442,570])assert.ok(fx.share(dest,label,width),label);
 }
 assert.equal(rects.length,8);
 assert.ok(rects.every(([x,y,w,h])=>x+w<690&&y+h<=368));
 assert.ok(paths.some(d=>/^M-?\d+ 61H.* 61H/.test(d)));
 assert.equal(fx.share(dest,'毕业',570),false);
});
