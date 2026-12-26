// Individual profile SP (RP). Community estimates, separate from energy and ranks.
// https://wiki.pokesleep.com/ja/sp • https://wikiwiki.jp/poke_sleep/SP
// Lv.71+ ingredient projection: https://github.com/nitoyon/pokesleep-tool/blob/main/src/util/PokemonRp.ts
(() => {
  'use strict';
  const growth = [
    1000,1003,1007,1011,1016,1021,1027,1033,1039,1046,
    1053,1061,1069,1077,1085,1094,1104,1114,1124,1134,
    1145,1156,1168,1180,1192,1205,1218,1231,1245,1259,
    1274,1288,1303,1319,1335,1351,1368,1385,1402,1420,
    1439,1457,1477,1496,1517,1537,1558,1580,1602,1625,
    1648,1671,1696,1720,1745,1771,1798,1824,1852,1880,
    1927,1975,2024,2075,2127,2180,2235,2290,2348,2406
  ];
  const passive={invS:71,invM:139,invL:181,helperBonus:221,energy:221,expSleep:221,expR:221,dream:221};
  // These are skill appraisal weights, not the energy or effect of a proc.
  const weights=new Map();
  function register(names,values){
    for(const name of names.split(' '))weights.set(name,values);
  }
  register('能量填充S(X) 能量填充S(X~Y) 活力填充S',[400,569,785,1083,1496,2066,2842]);
  register('月光（活力填充S）',[560,797,1099,1516,2094,2892]);
  register('蓄力（能量填充S） 变身（技能复制） 模仿（技能复制）',[600,853,1177,1625,2243,3099,3984]);
  register('活力疗愈S',[766,1089,1502,2074,2863,3956]);
  register('能量填充M',[880,1251,1726,2383,3290,4546,6252]);
  register('食材获取S 食材精选S 挥指 帮手支援S 帮手照应S 料理强化S 料理成功S 梦之碎片获取S(X) 梦之碎片获取S(X~Y) '+
    '超幸运（食材精选S） 礼物（食材获取S） 怪力钳（食材精选S） 正电（食材获取S） 负电（料理强化S） 蹭蹭脸颊（活力疗愈S）',
    [880,1251,1726,2383,3290,4546,5843,7303]);
  register('波导弹（梦之碎片获取S）',[1040,1479,2040,2816,3888,5372,6905,8543]);
  register('活力全体疗愈S',[1120,1593,2197,3033,4187,5785]);
  register('健美（料理辅助S） 魔法火焰（料理跃进S）',[1144,1627,2244,3098,4277,5910,7596]);
  register('树果汁（活力全体疗愈S）',[1220,1735,2392,3303,4559,6299]);
  register('树果遽增 画皮（树果遽增） 新月祈祷（活力全体疗愈S）',[1400,1991,2747,3791,5234,7232]);
  register('治愈波动（活力疗愈S）',[1600,2300,3180,4417,6113,8462]);
  register('流星群（树果遽增）',[2380,3385,4670,6445,8898,12294]);
  register('梦魇（能量填充M）',[2400,3313,4643,6441,8864,11878,14072]);
  register('精神击破（树果领域）',[2450,3383,4733,6551,8994,12028]);
  register('帮手加速（属性）',[2800,3902,5273,6975,9317,12438]);

  // Versatile's provisional values already include the candy component.
  // https://wiki.pokesleep.com/ja/main-skills/versatile
  const standard=[1280,1651,2126,2783,3690,5066,6483,8063];
  const random=[1280,1651,2126,2783,3690,5066,6462,8034];
  const versatile={
    13:random,14:random,6:standard,10:standard,11:standard,9:standard,
    5:[800,969,1185,1483,1896,2586,3482,4311],
    7:[800,969,1185,1483,1896,2586,3286,4066],
    4:[1166,1489,1902,2474,3263,4476,5708,7092],
    2:[1280,1651,2126,2783,3690,5066,6892,8571],
    8:[1520,1993,2597,3433,4587,6305,8050,10018],
    21:[1800,2391,3147,4191,5634,7752,9109,11321]
  };

  function at(p,config,level=config.level){
    const E=window.AtlasEval;
    if(!p||!Number.isInteger(level)||level<1||level>100)return null;
    // Start with a fresh personal profile. No map, EX bonus, whistle, party,
    // energy, pity or full-inventory options may alter the in-game SP.
    const {nature,subskills,slots,ribbon,skillId,skillLevel}=config;
    const stats=E.evaluate(p,{level,nature,subskills,slots,ribbon,skillId,skillLevel,instant:true});
    if(!stats.valid)return null;
    const c=stats.config;
    const skill=(p.id==='151'?versatile[c.skillId]:weights.get(p.skill))?.[stats.skillLevel-1];
    if(!(skill>0))return null;
    const n=E.natureFor(p,c.nature);
    const recovery=n.up==='V'?108:n.down==='V'?92:100;
    const bonus=stats.active.reduce((sum,id)=>sum+(passive[id]||0),0);
    // H and K in hundredths. Keep probability in basis points, not percent.
    const H=5*Math.floor(360000/stats.displayInterval);
    const K=Math.floor(recovery*(1000+bonus)/1000);
    const foodRate=Math.floor(stats.foodRate*100+1e-8);
    const skillRate=Math.floor(stats.skillRate*100+1e-8);
    const base=E.berryBase[p.type];
    const berry=Math.round(Math.max(base+level-1,base*1.025**(level-1)));
    const unlocked=E.foodLevels.filter(lv=>lv<=level);
    const avg=Math.floor(unlocked.reduce((sum,lv,i)=>{
      const [id,qty]=p.ingredients[lv][c.slots[i]];
      return sum+E.foodBase[id]*qty;
    },0)/unlocked.length);
    const projected=level>growth.length;
    const factor=projected?(6515*level*level-321060*level+14611090)/1e7:growth[level-1]/1000;
    // Truncate each component at 2 decimals, then round their sum once.
    const berries=Math.floor(H*K*(10000-foodRate)*stats.berryQty*berry/1e6);
    const food=Math.floor(H*K*foodRate*avg*factor/1e6+1e-8);
    const skills=Math.floor(H*K*skillRate*skill/1e6);
    return {level,projected,skillLevel:stats.skillLevel,total:Math.round((berries+food+skills)/100),
      berry:berries/100,food:food/100,skill:skills/100};
  }
  window.AtlasSP={at};
})();
