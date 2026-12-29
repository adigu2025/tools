/* 列印表單共用：健康狀態評估問卷（原減重門診評估問卷，減重與健檢通用）、健康紀錄表的題目資料、版面與樣式。
   工作台（列印表單）與減重系統（weight/）都載入這個檔案，改一處兩邊同步。
   工作台印的是空白表；減重系統把目前畫面的資料傳進來，印出已帶入資料的版本。 */

// ── 題目資料：減重系統的評估畫面也用同一份 ──
const STOPBANG_ITEMS = [
  {id:'sb1', label:'大聲打鼾（比說話聲音大，或隔壁房間可聽見）'},
  {id:'sb2', label:'白天經常感到疲倦、嗜睡或無力'},
  {id:'sb3', label:'他人觀察到您睡眠中呼吸暫停'},
  {id:'sb4', label:'高血壓病史或正在治療中'},
];

const PHQ9_ITEMS = [
  '做事提不起勁或無趣',
  '感到心情低落、沮喪或絕望',
  '入睡困難、睡不安穩或睡眠過多',
  '感覺疲倦或沒有活力',
  '食慾不振或吃太多',
  '覺得自己很糟，或覺得自己很失敗，或讓自己或家人失望',
  '對事物專注有困難，例如閱讀報紙或看電視時',
  '動作或說話速度緩慢到別人已注意到，或正好相反，煩躁、坐立不安、動來動去更甚於平常',
  '有不如死掉，或用某種方式傷害自己的念頭',
];
const PHQ9_OPTS = ['完全沒有','好幾天','超過一半天數','幾乎每天'];

const COMORBID_TAGS = [
  '第2型糖尿病前期或糖尿病','高血壓','血脂異常','脂肪肝／代謝性脂肪肝炎',
  '阻塞性睡眠呼吸中止症','退化性關節炎','多囊卵巢症候群（PCOS）',
];

const FAMILY_HISTORY_TAGS = [
  '肥胖家族史','糖尿病家族史','高血壓家族史','血脂異常家族史',
  '心血管疾病家族史（心肌梗塞／中風）','脂肪肝家族史','痛風／高尿酸家族史',
  '甲狀腺疾病家族史','多囊性卵巢症候群家族史（PCOS）','家族性遺傳肥胖症候群',
];

// ── 活動習慣：三大類，每類擇一 ──
const ACTIVITY_CATEGORIES = [
  {
    key: 'exercise',
    label: '一、運動習慣（肌肉與心肺刺激、身體活動度）',
    intro: '評估除日常走路外，是否有刻意給予身體足夠的運動刺激與肌肉阻力訓練。',
    options: [
      '高強度規律訓練：每週 4 次以上，含重訓或 HIIT',
      '有氧與重訓兼顧：每週 2 至 3 次，達微喘流汗程度',
      '假日運動員／低頻率：每週僅 1 次或集中於週末',
      '靜態生活／以車代步：無運動習慣，能坐不站',
      '久坐臥床／關節受限：近乎全天靜態，體力差',
    ]
  },
  {
    key: 'work',
    label: '二、工作型態（非運動消耗 NEAT、職場壓力）',
    intro: '工作型態決定日常「非運動性熱量消耗」的基底，是評估久坐風險的核心。',
    options: [
      '高體力勞動：持續走動、搬重物、長時間站立',
      '動靜皆宜／頻繁走動：常起身走動、開會巡視',
      '混合型辦公：坐辦公室但會定時起身活動',
      '長時間定著久坐：連續久坐 8 小時以上不挪動',
      '職業駕駛／高壓禁錮：長時間受限座位、高壓力',
    ]
  },
  {
    key: 'sleep',
    label: '三、睡眠作息（修復能力、皮質醇與飢餓素節律）',
    intro: '睡眠時間與品質直接影響瘦素與飢餓素分泌，是許多減重卡關者的隱形因素。',
    options: [
      '黃金睡眠：11 點前入睡，睡足 7 至 8 小時',
      '規律穩定：12 點前入睡，睡 6 至 7 小時',
      '晚睡少眠：常超過 1 點才睡，不足 6 小時',
      '睡眠障礙／夜醒頻繁：難入睡、易夜醒、打呼',
      '輪班／日夜顛倒：長期輪大夜班或日夜顛倒',
    ]
  },
];

// ── 飲食習慣：四大類，每類擇一 ──
const DIET_CATEGORIES = [
  {
    key: 'pattern',
    label: '一、飲食型態與偏好（熱量密度與烹調）',
    options: [
      '極致原型：原型食物為主，蒸煮清淡、多粗糧',
      '均衡自主：原型食物為主，一般家常調味',
      '外食常態：三餐依賴外食，精緻澱粉較多',
      '重口味偏好：重鹹辛辣，常吃加工食品',
      '高熱量密度：偏好油炸、甜點、速食',
    ]
  },
  {
    key: 'behavior',
    label: '二、進食行為與頻率（進食模式與情緒關係）',
    options: [
      '正念慢食：細嚼慢嚥、7 分飽、不吃零食',
      '隨性規律：進食速度正常，吃飽就停',
      '社交／環境誘導：易受周遭環境影響多吃',
      '狼吞虎嚥：進食極快，邊看螢幕邊吃零食',
      '情緒衝動：依賴手搖飲，常情緒性進食',
    ]
  },
  {
    key: 'timing',
    label: '三、時間與餐次結構（進食時間軸與節律）',
    options: [
      '嚴格斷食／定時：規律執行間歇性斷食',
      '規律三餐：固定 2 至 3 餐，無宵夜習慣',
      '作息晃動：三餐時間不固定但餐數穩定',
      '頻繁刺激：正餐外常吃點心、含糖飲料',
      '夜貓宵夜：睡前吃宵夜，熱量集中深夜',
    ]
  },
  {
    key: 'hydration',
    label: '四、飲水與微量元素（代謝基礎原料）',
    options: [
      '水分豐沛：純水 2000 cc 以上，蔬果蛋白足量',
      '基礎及格：純水 1500 至 2000 cc，蔬菜略不足',
      '代替性飲水：多以茶、咖啡、湯代替純水',
      '蛋白質缺乏：偏好單一澱粉餐，少吃蛋豆肉',
      '嚴重脫水：幾乎不喝水，飲食缺乏蔬菜',
    ]
  },
];

const TX_OPTIONS = [
  {key:'lifestyle', title:'生活型態介入為主', sub:'暫不用藥', edu:''},
  {key:'rybelsus',  title:'Rybelsus 瑞倍適',  sub:'口服',     edu:'rybelsus'},
  {key:'wegovy',    title:'Wegovy 週纖達',    sub:'注射',     edu:'wegovy'},
  {key:'mounjaro',  title:'Mounjaro 猛健樂',  sub:'注射',     edu:'mounjaro'},
];

// ── 檢驗判讀標準：報告的判讀與健康紀錄表的單位、參考值共用；有性別差異的照優品報告的參考值（同 lab/lab.js 的 CK_MANUAL_REF） ──
// 「異常」的切點要和健檢報告（lab/lab.js 的 ckJudge、ckBarDef）相同，改一邊要改另一邊，tests/lab.test.js 會逐項比對
const LAB_EPS = 1e-9;
function LAB_META(male){
  const lim = (a, b)=> (male ? a : b);
  return [
    {grp:'血糖與胰島素阻抗'},
    {k:'ac',    zh:'空腹血糖',       en:'Glucose AC',  u:'mg/dL', ref:'70–99',  scale:[60, 160], cuts:[[100, 0], [126, 1], [Infinity, 2]]},
    {k:'hba1c', zh:'糖化血色素',     en:'HbA1c',       u:'%',     ref:'< 5.7',  scale:[4, 9],    cuts:[[5.7, 0], [6.5, 1], [Infinity, 2]]},
    {k:'homa',  zh:'胰島素阻抗指數', en:'HOMA-IR',     u:'',      ref:'無統一切點'},
    {grp:'血脂'},
    {k:'tcho',  zh:'總膽固醇',       en:'T-CHO',       u:'mg/dL', ref:'< 200',  scale:[120, 300], cuts:[[200, 0], [240, 1], [Infinity, 2]]},
    {k:'tg',    zh:'三酸甘油酯',     en:'TG',          u:'mg/dL', ref:'< 150',  scale:[40, 400],  cuts:[[150, 0], [200, 1], [Infinity, 2]]},
    {k:'hdl',   zh:'高密度膽固醇',   en:'HDL-C',       u:'mg/dL', ref:'≥ ' + lim(40, 50), scale:[20, 90], cuts:[[lim(40, 50), 1], [Infinity, 0]]},
    {k:'ldl',   zh:'低密度膽固醇',   en:'LDL-C',       u:'mg/dL', ref:'< 130',  scale:[50, 220],  cuts:[[130, 0], [160, 1], [Infinity, 2]]},
    {grp:'肝功能'},
    {k:'alt',   zh:'丙胺酸轉胺酶',   en:'ALT（GPT）',  u:'U/L',   ref:'≤ ' + lim(50, 35), scale:[0, 160], cuts:[[lim(50, 35) + LAB_EPS, 0], [lim(150, 105) + LAB_EPS, 1], [Infinity, 2]]},
    {k:'ast',   zh:'天門冬胺酸轉胺酶', en:'AST（GOT）', u:'U/L',   ref:'≤ ' + lim(50, 35), scale:[0, 160], cuts:[[lim(50, 35) + LAB_EPS, 0], [lim(150, 105) + LAB_EPS, 1], [Infinity, 2]]},
    {grp:'腎功能與尿酸'},
    {k:'cr',    zh:'肌酸酐',         en:'Creatinine',  u:'mg/dL', ref:'≤ ' + lim('1.20', '0.90'), scale:[.3, 2.5], cuts:[[lim(1.2, 0.9) + LAB_EPS, 0], [Infinity, 1]]},
    {k:'egfr',  zh:'腎絲球過濾率',   en:'eGFR（mL/min/1.73m²）', u:'', ref:'≥ 90', scale:[0, 130], cuts:[[60, 2], [90, 1], [Infinity, 0]]},
    {k:'ua',    zh:'尿酸',           en:'Uric Acid',   u:'mg/dL', ref:'≤ ' + lim('7.0', '5.7'), scale:[2, 11], cuts:[[lim(7, 5.7) + LAB_EPS, 0], [9, 1], [Infinity, 2]]},
    {grp:'甲狀腺'},
    {k:'tsh',   zh:'甲狀腺刺激素',   en:'TSH',         u:'μIU/mL', ref:'0.27–4.20', scale:[0, 12], cuts:[[.1, 2], [.27, 1], [4.2 + LAB_EPS, 0], [10 + LAB_EPS, 1], [Infinity, 2]]},
  ];
}

