'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {calendarSearch}=require('../calendar.js');

const rows=[
  {id:'party',title:'佳节',flags:{shiny:true}},
  {id:'bonus',title:'周年庆',flags:{shiny:true,mini:true}},
  {id:'mini',title:'专属礼包',flags:{mini:true}},
  {id:'pack',title:'佳节礼包',flags:{}}
];
const original=new Map(rows.map(r=>[r.id,r.title+'2026']));
const labels=[
  {shiny:'闪光加成',mini:'迷你糖果增强'},
  {shiny:'閃光加成',mini:'迷你糖果增強'},
  {shiny:'Shiny boost',mini:'Mini Candy Boost'},
  {shiny:'色違いボーナス',mini:'ミニアメブースト'},
  {shiny:'색이 다른 포켓몬 보너스',mini:'미니 사탕 부스트'}
];
const localized=new Map([
  ['party',{title:'holiday',all:'holiday2026'}],
  ['bonus',{title:'anniversary',all:'anniversaryholiday'}],
  ['mini',{title:'bundle',all:'shinyboost'}],
  ['pack',{title:'holidaybundle',all:'holidaybundle'}]
]);
const search=(text,l=labels[2])=>calendarSearch(text,rows,original,r=>localized.get(r.id),l);

test('五语加成名与按钮使用相同的标记，支持多词、混合关键词和全角分隔符',()=>{
  for(const l of labels){
    assert.deepEqual([...search(l.shiny,l).keys()],['party','bonus']);
    assert.deepEqual([...search(l.mini,l).keys()],['bonus','mini']);
    assert.deepEqual([...search(l.mini+'，'+l.shiny,l).keys()],['bonus']);
    assert.deepEqual([...search('佳节 '+l.shiny,l).keys()],['party']);
  }
  assert.deepEqual([...search('Ｓｈｉｎｙ    BOOST ２０２６').keys()],['party','bonus']);
  assert.deepEqual([...search('色違').keys()],['party','bonus']);
  assert.deepEqual([...search('闪光').keys()],['party','bonus']);
  assert.equal(search(' , ， '),null);
});
test('输入时对本地化标题加权，切换语言后保持原查询命中和排序',()=>{
  const saved=search('Holiday');
  assert.deepEqual([...saved],[['party',1],['bonus',0],['pack',1]]);
  const jp=()=>({title:'年末',all:'年末'});
  assert.equal(calendarSearch('Holiday',rows,original,jp,labels[3]).size,0);
  assert.equal(calendarSearch('年末',rows,original,jp,labels[3]).size,4);
  assert.deepEqual([...saved],[['party',1],['bonus',0],['pack',1]]);
});
