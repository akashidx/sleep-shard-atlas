'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const root=process.env.ATLAS_DIST||path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
const html=read('index.html');

test('网页样式包含所有页面的分区规则，公共变量在各模块之前加载',()=>{
  const bundle=read('atlas-ui.css');
  let last=0;
  for(const name of ['sections','sections-sleep','sections-lab','sections-tools']){
    const css=read(name+'.css');
    const at=bundle.indexOf(css);
    assert.ok(at>last,name);
    assert.equal(bundle.lastIndexOf(css),at,name);
    last=at;
  }
});

test('重置与输入保持同组，隐藏筛选区不会隐藏商店、日历或图鉴的结果容器',()=>{
  for(const [title,inputs,result] of [
    ['sh-search-title',['sh-query','sh-sort','sh-reset'],'sh-count'],
    ['cal-filter-title',['cal-filters','cal-bonus-filters','cal-year-view'],'cal-annual'],
    ['dex-filter-title',['dex-query','dex-reset','dex-food'],'dex-results'],
    ['xq-config-title',[],'xq-goals-title'],
    ['xq-goals-title',['xp-q-level','xp-q-level-slider'],'xp-plan-panel']
  ]){
    const start=html.indexOf('aria-labelledby="'+title+'"');
    const end=html.indexOf('</section>',start);
    assert.ok(start>=0 && end>start && html.indexOf('id="'+result+'"')>end,title);
    for(const id of [title,...inputs]){
      const key='id="'+id+'"';
      assert.ok(html.slice(start,end).includes(key),key);
      assert.equal(html.indexOf(key),html.lastIndexOf(key),key);
    }
  }
});
