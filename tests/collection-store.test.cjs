const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname,'..','collection-store.js'),'utf8');
function setup(initial) {
  const data = new Map(initial == null ? [] : [['list',initial]]);
  const options = { full:false, denied:false };
  const localStorage = {
    getItem(k) {
      if (options.denied) throw Error('denied');
      return data.get(k) ?? null;
    },
    setItem(k,v) {
      if (options.full || options.denied) throw Error('denied');
      data.set(k,v);
    }
  };
  const context = {window:{},localStorage,document:{createElement:()=>({})}};
  vm.runInNewContext(source,context);
  const status = {append(){}};
  const collection = context.window.AtlasCollection('list',s=>['a','b','c'].includes(s),status,'测试收藏');
  return {data,options,status,collection};
}

test('应用当前选择时先读取最近保存的列表，保留其他窗口新增的记录',()=>{
  const {data,collection}=setup('["a"]');
  collection.load();
  data.set('list','["a","b"]');
  assert.deepEqual([...collection.set('a',false)],['b']);
  assert.equal(data.get('list'),'["b"]');
});
test('无法读取时不覆盖存档，恢复写入后合并尚未保存的选择',()=>{
  const {data,options,collection,status}=setup('["a"]');
  options.denied=true;
  collection.load();
  collection.set('b',true);
  assert.equal(data.get('list'),'["a"]');
  assert.equal(status.hidden,false);
  options.denied=false;
  assert.deepEqual([...collection.set('c',true)],['a','b','c']);
  assert.equal(status.hidden,true);
});
test('部分记录损坏，修改时先备份原始内容，空间不足时保持原样',()=>{
  for(const raw of ['{','[]x','{"wrong":0}','["a","unknown"]','[null]']) {
    const {collection,data,options}=setup(raw);
    collection.load();
    assert.equal(data.has('list.recovery'),false);
    options.full=true;
    collection.set('c',true);
    assert.equal(data.get('list'),raw);
    options.full=false;
    collection.set('b',true);
    assert.equal(data.get('list.recovery'),raw);
    assert.deepEqual(JSON.parse(data.get('list')),raw.includes('"a"')?['a','c','b']:['c','b']);
  }
});
test('已有另一份损坏记录时不覆盖任何一份',()=>{
  const {data,collection,status}=setup('{');
  data.set('list.recovery','[');
  collection.set('c',true);
  assert.equal(status.hidden,false);
  assert.equal(data.get('list'),'{');
  assert.equal(data.get('list.recovery'),'[');
});
