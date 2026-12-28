// Short, fixed-width captions for the exported pixels. Site UI translation
// can't reach a canvas. Keep the underlying grade, metric and slot IDs intact.
(()=>{
  'use strict';
  // Rebuild the captions on a language switch, including before the first
  // page-translation pass that requests a localized grade.
  function create(){
  const site=window.AtlasLocale;
  const languages=['zh-Hans','zh-Hant','en','ja','ko'];
  const column=Math.max(0,languages.indexOf(site?.lang));
  const lang=languages[column];
  const fonts=[
    '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC"',
    '"PingFang TC","Microsoft JhengHei","Noto Sans TC","Noto Sans CJK TC"',
    '"Segoe UI","Helvetica Neue",Arial',
    '"Hiragino Kaku Gothic ProN","Yu Gothic","Meiryo","Noto Sans JP"',
    '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR"'
  ];
  const font='"Nunito",'+fonts[column]+',sans-serif';
  // Columns: Simplified, Traditional, English, Japanese, Korean.
  // English counts don't take East Asian counters. The row names give units.
  const captions=new Map();
  function add(rows){
    for(const [source,...values] of rows){
      captions.set(source,column?values[column-1]:source);
    }
  }
  add([
    ['眠岛手记','眠島手記','Sleep Atlas','ねむり島手帖','수면섬 수첩'],
    ['每日','每日','Daily','1日','하루'],
    ['每周','每週','Weekly','1週間','일주일'],
    ['单日','單日','Day','1日','하루'],
    ['一周','一週','Week','1週間','일주일'],
    ['周日','週日','Sunday','日曜日','일요일'],
    ['帮手哨','幫手哨','Helper Whistle','おてつだいホイッスル','도우미 휘슬'],
    ['总能量','總能量','Total Strength','総エナジー','총 에너지'],
    ['技能发动次数','技能發動次數','Skill triggers','スキル発動数','스킬 발동 횟수'],
    ['技能发动数','技能發動數','Skill triggers','スキル発動','스킬 발동'],
    ['树果能量','樹果能量','Berry Strength','きのみエナジー','나무열매 에너지'],
    ['食材能量','食材能量','Ingredient Strength','食材エナジー','식재료 에너지'],
    ['技能能量','技能能量','Skill Strength','スキルエナジー','스킬 에너지'],
    ['树果数量','樹果數量','Berry count','きのみの数','나무열매 수'],
    ['食材数量','食材數量','Ingredient count','食材数','식재료 수'],
    ['技能发动率','技能發動率','Trigger rate','スキル確率','스킬 발동률'],
    ['食材发现率','食材發現率','Ingredient rate','食材確率','식재료 발견률'],
    ['帮忙次数','幫忙次數','Helps','おてつだい数','도움 횟수'],
    ['携带上限','持有上限','Inventory','所持上限','소지 한도'],
    ['单次树果数','單次樹果數','Berries per help','きのみの数／回','도움당 열매 수'],
    ['同种档位','同種檔位','Tier','同種の段階','동종 등급'],
    ['同种排名','同種排名','Rank','同種順位','동종 순위'],
    ['全体并列','全體並列','All tied','全員同順位','전원 공동 순위'],
    ['前','前','Top ','上位','상위 '],
    ['颗','顆','','個','개'],['份','份','','個','개'],['次','次','','回','회'],['餐','餐','','食','끼'],
    ['树果型','樹果型','Berries','きのみ型','나무열매형'],
    ['食材型','食材型','Ingredients','食材型','식재료형'],
    ['功能型','功能型','Support','サポート型','지원형'],
    ['能量型','能量型','Strength','エナジー型','에너지형'],
    ['性格','性格','Nature','せいかく','성격'],
    ['未指定','未指定','Not set','未選択','미지정'],
    ['无修正','無修正','Neutral','補正なし','보정 없음'],
    ['能力无加减','能力無加減','No nature modifiers','能力補正なし','능력 변화 없음'],
    ['帮忙速度','幫忙速度','Helping speed','おてつだい速度','도움 속도'],
    ['活力回复','活力回復','Energy recovery','げんき回復量','기력 회복량'],
    ['经验获取','經驗獲得','EXP gains','EXP獲得量','EXP 획득량'],
    ['副技能','副技能','Sub Skills','サブスキル','서브 스킬'],
    ['主技能','主技能','Main Skill','メインスキル','메인 스킬'],
    ['能力加成','能力加成','Bonuses','能力補正','능력 보너스'],
    ['全天满包对比','全天滿包比較','Full inventory','常時満杯の比較','종일 가득 참'],
    ['全天满包','全天滿包','Full inventory','常時満杯','종일 가득 참'],
    ['发动数按无限持有','發動數按無限持有','Triggers assume unlimited inventory','発動数は所持数無制限で試算','발동 횟수는 소지 한도 없이 계산'],
    ['帮手哨不发动技能','幫手哨不發動技能','No skill triggers with a whistle','ホイッスルではスキル発動なし','휘슬 사용 시 스킬 미발동'],
    ['发动数按无限持有，未计入满包能量','發動數按無限持有，未計入滿包能量','Unlimited inventory · triggers excluded','発動数は所持数無制限で別計算','발동 횟수는 소지 한도 없이 별도 계산'],
    ['金帮','金幫','HB','おてボ','도움 보너스'],
    ['正常收取能量','正常收取能量','Usual Strength','通常エナジー','일반 에너지'],
    ['满包能量变化','滿包能量變化','Strength change','満杯時の増減','에너지 증감'],
    ['多收树果','多收樹果','Extra berries','きのみ増加数','추가 나무열매'],
    ['少收食材','少收食材','Lost ingredients','食材減少数','감소한 식재료'],
    ['每次帮忙','每次幫忙','Berries per help','きのみの数／回','도움당 열매 수'],
    ['每颗能量','每顆能量','Per berry','きのみ単価','열매당 에너지'],
    ['正常收取树果','正常收取樹果','Usual berries','通常きのみ数','일반 나무열매'],
    ['采集树果','採集樹果','Berries','きのみ','나무열매'],
    ['采集食材','採集食材','Ingredients','食材','식재료'],
    ['试算','試算','Est.','試算','예상'],
    ['待补全个体信息','待補齊個體資訊','Complete the Pokémon details','ポケモンの情報を入力してください','포켓몬 정보를 입력하세요'],
    ['请先选择副技能','請先選擇副技能','Choose Sub Skills first','先にサブスキルを選択してください','서브 스킬을 먼저 선택하세요'],
    ['请选完整三个食材槽','請選好三個食材欄位','Choose all three ingredient slots','食材を3枠とも選択してください','식재료 3칸을 모두 선택하세요'],
    ['待填写','待填寫','Incomplete','未入力','입력 필요'],
    ['不合格','不合格','Below target','基準未満','기준 미달'],
    ['和解','和解','Usable','妥協ライン','타협 가능'],
    ['毕业','畢業','Graduate','卒業','졸업'],
    ['大毕业','大畢業','Elite','大卒業','우수 졸업'],
    ['超级毕业','超級畢業','Legendary','超卒業','최우수 졸업'],
    ['邪修','邪修','Renegade','邪道','사도'],
    ['究极邪修','究極邪修','Apex Renegade','究極の邪道','궁극의 사도'],
    ['地上最強','地上最強','World’s Strongest','地上最強','지상 최강'],
    ['极致完美闪 G 金帮超级毕业','極致完美閃 G 金幫超級畢業','Perfect G · HB Legendary','極上G・おてボ超卒業','완벽 G · 도움 최우수 졸업'],
    ['aax打工','AAX 打工','AAX Stand-in','AAX つなぎ','AAX 임시 요원']
  ]);
  add([
    ['队伍分析','隊伍分析','Team report','チーム分析','팀 분석'],
    ['队伍','隊伍','Team','チーム','팀'],['我的队伍','我的隊伍','My team','マイチーム','내 팀'],
    ['示例队伍','範例隊伍','Sample team','サンプルチーム','예시 팀'],
    ['上场伙伴','上場夥伴','Active helpers','参加メンバー','참여 도우미'],
    ['预计能量','預計能量','Projected Strength','予想エナジー','예상 에너지'],
    ['树果','樹果','Berries','きのみ','나무열매'],['食材','食材','Ingredients','食材','식재료'],
    ['料理','料理','Meals','料理','요리'],['技能','技能','Skills','スキル','스킬'],
    ['全能','全能','All-rounder','オール','올라운드'],
    ['成员贡献','成員貢獻','Contributions','メンバー別の内訳','멤버별 기여도'],
    ['树果 / 颗','樹果 / 顆','Berries','きのみ','나무열매'],
    ['食材 / 份','食材 / 份','Ingredients','食材','식재료'],
    ['技能 / 次','技能 / 次','Triggers','発動数','발동 횟수'],
    ['能量贡献','能量貢獻','Strength','エナジー','에너지'],
    ['还没有上场的伙伴','還沒有上場的夥伴','No active helpers','参加メンバーなし','참여 중인 도우미 없음'],
    ['满包','滿包','Full','満杯','가득 참'],['无限','無限','No cap','無制限','무제한'],
    ['食材产出','食材產出','Ingredients','食材の内訳','식재료 생산량'],
    ['含技能获取','含技能獲得','Includes skills','スキル分を含む','스킬 획득분 포함'],
    ['种','種','types','種類','종류'],
    ['该时段无食材产出','該時段無食材產出','No ingredients this period','この時間帯の食材なし','이 시간대에 얻은 식재료 없음'],
    ['当前时段  ·  帮忙 3 小时  ·  不发动技能，忽略背包上限','目前時段  ·  幫忙 3 小時  ·  不發動技能，忽略持有上限','Current shift  ·  3 hours of help  ·  No skill triggers or inventory limit','現在の編成  ·  3時間分のおてつだい  ·  スキル発動なし、所持数無制限','현재 시간대  ·  3시간의 도움  ·  스킬 미발동, 소지 한도 무시'],
    ['按排程日均料理，依原料贡献分摊','依排程每日平均料理，按食材貢獻分配','Daily average meals, split by ingredient contribution','予定料理の日平均を食材の貢献度で配分','일평균 예정 요리를 식재료 기여도에 따라 배분'],
    ['按料理排程计算，依原料贡献分摊','依料理排程計算，按食材貢獻分配','Scheduled meals, split by ingredient contribution','予定料理を食材の貢献度で配分','예정 요리를 식재료 기여도에 따라 배분'],
    ['按食材原料计算能量','按食材原料計算能量','Based on raw ingredient Strength','食材の基礎エナジーで計算','식재료의 기본 에너지로 계산'],
    ['个上场时段','個上場時段','shifts','つの時間帯','개 시간대'],
    ['未分摊','未分配','Unassigned','未配分','미배분'],
    ['分析','分析','Report','分析','분석'],
    ['不发动技能','不發動技能','No skill triggers','スキル発動なし','스킬 미발동'],
    ['分享队伍分析','分享隊伍分析','Share team','チームを共有','팀 공유'],
    ['分享个体评价','分享個體評價','Share rating','評価を共有','평가 공유'],
    ['正在绘制队伍图…','正在繪製隊伍圖…','Drawing team report…','チーム画像を作成中…','팀 이미지 만드는 중…'],
    ['正在绘制评价图…','正在繪製評價圖…','Drawing rating…','評価画像を作成中…','평가 이미지 만드는 중…'],
    ['手机可长按图片保存','手機可長按圖片儲存','Touch and hold the image to save','スマホでは画像を長押しして保存','이미지를 길게 눌러 저장하세요'],
    ['头像未能加载','頭像載入失敗','Could not load the portrait','アイコンを読み込めません','초상화를 불러오지 못했습니다'],
    ['食材图标未能加载','食材圖示載入失敗','Could not load an ingredient icon','食材アイコンを読み込めません','식재료 아이콘을 불러오지 못했습니다'],
    ['图片生成失败','圖片產生失敗','Could not create the image','画像を作成できません','이미지를 만들지 못했습니다'],
    ['请检查网络后重试，当前设置已保留。','請檢查網路後再試，已保留目前設定。','Check your connection and try again. Your settings have been kept.','設定はそのままです。通信環境を確認して再試行してください。','설정은 유지됩니다. 연결을 확인한 후 다시 시도하세요.'],
    ['当前设置已保留，请重试。','已保留目前設定，請再試。','Your settings have been kept. Please retry.','設定はそのままです。再試行してください。','설정은 유지됩니다. 다시 시도하세요.'],
    ['此设备无法直接分享，请先下载图片。','此裝置無法直接分享，請先下載圖片。','Sharing unavailable. Download the image first.','直接共有できないため画像を保存してください。','바로 공유할 수 없습니다. 먼저 이미지를 저장하세요.'],
    ['不显示','不顯示','Hide','非表示','숨김'],
    ['分享图的岛屿条件','分享圖的島嶼條件','Area settings for this image','シェア画像のフィールド条件','공유 이미지의 필드 조건'],
    ['喜好岛 · +95%','喜好島 · +95%','Favorite · +95%','好み一致 · +95%','선호 필드 · +95%'],
    ['沿用评级页','沿用評級頁','As rated','評価と同じ','평가와 동일'],
    ['本系喜好岛','本系喜好島','Matching area','好み一致のフィールド','선호 필드'],
    ['自定岛屿','自訂島嶼','Custom area','カスタムフィールド','사용자 설정 필드'],
    ['喜好树果','喜好樹果','Favorite berry','好みのきのみ','선호 나무열매'],
    ['非喜好树果','非喜好樹果','Non-favorite berry','好み以外のきのみ','비선호 나무열매'],
    ['新年 · 技能 ×1.25 / Lv.+1','新年 · 技能 ×1.25 / Lv.+1','New Year · Skill ×1.25 / Lv.+1','新年 · スキル ×1.25 / Lv.+1','새해 · 스킬 ×1.25 / Lv.+1'],
    ['新年 · 料理 ×1.25','新年 · 料理 ×1.25','New Year · Dishes ×1.25','新年 · 料理 ×1.25','새해 · 요리 ×1.25'],
    ['好露营','好露營','Good Camp','いいキャンプ','좋은 캠프'],
    ['满包预览','滿包預覽','Full bag','満杯で試算','가득 참'],
    ['仅在分享图中预览全天满包','僅在分享圖中預覽全天滿包','Preview full inventory all day on this card only','この画像だけ常時満杯で試算','이 이미지에서만 종일 가득 찬 상태로 계산'],
    ['关闭分享图','關閉分享圖','Close preview','プレビューを閉じる','미리보기 닫기'],
    ['首栏数据','首欄資料','Main','メイン','주요 수치'],
    ['分享图第一项排名','分享圖第一項排名','First rank on card','1つ目の順位','첫 번째 순위'],
    ['分享图第二项排名','分享圖第二項排名','Second rank on card','2つ目の順位','두 번째 순위'],
    ['卡片主题','卡片主題','Card theme','カードのテーマ','카드 테마'],
    ['星月夜','星月夜','Starlight','星月夜','별밤'],['晨曦','晨曦','Dawn','夜明け','새벽'],
    ['重新生成','重新產生','Retry','再作成','다시 만들기'],
    ['下载超清 PNG','下載超清 PNG','Download HD PNG','高画質PNGを保存','고화질 PNG 저장'],
    ['分享','分享','Share','共有','공유']
  ]);
  add([
    ['龙系','龍系','Dragon','ドラゴン','드래곤'],['钢系','鋼系','Steel','はがね','강철'],
    ['毒系','毒系','Poison','どく','독'],['冰系','冰系','Ice','こおり','얼음'],
    ['水系','水系','Water','みず','물'],['恶系','惡系','Dark','あく','악'],
    ['草系','草系','Grass','くさ','풀'],['岩石系','岩石系','Rock','いわ','바위'],
    ['地面系','地面系','Ground','じめん','땅'],['一般系','一般系','Normal','ノーマル','노말'],
    ['格斗系','格鬥系','Fighting','かくとう','격투'],['火系','火系','Fire','ほのお','불꽃'],
    ['幽灵系','幽靈系','Ghost','ゴースト','고스트'],['超能力系','超能力系','Psychic','エスパー','에스퍼'],
    ['妖精系','妖精系','Fairy','フェアリー','페어리'],['电系','電系','Electric','でんき','전기'],
    ['飞行系','飛行系','Flying','ひこう','비행'],['虫系','蟲系','Bug','むし','벌레'],
    ['怕寂寞','怕寂寞','Lonely','さみしがり','외로움'],['固执','固執','Adamant','いじっぱり','고집'],
    ['顽皮','頑皮','Naughty','やんちゃ','개구쟁이'],['勇敢','勇敢','Brave','ゆうかん','용감'],
    ['大胆','大膽','Bold','ずぶとい','대담'],['淘气','淘氣','Impish','わんぱく','장난꾸러기'],
    ['乐天','樂天','Lax','のうてんき','촐랑'],['悠闲','悠閒','Relaxed','のんき','무사태평'],
    ['内敛','內斂','Modest','ひかえめ','조심'],['慢吞吞','慢吞吞','Mild','おっとり','의젓'],
    ['马虎','馬虎','Rash','うっかりや','덜렁'],['冷静','冷靜','Quiet','れいせい','냉정'],
    ['温和','溫和','Calm','おだやか','차분'],['温顺','溫順','Gentle','おとなしい','얌전'],
    ['慎重','慎重','Careful','しんちょう','신중'],['自大','自大','Sassy','なまいき','건방'],
    ['胆小','膽小','Timid','おくびょう','겁쟁이'],['急躁','急躁','Hasty','せっかち','성급'],
    ['爽朗','爽朗','Jolly','ようき','명랑'],['天真','天真','Naive','むじゃき','천진난만'],
    ['勤奋','勤奮','Hardy','がんばりや','노력'],['坦率','坦率','Docile','すなお','온순'],
    ['害羞','害羞','Bashful','てれや','수줍음'],['浮躁','浮躁','Quirky','きまぐれ','변덕'],
    ['认真','認真','Serious','まじめ','성실']
  ]);
  add([
    ['能量填充S(X)', '能量填充S(X)', 'Charge Strength S (X)', 'エナジーチャージS(X)', '에너지 차지S(X)'],
    ['能量填充S(X~Y)', '能量填充S(X~Y)', 'Charge Strength S (X~Y)', 'エナジーチャージS(X~Y)', '에너지 차지S(X~Y)'],
    ['能量填充M', '能量填充M', 'Charge Strength M', 'エナジーチャージM', '에너지 차지M'],
    ['梦之碎片获取S(X)', '夢之碎片獲取S(X)', 'Dream Shard Magnet S (X)', 'ゆめのかけらゲットS(X)', '꿈의조각 획득S(X)'],
    ['梦之碎片获取S(X~Y)', '夢之碎片獲取S(X~Y)', 'Dream Shard Magnet S (X~Y)', 'ゆめのかけらゲットS(X~Y)', '꿈의조각 획득S(X~Y)'],
    ['梦魇（能量填充M）', '夢魘（能量填充M）', 'Bad Dreams (Charge Strength M)', 'ナイトメア（エナジーチャージM）', '나이트메어(에너지 차지M)'],
    ['波导弹（梦之碎片获取S）', '波導彈（夢之碎片獲取S）', 'Aura Sphere (Dream Shard Magnet S)', 'はどうだん（ゆめのかけらゲットS）', '파동탄(꿈의조각 획득S)'],
    ['精神击破（树果领域）', '精神擊破（樹果領域）', 'Psystrike (Berry Zone)', 'サイコブレイク（きのみゾーン）', '사이코브레이크(나무열매존)'],
    ['蓄力（能量填充S）', '蓄力（能量填充S）', 'Stockpile (Charge Strength S)', 'たくわえる（エナジーチャージS）', '비축하기(에너지 차지S)'],
    ['活力填充S', '活力填充S', 'Charge Energy S', 'げんきチャージS', '기력 차지S'],
    ['活力疗愈S', '活力療癒S', 'Energizing Cheer S', 'げんきエールS', '기력 응원S'],
    ['活力全体疗愈S', '活力全體療癒S', 'Energy for Everyone S', 'げんきオールS', '기력 올S'],
    ['树果汁（活力全体疗愈S）', '樹果汁（活力全體療癒S）', 'Berry Juice (Energy for Everyone S)', 'きのみジュース（げんきオールS）', '나무열매주스(기력 올S)'],
    ['月光（活力填充S）', '月光（活力填充S）', 'Moonlight (Charge Energy S)', 'つきのひかり（げんきチャージS）', '달빛(기력 차지S)'],
    ['治愈波动（活力疗愈S）', '治癒波動（活力療癒S）', 'Heal Pulse (Energizing Cheer S)', 'いやしのはどう（げんきエールS）', '치유파동(기력 응원S)'],
    ['蹭蹭脸颊（活力疗愈S）', '蹭蹭臉頰（活力療癒S）', 'Nuzzle (Energizing Cheer S)', 'ほっぺすりすり（げんきエールS）', '볼부비부비(기력 응원S)'],
    ['帮手照应S', '幫手照應S', 'Skillful Help S', 'おてつだいカバーS', '도우미 커버S'],
    ['帮手支援S', '幫手支援S', 'Extra Helpful S', 'おてつだいサポートS', '도우미 서포트S'],
    ['帮手加速（属性）', '幫手加速（屬性）', 'Helper Boost (Type)', 'おてつだいブースト（タイプ）', '도우미 부스트(타입)'],
    ['树果遽增', '樹果遽增', 'Berry Burst', 'きのみバースト', '나무열매 버스트'],
    ['画皮（树果遽增）', '畫皮（樹果遽增）', 'Disguise (Berry Burst)', 'ばけのかわ（きのみバースト）', '탈(나무열매 버스트)'],
    ['新月祈祷（活力全体疗愈S）', '新月祈禱（活力全體療癒S）', 'Lunar Blessing (Energy for Everyone S)', 'みかづきのいのり（げんきオールS）', '초승달의기도(기력 올S)'],
    ['流星群（树果遽增）', '流星群（樹果遽增）', 'Draco Meteor (Berry Burst)', 'りゅうせいぐん（きのみバースト）', '용성군(나무열매 버스트)'],
    ['食材获取S', '食材獲取S', 'Ingredient Magnet S', '食材ゲットS', '식재료 획득S'],
    ['礼物（食材获取S）', '禮物（食材獲取S）', 'Present (Ingredient Magnet S)', 'プレゼント（食材ゲットS）', '프레젠트(식재료 획득S)'],
    ['料理强化S', '料理強化S', 'Cooking Power-Up S', '料理パワーアップS', '요리 파워 업S'],
    ['料理成功S', '料理成功S', 'Tasty Chance S', '料理チャンスS', '요리 찬스S'],
    ['健美（料理辅助S）', '健美（料理輔助S）', 'Bulk Up (Cooking Assist S)', 'ビルドアップ（料理アシストS）', '벌크업(요리 어시스트S)'],
    ['魔法火焰（料理跃进S）', '魔法火焰（料理躍進S）', 'Mystical Fire (Cooking Advance S)', 'マジカルフレイム（料理アドバンスS）', '매지컬플레임(요리 어드밴스S)'],
    ['食材精选S', '食材精選S', 'Ingredient Draw S', '食材セレクトS', '식재료 셀렉트S'],
    ['正电（食材获取S）', '正電（食材獲取S）', 'Plus (Ingredient Magnet S)', 'プラス（食材ゲットS）', '플러스(식재료 획득S)'],
    ['负电（料理强化S）', '負電（料理強化S）', 'Minus (Cooking Power-Up S)', 'マイナス（料理パワーアップS）', '마이너스(요리 파워 업S)'],
    ['超幸运（食材精选S）', '超幸運（食材精選S）', 'Super Luck (Ingredient Draw S)', 'きょううん（食材セレクトS）', '대운(식재료 셀렉트S)'],
    ['怪力钳（食材精选S）', '怪力鉗（食材精選S）', 'Hyper Cutter (Ingredient Draw S)', 'かいりきバサミ（食材セレクトS）', '괴력집게(식재료 셀렉트S)'],
    ['模仿（技能复制）', '模仿（技能複製）', 'Mimic (Skill Copy)', 'ものまね（スキルコピー）', '흉내내기(스킬 복사)'],
    ['变身（技能复制）', '變身（技能複製）', 'Transform (Skill Copy)', 'へんしん（スキルコピー）', '변신(스킬 복사)'],
    ['挥指', '揮指', 'Metronome', 'ゆびをふる', '손가락흔들기'],
    ['十项全能', '十項全能', 'Versatile', 'オールマイティー', '올마이티'],
  ]);
  // Soft wraps keep S/M/L with their modifier; they are never shown in UI text.
  const skills=[
    ['未选择','未選擇','Not set','未選択','미선택'],
    ['树果数量S','樹果數量S','Berry|Finding S','きのみの数S','나무열매|수S'],
    ['帮手奖励','幫手獎勵','Helping|Bonus','おてつだい|ボーナス','도우미|보너스'],
    ['帮忙速度M','幫忙速度M','Helping|Speed M','おてつだい|スピードM','도우미|스피드M'],
    ['食材概率提升M','食材機率|提升M','Ingredient|Finder M','食材確率|アップM','식재료 확률|업M'],
    ['持有上限提升L','持有上限|提升L','Inventory|Up L','最大所持数|アップL','최대 소지 수|업L'],
    ['技能概率提升M','技能機率|提升M','Skill|Trigger M','スキル確率|アップM','스킬 확률|업M'],
    ['技能等级提升M','技能等級|提升M','Skill Level|Up M','スキルレベル|アップM','스킬 레벨|업M'],
    ['研究经验值奖励','研究EXP|獎勵','Research|EXP Bonus','リサーチEXP|ボーナス','리서치 EXP|보너스'],
    ['睡眠经验值奖励','睡眠EXP|獎勵','Sleep|EXP Bonus','睡眠EXP|ボーナス','수면 EXP|보너스'],
    ['活力回复奖励','活力回復|獎勵','Energy Rec.|Bonus','げんき回復|ボーナス','기력 회복|보너스'],
    ['梦之碎片奖励','夢之碎片|獎勵','Dream Shard|Bonus','ゆめのかけら|ボーナス','꿈의조각|보너스']
  ];
  const wraps=new Map();
  for(const [source,...values] of skills){
    const suffix=source.endsWith('L')?['S','M','L']:source.endsWith('M')?['S','M']:[''];
    for(const size of suffix){
      const replace=s=>size?s.slice(0,-1)+size:s;
      const key=replace(source);
      const value=column?replace(values[column-1]):key;
      wraps.set(key,value.includes('|')?value.split('|'):column===0&&key.length>5?[key.slice(0,4),key.slice(4)]:[value]);
      captions.set(key,value.replace('|',lang==='en'||lang==='ko'?' ':''));
    }
  }
  for(const grade of ['不合格','和解','毕业','大毕业','超级毕业','邪修']){
    const sep=lang==='en'||lang==='ko'?' ':'';
    captions.set('金帮'+grade,captions.get('金帮')+sep+captions.get(grade));
  }
  const t=source=>captions.get(source)??source;
  function name(p){
    if(!column)return p.name;
    if(column===1)return p.traditional||site?.t?.(p.name)||p.name;
    if(column===2)return p.english||site?.t?.(p.name)||p.name;
    const local=site?.t?.(p.name);
    return local&&local!==p.name?local:p.english||p.name;
  }
  function teamName(team){
    const source=team.name;
    if(!column)return source;
    // Only translate templates we can recognize. A custom team name and the
    // nickname inside a generated team name belong to the player.
    const s=source.replace(/(?: 副本)+$/,'');
    const copies=(source.length-s.length)/3;
    const suffix=['',' 副本',' · Copy','・コピー',' 사본'][column].repeat(copies);
    if(s==='示例队伍'||s==='我的队伍')return t(s)+suffix;
    if(/^队伍 \d+$/.test(s))return s.replace('队伍',t('队伍'))+suffix;
    if(s.endsWith(' 的队伍')){
      const owner=team.members?.find(h=>s===h.name+' 的队伍');
      if(owner){
        const p=window.AtlasDex?.find(p=>p.id===owner.id&&p.name===owner.name);
        return (p?name(p):owner.name)+['',' 的隊伍','’s team','のチーム',' 팀'][column]+suffix;
      }
    }
    return source;
  }
  function summary(r){
    if(!column||!r.skillName)return r.skillSummary;
    const skill=t(r.skillName);
    if(r.skillSummary.startsWith('十项全能 Lv.'))return t('十项全能')+' Lv.'+r.skillLevel+' · '+skill+' Lv.'+r.effectLevel;
    return skill+' · Lv.'+r.skillLevel;
  }
  function dialog(root){
    root.setAttribute('data-no-translate','');
    const node=id=>root.querySelector('#ga-'+id);
    const labels={match:'喜好岛 · +95%',editor:'沿用评级页',bag:'满包预览','primary-label':'首栏数据','primary-total':'总能量','primary-skills':'技能发动次数',
      retry:'重新生成',save:'下载超清 PNG',send:'分享'};
    for(const [id,label] of Object.entries(labels)){
      const button=node(id);
      if(!button)continue;
      if(button.querySelector('svg'))button.lastChild.textContent=t(label);
      else button.textContent=t(label);
    }
    ['星月夜','晨曦'].forEach((label,i)=>node('styles').children[i].textContent=t(label));
    const names={field:'分享图的岛屿条件',bag:'仅在分享图中预览全天满包',close:'关闭分享图','rank-1':'分享图第一项排名','rank-2':'分享图第二项排名',styles:'卡片主题'};
    for(const [id,label] of Object.entries(names))node(id).setAttribute('aria-label',t(label));
  }
  return {lang,font,t,name,teamName,summary,dialog,lines:s=>wraps.get(s)||[t(s)]};
  }
  let current=create();
  function local(){
    if(window.AtlasLocale?.lang&&current.lang!==window.AtlasLocale.lang)current=create();
    return current;
  }
  window.AtlasShareLocale={
    get lang(){return local().lang},
    get font(){return local().font},
    t:s=>local().t(s),name:p=>local().name(p),teamName:t=>local().teamName(t),
    summary:r=>local().summary(r),dialog:root=>local().dialog(root),lines:s=>local().lines(s)
  };
})();