// 健康狀態評估問卷（兩頁 A4，減重門診與健檢通用；2026-11 由「減重門診評估問卷」改名），題目順序對應報告第 04 章「病史與身心評估」。
// 選項文字直接取自系統的資料陣列與表單標籤，紙本與螢幕上的選項一致，日後改一處即可同步。
// 病人填寫的題目都有對應的系統欄位；身體測量、量表計分與本次治療留給醫療人員填寫。
const QS_BOX = '<svg viewBox="0 0 16 16" fill="none" stroke="#152831" stroke-width="1.3"><rect x="1.5" y="1.5" width="13" height="13" rx="2"/></svg>';
// 病人勾選後由醫師判斷是否影響用藥選擇（腸泌素類藥物的禁忌與注意事項）
const QS_MED_SAFETY = [
  '胰臟炎病史',
  '膽結石或膽囊疾病',
  '本人或家族有甲狀腺髓質癌（含 MEN 2 症候群）',
  '胃排空異常或嚴重腸胃蠕動問題',
  '曾有暴食、催吐或其他飲食障礙',
];
// 與減重系統評估畫面「藥物性因素」勾選項（weight/index.html 的 med-*）相同，改一邊要同步改另一邊
const QS_MED_LABELS = ['類固醇','抗精神病藥／抗憂鬱藥','胰島素','乙型阻斷劑（降血壓藥）','抗癲癇藥物','荷爾蒙避孕藥','抗組織胺藥物','化療藥物'];
const QS_PREG = ['無相關計畫','計畫懷孕中','懷孕中','哺乳中'];
// 心血管風險評估（PREVENT、TwCCCC）要用的病史與用藥：對應製作報告的「心血管風險評估資料」
const QS_CV_DX = ['心肌梗塞或冠心病','中風','心衰竭'];
const QS_CV_MED = ['降血壓藥','降血脂藥','糖尿病藥物'];
const QS_SMOKE = ['從未吸菸','已戒菸','目前吸菸'];
const QS_PAGES = 2;
const QS_SUPPORT = ['家人','伴侶','朋友','同事','病友或社群','目前沒有'];

function qsOpt(text, splitKey){
  let body;
  if(splitKey){
    const i = text.indexOf('：');
    body = i >= 0
      ? '<span class="k">' + formEsc(text.slice(0, i)) + '</span>：' + formEsc(text.slice(i + 1))
      : formEsc(text);
  } else {
    body = formEsc(text);
  }
  return '<div class="qs-opt">' + QS_BOX + '<span>' + body + '</span></div>';
}
function qsOther(label, w){
  return '<div class="qs-opt">' + QS_BOX + '<span>' + formEsc(label || '其他') + ' <span class="qs-blank" style="min-width:' + (w || 110) + 'px"></span></span></div>';
}
// 分類標題去掉「一、」編號與括號說明，紙本只留病人看得懂的部分
function qsCatName(label){
  return label.replace(/^[一二三四五六七八九十]+、/, '').replace(/（.*?）$/, '');
}
function qsCatBlock(cat){
  return '<div class="qs-catbox"><div class="qs-cat">' + formEsc(qsCatName(cat.label)) + '</div>' +
    cat.options.map(o=> qsOpt(o, true)).join('') + '</div>';
}
function qsHeader(pageNo){
  return '<div class="rp-header"><span class="clinic">木子澄安診所 Muzi Cheng\'an Clinic</span>' +
    '<span class="pagenum">第 ' + pageNo + ' 頁／共 2 頁</span></div>';
}
function qsFoot(note){
  return '<div class="qs-foot"><span>木子澄安診所 Muzi Cheng\'an Clinic</span><span>' + (note || '本問卷僅供臨床評估參考，內容依個人資料保護規定保管') + '</span></div>';
}
function qsStaffLine(label, unit, w){
  return '<span class="qs-sf"><span class="l">' + label + '</span><span class="ln" style="min-width:' + (w || 46) + 'px"></span>' + (unit ? '<span class="u">' + unit + '</span>' : '') + '</span>';
}

/* 健康狀態評估問卷（兩頁 A4，2026-11 改版；減重與健檢通用，減重專屬的題目標註「如無減重打算請跳過」）
   題目順序跟「製作報告」的輸入順序一致：基本資料與身體測量 → 目標體重 → 疾病、用藥、吸菸（次發性肥胖、藥物性因素、心血管風險）
   → 飲食習慣 → 活動習慣 → STOP-BANG → PHQ-9 → 家族史、生育計畫、動機 → 預算。
   醫療人員填寫的欄位全部集中在第 1 頁上方的虛線框；用藥禁忌相關病史併入「曾被醫師診斷的疾病」。
   版面：白底、只用一個點綴色，不放灰色說明小字。 */
function q2Opt(text, splitKey, cls){
  let body = formEsc(text);
  if(splitKey){
    const i = text.indexOf('：');
    if(i >= 0) body = '<b>' + formEsc(text.slice(0, i)) + '</b>：' + formEsc(text.slice(i + 1));
  }
  return '<div class="q2-o' + (cls ? ' ' + cls : '') + '">' + QS_BOX + '<span>' + body + '</span></div>';
}
function q2Other(label, w){
  return '<div class="q2-o">' + QS_BOX + '<span>' + formEsc(label || '其他') + ' <span class="q2-fill" style="min-width:' + (w || 120) + 'px"></span></span></div>';
}
function q2Q(n, text, tag){
  return '<div class="q2-q"><span class="n">' + n + '</span>' + formEsc(text) + (tag ? '<span class="tag">（' + tag + '）</span>' : '') + '</div>';
}
function q2Sec(no, text, tag){
  return '<div class="q2-sec"><span class="no">' + no + '</span>' + formEsc(text) + (tag ? '<span class="tag">（' + tag + '）</span>' : '') + '</div>';
}
function q2Head(pageNo){
  return '<div class="q2-head"><span>木子澄安診所</span><span>第 ' + pageNo + ' 頁／共 ' + QS_PAGES + ' 頁</span></div>';
}
function q2Foot(){
  return '<div class="q2-foot">本問卷僅供臨床評估參考，內容依個人資料保護規定保管</div>';
}
function q2Staff(label, unit, w){
  return '<span class="sf">' + label + '<span class="q2-fill" style="min-width:' + (w || 50) + 'px"></span>' + (unit || '') + '</span>';
}
function q2Cat(cat){
  return '<div class="q2-catbox"><div class="q2-cat">' + formEsc(qsCatName(cat.label)) + '</div>' + cat.options.map(o=> q2Opt(o, true)).join('') + '</div>';
}

