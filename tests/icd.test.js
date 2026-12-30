/* 診斷碼：常用碼逐筆對官方檔、不能申報的碼不可複製、醫令代號、常見說法找得到、傷害碼收合後不漏碼。
   執行：node tests/icd.test.js（在 tools 資料夾） */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const {loadGlobals, suite} = require('./load.js');
const {eq, has, done} = suite('icd.test');
const {orderCodes, orderNames, build} = require('../icd/build-data.js');
const F = loadGlobals(['icd/data.js', 'icd/fields.js', 'icd/organs.js'], ['icdPath', 'icdUp', 'ICD_ORGANS', 'ICD_FIG', 'ICD_META', 'ICD_EXTRA', 'icdHome', 'icdKinds', 'icdQuota', 'icdByClass', 'icdNear', 'ICD_COMMON', 'ICD_ALT', 'ICD_ORDERS', 'ICD_SAY', 'ICD_PARTS', 'ICD_MECHS',
  'ICD_CLASSES', 'icdClasses', 'icdRefines', 'icdFilter', 'icdParse', 'icdSearch', 'icdDiff', 'icdParent', 'icdNorm', 'icdRow', 'icdHas']);
const text = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../icd/full.bin'))).toString('utf8');
const lines = text.split('\n').map(l=> l.split('\t'));
const official = new Map(lines.map(r=> [r[0], r]));

/* ── 資料 ── */
eq('完整碼筆數和說明一致', lines.length, F.ICD_META.rows);
eq('完整碼代碼不重複', official.size, lines.length);
eq('每筆都有代碼、中文、英文', lines.filter(r=> r.length !== 3 || !r[1] || !r[2]).length, 0);
eq('代碼沒有小數點', lines.filter(r=> /[^A-Z0-9]/.test(r[0])).length, 0);
eq('官方檔的壞字已修正', lines.filter(r=> /\?管|[\uFFFD\uE000-\uF8FF\u7EC6]/.test(r[1])).map(r=> r[0]).join(), '');
eq('常用碼不重複', new Set(F.ICD_COMMON.map(r=> r.c)).size, F.ICD_COMMON.length);
eq('常用碼：能申報的都在官方檔，名稱一致', F.ICD_COMMON.filter(r=> !r.alt && !(official.has(r.c) && official.get(r.c)[1] === r.of && official.get(r.c)[2] === r.en)).map(r=> r.c).join(), '');
eq('常用碼：不能申報的都標了換碼，而且官方檔真的沒有', F.ICD_COMMON.filter(r=> r.alt).map(r=> r.c + (official.has(r.c) ? '有' : '')).join(), '');
eq('肥胖、肛裂、痔瘡都在常用清單', 'E6601 E6609 E661 E662 E663 E668 E669 K600 K601 K602 K640 K641 K642 K643'.split(' ').filter(c=> !F.ICD_COMMON.some(r=> r.c === c)).join(), '');
eq('換碼的目標都能申報、都有名稱', F.ICD_COMMON.flatMap(r=> r.alt || []).filter(c=> !official.has(c) || !F.ICD_ALT[c]).join(), '');
eq('醫令引用的碼都在常用清單，而且能申報', F.ICD_ORDERS.flatMap(o=> o.c).filter(c=> !F.ICD_COMMON.some(r=> r.c === c && !r.alt)).join(), '');
eq('快照不含價格', /元|\$|NT/.test(JSON.stringify(F.ICD_ORDERS)), false);

/* ── 醫令範本的自由文字 ── */
const known = c=> official.has(c);
eq('斜線省略字首', orderCodes('K2970/2971 -gastritis +/- bleeding, R109 -腹痛', known).join(), 'K2970,K2971,R109');
eq('斜線兩個完整碼', orderCodes('K2100/K219 -GERD', known).join(), 'K2100,K219');
eq('中文緊接在後', orderCodes('K5790-憩室, J00-感冒', known).join(), 'K5790,J00');
eq('不把藥名當成碼', orderCodes('愛勝僚 + vitC + B12 100, HC2, IN6', known).join(), '');
eq('DM0/1/2/3 展開', orderNames('DM0/1/2/3').join(), 'DM0,DM1,DM2,DM3');

