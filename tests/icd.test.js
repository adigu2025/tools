/* 診斷碼：常用碼逐筆對官方檔、不能申報的碼不可複製、醫令代號、常見說法找得到、傷害碼收合後不漏碼。
   執行：node tests/icd.test.js（在 tools 資料夾） */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const {loadGlobals, suite} = require('./load.js');
const {eq, has, done} = suite('icd.test');
const {orderCodes, orderNames, build} = require('../icd/build-data.js');
const F = loadGlobals(['icd/data.js', 'icd/fields.js'], ['ICD_META', 'ICD_COMMON', 'ICD_ALT', 'ICD_ORDERS', 'ICD_SAY', 'ICD_PARTS', 'ICD_MECHS',
  'icdParse', 'icdSearch', 'icdDiff', 'icdParent', 'icdNorm', 'icdRow', 'icdHas']);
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

/* ── 相近的碼並列 ── */
eq('標出不同的段落', JSON.stringify(F.icdDiff(['腸躁症，腹瀉型', '腸躁症，便秘型'])), JSON.stringify([[['腸躁症', false], ['，腹瀉型', true]], [['腸躁症', false], ['，便秘型', true]]]));
eq('完全不同就不標', JSON.stringify(F.icdDiff(['胃炎', '腸炎'])), '[[["胃炎",false]],[["腸炎",false]]]');
done();