// d.name、d.chart：已知的病人姓名與病歷號，空白表不傳
function formScalesHtml(d){
  const name = (d && d.name) || '', chart = (d && d.chart) || '';

  const page1 = `
  <div class="report-page q2">
    ${q2Head(1)}
    <div class="q2-title">健康狀態評估問卷</div>
    <div class="q2-basic">
      <span>姓名<span class="q2-fill" style="min-width:104px">${formEsc(name)}</span></span>
      <span>病歷號<span class="q2-fill" style="min-width:76px">${formEsc(chart)}</span></span>
      <span class="sex">性別${q2Opt('男')}${q2Opt('女')}</span>
      <span>生日<span class="q2-fill" style="min-width:42px"></span>年<span class="q2-fill" style="min-width:26px"></span>月<span class="q2-fill" style="min-width:26px"></span>日</span>
    </div>
    <div class="q2-staff top"><b>醫療人員填寫</b>
      ${q2Staff('身高', 'cm', 52)}${q2Staff('體重', 'kg', 52)}${q2Staff('腰圍', 'cm', 52)}${q2Staff('血壓', 'mmHg', 84)}${q2Staff('心跳', '次／分', 44)}<span class="brk"></span>
      ${q2Staff('PHQ-9', '分', 34)}<span class="sf">本次治療${TX_OPTIONS.map(o=> q2Opt(o.key === 'lifestyle' ? '生活型態' : o.title.replace(/^[A-Za-z]+\s*/, ''))).join('')}</span>
      <span class="sf grow">評估人員<span class="q2-fill"></span></span>
    </div>

    ${q2Sec('一', '減重目標', '如無減重打算請跳過')}
    <div class="q2-row">
      <div class="q2-q"><span class="n">1</span>目標體重<span class="q2-fill" style="min-width:56px; margin:0 6px 0 10px"></span><span class="w">公斤</span></div>
      <div class="q2-q"><span class="n">2</span>成年後最高體重<span class="q2-fill" style="min-width:50px; margin:0 6px 0 10px"></span><span class="w">公斤，當時</span><span class="q2-fill" style="min-width:36px; margin:0 6px"></span><span class="w">歲</span></div>
    </div>
    <div class="q2-row">${q2Q(3, '希望多久達到目標？')}${['1 個月','3 個月','6 個月','1 年','沒有特定時間'].map(t=> q2Opt(t)).join('')}</div>
    <div class="q2-row">${q2Q(4, '過去曾嘗試減重？')}${q2Opt('沒有')}${q2Other('有，方式為', 300)}</div>
    <div class="q2-row">${q2Q(5, '這次想減重的原因', '可複選')}
      ${['改善健檢異常數據','改善關節或行動不適','調整體態與外型','為特定活動做準備'].map(t=> q2Opt(t)).join('')}
      ${q2Other('其他', 150)}
    </div>

    ${q2Sec('二', '疾病、用藥與吸菸')}
    ${q2Q(1, '曾被醫師診斷的疾病或狀況', '可複選')}
    <div class="q2-opts flow">
      ${q2Opt('目前沒有')}
      ${COMORBID_TAGS.map(t=> q2Opt(t.replace(/第(\d)型/, '第 $1 型'))).join('')}
      ${q2Opt('甲狀腺功能低下')}
      ${QS_CV_DX.map(t=> q2Opt(t)).join('')}
      ${QS_MED_SAFETY.map(t=> q2Opt(t)).join('')}
      ${q2Other('其他', 90)}
    </div>
    <div class="q2-row">${q2Q(2, '目前正在使用的藥物')}${q2Opt('沒有用藥')}<span class="q2-o grow">有<span class="q2-fill"></span></span></div>
    <div class="q2-row"><div class="q2-q grow"><span class="n">3</span>藥物過敏<span class="q2-fill"></span></div>
      ${q2Q(4, '吸菸')}${QS_SMOKE.map(t=> q2Opt(t)).join('')}</div>

    ${q2Sec('三', '飲食習慣', '每一類選一項最接近的')}
    <div class="q2-cats">${DIET_CATEGORIES.map(q2Cat).join('')}</div>

    ${q2Foot()}
  </div>`;

  const phqRows = PHQ9_ITEMS.map((q, i)=>
    `<tr><td>${i + 1}. ${formEsc(q)}</td>${PHQ9_OPTS.map(()=> '<td>' + QS_BOX + '</td>').join('')}</tr>`).join('');

  const page2 = `
  <div class="report-page q2">
    ${q2Head(2)}
    ${q2Sec('四', '活動習慣', '每一類選一項最接近的')}
    <div class="q2-cats">${ACTIVITY_CATEGORIES.map(q2Cat).join('')}</div>

    ${q2Sec('五', '睡眠', '有的請打勾，可複選')}
    <div class="q2-opts c2">${STOPBANG_ITEMS.map(it=> q2Opt(it.label)).join('')}</div>

    ${q2Sec('六', '近兩週的情緒')}
    <table class="q2-phq">
      <tr><th>過去兩週，下列問題困擾您的頻率</th>${PHQ9_OPTS.map(o=> `<th>${formEsc(o)}</th>`).join('')}</tr>
      ${phqRows}
    </table>

    ${q2Sec('七', '家族史、生育計畫與動機')}
    ${q2Q(1, '父母、兄弟姊妹或子女是否有下列疾病？', '可複選')}
    <div class="q2-opts flow">
      ${q2Opt('都沒有或不清楚')}
      ${FAMILY_HISTORY_TAGS.map(t=> q2Opt(t.replace(/家族史/, ''))).join('')}
      ${q2Other('其他', 90)}
    </div>
    <div class="q2-row">${q2Q(2, '生育計畫', '女性')}${QS_PREG.map(t=> q2Opt(t)).join('')}${q2Other('其他', 60)}</div>
    <div class="q2-row">${q2Q(3, '現在想開始減重的意願有多強？', '請圈選')}
      <div class="q2-scale"><i>還在考慮</i>${Array.from({length: 10}, (_, i)=> `<span>${i + 1}</span>`).join('')}<i>已經準備好</i></div>
    </div>
    ${q2Q(4, '誰可以支持您減重？', '可複選，如無減重打算請跳過')}
    <div class="q2-opts flow">${QS_SUPPORT.map(t=> q2Opt(t)).join('')}${q2Other('其他', 90)}</div>
    ${q2Q(5, '每月可安排的治療費用預算', '如無減重打算請跳過')}
    <div class="q2-opts flow">${['1,000 至 5,000 元','5,000 至 10,000 元','10,000 至 15,000 元','15,000 元以上','尚未考慮，想先了解'].map(t=> q2Opt(t)).join('')}</div>
    ${q2Foot()}
  </div>`;

  return page1 + page2;
}

// 健康紀錄表（兩頁 A4），欄位對應系統的追蹤紀錄（TRACK_COLS）、檢驗判讀標準（LAB_META）與報告的回診時程。
// 減重系統有資料時傳入 d 自動帶入：基本資料、起始與目標體重、超音波結果、已存的追蹤紀錄與回診日期；空白時就是可手寫的空白表。
const QS_CHK = '<svg viewBox="0 0 16 16" fill="none" stroke="#152831" stroke-width="1.3"><rect x="1.5" y="1.5" width="13" height="13" rx="2"/><path d="M4.2 8.3l2.6 2.6 5-5.6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const HR_SIDE_EFFECTS = ['噁心','嘔吐','腹瀉','便祕','腹脹或胃脹','食慾很差','注射部位紅腫','其他'];
const HR_LAB_ROWS = 7, HR_BODY_ROWS = 18;
const HR_FOOT = '本紀錄表由醫療人員協助填寫，請妥善保管並於回診時攜帶';

function hrPick(text, on){ return '<div class="qs-opt">' + (on ? QS_CHK : QS_BOX) + '<span>' + formEsc(text) + '</span></div>'; }
function hrFix(n, d){ return (Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d); }
// 紙本參考值：範圍改用「至」；未選性別而男女切點不同時，兩個都列出
function hrLabMeta(sex){
  const male = LAB_META(true).filter(m=> m.k), female = LAB_META(false).filter(m=> m.k);
  const cur = sex === 'M' ? male : female;
  return cur.map((m, i)=>{
    const fix = s=> (s || '').replace(/–/g, ' 至 ').replace(/\s+/g, ' ').trim();
    let ref = fix(m.ref);
    if(!sex && male[i].ref !== female[i].ref) ref = '男 ' + fix(male[i].ref) + '<br>女 ' + fix(female[i].ref);
    if(m.ref === '無統一切點') ref = '';
    return {k:m.k, ref, u:m.u};
  });
}
// 筆數超過表格列數時，保留第一筆（治療前）與最近的幾筆
function hrRows(list, n){
  list = list || [];
  return list.length <= n ? list : [list[0]].concat(list.slice(-(n - 1)));
}
function hrStaffDate(base, fn, n){
  return base && typeof fn === 'function' ? fn(base, n) : '';
}