/* ── 建檔：引號、逗號、USE=0 不收 ── */
const mini = build('﻿代碼,USE,英文,中文,狀態,日期\nK22.8,0,Other,其他,,\nK22.81,1,"Polyp, ""x""",食道息肉,,\n', {ICD10: [[], ['食道', 'K228', '', '其他明示的食道疾病', ''], ['腫瘤通則', 'C1-', '', 'x', '']], '醫令範本': [[], ['A', 'x*', 'K2281']]});
eq('CSV 引號與逗號', mini.use[0].en, 'Polyp, "x"');
eq('分類碼自動帶出細項、代碼開頭不收', JSON.stringify(mini.common.map(r=> [r.c, r.alt])), '[["K228",["K2281"]]]');

/* ── 收合傷害碼 ── */
const rows = F.icdParse(text);
eq('收合後代碼一筆不漏', rows.reduce((n, r)=> n + r.codes.length, 0), lines.length);
eq('收合後代碼都還在官方檔', rows.every(r=> r.codes.every(x=> official.has(x.c))), true);
eq('收合後名稱沒有空白、沒有殘留就診別', rows.filter(r=> !r.zh || r.codes.length > 1 && /(初期|後續)照護|後遺症/.test(r.zh)).map(r=> r.c + r.zh).slice(0, 5).join(), '');
const ankle = rows.find(r=> r.c === 'S93401');
eq('踝扭傷一列三碼', ankle.zh + '｜' + ankle.codes.map(x=> x.c + x.label).join('｜'), '右側踝部韌帶扭傷｜S93401A初期照護｜S93401D後續照護｜S93401S後遺症');
const radius = rows.find(r=> r.c === 'S52501');
eq('橈骨骨折 16 碼，標籤互不相同', radius.codes.length + '/' + new Set(radius.codes.map(x=> x.label)).size, '16/16');
const dup = rows.filter(r=> r.codes.length > 1 && new Set(r.codes.map(x=> x.label)).size !== r.codes.length);
eq('同一列的標籤不重複（重複會分不出差別）', dup.map(r=> r.c).slice(0, 8).join() + (dup.length > 8 ? '…共 ' + dup.length : ''), '');

eq('官方中文誤植時照英文標', rows.find(r=> r.c === 'S92599').codes.filter(x=> /[DG]$/.test(x.c)).map(x=> x.label).join(), '後續照護　正常癒合,後續照護　延遲癒合');

/* ── 常見說法找得到 ── */
eq('常見說法的代碼開頭都存在', Object.values(F.ICD_SAY).flatMap(v=> v.split(' ')).filter(p=> !lines.some(r=> r[0].startsWith(p))).join(), '');
const top = (q, f)=> F.icdSearch(rows, q, f).flatMap(r=> r.codes.map(x=> x.c));
for(const [q, want] of [
  ['大腸癌', 'C189'], ['胃食道逆流', 'K2100'], ['火燒心', 'R12'], ['幽門桿菌', 'B9681'], ['腸躁症', 'K580'], ['拉肚子', 'R197'], ['脂肪肝', 'K760'], ['膽結石', 'K8020'],
  ['瘜肉', 'K635'], ['大腸瘜肉', 'K635'], ['痔瘡', 'K640'], ['肛裂', 'K600'], ['膽囊息肉', 'K824'], ['糖尿病腎病變', 'E1122'], ['C肝帶原', 'B182'], ['K228', 'K2281'], ['K859', 'K8590'], ['肥胖', 'E669'], ['過重', 'E663'], ['五十肩', 'M7501'], ['香港腳', 'B353'], ['灰指甲', 'B351'], ['皮蛇', 'B029'],
  ['新冠', 'U071'], ['流感', 'J1089'], ['下背痛', 'M5450'], ['便祕', 'K5900'], ['便秘', 'K5900'], ['B肝帶原', 'B181'], ['Ｃ肝', 'B182'], ['高血壓', 'I10'], ['頭暈', 'R42'], ['蕁麻疹', 'L509'],
  ['K21.00', 'K2100'], ['k2100', 'K2100'], ['fatty liver', 'K760'], ['GERD', null], ['右踝扭傷', 'S93401A'], ['右 踝 扭傷', 'S93401A'], ['左手腕骨折', 'S62102A'], ['S93401A', 'S93401A'], ['腰痛', 'M5450'], ['子宮肌瘤', 'D259'], ['胃痛', 'R1013'], ['胃潰瘍出血', 'K254'], ['體重減輕', 'R634'], ['吞嚥困難', 'R1310'], ['貧血', 'D649'], ['食道異物', 'T18100A']
]) if(want) eq('查「' + q + '」找得到 ' + want, top(q).slice(0, 60).includes(want), true);
eq('查「高血壓」第 1 筆是 I10', top('高血壓')[0], 'I10');
eq('「手指割傷」不會跑出十二指腸', top('手指割傷').some(c=> /^S36/.test(c)), false);
eq('查不到就是空的', top('沒有這種病xyz').length, 0);
eq('分類碼提示', F.icdParent(rows, 'K22.8') + '|' + F.icdParent(rows, 'K2281') + '|' + F.icdParent(rows, 'S93401') + '|' + F.icdParent(rows, 'K99999') + '|' + F.icdParent(rows, '高血壓'), 'K228||S93401||');

