'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../research-chart.js'),'utf8');
const localized=require('../locales/charts.json');

// Exercise the actual render, keyboard navigation, click handlers and downloads.
// Stand-ins only supply the browser's DOM and Canvas surfaces.
function panel(spawn=true,count=2,steps=3){
  const elements=new Map(),events={},downloads=[];
  const element=s=>{
    if(!elements.has(s))elements.set(s,{
      clientWidth:358,classList:{toggle(){}},parentElement:{},
      setAttribute(k,v){this[k]=String(v)}
    });
    return elements.get(s);
  };
  const listen=(k,f)=>{events[k]=f};
  const root={querySelector:element,querySelectorAll:()=>[],isConnected:true,addEventListener:listen};
  const document={
    body:{append(){}},addEventListener:listen,
    createElement(tag){
      if(tag==='a')return {click(){downloads.push({name:this.download,data:this.href})},remove(){}};
      assert.equal(tag,'canvas');
      const labels=[];
      const ctx={scale(){},translate(){},roundRect(){},beginPath(){},lineTo(){},fill(){},stroke(){},
        createLinearGradient(){return {addColorStop(){}}},
        measureText(s){return {width:s.length*12}},
        fillText(s,x,y,width){labels.push({s:String(s),width,x,y})}};
      return {getContext:()=>ctx,toBlob(callback){callback({labels,width:this.width,height:this.height})}};
    }
  };
  const window={
    AtlasResearchData:{itemNames:{107:'美梦币（新年 2026 / 2027）'}},
    AtlasSeries:{sessionRates(q,m,d){return {dp:d===2?2:1,shards:1,exp:1}}}
  };
  vm.runInNewContext(source,{window,document,URL:{createObjectURL:data=>data},Blob,
    setTimeout(){},cancelAnimationFrame(){}});
  const h={maps:Array.from({length:count},(_,i)=>i+1),mapColors:Array(count).fill('#333'),
    mapName:m=>['萌绿之岛','天青沙滩','Old Gold Power Plant','Greengrass Isle (Expert)'][m-1]||'Island '+m,
    models:{exact:'精确'},types:['浅浅入眠','深深入眠'],names:['浅浅入眠','深深入眠'],
    byId:new Map([[25,{name:'皮卡丘'}]]),svg:()=>'',tab:()=>'',icon:()=>'',f:n=>String(n)};
  const q={weekly:true,newYear:11,candyBonus:1,maps:h.maps,sleep2:h.types[1],
    opts:{target:25,targetStar:0,sleep:h.types[0],profile:'atlas',model:'exact',camp:true,mixed:true,
      itemId:107,itemRates:[],itemOverrides:{}},
    incenses:[{incense:25,luck:true,days:[1,2]},{focus:true,days:[1,2,3,4,5,6,7]}]};
  const rows=h.maps.flatMap(map=>Array.from({length:steps},(_,i)=>(i+1)*10000).flatMap(energy=>[30,60].map(first=>({
    map,energy,first,second:100-first,power:energy*100,count:8,reduced:0,chance:.4,
    targetCount:.625,targetCandy:1.5,shards:88,total:map===4&&first===30?112:113,exp:25,candy:8,items:2,
    usage:.25,used:energy*25,stars:[1,2,3,4]
  }))));
  const chart=window.AtlasResearchChart(root,spawn,h);
  chart.render(rows,q,false);
  function click(cmd){
    events.click({target:{closest:k=>k.startsWith('button')?{dataset:{cmd}}:null}});
  }
  function translate(lang){
    const idx=['en','ja','ko'].indexOf(lang);
    const words={'萌绿之岛':'Isle, "Green"','天青沙滩':'Beach','皮卡丘':'Pikachu','幸运':'Luck',
      '周一':'Mon','周二':'Tue','专注':'Focus','全周':'All week','明细':'Details','万':'万'};
    if(lang==='ja')Object.assign(words,{'萌绿之岛':'ワカクサ本島','天青沙滩':'ラピスラズリ湖畔'});
    window.AtlasLocale={lang,t:s=>localized[s]?.[idx]??(['en','ja'].includes(lang)?words[s]:undefined)??s.replace(/[\u3400-\u9fff]+/gu,lang)};
    events['atlas:translated']();
  }
  return {click,translate,element,downloads};
}

