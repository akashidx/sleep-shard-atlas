'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const {createHash}=require('node:crypto');
const base=process.env.ATLAS_DIST||path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(base,name),'utf8').replace(/\r\n/g,'\n');
const html=read('index.html');
const files=JSON.parse(html.match(/window\.AtlasModules=(\{.*?\});\n/)[1]);
function runtime(language,extras={},initial){
  const requests=[];
  const window={AtlasModules:files,location:initial};
  const context=vm.createContext({window,...extras,localStorage:{getItem:()=>language},MutationObserver:class {},
    document:{documentElement:{},addEventListener(){},createElement(){return {}},
      head:{appendChild(script){
        requests.push(script.src);
        const name=script.src.split('?')[0];
        vm.runInContext(read(name),context);
        script.onload();
      }}}});
  vm.runInContext(read('atlas-locale.js'),context);
  return {api:window.AtlasLocale,requests,window};
}
test('Base and localized modules have current content versions for both hosting paths',()=>{
  for(const [name,src] of Object.entries(files)){
    const [file,key]=src.split('?v=');
    assert.match(file,/^\.\/[\w.-]+\.js$/);
    assert.equal(key,createHash('sha256').update(read(file)).digest('hex').slice(0,12),name);
  }
  for(const file of ['atlas-boot.js','atlas-account.js','atlas-nav.js','atlas-locale.js']){
    assert.ok(html.includes(read(file)),file+' needs rebuilding');
  }
});
test('Simple Chinese is ready without a dictionary, and language preferences are allowlisted',async()=>{
  for(const code of ['zh-Hans',null,'auto','constructor','__proto__','unknown']){
    const {api,requests}=runtime(code);
    await api.ready;
    await api.archive();
    assert.equal(api.lang,'zh-Hans');assert.deepEqual(requests,[]);
    assert.equal(api.t('快龙'),'快龙');
    assert.equal(await api.change('../other-language'),false);
  }
});
test('A login handoff restores only supported languages and the box route',async()=>{
  for(const [requested,expected] of [['en','en'],['ko','ko'],['../invalid','ja'],['constructor','ja']]){
    let nextURL;
    const {api}=runtime('ja',{URL,location:{href:'https://example.org/?open=box&lang='+encodeURIComponent(requested)},
      history:{replaceState(_,title,url){nextURL=url}}});
    await api.ready;
    assert.equal(api.lang,expected);
    assert.equal(nextURL,'https://example.org/#box');
  }
});
test('The on-demand search catalog includes navigation names and expanded headings',()=>{
  const window={};
  vm.runInNewContext(read('atlas-lookup.js').split('\n;\n')[0],{window});
  const {aliases}=window.AtlasLookups;
  for(const label of ['一周规划','一周收益预测','料理规划','评级与配队','相遇概率','经验计算器','活动日历','宝可梦图鉴']){
    for(const name of ['shell','sleep','dex','rating','encounter','xp','events']){
      for(const spelling of JSON.parse(read('locales/'+name+'.json'))[label]||[]){
        assert.ok(aliases[label].includes(spelling),label+' '+spelling);
      }
    }
  }
  for(const name of ['Dragonite','快龍','カイリュー','망나뇽'])assert.ok(aliases['快龙'].includes(name));
});
test('Traditional Chinese and the three translated languages support names and search',async()=>{
  for(const [code,dragonite] of [['zh-Hant','快龍'],['en','Dragonite'],['ko','망나뇽'],['ja','カイリュー']]){
    const {api,requests}=runtime(code);
    await api.ready;
    assert.deepEqual(requests,[files['lang-'+code]]);
    assert.equal(api.t('快龙'),dragonite);
    assert.ok(api.matches('快龙',dragonite.toLowerCase()));
    assert.ok(api.matches('快龙','快龙'));
    if(code==='en'){
      assert.equal(api.t('给快龙评级','rating'),'Rate Dragonite');
      assert.equal(api.t('超梦的基因'),'Mewtwo DNA');
    }
  }
});
test('Calendar history loads once, after navigation, and includes every archived message',async()=>{
  const names=fs.readdirSync(path.join(base,'locales')).filter(f=>f.startsWith('history-')&&f.endsWith('.json'));
  const keys=new Set(names.flatMap(n=>Object.keys(JSON.parse(read('locales/'+n)))));
  assert.ok(keys.size>1600);
  for(const code of ['en','ja','ko']){
    const {api,requests,window}=runtime(code);
    await api.ready;
    assert.equal(requests.length,1);
    await Promise.all([api.archive(),api.archive()]);
    assert.deepEqual(requests,[files['lang-'+code],files['lang-history-'+code]]);
    const lang=window.AtlasCatalogs[code];
    for(const k of keys)assert.ok(lang[k],code+' '+k);
  }
});
test('Phrase matching never separates digits of a count, date, or decimal multiplier',async()=>{
  const {api}=runtime('en');await api.ready;await api.archive();
  for(const amount of ['10','123','1.5','1,200']){
    const text=api.t('高级沙布蕾 ×'+amount,'events');
    assert.ok(text.includes(amount),text);
    assert.ok(text.includes('Ultra Biscuit'),text);
  }
});