/* ── 分類按鈕 ── */
const F1 = (part, mech, side, visit)=> ({part, mech, side, visit});
eq('腹＋結石有膽結石、沒有腎結石', [top('', F1('腹', '結石')).includes('K8020'), top('', F1('腹', '結石')).includes('N200')].join(), 'true,false');
eq('「未伴有出血」不算出血', top('', F1('', '出血')).includes('K219') || top('', F1('', '出血')).includes('K2100'), false);
eq('下肢＋外傷＋右側＋初期', top('踝 扭傷', F1('下肢', '外傷', '右側', '初期照護')).includes('S93401A'), true);
eq('左側不會出現右側的碼', top('踝 扭傷', F1('', '', '左側', '')).includes('S93401A'), false);
eq('股骨頸骨折不算頭頸', F.icdHas(F.ICD_PARTS, '頭頸', 'S72001', F.icdRow('S72001', '右側股骨頸骨折', '', [{c: ''}]).plain), false);
for(const [n] of F.ICD_PARTS) eq('部位「' + n + '」有結果', top('', {part: n}).length > 50, true);
for(const [n] of F.ICD_MECHS) eq('機制「' + n + '」有結果', top('', {mech: n}).length > 20, true);
const use = F.ICD_COMMON.map(r=> F.icdRow(r.c, r.zh + ' ' + (r.of || ''), r.en || '', [{c: r.c}]));
eq('常用碼每一筆至少落在一個部位或機制', use.filter(r=> !F.ICD_PARTS.concat(F.ICD_MECHS).some(p=> p[1].test(r.c) || p[2].test(r.plain))).map(r=> r.c).join(), '');

