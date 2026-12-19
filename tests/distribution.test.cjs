// Run against the static files in this checkout, without contacting either host.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file));
const text = file => read(file).toString('utf8').replace(/\r\n/g,'\n');
const hash = bytes => createHash('sha256').update(bytes).digest('hex').slice(0,12);

for(const bundle of ['atlas-core.js','atlas-tools.js','shop-data.js','atlas-ui.css']) {
  test(bundle+' 与分模块源文件一致',()=>{
    const source = text(bundle);
    const files = Array.from(source.matchAll(/^\/\* ([\w.-]+\.(?:js|css)) \*\/$/gm),m=>m[1]);
    assert.ok(files.length > 1);
    assert.equal(files.length,new Set(files).size);
    const generated = files.map(f=>'/* '+f+' */\n'+text(f)).join(bundle.endsWith('.js')?'\n;\n':'\n');
    assert.equal(hash(generated),hash(source),'请根据模块顺序重新生成 '+bundle);
  });
}

test('入口引用的缓存版本号与资源内容一致',()=>{
  const imports = [...text('index.html').matchAll(/\.\/([\w.-]+)\?v=([0-9a-f]{12})/g)];
  assert.ok(imports.length >= 10);
  for(const [,name,tag] of imports) {
    const bytes = read(name);
    const candidates = [hash(bytes)];
    if (/\.(js|css|svg)$/.test(name)) candidates.push(hash(text(name)));
    assert.ok(candidates.includes(tag),'请刷新 '+name+' 版本号');
  }
});