test('切换语言只更新图轴，保留光标、排序和当前分组',()=>{
  const {click,element,translate}=panel();
  const graph=element('.rs-graph'),table=element('.rs-table-wrap');
  element('.rs-slice').onchange({target:{value:'30'}});
  click('sort:candy');
  graph.onkeydown({key:'ArrowRight',preventDefault(){}});
  const html=table.innerHTML;
  assert.match(html,/aria-sort="descending"/);
  assert.match(graph.innerHTML,/1万/);
  translate('en');
  assert.match(graph.innerHTML,/10K/);
  assert.equal(graph['aria-valuenow'],'2');
  assert.equal(element('.rs-slice').value,'30');
  assert.equal(table.innerHTML,html);
  click('axis:score');
  click('next');
  assert.match(graph.innerHTML,/60 pts/);
  translate('ko');
  assert.match(graph.innerHTML,/60 점/);
  assert.equal(graph['aria-valuenow'],'2');
});

test('CSV 中标签和熏香使用日跟随语言，逗号与引号转义，数值及规则编号原样保留',async()=>{
  const {click,translate,downloads}=panel();
  click('csv');
  const plain=await downloads[0].data.text();
  assert.match(plain,/一睡研究经验倍率/);
  assert.match(plain,/萌绿之岛,10000,30,70,1000000,8,0,40\.000000%,0\.625/);
  translate('en');
  click('csv');
  const csv=await downloads[1].data.text();
  assert.equal(csv.split('\r\n').length,13);
  assert.match(csv,/Session 1 Research EXP multiplier/);
  assert.match(csv,/"Isle, ""Green""",10000,30,70,1000000,8,0,40\.000000%,0\.625/);
  assert.match(csv,/,"Pikachu \+ Luck \(Mon, Tue\)",Focus \(All week\),/);
  assert.match(csv,/,atlas,exact,/);
  assert.doesNotMatch(csv,/[\u3400-\u9fff]/);
  assert.match(downloads[1].name,/Pikachu\.csv$/);
});

test('相遇率图和每周收益长图使用当前语言、当前指标和安全的下载名',()=>{
  for(const spawn of [true,false]){
    const {click,translate,downloads}=panel(spawn);
    click('metric:'+(spawn?'stars':'items'));
    if(spawn)click('star:1');
    click('save');
    const [short]=downloads;
    assert.ok(short.data.labels.some(l=>l.s.includes(spawn?'二星预计只数':'美梦币')));
    for(const [i,lang] of ['en','ja','ko'].entries()){
      translate(lang);
      click('sheet');
      const {name,data}=downloads.at(-1),labels=data.labels.map(l=>l.s).join('\n');
      assert.ok(data.height>short.data.height);
      assert.ok(data.width*data.height<=14000000);
      assert.ok(data.labels.every(l=>l.width>0));
      assert.doesNotMatch(name,/[<>:"/\\|?*]/);
      assert.ok(labels.includes(localized[spawn?'二星预计只数':'美梦币（新年 2026 / 2027）'][i]));
      if(lang==='en')assert.doesNotMatch(labels,/[\u3400-\u9fff]/);
    }
  }
});

test('四岛收益长图按岛对齐三项数值和推荐分数，支持 201 档且控制画布面积',()=>{
  const {click,translate,downloads}=panel(false,4,201);
  translate('en');
  click('metric:total');
  click('sheet');
  const {labels,width,height}=downloads[0].data;
  assert.ok(width*height<=14000000&&height<=15000);
  const fields=labels.filter(l=>l.y>950&&['88','25','113','30 + 70 pts','60 + 40 pts'].includes(l.s));
  assert.equal(fields.length,4*201*4);
  assert.equal(new Set(fields.map(l=>l.x)).size,4);
  const first=fields.filter(l=>l.x===fields[0].x).slice(0,4);
  assert.deepEqual(first.map(l=>l.s),['88','25','113','30 + 70 pts']);
  assert.ok(first.every((l,i)=>l.width>=132&&(!i||l.y>=first[i-1].y+20)));
});

test('九岛长图只标一次表格指标，英文岛名分行且保留 EX',()=>{
  const {click,translate,downloads}=panel(false,9);
  translate('en');
  click('metric:items');
  click('sheet');
  const table=downloads[0].data.labels.filter(l=>l.y>995);
  assert.equal(table.filter(l=>l.s===localized['美梦币（新年 2026 / 2027）'][0]).length,1);
  assert.ok(table.some(l=>l.s==='Old Gold'));
  assert.ok(table.some(l=>l.s==='Power Plant'));
  assert.ok(table.some(l=>l.s==='Isle EX'));
  assert.equal(table.filter(l=>l.s==='2').length,9*3);
  translate('ja');
  click('sheet');
  const names=downloads[1].data.labels.filter(l=>l.y>995).map(l=>l.s);
  assert.ok(names.includes('ラピスラズリ')&&names.includes('湖畔'));
});