/* ── 器官圖：每個器官的代表碼、不該混進來的碼 ── */
const organ = (n, c)=> F.icdHas(F.ICD_ORGANS, n, c, '');
const ORGAN_CASES = {
  '食道': ['C159 K2100 K219 I8511 K2270 R1310 K449', 'K259 K7030 K922'],
  '胃': ['C169 K259 K2970 K30 K317 B9681 Z8711 K31A0', 'K269 K2980 C170 K315'],
  '十二指腸': ['C170 K269 K264 K2980 K2990 K317 B9681', 'K259 K2970 C169 K31A0'],
  '小腸': ['C170 C179 K5000 K5090 A09 A084 K529 K5710', 'K5732 K5140 K580 C189 K640'],
  '大腸': ['C189 C184 K635 K5732 K5190 K5090 K580 K5900 D126 Z1211 Z86010 A09', 'C181 K5710 K640 K3580'],
  '闌尾': ['C181 K3580 K37 K389 D121', 'C180 K635'],
  '直腸與肛門': ['C20 C210 K600 K610 K621 K640 K649 K5120 K594 K625', 'K635 C189'],
  '肝臟': ['B181 B182 C220 K760 K7460 K743 D1803 Q446 R945 Z944 S36113A', 'K8020 C23 S36122A'],
  '膽囊': ['C23 K8000 K8020 K810 K824 K915', 'K8050 K831 K8590'],
  '膽管': ['C221 C240 K8050 K8030 K831 K8301 K743 R17', 'K8020 K824 K760'],
  '胰臟': ['C250 K8590 K861 Q450 S36200A', 'K831 K8020'],
  '腎臟': ['N200 N281 N2889 N1330 N184 N10 C641 D3001 Q6102 S37001A', 'N201 N3000 N400'],
  '輸尿管': ['N201 N131 N134 C661 S3710XA', 'N200 N3000'],
  '膀胱': ['N3000 N390 N210 N323 N3281 C679 R319 S3720XA', 'N200 N400'],
  '攝護腺': ['N400 N401 N410 N420 C61 D291 R9720', 'N390 N200'],
  '心臟': ['I2510 I219 I480 I4891 I5020 I340 I110 Q210 R002 R079', 'I10 J189 I639 K922'],
  '肺臟': ['J189 J101 J209 J45909 J449 C3490 I2699 R042 R911 J90', 'J00 J029 I2510 K219'],
  '甲狀腺': ['E041 E042 E0500 E039 E063 C73 D34 R946', 'E119 E210 C760'],
  '症狀': ['R109 R1011 R140 R112 R194 R634 K5900 K922 K921 R188', 'K259 K760 J00']
};
for(const n in ORGAN_CASES){
  const [yes, no] = ORGAN_CASES[n].map(s=> s.split(' '));
  eq('器官「' + n + '」該有的都有', yes.filter(c=> !organ(n, c)).join(), '');
  eq('器官「' + n + '」不該有的沒有', no.filter(c=> organ(n, c)).join(), '');
  eq('器官「' + n + '」案例都是官方碼', yes.concat(no).filter(c=> !official.has(c)).join(), '');
  eq('器官「' + n + '」有常用碼可列', use.some(r=> organ(n, r.c)) || /^(小腸|輸尿管|膀胱|攝護腺|心臟)$/.test(n), true);
}
eq('消化類常用碼每一筆至少落在一個器官或症狀', F.ICD_COMMON.filter(r=> /食道|胃|腸|肝|膽|胰|腹部/.test(r.g) && !F.ICD_ORGANS.some(o=> o[1].test(r.c))).map(r=> r.c).join(), '');
eq('器官與部位都在圖上，圖上的都有規則', F.ICD_ORGANS.concat(F.ICD_PARTS).map(o=> o[0]).sort().join(), Object.keys(F.ICD_FIG.shapes).sort().join());
eq('器官可以和機制一起縮小', top('', {organ: '膽囊', mech: '結石'}).includes('K8020') && !top('', {organ: '膽囊', mech: '結石'}).includes('C23'), true);

/* ── 選了部位之後的專屬分類：每個都查得到、都縮小範圍；細分只列真的能把結果切開的 ── */
const places = F.ICD_ORGANS.map(o=> ['organ', o[0]]).concat(F.ICD_PARTS.map(p=> ['part', p[0]]));
eq('每個部位都有專屬分類', places.filter(p=> !F.ICD_CLASSES[p[1]]).map(p=> p[1]).join(), '');
for(const [k, n] of places){
  const base = rows.filter(r=> F.icdFilter(r, {[k]: n})), names = F.icdClasses({[k]: n}), size = m=> base.filter(r=> F.icdFilter(r, {[k]: n, mech: m})).length;
  eq('「' + n + '」分類 5 至 16 個、不重複', names.length >= 5 && names.length <= 16 && new Set(names).size === names.length, true);
  eq('「' + n + '」每個分類都有碼、都縮小範圍', names.filter(m=> !size(m) || size(m) >= base.length).join(), '');
  const lost = base.filter(r=> !names.some(m=> F.icdFilter(r, {[k]: n, mech: m})));
  if(process.argv[2] === '看') console.log(n, base.length, names.map(m=> m + size(m)).join(' '), '未歸類', lost.length, lost.slice(0, 14).map(r=> r.c + r.zh.slice(0, 12)).join(' '));
}
for(const [n, list] of Object.entries({'胃':'潰瘍 瘜肉 感染 發炎', '食道':'潰瘍 瘜肉 感染 發炎', '大腸':'潰瘍 瘜肉 感染 發炎', '肝臟':'結石 鈣化 囊腫', '腎臟':'結石 鈣化 囊腫'}))
  eq('院長指定「' + n + '」的分類都在', list.split(' ').filter(m=> !F.icdClasses({organ: n}).includes(m)).join(), '');