// d（皆可省略）：name、dob、start（開始治療日）、height、weight（起始體重）、target、sex（M/F）、
// fatty、thy、usText、thyText（超音波）、lab、body（追蹤紀錄）、addDays、addMonths（日期推算函式）
function formHealthRecordHtml(d){
  d = d || {};
  const s = k=> (d[k] == null ? '' : String(d[k])).trim();
  const name = s('name'), dob = s('dob'), start = s('start'), hCm = s('height'), target = s('target');
  const w0 = parseFloat(s('weight'));
  const has = !isNaN(w0) && w0 > 0;
  const fatty = s('fatty'), thy = s('thy');
  const usText = s('usText'), thyText = s('thyText');

  // 檢驗表：欄位順序與單位取自報告的判讀標準，找不到時退回追蹤表欄位
  const SHORT = {ac:'AC', hba1c:'HbA1c', homa:'HOMA-IR', tcho:'TC', tg:'TG', hdl:'HDL', ldl:'LDL', alt:'ALT', ast:'AST', cr:'Cr', egfr:'eGFR', ua:'UA', tsh:'TSH'};
  const GROUPS = [['血糖', ['ac','hba1c','homa']], ['血脂', ['tcho','tg','hdl','ldl']], ['肝腎功能', ['alt','ast','cr','egfr']], ['其他', ['ua','tsh']]];
  const meta = {};
  hrLabMeta(d.sex).forEach(m=> meta[m.k] = m);
  const labKeys = GROUPS.flatMap(([, ks])=> ks);
  const labRows = hrRows(d.lab, HR_LAB_ROWS);
  let labBody = '';
  for(let i = 0; i < HR_LAB_ROWS; i++){
    const r = labRows[i] || {};
    const first = i === 0 && !r.date ? '<span class="hr-ph">治療前</span>' : formEsc(r.date || '');
    labBody += `<tr><td class="d">${first}</td>${labKeys.map(k=> `<td>${formEsc(r[k] || '')}</td>`).join('')}</tr>`;
  }
  const labTable = `
    <table class="hr-tb hr-lab">
      <colgroup><col style="width:74px">${labKeys.map(()=> '<col>').join('')}</colgroup>
      <tr class="g"><th rowspan="2">日期</th>${GROUPS.map(([n, ks])=> `<th colspan="${ks.length}">${n}</th>`).join('')}</tr>
      <tr class="n">${labKeys.map(k=> `<th${k === 'homa' ? ' class="sm"' : ''}>${SHORT[k]}</th>`).join('')}</tr>
      <tr class="u"><td>單位</td>${labKeys.map(k=> `<td>${formEsc((meta[k] && meta[k].u) || (k === 'egfr' ? 'mL/min' : ''))}</td>`).join('')}</tr>
      <tr class="u"><td>參考值</td>${labKeys.map(k=> `<td>${meta[k] ? meta[k].ref : ''}</td>`).join('')}</tr>
      ${labBody}
    </table>`;

  // 回診時程：與醫師評語的回診清單、報告第 06 章一致
  const addD = d.addDays, addM = d.addMonths;
  const plan = [
    ['1 至 2 週', hrStaffDate(start, addD, 14), '確認副作用與劑量'],
    ['1 個月', hrStaffDate(start, addM, 1), '測量體重與身體組成，評估是否調整劑量，之後約每 4 週回診'],
    ['3 個月', hrStaffDate(start, addM, 3), '評估療效並複查抽血'],
    ['6 個月', hrStaffDate(start, addM, 6), '腹部超音波，追蹤脂肪肝'],
  ];
  const planRows = plan.map(([w, d, what])=>
    `<tr><td class="w">${w}</td><td>${formEsc(d)}</td><td class="l">${what}</td><td></td><td>${QS_BOX}</td></tr>`).join('');

  const pageA = `
  <div class="report-page qs-page hr-page">
    ${qsHeader(1)}
    <div class="qs-title">健康紀錄表</div>
    <div class="qs-lead">回診時可以帶著這份紀錄表由醫療人員協助填寫，或回家後自行記錄。</div>
    <div class="qs-basic">
      <span><span class="lbl">姓名</span><span class="line">${formEsc(name)}</span></span>
      <span><span class="lbl">出生日期</span><span class="line mid">${formEsc(dob)}</span></span>
      <span><span class="lbl">身高</span><span class="line short">${formEsc(hCm)}</span>cm</span>
      <span><span class="lbl">開始治療日期</span><span class="line mid">${formEsc(start)}</span></span>
    </div>

    <div class="hr-goals">
      <div><span class="t">起始體重</span><span class="v">${has ? hrFix(w0, 1) : ''}</span><span class="u">kg</span></div>
      <div><span class="t">減 5% 的體重</span><span class="v">${has ? hrFix(w0 * 0.95, 1) : ''}</span><span class="u">kg</span><span class="s">第一個里程碑</span></div>
      <div><span class="t">減 10% 的體重</span><span class="v">${has ? hrFix(w0 * 0.9, 1) : ''}</span><span class="u">kg</span><span class="s">代謝明顯改善</span></div>
      <div class="me"><span class="t">我的目標體重</span><span class="v">${formEsc(target)}</span><span class="u">kg</span></div>
    </div>

    <div class="qs-sec">一、治療前影像檢查</div>
    <div class="hr-us">
      <div class="row"><span class="k">腹部超音波</span>
        ${['無脂肪肝','輕度脂肪肝','中度脂肪肝','重度脂肪肝'].map(t=> hrPick(t, fatty === t)).join('')}
      </div>
      <div class="row line"><span class="k sub">所見</span><span class="ln">${formEsc(usText.replace(/\n/g, ' '))}</span></div>
      <div class="row"><span class="k">甲狀腺超音波</span>
        ${[['無異常','無異常'],['甲狀腺結節','甲狀腺結節'],['甲狀腺腫大','甲狀腺腫大'],['其他異常','其他異常']].map(([v, t])=> hrPick(t, thy === v)).join('')}
      </div>
      <div class="row line"><span class="k sub">所見</span><span class="ln">${formEsc(thyText.replace(/\n/g, ' '))}</span></div>
    </div>

    <div class="qs-sec">二、檢驗紀錄<span class="note">第一列為治療前數值，之後每次抽血記錄一列</span></div>
    ${labTable}

    <div class="qs-sec">三、回診時程<span class="note">日期由開始治療日推算，實際以預約為準</span></div>
    <table class="hr-tb hr-plan">
      <colgroup><col style="width:82px"><col style="width:104px"><col><col style="width:104px"><col style="width:56px"></colgroup>
      <tr><th>時間點</th><th>預計日期</th><th>這次要做什麼</th><th>實際回診日</th><th>已完成</th></tr>
      ${planRows}
    </table>
    <div class="hr-plan-note">之後每 3 至 6 個月規律回診，目標是減重後不復胖。</div>

    <div class="hr-alert">
      <div class="h">出現下列狀況，請提早回診或就醫</div>
      <ul>
        <li>上腹劇痛延伸到背部，或右上腹痛合併發燒或眼白變黃，請立即就醫。</li>
        <li>吐到喝不下水、尿量變少，或嚴重脹氣、排不出氣或大便，請立即就醫。</li>
        <li>突然看不清楚、臉或喉嚨腫、呼吸困難，請立即就醫。</li>
        <li>同時使用胰島素或磺醯尿素類降血糖藥，出現冒冷汗、手抖、心悸，請先補充糖分再就醫。</li>
        <li>計畫懷孕、已懷孕或開始哺乳，請先停藥並回診討論。</li>
      </ul>
      <div class="tel">木子澄安診所　07-3739496　高雄市仁武區仁孝路 282 號</div>
    </div>
    ${qsFoot(HR_FOOT)}
  </div>`;

  // 身體組成與用藥紀錄：體重變化以起始體重計算，追蹤表已有資料時自動帶入
  const bodyRows = hrRows(d.body, HR_BODY_ROWS);
  let bodyHtml = '';
  for(let i = 0; i < HR_BODY_ROWS; i++){
    const r = bodyRows[i] || {};
    const w = parseFloat(r.weight);
    let chg = '';
    if(has && !isNaN(w)){
      const dk = w - w0;
      chg = (dk > 0 ? '+' : '') + hrFix(dk, 1) + '<small>（' + (dk > 0 ? '+' : '') + hrFix(dk / w0 * 100, 1) + '%）</small>';
    }
    bodyHtml += `<tr><td class="d">${formEsc(r.date || '')}</td><td></td><td>${formEsc(r.weight || '')}</td><td>${chg}</td>` +
      `<td>${formEsc(r.bmi || '')}</td><td>${formEsc(r.waist || '')}</td><td>${formEsc(r.fat || '')}</td><td>${formEsc(r.muscle || '')}</td>` +
      `<td>${formEsc(r.visceral || '')}</td><td>${formEsc(r.bp || '')}</td><td></td></tr>`;
  }

  // 體重變化圖：橫軸 0 至 24 週，縱軸留白讓醫療人員依起始體重自行標刻度
  const gx0 = 40, gx1 = 694, gy0 = 8, gy1 = 182, weeks = 24, rowsN = 10;
  let grid = '';
  for(let i = 0; i <= weeks; i++){
    const x = gx0 + (gx1 - gx0) * i / weeks;
    grid += `<line x1="${x}" y1="${gy0}" x2="${x}" y2="${gy1}" stroke="${i % 4 ? '#ECE7DF' : '#D8D1C5'}" stroke-width="1"/>`;
    if(i % 4 === 0) grid += `<text x="${x}" y="${gy1 + 14}" text-anchor="middle">${i}</text>`;
  }
  for(let j = 0; j <= rowsN; j++){
    const y = gy0 + (gy1 - gy0) * j / rowsN;
    grid += `<line x1="${gx0}" y1="${y}" x2="${gx1}" y2="${y}" stroke="${j % 5 ? '#ECE7DF' : '#D8D1C5'}" stroke-width="1"/>` +
      `<line x1="${gx0 - 26}" y1="${y}" x2="${gx0 - 4}" y2="${y}" stroke="#D8D1C5" stroke-width="1"/>`;
  }
  const chart = `<svg class="hr-chart" viewBox="0 0 706 212" xmlns="http://www.w3.org/2000/svg">${grid}` +
    `<text x="${gx1}" y="${gy1 + 28}" text-anchor="end">週數</text><text x="2" y="${gy0 + 4}" text-anchor="start">kg</text></svg>`;

  const pageB = `
  <div class="report-page qs-page hr-page">
    ${qsHeader(2)}
    <div class="qs-sec">四、身體組成與用藥紀錄<span class="note">每次回診記錄一列，副作用請填下方代碼</span></div>
    <table class="hr-tb hr-body">
      <colgroup><col style="width:68px"><col style="width:92px"><col style="width:46px"><col style="width:76px"><col style="width:40px"><col style="width:42px"><col style="width:56px"><col style="width:46px"><col style="width:56px"><col style="width:62px"><col></colgroup>
      <tr><th>日期</th><th>藥物與劑量</th><th>體重</th><th>累計變化</th><th>BMI</th><th>腰圍</th><th>體脂肪率</th><th>肌肉量</th><th>內臟脂肪</th><th>血壓</th><th>副作用代碼</th></tr>
      <tr class="u"><td></td><td></td><td>kg</td><td>kg（%）</td><td></td><td>cm</td><td>%</td><td>kg</td><td>等級</td><td>mmHg</td><td></td></tr>
      ${bodyHtml}
    </table>
    <div class="hr-codes"><b>副作用代碼</b><span><i>0</i>沒有不適</span>${HR_SIDE_EFFECTS.map((t, i)=> `<span><i>${i + 1}</i>${formEsc(t)}</span>`).join('')}</div>

    <div class="qs-sec">五、體重變化圖<span class="note">每次回診在對應週數點上體重，連成曲線</span></div>
    ${chart}

    <div class="hr-notes">
      <div class="h">備註</div>
      <div class="ln"></div><div class="ln"></div><div class="ln"></div>
    </div>
    ${qsFoot(HR_FOOT)}
  </div>`;

  return pageA + pageB;
}