test('Camp and guide use the compact translation bundle without changing visible labels',async()=>{
  const keys=['今日营地','常用工具','食谱升级','资源收支','新手百科','按只数分睡','我的盒子','账号与盒子','打开搜索'];
  for(const code of ['en','ja','ko','zh-Hant']){
    const full=runtime(code,{}, {hash:'#rating',search:''});
    await full.api.ready;
    assert.deepEqual(full.requests,[files['lang-'+code]]);
    for(const hash of ['','#today','#learn?topic=score']){
      const lite=runtime(code,{}, {hash,search:''});
      await lite.api.ready;
      assert.deepEqual(lite.requests,[files['lang-start-'+code]]);
      assert.equal(lite.api.lang,code);
      for(const k of keys)assert.equal(lite.api.t(k,'today'),full.api.t(k,'today'),code+': '+k);
    }
    for(const search of ['?squad=1','?pokemon=149']){
      const direct=runtime(code,{}, {hash:'',search});
      await direct.api.ready;
      assert.deepEqual(direct.requests,[files['lang-'+code]]);
    }
  }
});
test('English plural forms do not treat the last decimal digit as a standalone value',async()=>{
  const {api}=runtime('en');
  await api.ready;
  assert.equal(api.t('1 次'),'1 time');
  for(const s of ['1.1','11','21','2,001'])assert.equal(api.t(s+' 次'),s+' times');
});

test('Event lookup keeps exact times, forecasts and searchable multilingual nouns without loading the archive',()=>{
  const window={};
  vm.runInNewContext(read('atlas-lookup.js').split('\n;\n')[0],{window});
  assert.equal(window.AtlasLookups.events,undefined);
  vm.runInNewContext(read('atlas-lookup-events.js'),{window});
  const {events,eventTerms}=window.AtlasEventLookups;
  for(const row of events){
    assert.equal(typeof row[7],'boolean');
    assert.ok(eventTerms[row[8]],row[2]);
    for(const i of row[9])assert.ok(eventTerms[i],row[2]);
  }
  const sale=events.find(e=>e[2]==='好眠日限定包 vol.42');
  assert.ok(sale[7]);
  assert.equal(sale[4],'2026-12-27 11:59');
  assert.ok(eventTerms[sale[8]].includes('Good Sleep Day Bundle'));
  assert.ok(events.some(e=>e[5]&&e[3].startsWith('2027')));
  const exchange=events.find(e=>e[0]==='new-year-exchange-2027');
  assert.equal(exchange[7],false);
  const keywords=exchange[9].map(i=>eventTerms[i]).join(' ');
  for(const key of ['美夢幣','Dream Coins','ドリームコイン','드림 코인'])assert.ok(keywords.includes(key));
});