for(const [n, m, yes, no] of [
  ['胃', '潰瘍', 'K259 K254', 'K2970'], ['胃', '瘜肉', 'K317', 'K259'], ['胃', '感染', 'B9681', 'K259'], ['食道', '逆流', 'K2100 K219', 'K2270'], ['食道', '感染', 'B3781', 'K219'],
  ['大腸', '瘜肉', 'K635 D126', 'C189'], ['大腸', '潰瘍', 'K633', 'K5190'], ['大腸', '憩室', 'K5732', 'K635'],
  ['肝臟', '結石', 'K8050', 'K760'], ['肝臟', '囊腫', 'Q446', 'K760'], ['肝臟', '鈣化', 'K7689', 'K760'], ['肝臟', '脂肪肝', 'K760 K7581', 'K7460'], ['膽囊', '瘜肉', 'K824', 'K8020'],
  ['腎臟', '結石', 'N200', 'N184'], ['腎臟', '囊腫', 'N281 Q6102', 'N200'], ['腎臟', '鈣化', 'N2889', 'N200'], ['腎臟', '慢性腎臟病', 'N184', 'N179'], ['攝護腺', '增生', 'N400 N401', 'C61']
]){
  const got = top('', {organ: n, mech: m});
  eq('「' + n + '＋' + m + '」該有的有、不該有的沒有', yes.split(' ').filter(c=> !got.includes(c)).concat(no.split(' ').filter(c=> got.includes(c))).join(), '');
}
eq('沒選部位時是全域分類', F.icdClasses({}).join(), F.ICD_MECHS.map(m=> m[0]).join());
{
  const pick = f=> rows.filter(r=> F.icdFilter(r, f)), ulcer = pick({organ: '胃', mech: '潰瘍'}), names = F.icdRefines(ulcer, {organ: '胃'}).map(x=> x[1]);
  eq('胃潰瘍可細分急慢性、出血、穿孔', ['急性', '慢性', '出血', '穿孔'].filter(x=> !names.includes(x)).join(), '');
  eq('胃潰瘍不列側別', names.includes('右側'), false);
  const sprain = pick({part: '下肢', mech: '扭傷'}), r2 = F.icdRefines(sprain, {part: '下肢'}).map(x=> x[1]);
  const typed = (g)=> F.icdRefines(pick(g), g).some(x=> /^第.型$/.test(x[1]));
  eq('骨折的細分不出現第一型、第二型（那是開放性骨折分級）', typed({part: '上肢', mech: '骨折'}), false);
  eq('糖尿病的細分有第一型、第二型', typed({part: '全身', mech: '糖尿病'}), true);
  eq('下肢扭傷可細分踝、膝、側別、就診別', ['踝', '膝', '右側', '初期照護'].filter(x=> !r2.includes(x)).join(), '');
  eq('細分後真的變少', pick({part: '下肢', mech: '扭傷', mark: '踝'}).length > 0 && pick({part: '下肢', mech: '扭傷', mark: '踝'}).length < sprain.length, true);
}