/* 雙極冷凝刀（HET）痔瘡手術紀錄（A4 一頁；2026-11-25 新增，同日依 YT 要求改成灰階、不放 LOGO、加入手術紀錄常用欄位）
   欄位參考院內鎮靜流程（院內文件/SOP/07）：術前評估、術前用藥、麻醉與鎮靜用藥、生命徵象、手術經過、恢復評分（Aldrete 9 分以上才離院）。
   鐘點一律以折刀位（jack-knife）術者視角標示：12 點為背側（尾骨側）、6 點為腹側（會陰側）、3 點為病人右側。
   能量格在工作台用「能量格 － ＋」增減，HET_ROWS_MIN 至 HET_ROWS_MAX 格，預設 6 格。空白表給術者手寫；能量 J＝功率 W × 時間 sec。
   版面：全灰階，標題用明體，章節標題不用色條，改用細線。 */
const HET_ROWS_DEF = 6, HET_ROWS_MIN = 1, HET_ROWS_MAX = 10;
const HET_BOX = '<svg viewBox="0 0 16 16" fill="none" stroke="#333" stroke-width="1.2"><rect x="1.5" y="1.5" width="13" height="13" rx="1.5"/></svg>';
const hetO = t=> '<span class="ho">' + HET_BOX + formEsc(t) + '</span>';
const hetF = (w, unit)=> '<span class="hfw"><span class="hf" style="min-width:' + w + 'px"></span>' + (unit ? '<span class="hu">' + unit + '</span>' : '') + '</span>';
const hetOther = w=> '<span class="ho">' + HET_BOX + '其他' + hetF(w || 90) + '</span>';
// 一列：左邊欄名，右邊選項或填空
const hetRow = (k, body)=> '<div class="hr"><span class="hk">' + k + '</span><span class="hv">' + body + '</span></div>';
const hetSec = (no, zh, en)=> '<div class="hs"><span class="no">' + no + '、</span>' + zh + '<span class="en">' + en + '</span></div>';
function hetClock(){
  const cx = 100, cy = 90, r = 48;
  let s = '<svg class="het-clock" viewBox="0 0 200 182" aria-label="折刀位鐘點示意圖">';
  s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#444" stroke-width="1.3"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="17" fill="#F2F2F2" stroke="#666" stroke-width="1"/>`;
  for(let h = 1; h <= 12; h++){
    const a = h * Math.PI / 6, sx = Math.sin(a), sy = -Math.cos(a), big = h % 3 === 0;
    s += `<line x1="${(cx + sx * (r - 6)).toFixed(1)}" y1="${(cy + sy * (r - 6)).toFixed(1)}" x2="${(cx + sx * r).toFixed(1)}" y2="${(cy + sy * r).toFixed(1)}" stroke="#444" stroke-width="${big ? 1.6 : .9}"/>`;
    s += `<text x="${(cx + sx * (r + 12)).toFixed(1)}" y="${(cy + sy * (r + 12) + 4.5).toFixed(1)}" text-anchor="middle" font-size="${big ? 13.5 : 12}" font-weight="${big ? 700 : 400}" fill="#1C1C1C">${h}</text>`;
  }
  const lab = (x, y, t)=> `<text x="${x}" y="${y}" text-anchor="middle" font-size="12" fill="#555">${t}</text>`;
  s += lab(cx, 13, '背側（尾骨側）') + lab(cx, 177, '腹側（會陰側）') + lab(cx + r + 30, cy + 4, '右') + lab(cx - r - 30, cy + 4, '左');
  return s + '</svg>';
}
// n：能量格數（工作台增減），空白表預設 6 格
function formHetHtml(n){
  n = Math.max(HET_ROWS_MIN, Math.min(HET_ROWS_MAX, Math.round(n) || HET_ROWS_DEF));
  const rowH = Math.max(17, Math.min(27, Math.floor(150 / n)));
  let rows = '';
  for(let i = 1; i <= n; i++) rows += `<tr style="height:${rowH}px"><td class="no">${i}</td><td><span class="hu">點</span></td><td><span class="hu">W</span></td><td><span class="hu">sec</span></td><td><span class="hu">J</span></td></tr>`;
  const vit = ['術前','術中最低','術後'].map(t=> `<tr><th>${t}</th><td><span class="hu sl">／</span><span class="hu">mmHg</span></td><td><span class="hu">次／分</span></td><td><span class="hu">%</span></td></tr>`).join('');
  return `<div class="report-page het">
    <div class="het-top"><span>木子澄安診所</span><span>手術紀錄</span></div>
    <div class="het-title">雙極冷凝刀痔瘡手術紀錄<div class="en">Bipolar HET Hemorrhoid Procedure Record</div></div>
    <table class="het-id"><tr>
      <td><span class="hk">姓名</span></td><td><span class="hk">病歷號</span></td>
      <td><span class="hk">性別</span>${hetO('男')}${hetO('女')}</td><td><span class="hk">年齡</span><span class="push"></span><span class="hu">歲</span></td>
    </tr><tr>
      <td><span class="hk">手術日期</span></td><td><span class="hk">術者</span></td>
      <td><span class="hk">助手</span></td><td><span class="hk">護理師</span></td>
    </tr></table>

    ${hetSec('一', '術前評估', 'Pre-operative')}
    ${hetRow('診斷', hetO('內痔') + hetO('混合痔') + hetO('外痔血栓') + hetOther(110))}
    ${hetRow('分級', hetO('I') + hetO('II') + hetO('III') + hetO('IV') + hetO('複雜個案') + '<span class="hk in">ASA</span>' + hetO('I') + hetO('II') + hetO('III'))}
    ${hetRow('過敏史', hetO('無') + hetO('有') + hetF(150) + '<span class="hk in">體重</span>' + hetF(46, 'kg'))}
    ${hetRow('抗凝血藥', hetO('無') + hetO('有') + hetF(120) + '<span class="hk in">停藥</span>' + hetF(30, '天'))}
    ${hetRow('術前準備', hetO('灌腸') + hetO('未灌腸') + hetO('手術同意書') + hetO('麻醉或鎮靜同意書'))}

    ${hetSec('二', '術前用藥與麻醉', 'Pre-medication &amp; Anesthesia')}
    ${hetRow('術前用藥', hetO('無') + hetO('抗生素') + hetF(100) + hetOther(130))}
    ${hetRow('麻醉方式', hetO('局部浸潤') + hetO('輕中度鎮靜') + hetO('靜脈麻醉') + hetO('全身麻醉') + '<span class="hk in">麻醉醫師</span>' + hetF(80))}
    ${hetRow('用藥', '<span class="dr">Lidocaine' + hetF(40, 'mL') + '</span><span class="dr">Midazolam' + hetF(40, 'mg') + '</span><span class="dr">Fentanyl' + hetF(40, 'mcg') + '</span><span class="dr">Propofol' + hetF(40, 'mg') + '</span>')}
    ${hetRow('', '<span class="dr">其他' + hetF(240) + '</span>')}
    <table class="het-grid het-vit"><thead><tr><th>生命徵象</th><th>血壓</th><th>心跳</th><th>血氧</th></tr></thead><tbody>${vit}</tbody></table>

    ${hetSec('三', '手術經過', 'Procedure')}
    ${hetRow('姿勢', hetO('折刀位 Jack-knife') + hetO('左側臥') + hetO('截石位') + hetOther(90))}
    ${hetRow('合併治療', hetO('無') + hetO('橡皮圈結紮') + hetO('Ligasure') + hetO('超音波刀') + hetO('雷射') + hetO('切除') + hetO('PPH') + hetOther(60))}
    <div class="het-energy">
      <div class="het-fig">${hetClock()}<div class="cap">鐘點以折刀位術者視角標示</div></div>
      <table class="het-grid het-tbl"><thead><tr><th>順序</th><th>鐘點</th><th>功率</th><th>時間</th><th>能量</th></tr></thead><tbody>${rows}</tbody></table>
    </div>
    ${hetRow('合計', '<span class="hk in0">總能量</span>' + hetF(60, 'J') + '<span class="hk in">總循環數</span>' + hetF(36, '次') + '<span class="hk in">手術時間</span>' + hetF(46, '至') + hetF(46) + '<span class="hu">共</span>' + hetF(30, '分鐘'))}
    ${hetRow('出血量', hetO('極少') + hetO('約') + hetF(36, 'mL') + '<span class="hk in">檢體</span>' + hetO('無') + hetO('送病理'))}
    ${hetRow('併發症', hetO('無') + hetO('有') + hetF(240))}

    ${hetSec('四', '術後與離院', 'Post-operative')}
    ${hetRow('恢復評分', '<span class="dr">Aldrete' + hetF(30, '分') + '</span><span class="hu">（9 分以上才離院）</span><span class="hk in">離院時間</span>' + hetF(60) + hetO('家屬陪同'))}
    ${hetRow('術後用藥', hetO('止痛藥') + hetO('軟便劑') + hetO('外用藥膏') + hetOther(110))}
    ${hetRow('衛教', hetO('冷凝刀治療後衛教單') + hetO('溫水坐浴') + '<span class="hk in">回診</span>' + hetF(30, '月') + hetF(30, '日'))}
    ${hetRow('備註', '<span class="hf grow"></span>')}
    ${hetRow('', '<span class="hf grow"></span>')}
    <div class="het-sign"><span class="hk">術者簽名</span>${hetF(150)}<span class="hk">護理師簽名</span>${hetF(150)}</div>
  </div>`;
}

