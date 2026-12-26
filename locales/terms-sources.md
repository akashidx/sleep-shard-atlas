# 眠岛手记五语术语表

`terms.json` 以站内原简中文本为键，每项依次存储繁体中文、英文、日文和韩文。词条是展示文案。游戏数据继续按图鉴、食材、食谱、睡姿等原有 ID 关联。简中原名和站内别名保留，便于打开旧收藏。单字属性如「火」「草」只适合完整词条匹配，复合名称应先匹配完整形态。

## 覆盖范围

本次按仓库数据核对了 239 个全国图鉴编号、260 个图鉴条目。其中 24 条带形态或装扮说明，含阿罗拉、洗翠及帕底亚形态，万圣节双色、佳节和船长装扮，南瓜精与南瓜怪人的大小及颤弦蝾螈的两种形态。

| 数据 | 已收录 |
| --- | ---: |
| 属性、树果、专长 | 18、18、4 |
| 睡眠类型（含无特征）、睡姿名称 | 4、386 |
| 常规岛屿及已列入睡姿库的 EX 岛屿 | 7、2 |
| 主技能不同名称、副技能、性格 | 38、17、25 |
| 食材、可升级料理、拌拌料理 | 20、81、3 |
| 商店图标对应的道具及别名 | 216 |
| 卡比兽评价等级 | 35 |

主技能按不同名称计数。效果或等级表不同但名称相同的技能沿用同一名称，固定值与范围值的标记分别保留。另收录旧字形、若干界面别名及组合词，因此各组数量不宜直接相加。

## 名称核对依据

- 宝可梦的简中、繁中及英文沿用本项目 `dex-data.js`。日文、韩文基础名按全国编号对照 [PokéAPI 宝可梦名称](https://github.com/PokeAPI/pokeapi/blob/master/data/v2/csv/pokemon_species_names.csv)，性格按英文键对照 [PokéAPI 性格名称](https://github.com/PokeAPI/pokeapi/blob/master/data/v2/csv/nature_names.csv)。
- 地区与活动形态参照官方[洗翠卡蒂狗、风速狗公告](https://www.pokemonsleep.net/ko/news/343537393738363838363732313034343535/)、[南瓜精与南瓜怪人公告](https://www.pokemonsleep.net/ko/news/333234393639373531363532353937373631/)和[佳节公告](https://www.pokemonsleep.net/ko/news/343734363633303739343339373631343133/)。万圣节颜色等附注按本站展示需要补译。
- 繁中与日文的食材、料理、技能及睡姿编号对照项目已有的 [pokeSleepCalc 资料](https://github.com/bennyhe/pokeSleepCalc/tree/main/src/i18n/lang)。睡姿名称同时核对[宝可梦与星级的对应关系](https://github.com/bennyhe/pokeSleepCalc/blob/main/src/config/sleepStyle.js)，百变怪同星级的不同变身按形态区分。
- 岛屿、树果、道具、属性和技能名称参考[多语言术语索引](https://wikiwiki.jp/poke_sleep/多言語の名詞・用語の一覧)。另外核对[官方韩文玩法介绍](https://www.pokemonsleep.net/ko/pokemon/)、[梦幻技能](https://www.pokemonsleep.net/en/news/333832393735353631373931373030393934/)、[魔法火焰](https://www.pokemonsleep.net/ko/news/343532353938363734303131313933333437/)、[午睡岛](https://www.pokemonsleep.net/ko/news/343231333934393333383439353232313738/)和 [Skillful Help S](https://www.serebii.net/pokemonsleep/mainskills/skillfulhelps.shtml)。
- 食谱按类别和编号与 [Serebii 料理表](https://www.serebii.net/pokemonsleep/dishes.shtml)、[韩文料理索引](https://namu.moe/w/Pok%C3%A9mon%20Sleep/%EC%9A%94%EB%A6%AC)及[官方一口坚果公告](https://www.pokemonsleep.net/ko/news/343535303736323034343833393639303430/)对照。
- 英文睡姿名称按种类和星级核对 [Bulbapedia 睡姿表](https://bulbapedia.bulbagarden.net/wiki/Sleep_style)的[存档](https://wiki.cjones.cymru/content/bulbagarden_en_all_maxi_2026-02/Sleep_style)，新种类另查 Serebii 各宝可梦资料，例如[梦妖魔](https://www.serebii.net/pokemonsleep/pokemon/mismagius.shtml)和[雪吞虫](https://www.serebii.net/pokemonsleep/pokemon/snom.shtml)。

## 翻译边界与维护

本表由站点维护，未逐项用游戏各语言客户端实机核验。韩文睡姿均按睡姿含义重新描述，部分英文睡姿、形态附注、评级分类、组合道具、技能后缀及界面别名为站内译法。游戏更新后如有出入，优先采用对应语言的游戏内名称。来源链接只供维护时查阅，网页载入词库时无需查询外站。

在仓库根目录运行 `node --test tests/terms.test.cjs` 可核验各表收录情况、字段顺序、形态唯一性和若干容易混淆的名称。测试只验证覆盖和既定样例，不能代替母语校对。