/* ── 器官底下的順序是院長指定的：常見疾病、功能性問題、良性腫瘤、惡性腫瘤 ── */
const kindRows = (n, src)=> F.icdKinds(src.filter(r=> F.icdHas(F.ICD_ORGANS, n, r.c, '')), n, src === use ? '診所' : '其他');
const kindText = (n, src)=> kindRows(n, src).map(k=> k.n + ' ' + k.rows.map(r=> r.c).join(' ')).join('；');
eq('大腸常用碼的順序', kindText('大腸', use), '瘜肉 K5140 K635；發炎與感染 A09 K529 A084 K5090 K5180 K5190；其他常見疾病 K5732 K5790；功能性問題 K580 K581 K582 K589 K5900 K599；良性腫瘤 D126；惡性腫瘤 C189；病史與篩檢 Z1211 Z85038 Z86010 Z800');
eq('胃的瘜肉、潰瘍、發炎在最前面', kindText('胃', use), '瘜肉 K317；潰瘍 K250 K253 K257 K259 K279；發炎與感染 B9681 K2900 K2920 K2940 K2970 K2971 K2990；其他常見疾病 K3189 K319；功能性問題 K30；惡性腫瘤 C169；病史與篩檢 Z8711');
eq('肝臟的腫瘤順序', kindText('肝臟', use).split('；').slice(2).join('；'), '良性腫瘤 D1803；惡性腫瘤 C220 C221 C228；原位癌與性質未定的腫瘤 D376');
eq('痔瘡依度數排', kindText('直腸與肛門', use).split('；')[1], '其他常見疾病 K600 K601 K602 K640 K641 K642 K643 K648 K649');
eq('症狀不叫常見疾病', kindRows('症狀', use).map(k=> k.n).join(), '常見症狀,功能性問題');
for(const [n] of F.ICD_ORGANS){
  const all = rows.filter(r=> F.icdHas(F.ICD_ORGANS, n, r.c, '')), ks = kindRows(n, rows), at = x=> ks.findIndex(k=> k.n === x);
  eq('「' + n + '」分類後一筆不漏、不重複', ks.flatMap(k=> k.rows.map(r=> r.c)).sort().join() === all.map(r=> r.c).sort().join(), true);
  const own = use.filter(r=> F.icdHas(F.ICD_ORGANS, n, r.c, '')), heads = own.map(r=> r.c.slice(0, 3)), [near, far] = F.icdNear(all, own);
  eq('「' + n + '」相同開頭的分在前面、一筆不漏', [near.every(r=> heads.includes(r.c.slice(0, 3))), far.some(r=> heads.includes(r.c.slice(0, 3))), near.length + far.length].join(), 'true,false,' + all.length);
  eq('「' + n + '」完整碼不超過一次列出的上限', all.length <= 400, true);
  const seen = ['功能性問題', '良性腫瘤與瘜肉', '惡性腫瘤'].map(at).filter(i=> i >= 0);
  eq('「' + n + '」功能性、良性、惡性依序排', seen.join(), seen.slice().sort((a, b)=> a - b).join());
  const bad = ks.flatMap(k=> k.rows.filter(r=> !/^[ZR]/.test(r.c) && (/惡性(?!心包積液|肋膜積水)/.test(r.zh) && k.n !== '惡性腫瘤' || /良性.*瘤/.test(r.zh) && k.n !== '良性腫瘤與瘜肉')).map(r=> r.c + r.zh));
  eq('「' + n + '」名稱寫良性、惡性的都在對的類別', bad.join(), '');
}