// A4 於 96dpi 的像素高。頁面內容只要超出一點點，尾端就會溢到下一張紙而印出空白頁。
const PRINT_SHEET_H = 1123;

// 內容僅略超過一張 A4 時等比縮到剛好一頁；超出較多者維持自然分頁，
// 讓內容正常延續到下一張並保留重複的頁首頁尾。
function fitPrintPages(doc){
  const view = doc.defaultView;
  doc.querySelectorAll('.report-page').forEach(pg=>{
    const cs = view.getComputedStyle(pg);
    const padT = parseFloat(cs.paddingTop) || 0;
    const padB = parseFloat(cs.paddingBottom) || 0;
    const avail = PRINT_SHEET_H - padT - padB;
    if(avail <= 0) return;
    const need = pg.getBoundingClientRect().height - padT - padB;
    if(need <= avail + 0.5) return;
    if(need / avail > 1.15) return;
    const f = avail / need;
    const kids = [...pg.children];
    if(!kids.length) return;
    const wrap = doc.createElement('div');
    wrap.style.cssText = 'height:' + avail + 'px; overflow:hidden;';
    const scaler = doc.createElement('div');
    scaler.style.cssText = 'transform:scale(' + f.toFixed(4) + '); transform-origin:top left; width:' + (100 / f).toFixed(3) + '%;';
    pg.appendChild(wrap);
    wrap.appendChild(scaler);
    kids.forEach(k=> scaler.appendChild(k));
  });
}

function formEsc(s){ return (s || '').toString().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

// ── 樣式：減重系統載入時放進頁面；工作台預覽與列印時直接寫進 iframe ──
// 色彩與基本設定綁在 .report-page 上，放進其他頁面也不會影響原本的版面
const FORMS_CSS = `
:where(.report-page), :where(.report-page) *, :where(.report-page) *::before, :where(.report-page) *::after{
  box-sizing:border-box; margin:0; padding:0; -webkit-print-color-adjust:exact; print-color-adjust:exact;}
.report-page{
  --primary:#BC7F30; --primary-dark:#96631F; --primary-pale:#FBF4E8; --navy:#152831; --teal:#3E6A7C;
  --text:#262421; --muted:#7A756D; --border:#E4DFD6;
  font-family:"PingFang TC","Noto Sans TC","Microsoft JhengHei",-apple-system,sans-serif;
  color:var(--text); line-height:1.65; background:#fff;}
.report-page{width:794px; min-height:1123px; padding:42px 55px;}
.report-page + .report-page{page-break-before:always; break-before:page;}
.rp-header{display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid var(--primary); padding-bottom:8px; margin-bottom:16px;}
.rp-header .clinic{font-size:14px; color:var(--primary-dark); font-weight:700;}
.rp-header .pagenum{font-size:12px; color:var(--muted); letter-spacing:.04em;}
/* ── 健康狀態評估問卷（2026-11 改版，q2-）：白底、深色字、只用一個點綴色，醫療人員填寫區灰底 ───────────── */
.report-page.q2{--q:#3F6470; --ink:#1C1C1C; --sub:#5F5F5F; --rule:#B9B9B9;
  padding:32px 52px 40px; position:relative; min-height:1123px; height:1123px; overflow:hidden;
  color:var(--ink); font-size:13.5px; line-height:1.6;}
.q2-head{display:flex; justify-content:space-between; font-size:11.5px; color:var(--sub); padding-bottom:6px; border-bottom:1px solid var(--rule);}
.q2-foot{position:absolute; left:52px; right:52px; bottom:14px; font-size:10.5px; color:var(--sub); text-align:center;}
.q2-title{font-size:23px; font-weight:700; text-align:center; letter-spacing:.1em; margin:14px 0 12px;}
.q2-fill{display:inline-block; border-bottom:1px solid var(--ink); height:18px; min-width:60px; vertical-align:-3px; margin-left:6px; padding:0 4px; font-weight:400;}
.q2-basic{display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px 14px; font-size:14px;}
.q2-basic .sex{display:inline-flex; align-items:center; gap:10px;}
.q2-basic .sex .q2-o{margin:0;}
/* 醫療人員填寫區：整塊灰底加實線框，和病人填寫的白底區分開；列印時保留底色 */
.q2-staff{display:flex; flex-wrap:wrap; align-items:center; gap:6px 18px; margin-top:12px; padding:8px 12px;
  border:1.2px solid #8C9499; border-radius:6px; font-size:13px; background:#E9ECEE;
  -webkit-print-color-adjust:exact; print-color-adjust:exact;}
.q2-staff .q2-o svg rect{fill:#fff;}
.q2-staff b{font-size:12.5px; color:var(--q); letter-spacing:.06em; margin-right:2px;}
.q2-staff .sf{display:inline-flex; align-items:center; gap:2px; white-space:nowrap;}
.q2-staff .sf .q2-fill{margin:0 5px;}
.q2-staff .sf .q2-o{margin:0 0 0 10px;}
.q2-staff .sf.grow{flex:1;}
.q2-staff .sf.grow .q2-fill{flex:1;}
.q2-staff.top{position:relative; justify-content:space-between; gap:7px 12px; margin-top:16px; padding:11px 12px 8px;}
.q2-staff.top b{position:absolute; left:10px; top:-10px; background:#3F6470; color:#fff; border-radius:4px; padding:0 8px; margin:0; line-height:19px;
  -webkit-print-color-adjust:exact; print-color-adjust:exact;}
.q2-staff .brk{flex-basis:100%; height:0;}
.q2-sec{font-size:16.5px; font-weight:700; line-height:1.3; margin:13px 0 6px; padding:1px 0 1px 11px; border-left:5px solid var(--q); letter-spacing:.04em;}
.q2-sec .no{color:var(--q); margin-right:8px;}
.q2-sec .tag, .q2-q .tag{font-size:inherit; font-weight:inherit; margin-left:2px;}
.q2-q{font-size:14px; font-weight:700; margin:9px 0 3px;}
.q2-q .n{display:inline-block; min-width:18px; color:var(--q);}
.q2-q .w{font-weight:400;}
.q2-q .hint{font-size:12px; font-weight:400; color:var(--sub); margin-left:8px;}
.q2-opts{display:grid; gap:2px 16px; padding-left:18px;}
.q2-opts.c2{grid-template-columns:1fr 1fr;}
.q2-opts.c3{grid-template-columns:1fr 1fr 1fr;}
.q2-opts.c4{grid-template-columns:repeat(4,1fr);}
.q2-opts .w2{grid-column:span 2;}
.q2-row{display:flex; flex-wrap:wrap; align-items:baseline; gap:1px 16px; margin-top:6px;}
.q2-row > .q2-q{margin:0 2px 0 0;}
.q2-row .grow{flex:1; display:flex; align-items:baseline;}
.q2-row .grow .q2-fill{flex:1;}
.q2-row > .q2-o{align-self:flex-start;}
.q2-opts.flow{display:flex; flex-wrap:wrap; gap:2px 20px;}
.q2-o{display:flex; align-items:flex-start; gap:7px; line-height:1.5;}
.q2-o svg{flex:none; width:13px; height:13px; margin-top:4px;}
.q2-o svg rect{stroke:var(--ink);}
.q2-o b{font-weight:700;}
.q2-lines{display:grid; grid-template-columns:3fr 2fr; gap:0 22px; padding-left:18px; margin-top:6px;}
.q2-lines > div{display:flex; align-items:baseline;}
.q2-lines .q2-fill{flex:1;}
.q2-cats{display:grid; grid-template-columns:1fr 1fr; gap:8px 28px;}
.q2-cat{font-size:14px; font-weight:700; margin-bottom:2px; color:var(--q);}
.q2-phq{width:100%; border-collapse:collapse; font-size:13px; margin-top:4px;}
.q2-phq th, .q2-phq td{border:1px solid var(--rule); padding:2px 7px; text-align:center; line-height:1.4;}
.q2-phq th{font-weight:700; white-space:nowrap; font-size:12.5px;}
.q2-phq td:first-child, .q2-phq th:first-child{text-align:left; width:58%;}
.q2-phq svg{width:13px; height:13px; vertical-align:-2px;}
.q2-scale{display:flex; align-items:center; gap:5px; flex:1; max-width:470px;}
.q2-scale i{font-style:normal; font-size:12.5px; white-space:nowrap; margin:0 3px;}
.q2-scale span{flex:1; height:24px; line-height:22px; text-align:center; font-size:13.5px; font-weight:700; border:1px solid var(--ink); border-radius:5px;}
.q2-scale-cap{display:flex; justify-content:space-between; padding-left:18px; max-width:440px; font-size:12px; color:var(--sub); margin-top:2px;}
.q2-note{font-size:12px; color:var(--sub); padding-left:18px; margin-top:3px;}
/* ── 健康紀錄表與舊版問卷共用的樣式（qs-）───────────── */
/* 問卷版面較密，使用比報告稍窄的邊距，讓兩頁剛好各佔一張 A4 */
.report-page.qs-page{padding:26px 44px 30px; position:relative; min-height:1123px; height:1123px; overflow:hidden;}
.qs-foot{position:absolute; left:44px; right:44px; bottom:10px;
  display:flex; justify-content:space-between; font-size:10.5px; color:var(--muted);
  border-top:1px solid var(--border); padding-top:5px;}
.qs-title{font-size:20px; font-weight:700; color:var(--navy); text-align:center; letter-spacing:.06em;}
.qs-lead{font-size:12px; color:var(--muted); text-align:center; margin-top:3px;}
.qs-basic{display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px 16px;
  margin:8px 0 0; padding:6px 12px; border:1px solid var(--border); border-radius:8px; font-size:12.5px;}
.qs-basic > span{display:inline-flex; align-items:baseline; gap:4px;}
.qs-basic .lbl{color:var(--muted); margin-right:3px;}
.qs-basic .line{border-bottom:1px solid var(--navy); display:inline-block; min-width:120px; height:15px;}
.qs-basic .line.short{min-width:52px;}
.qs-basic .line.tiny{min-width:28px;}
.qs-basic .qs-sex{gap:10px; align-items:center;}
.qs-basic .qs-sex .qs-opt{margin:0;}
.qs-sec{font-size:14px; font-weight:700; color:#fff; background:var(--teal);
  padding:3px 11px; border-radius:5px; margin:8px 0 4px; display:inline-block;}
.qs-sec .note{font-weight:400; font-size:11.5px; opacity:.88; margin-left:6px;}
.qs-cat{font-size:13px; font-weight:700; color:var(--navy);
  margin:0 0 3px;}
.qs-opt{display:flex; align-items:flex-start; gap:6px;
  font-size:11.5px; line-height:1.4; margin-bottom:2px;}
.qs-opt svg{flex-shrink:0; width:11.5px; height:11.5px; margin-top:2px;}
.qs-opt .k{font-weight:700; color:var(--navy);}
.qs-2col{display:grid; grid-template-columns:1fr 1fr; column-gap:20px; padding-left:21px;}
.qs-3col{display:grid; grid-template-columns:1fr 1fr 1fr; column-gap:14px; padding-left:21px;}
.qs-grid{display:grid; grid-template-columns:1fr 1fr; column-gap:18px; align-items:stretch;}
.qs-grid-tight{margin-top:2px;}
.qs-panel{border:1px solid var(--border); border-radius:9px; background:#FCFBF9; padding:6px 12px 8px;}
.qs-panel .qs-q:first-child{margin-top:0;}
.qs-blank{border-bottom:1px solid var(--border); display:inline-block; min-width:52px; height:14px; vertical-align:-2px;}
.qs-q{font-size:12.5px; font-weight:700; color:var(--navy); margin:5px 0 2px; line-height:1.35;}
.qs-q .num{display:inline-block; width:15px; height:15px; line-height:15px; text-align:center;
  background:var(--primary); color:#fff; border-radius:50%; font-size:10.5px; margin-right:6px;}
.qs-q .hint{font-weight:400; font-size:11px; color:var(--muted); margin-left:7px;}
.qs-inline{display:flex; flex-wrap:wrap; gap:1px 14px; padding-left:21px;}
.qs-inline .qs-opt{margin-bottom:1px;}
.qs-fillrow{display:flex; flex-wrap:wrap; gap:3px 18px; padding-left:21px; font-size:12px;}
.qs-target{background:var(--primary-pale); border:1px solid #EAD9BC; border-radius:7px;
  padding:7px 12px; font-size:13px; font-weight:700; color:var(--navy);
  display:flex; align-items:baseline; gap:10px;}
.qs-target .fill{flex:1; border-bottom:1px solid var(--primary-dark); height:15px;}
.qs-note{font-size:11px; color:var(--muted); line-height:1.4; margin-top:4px;}
.qs-lines{display:grid; grid-template-columns:3fr 2fr; column-gap:18px; padding-left:21px; margin-top:3px; font-size:12px;}
.qs-lines > div{display:flex; align-items:baseline; gap:7px;}
.qs-lines .l{flex-shrink:0; color:var(--navy);}
.qs-lines .ln{flex:1; border-bottom:1px solid var(--border); height:15px;}
.qs-scale{display:flex; gap:5px; padding-left:21px; margin-top:4px;}
.qs-scale span{flex:1; height:24px; line-height:22px; text-align:center; font-size:12px; font-weight:700; color:var(--navy);
  border:1px solid var(--border); border-radius:50%; max-width:24px;}
.qs-scale-cap{display:flex; justify-content:space-between; padding-left:21px; max-width:311px; font-size:10.5px; color:var(--muted); margin-top:2px;}
.qs-cats{display:grid; grid-template-columns:1fr 1fr; gap:6px 18px;}
.qs-cats.three{grid-template-columns:1fr 1fr 1fr; column-gap:12px;}
.qs-catbox{border:1px solid var(--border); border-radius:8px; padding:5px 10px 4px; background:#FCFBF9;}
.qs-phq{width:100%; border-collapse:collapse; font-size:11px; margin-top:2px;}
.qs-phq th,.qs-phq td{border:1px solid var(--border); padding:1.3px 5px; text-align:center;}
.qs-phq th{white-space:nowrap;}
.qs-phq th{background:var(--primary-pale); color:var(--navy); font-weight:700;}
.qs-phq td:first-child{text-align:left; width:64%;}
.qs-phq svg{width:11px; height:11px;}
.qs-staff{border:1.6px dashed var(--muted); border-radius:9px; padding:7px 13px 8px;
  background:#FAF9F6; margin-top:8px;}
.qs-staff-title{font-size:13px; font-weight:700; color:var(--navy); margin-bottom:4px;}
.qs-sfrow{display:flex; flex-wrap:wrap; align-items:center; gap:4px 16px; font-size:12px; color:var(--muted);}
.qs-sfrow + .qs-sfrow{margin-top:3px;}
.qs-sf{display:inline-flex; align-items:baseline; gap:6px;}
.qs-sf.grow{flex:1;}
.qs-sf .l{flex-shrink:0; color:var(--navy); font-weight:700;}
.qs-sf .ln{flex:1; border-bottom:1px solid var(--border); height:14px; display:inline-block;}
.qs-sf .u{font-size:11px;}
.qs-sf .qs-opt{margin:0 6px 0 0; color:var(--navy);}
/* ── 健康紀錄表（列印單張，沿用問卷的頁面與標題樣式）──── */
.qs-basic .line.mid{min-width:96px;}
.hr-goals{display:grid; grid-template-columns:repeat(4, 1fr); gap:8px; margin-top:8px;}
.hr-goals > div{border:1px solid var(--border); border-radius:8px; background:#FCFBF9; padding:6px 10px 5px;
  display:grid; grid-template-columns:1fr auto; align-items:baseline; column-gap:4px;}
.hr-goals .t{grid-column:1 / -1; font-size:11.5px; color:var(--muted);}
.hr-goals .v{font-size:17px; font-weight:700; color:var(--navy); border-bottom:1px solid var(--border); min-height:24px; line-height:24px;}
.hr-goals .u{font-size:11.5px; color:var(--muted);}
.hr-goals .s{grid-column:1 / -1; font-size:10.5px; color:var(--primary-dark); margin-top:1px;}
.hr-goals .me{background:var(--primary-pale); border-color:#EAD9BC;}
.hr-us{border:1px solid var(--border); border-radius:8px; padding:6px 12px 8px;}
.hr-us .row{display:flex; align-items:center; gap:4px 14px; flex-wrap:wrap; font-size:12px;}
.hr-us .row + .row{margin-top:4px;}
.hr-us .row .qs-opt{margin:0;}
.hr-us .k{width:84px; flex-shrink:0; font-weight:700; color:var(--navy); font-size:12.5px;}
.hr-us .k.sub{font-weight:400; color:var(--muted); font-size:12px; text-align:right; padding-right:4px;}
.hr-us .row.line{margin-left:0;}
.hr-us .ln{flex:1; border-bottom:1px solid var(--border); min-height:18px; font-size:11.5px; color:var(--navy);}
.hr-tb{width:100%; border-collapse:collapse; table-layout:fixed; font-size:11.5px; color:var(--navy);}
.hr-tb th,.hr-tb td{border:1px solid #D8D1C5; text-align:center; padding:2px 3px; overflow:hidden;}
.hr-tb th{background:var(--primary-pale); font-weight:700; white-space:nowrap; font-size:11px;}
.hr-tb tr.g th{background:var(--teal); color:#fff; border-color:#fff #D8D1C5 #D8D1C5;}
.hr-tb tr.u td{font-size:10px; color:var(--muted); line-height:1.25; background:#FAF9F6; padding:2px 2px;}
.hr-tb tr.u td:first-child{font-size:10.5px; color:var(--navy);}
.hr-lab td{height:27px;}
.hr-lab tr.u td{height:auto;}
.hr-tb td.d{font-size:11px;}
.hr-tb th.sm{font-size:9.5px; letter-spacing:-.2px;}
.hr-ph{color:var(--muted); font-size:11px;}
.hr-plan td{height:24px;}
.hr-plan td.w{font-weight:700;}
.hr-plan td.l{text-align:left; padding-left:8px;}
.hr-plan svg{width:12px; height:12px; vertical-align:-1px;}
.hr-plan-note{font-size:11px; color:var(--muted); margin-top:3px;}
.hr-alert{margin-top:9px; border:1.4px solid #E3B4AF; background:#FFF8F6; border-radius:8px; padding:7px 13px 8px;}
.hr-alert .h{font-size:13px; font-weight:700; color:#B3413B; margin-bottom:2px;}
.hr-alert ul{margin:0; padding-left:18px; font-size:12px; line-height:1.55; color:var(--navy);}
.hr-alert .tel{font-size:11.5px; color:var(--muted); margin-top:3px;}
.hr-body td{height:28px;}
.hr-body tr.u td{height:auto;}
.hr-body td small{font-size:9.5px; color:var(--muted);}
.hr-codes{display:flex; flex-wrap:wrap; align-items:center; gap:3px 10px; font-size:11.5px; color:var(--navy); margin-top:5px;}
.hr-codes b{margin-right:2px;}
.hr-codes i{font-style:normal; display:inline-block; width:15px; height:15px; line-height:15px; text-align:center;
  border-radius:50%; background:var(--primary); color:#fff; font-size:10px; margin-right:4px;}
.hr-chart{width:100%; height:auto; display:block; border:1px solid var(--border); border-radius:8px; background:#fff;}
.hr-chart text{font-size:10px; fill:#8A8478;}
.hr-notes{margin-top:9px;}
.hr-notes .h{font-size:12.5px; font-weight:700; color:var(--navy);}
.hr-notes .ln{border-bottom:1px solid var(--border); height:24px;}
/* ── 雙極冷凝刀痔瘡手術紀錄（het）：全灰階，標題明體，章節標題用細線不用色條 ───────────── */
.report-page.het{--ink:#1C1C1C; --sub:#555; --rule:#9A9A9A; --hair:#CFCFCF;
  padding:32px 56px 22px; position:relative; height:1123px; overflow:hidden; color:var(--ink); font-size:12.5px; line-height:1.5;}
.het-top{display:flex; justify-content:space-between; font-size:11.5px; color:var(--sub); letter-spacing:.12em; border-bottom:.8px solid var(--rule); padding-bottom:5px;}
.het-title{font-family:"Noto Serif TC","Source Han Serif TC","PMingLiU",serif; font-size:23px; font-weight:700; text-align:center; letter-spacing:.14em; margin:10px 0 8px;}
.het-title .en{font-family:Georgia,"Times New Roman",serif; font-size:12px; font-weight:400; font-style:italic; letter-spacing:.06em; color:var(--sub); margin-top:1px;}
.het svg rect{stroke:#333;}
.het-id{width:100%; border-collapse:collapse; border-top:1.2px solid var(--ink); border-bottom:1.2px solid var(--ink);}
.het-id td{border-bottom:.6px solid var(--hair); padding:5px 8px 5px 0; width:25%; height:30px; white-space:nowrap;}
.het-id td + td{border-left:.6px solid var(--hair); padding-left:8px;}
.het-id .ho{margin-left:10px;}
.het-id .push{display:inline-block; width:44px;}
.hs{display:flex; align-items:baseline; gap:8px; font-size:14px; font-weight:700; letter-spacing:.08em; margin:9px 0 3px;}
.hs .no{font-family:"Noto Serif TC","PMingLiU",serif; margin-right:-6px;}
.hs .en{font-family:Georgia,serif; font-style:italic; font-weight:400; font-size:12px; letter-spacing:.03em; color:var(--sub);}
.hs::after{content:""; flex:1; border-bottom:.8px solid var(--rule); transform:translateY(-4px);}
.hr{display:flex; align-items:baseline; min-height:21px; padding:1px 0;}
.hk{flex:none; color:var(--sub); letter-spacing:.04em;}
.hr > .hk{width:72px;}
.hk.in{margin-left:6px; margin-right:-12px;}
.hk.in0{margin-right:-12px;}
.hv{display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 16px; flex:1;}
.ho{display:inline-flex; align-items:center; gap:4px; white-space:nowrap;}
.ho svg{width:12px; height:12px; flex:none;}
.hf{display:inline-block; border-bottom:.8px solid var(--ink); height:15px; margin:0 3px;}
.hf.grow{flex:1;}
.hfw{display:inline-flex; align-items:baseline; white-space:nowrap;}
.hu{color:var(--sub); font-size:12px;}
.dr{display:inline-flex; align-items:baseline; white-space:nowrap; font-family:Georgia,"Times New Roman",serif; font-size:13px;}
.het-grid{border-collapse:collapse; font-size:12px;}
.het-grid th{font-weight:700; color:var(--ink); background:#F3F3F3; border:.6px solid var(--rule); padding:3px 6px; letter-spacing:.04em;}
.het-grid td{border:.6px solid var(--rule); text-align:right; padding:0 7px; vertical-align:bottom;}
.het-vit{width:100%; margin:5px 0 0;}
.het-vit tbody th{background:none; text-align:left; font-weight:400; color:var(--sub); width:96px;}
.het-vit td{height:23px;}
.het-vit .sl{margin-right:54px;}
.het-energy{display:flex; gap:20px; align-items:flex-start; margin:4px 0 3px;}
.het-fig{flex:none; width:200px; text-align:center;}
.het-clock{width:200px; height:182px; display:block;}
.het-fig .cap{font-size:12px; color:var(--sub);}
.het-tbl{flex:1;}
.het-tbl td.no{text-align:center; vertical-align:middle; color:var(--sub); width:44px;}
.het-sign{display:flex; justify-content:flex-end; align-items:baseline; gap:4px; margin-top:8px;}
.het-sign .hk + .hf{margin-right:24px;}
`;