/* ── 部位（頭頸、四肢……）與全域分類也照消化道的順序：常見疾病在前，良性、惡性腫瘤在後 ── */
for(const [f, name] of F.ICD_PARTS.map(p=> [{part: p[0]}, p[0]]).concat(F.ICD_MECHS.map(m=> [{mech: m[0]}, m[0]]))){
  const all = rows.filter(r=> F.icdFilter(r, f)), ks = F.icdKinds(all, name, '其他'), at = x=> ks.findIndex(k=> k.n === x);
  eq('「' + name + '」分類後一筆不漏、不重複', ks.flatMap(k=> k.rows.map(r=> r.c)).sort().join() === all.map(r=> r.c).sort().join(), true);
  const seen = ['其他' + (name === '症狀與檢查異常' ? '症狀' : '疾病'), '功能性問題', '外傷', '良性腫瘤與瘜肉', '惡性腫瘤', '原位癌與性質未定的腫瘤', '病史與篩檢'].map(at).filter(i=> i >= 0);
  eq('「' + name + '」疾病、外傷、良性、惡性依序排', seen.join(), seen.slice().sort((a, b)=> a - b).join());
  eq('「' + name + '」腫瘤碼沒有混進疾病', ks.filter(k=> /疾病|症狀|外傷$/.test(k.n)).flatMap(k=> k.rows.filter(r=> /^[CD][0-4]/.test(r.c)).map(r=> r.c)).join(), '');
}
eq('四肢的外傷在腫瘤前面', F.icdKinds(rows.filter(r=> F.icdFilter(r, {part: '下肢'})), '下肢', '其他').map(k=> k.n).slice(0, 4).join(), '其他疾病,外傷,良性腫瘤與瘜肉,惡性腫瘤');
eq('腹部的常用碼和消化道同順序', F.icdKinds(F.icdSearch(use, '', {part: '腹'}), '腹', '診所').map(k=> k.n).slice(0, 7).join(), '瘜肉,潰瘍,發炎與感染,其他常見疾病,功能性問題,良性腫瘤,惡性腫瘤');
eq('沒有瘜肉、潰瘍、發炎時直接叫常見疾病', F.icdKinds(use.filter(r=> r.c === 'I10' || r.c === 'E119'), '全身', '診所').map(k=> k.n).join(), '常見疾病');
eq('外因碼不算疾病', F.icdKinds([{c: 'W540XXA'}, {c: 'M1990'}], '外傷', '其他').map(k=> k.n + k.rows.length).join(), '其他疾病1,先天、術後與外因1');
eq('筆數超過上限：少的全列，多的平分，每類都看得到', F.icdQuota([3000, 10, 60, 1000], 200).join(), '65,10,60,65');
eq('筆數沒超過上限就全列', F.icdQuota([50, 10], 200).join(), '50,10');
{
  const cls = F.icdByClass(rows.filter(r=> F.icdFilter(r, {part: '皮膚'})), '皮膚');
  ['上肢', '下肢'].forEach(p=> eq(p + '的疾病從關節炎開始，不是病理性骨折', /^M(0[5-9]|1)/.test(F.icdKinds(F.icdByClass(rows.filter(r=> F.icdFilter(r, {part: p})), p), p, '其他')[0].rows[0].c), true));
  const uro = rows.filter(r=> F.icdFilter(r, {part: '泌尿生殖'}));
  eq('泌尿生殖沒有糖尿病、尿布疹、高尿酸血症', uro.filter(r=> /糖尿病|尿布|尿酸血症|尿酸代謝/.test(r.plain) && !/^(N|R3)/.test(r.c)).map(r=> r.c).join(), '');
  eq('糖尿病（含腎病變）都在全身的糖尿病分類', 'E1122 E1165 E118 E119'.split(' ').filter(c=> !F.icdFilter(rows.find(r=> r.c === c), {part: '全身', mech: '糖尿病'})).join(), '');
  eq('泌尿生殖該有的還在', 'N390 N200 R319 N400 R3911 D5930'.split(' ').filter(c=> rows.some(r=> r.c === c) && !uro.some(r=> r.c === c)).join(), '');
  eq('上肢的外傷從骨折開始，不是燒燙傷', F.icdKinds(F.icdByClass(rows.filter(r=> F.icdFilter(r, {part: '上肢'})), '上肢'), '上肢', '其他').find(k=> k.n === '外傷').rows[0].c.slice(0, 1), 'S');
  eq('沒有診所攻略碼的部位，依分類按鈕的順序排，濕疹與皮膚炎最前面', /^L[23]/.test(cls[0].c), true);
}

/* ── 首頁分類：順序是院長指定的 ── */
const home = F.icdHome(F.ICD_COMMON.concat(F.ICD_EXTRA));
const homeOf = g=> home.find(x=> x.g === g).subs;
eq('慢性病的小類順序', homeOf('慢性病').map(s=> s.n).join(), '高血壓,高血脂,糖尿病,代謝症候群與肥胖,甲狀腺,其他,腎水腫,腎結石');
eq('感染的小類順序', homeOf('感染與一般症狀').map(s=> s.n).join(), '泌尿道感染,感冒與流感,發燒,其他');
for(const [n, c] of Object.entries({'高血壓':'I10', '高血脂':'E781 E7849 E785', '糖尿病':'E1122 E1165 E118 E119 R739', '甲狀腺':'E042 E0789 E079', '其他':'E790 I6529 M1990', '腎水腫':'N1330', '腎結石':'N200'}))
  eq('慢性病「' + n + '」的碼', homeOf('慢性病').find(s=> s.n === n).rows.map(r=> r.c).join(' '), c);
eq('代謝症候群排在肥胖前面', homeOf('慢性病').find(s=> s.n === '代謝症候群與肥胖').rows[0].c, 'E8881');
const homeCodes = home.flatMap(g=> g.subs.flatMap(s=> s.rows.map(r=> r.c)));
eq('首頁沒有重複的碼', new Set(homeCodes).size, homeCodes.length);
eq('首頁三類的常用碼一筆都沒漏', F.ICD_COMMON.filter(r=> /慢性病|感染|行政/.test(r.g) && !homeCodes.includes(r.c)).map(r=> r.c).join(), '');
eq('補充的碼能申報，官方名稱一致', F.ICD_EXTRA.filter(r=> !official.has(r.c) || official.get(r.c)[1] !== r.of || official.get(r.c)[2] !== r.en).map(r=> r.c).join(), '');
eq('小類的「全部」都查得到東西', home.flatMap(g=> g.subs).filter(s=> s.q && !top(s.q).length).map(s=> s.n).join(), '');

/* ── 搜尋找得到官方檔的每一筆 ── */
const reach = new Set(rows.flatMap(r=> r.codes.map(x=> x.c)));
eq('官方檔每一筆都在搜尋範圍', [...official.keys()].filter(c=> !reach.has(c)).length, 0);

/* ── 相近的碼並列 ── */
eq('標出不同的段落', JSON.stringify(F.icdDiff(['腸躁症，腹瀉型', '腸躁症，便秘型'])), JSON.stringify([[['腸躁症', false], ['，腹瀉型', true]], [['腸躁症', false], ['，便秘型', true]]]));
eq('完全不同就不標', JSON.stringify(F.icdDiff(['胃炎', '腸炎'])), '[[["胃炎",false]],[["腸炎",false]]]');
/* ── 回上一層：照階層退，不照點過的順序 ── 一串操作後，每按一次 Esc 剩下什麼 */
const walk = (...steps)=>{
  let s = {q:'', organ:'', part:'', mech:'', mark:'', side:'', visit:''}, path = [];
  steps.forEach(x=>{ s = Object.assign({}, s, x); path = F.icdPath(path, s); });
  const out = [];
  while(path.length){ s = F.icdUp(path, s); path = F.icdPath(path, s); out.push(['organ', 'part', 'mech', 'mark', 'side', 'visit', 'q'].map(k=> s[k]).filter(Boolean).join('+')); }
  return out.join(' > ');
};
eq('Esc：換過器官不會退回前一個', walk({organ:'膀胱'}, {mech:'感染'}, {organ:'大腸', mech:''}, {mech:'腫瘤'}), '大腸 > ');
eq('Esc：換過分類不會退回前一個', walk({organ:'胃'}, {mech:'發炎'}, {mech:'潰瘍'}), '胃 > ');
eq('Esc：器官換成部位仍是同一層', walk({organ:'胃'}, {organ:'', part:'上肢'}), '');
eq('Esc：先選分類再選部位，先退分類', walk({mech:'外傷'}, {part:'上肢'}), '上肢 > ');
eq('Esc：細分不論選幾個都算一層', walk({part:'上肢'}, {mech:'骨折'}, {mark:'肩'}, {side:'右側'}, {visit:'初期照護'}), '上肢+骨折 > 上肢 > ');
eq('Esc：後加的搜尋字先退', walk({organ:'胃'}, {mech:'發炎'}, {q:'幽'}, {q:'幽門'}), '胃+發炎 > 胃 > ');
eq('Esc：先搜尋再選按鈕，先退按鈕', walk({q:'癌'}, {organ:'胃'}), '癌 > ');
eq('Esc：首頁沒有上一層', walk({organ:'胃'}, {organ:''}), '');
if(done()) process.exit(1);
