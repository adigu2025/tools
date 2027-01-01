/* 臨床計算的測試。用法（在 tools 資料夾）：node tests/calc.test.js
   全部通過時最後一行是「全部通過」，結束碼 0。
   預期值都來自公式或公開範例，不是抄程式目前的輸出：
   FIB-4＝年齡×AST÷(血小板×√ALT)；BMI 依國健署分級；Child-Pugh 依標準切點；
   eGFR 為 CKD-EPI 2021；PREVENT 用 lab/lab.js 註解裡的 preventr 範例病人。 */
const {loadCalc, loadGlobals, pickFunction, suite, makeDoc} = require('./load.js');
const t = suite('臨床計算');
const {doc, T, run} = loadCalc();

// FIB-4
run({'fib-age': 50, 'fib-ast': 40, 'fib-alt': 40, 'fib-plt': 200}, 'fib-plt');
t.eq('FIB-4 數值', doc.text('fib-score'), '1.58'); t.eq('FIB-4 分級', doc.text('fib-status'), '不確定區間');
run({'fib-age': 40, 'fib-ast': 20, 'fib-alt': 25, 'fib-plt': 250}, 'fib-plt');
t.eq('FIB-4 低風險', doc.text('fib-status'), '低度纖維化風險');
run({'fib-age': 60, 'fib-ast': 90, 'fib-alt': 36, 'fib-plt': 100}, 'fib-plt');
t.eq('FIB-4 高風險數值', doc.text('fib-score'), '9.00'); t.eq('FIB-4 高風險', doc.text('fib-status'), '高度纖維化風險');
run({'fib-age': 70, 'fib-ast': 30, 'fib-alt': 25, 'fib-plt': 250}, 'fib-plt');   // 1.68：65 歲以上下限 2.0
t.eq('FIB-4 65 歲以上用 2.0', doc.text('fib-status'), '低度纖維化風險');

// BMI（國健署：18.5、24、27、30、35）
[[170, 52, '體重過輕'], [170, 60, '體重正常'], [170, 70, '體重過重'], [170, 80, '輕度肥胖'], [170, 90, '中度肥胖'], [170, 105, '重度肥胖']]
  .forEach(([h, w, label])=> { run({height: h, weight: w}, 'weight'); t.eq(`BMI ${h}/${w}`, doc.text('bmi-badge'), label); });
run({height: 170, weight: 70}, 'weight'); t.eq('BMI 數值', doc.text('bmi-val'), '24.2');

// R Factor
run({'rf-alt': 200, 'rf-alt-uln': 40, 'rf-alp': 100, 'rf-alp-uln': 100}, 'rf-alp'); t.has('R=5 肝細胞型', doc.text('rf-badge'), '肝細胞型');
run({'rf-alt': 80, 'rf-alt-uln': 40, 'rf-alp': 300, 'rf-alp-uln': 100}, 'rf-alp'); t.has('R<2 膽汁鬱積型', doc.text('rf-badge'), '膽汁鬱積型');

// Child-Pugh 總分與分級（5 至 6 分 A、7 至 9 分 B、10 分以上 C）
const cp = (a, e, b, al, p)=> { doc.set({'cp-ascites': a, 'cp-enceph': e, 'cp-bili': b, 'cp-alb': al, 'cp-pt': p}); doc.fire('cp-pt', 'change'); return doc.text('cp-grade'); };
t.has('CP 5 分', cp(1, 1, 1, 1, 1), 'A 級'); t.has('CP 6 分', cp(1, 1, 2, 1, 1), 'A 級'); t.has('CP 7 分', cp(1, 1, 2, 2, 1), 'B 級');
t.has('CP 9 分', cp(2, 2, 2, 2, 1), 'B 級'); t.has('CP 10 分', cp(2, 2, 2, 2, 2), 'C 級');

// 檢驗單文字的 INR：PT 秒數不可被當成 INR（2026-11 YT 回報過正常的人被判成 INR > 2.3）
[['INR 1.02 0.85-1.15', 1.02], ['PT 11.5 sec INR 1.02', 1.02], ['PT/INR 11.5 / 1.02', 1.02], ['PT/INR 11.5/1.02', 1.02],
 ['PT (INR) 11.5 sec 1.02', 1.02], ['PT(INR) 1.02', 1.02], ['PT/INR 25.3 / 2.41', 2.41], ['PT/INR 11.5 sec 9.4-12.5 1.02 0.85-1.15', 1.02],
 ['INR(PT) 1.03 11.2', 1.03], ['PT 11.5 9.4-12.5 sec\nPT INR 1.02 0.85-1.15', 1.02]]
  .forEach(([text, want])=> t.eq('INR：' + text.replace('\n', '／'), T.ocrRead('childpugh', text).inr, want));
t.eq('PT/INR 只有秒數時不帶入', T.ocrRead('childpugh', 'PT/INR 11.5').inr, undefined);

// 優品報告截圖實際辨識出的文字（兩種放大倍率各一次，只留檢驗列，不含病人資料）。2026-12-17 YT 回報血脂讀錯：
// 第一張 HDL 61 讀成 177（「非高密度膽固醇」被當成 HDL）、LDL 171 讀成 17（其中一次少認一位數）；
// 第二張總膽固醇 258 讀成 200（參考值「<200 (DM;CVD<160)」括號裡的 160 被當成參考值，200 被當成結果）
const LX_A = `Cholesterol 總 膽固醇 238 ≦1
Triglyceride ZE HHA 95 ≦150
HDL-C 高 密度 膽固醇 61 >50
LDL-C 低 密 度 膽固醇 171 ≦130
Cho/HDL 血管 硬化 指數 3.90 ≦5.00
Non-HDL-C 非 高 密度 膽固醇 177 ≦160
Cholesterol 總 膽固醇 238 ≦200 mg/dL
Triglyceride 三 發 甘油 脂 9 mg/dL
HDL-C 高 密度 膽固醇 61 mg/dl
LDL-C 低 密度 膽固醇 17 ≦130 mg/dL
Cho/HDL 血管 硬化 指數 3.90 ≦5.00 Ratio
Non-HDL-C 非 高 密度 膽固醇 177 ≦160 mg/dL`;
const LX_B = `Cholesterol 總 膽固醇 258 tT <200 (DM;CVD<160) mg/dL
Triglyceride 三 和 發 甘油 脂 119  《150 mg/dL
HDL-C 高 密度 膽固醇 59 tt》50 mg/dl
LDL-C 低 密度 膽固醇 _176 (了 人 1 《130 ( 見 報 告 說 明 ) mg/dL
Cho/HDL 血管 硬化 指數 4. 37 <5.00 Ratio
Non-HDL-C 非 高 密度 膽固醇 199 t <160 ( 見 報 告 說 明 ) mg/dL
Cholesterol 總 膽固醇 258 ≦200 mg/dL
Triglyceride 三 人 病 甘 油脂 119 ≦150 mg/dL
HDL-C 高 密度 膽固醇 59 >50 mg/dl
LDL-C 低 密度 膽固醇 176 ≦130 mg/dL
Cho/HDL 血管 硬化 指數 4.37 ≦5.00 Ratio
Non-HDL-C JE & F EE B&F 199 ≦160 mg/dL`;
const lxv = text=> { const v = T.ocrRead('lipidrx', text); return ['tc', 'tg', 'hdl', 'ldl'].map(k=> v[k]).join(','); };
t.eq('優品血脂截圖一（非高密度不是 HDL、少認一位數取完整的）', lxv(LX_A), '238,95,61,171');
t.eq('優品血脂截圖二（參考值括號裡的數字不是結果）', lxv(LX_B), '258,119,59,176');
t.eq('只有非高密度膽固醇時不帶 HDL', T.ocrRead('lipidrx', '非高密度膽固醇 177 <160 mg/dL').hdl, undefined);
// 兩次辨識讀出不同數字、又無法用總膽固醇－HDL＝non-HDL 或 TC/HDL 比值核對時，寧可不帶，不可帶錯
t.eq('兩次辨識不一致就不帶入', T.ocrRead('lipidrx', 'LDL-C 低密度膽固醇 128 <130 mg/dL\nLDL-C 低密度膽固醇 158 <130 mg/dL').ldl, undefined);
t.eq('用 non-HDL 核對選出正確的 HDL', T.ocrRead('lipidrx', 'Cholesterol 238 <200 mg/dL\nHDL-C 61 >50 mg/dL\nHDL-C 81 >50 mg/dL\nNon-HDL-C 177 <160 mg/dL').hdl, 61);
t.eq('總膽固醇與 HDL 對不上 non-HDL 和比值就都不帶', (v=> [v.tc, v.hdl].join(','))(T.ocrRead('lipidrx', 'Cholesterol 288 <200 mg/dL\nHDL-C 61 >50 mg/dL\nCho/HDL 3.90 <5.00 Ratio\nNon-HDL-C 177 <160 mg/dL')), ',');
// MELD-Na（UNOS 2016）：預期值手算，MELD＝round(10 ×(0.957 ln Cr ＋ 0.378 ln Bil ＋ 1.120 ln INR ＋ 0.643))
const md = (cr, b, i, na, dia)=> T.meldScore(cr, b, i, na, dia);
t.eq('MELD 全部正常 → 6', md(1, 1, 1, 140).meldNa, 6);
t.eq('MELD 數值小於 1 以 1 計', md(0.5, 0.4, 0.9, 140).meldNa, 6);
t.eq('MELD Cr 2、Bil 3、INR 1.5 → 22', md(2, 3, 1.5, 137).meld, 22);
t.eq('MELD-Na 同上、Na 130 → 26', md(2, 3, 1.5, 130).meldNa, 26);
t.eq('MELD-Na 鈉低於 125 以 125 計 → 29', md(2, 3, 1.5, 120).meldNa, 29);
t.eq('MELD 11 以下不做鈉校正', md(1, 1, 1, 125).meldNa, 6);
t.eq('MELD 透析時肌酸酐以 4 計 → 20', md(1, 1, 1, 137, true).meldNa, 20);
t.eq('MELD 上限 40', md(4, 30, 4, 137).meldNa, 40);
// Glasgow-Blatchford：BUN mg/dL 切點 18.2、22.4、28、70
const gb = o=> T.gbsScore(Object.assign({male: true, bun: 15, hb: 14, sbp: 120, hr: 80}, o)).total;
t.eq('GBS 全部正常 0 分', gb({}), 0);
[[18.1, 0], [18.2, 2], [22.4, 3], [28, 4], [70, 6]].forEach(([b, p])=> t.eq('GBS BUN ' + b, gb({bun: b}), p));
t.eq('GBS 男 Hb 12.5 → 1', gb({hb: 12.5}), 1); t.eq('GBS 男 Hb 11 → 3', gb({hb: 11}), 3); t.eq('GBS 女 Hb 11 → 1', gb({male: false, hb: 11}), 1);
t.eq('GBS 女 Hb 12.5 → 0', gb({male: false, hb: 12.5}), 0); t.eq('GBS Hb 9 → 6', gb({hb: 9}), 6);
t.eq('GBS 收縮壓 105 / 95 / 85', [105, 95, 85].map(s=> gb({sbp: s})).join(','), '1,2,3');
t.eq('GBS 心跳 100 → 1', gb({hr: 100}), 1);
t.eq('GBS 男 BUN 30、Hb 11、SBP 95、HR 110、黑便 → 11', gb({bun: 30, hb: 11, sbp: 95, hr: 110, melena: true}), 11);
t.eq('GBS 最高 23 分', gb({bun: 80, hb: 8, sbp: 80, hr: 120, melena: true, syncope: true, liver: true, cardiac: true}), 23);
// 畫面：填完欄位要出結果，複製文字帶分數
run({'gbs-sex': 'M', 'gbs-bun': 30, 'gbs-hb': 11, 'gbs-sbp': 95, 'gbs-hr': 110}, 'gbs-hr');
t.has('GBS 畫面結果', T.copy('gbs'), 'Glasgow-Blatchford 10 分');
run({'meld-cr': 2, 'meld-bili': 3, 'meld-inr': 1.5, 'meld-na': 130}, 'meld-na');
t.has('MELD-Na 畫面結果', T.copy('meld'), 'MELD-Na 26');

// 複製文字（2026-12-09 YT 定案）：一行摘要，結尾單純評估寫評估日期（預設當日），抽血類寫檢驗日期（沒填寫「未填」）
const ymd = d=> d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
run({'fib-age': 50, 'fib-ast': 40, 'fib-alt': 40, 'fib-plt': 200, 'fib-date': ''}, 'fib-plt');
t.eq('FIB-4 檢驗日期未填', T.copyLine('fib4'), 'FIB-4 = 1.58（不確定區間）｜年齡 50、AST 40、ALT 40、PLT 200 ×10⁹/L（檢驗日期未填）');
doc.set({'fib-date': '2026-12-01'});
t.eq('FIB-4 一行加檢驗日期', T.copyLine('fib4'), 'FIB-4 = 1.58（不確定區間）｜年齡 50、AST 40、ALT 40、PLT 200 ×10⁹/L（檢驗日期 2026-12-01）');
run({height: 170, weight: 70}, 'weight');
t.eq('BMI 評估日期預設當日、只有一行', T.copyLine('bmi'), 'BMI 24.2（體重過重）｜身高 170 cm、體重 70 kg｜標準體重範圍 53.5 至 69.4 kg（評估日期 ' + ymd(new Date()) + '）');
doc.set({'bmi-date': '2026-11-30'});
t.has('BMI 評估日期可改', T.copyLine('bmi'), '（評估日期 2026-11-30）');
[['rfactor', 'rf-date'], ['childpugh', 'cp-date'], ['meld', 'meld-date'], ['gbs', 'gbs-date'], ['lipidrx', 'lx-date'], ['glucoserx', 'gx-date'], ['hbvrx', 'hb-date1'], ['tdee', 'tdee-date'], ['bristol', 'bristol-date']]
  .forEach(([tool, id])=> t.eq(tool + ' 有日期欄位 ' + id, !!doc.getElementById(id), true));
// 複製圖片：有結果、有檢驗日期才能按；圖片資料不含處置建議
run({'fib-age': 50, 'fib-ast': 40, 'fib-alt': 40, 'fib-plt': 200, 'fib-date': ''}, 'fib-plt');
t.eq('FIB-4 沒填檢驗日期，圖片不能按', T.imgOk('fib4'), 'need-date');
doc.set({'fib-date': '2026-12-01'});
t.eq('FIB-4 填了檢驗日期，圖片可以按', T.imgOk('fib4'), 'ok');
t.eq('FIB-4 圖片資料', JSON.stringify(T.card('fib4')), JSON.stringify({value: '1.58', grade: 'mid', x: 1.5811388300841895, cuts: [1.3, 2.67],
  inputs: [['年齡', '50 歲'], ['血小板', '20 萬/μL'], ['AST', '40 U/L'], ['ALT', '40 U/L']]}));
run({height: 170, weight: 70}, 'weight');
t.eq('BMI 評估日期預設當日，圖片可以按', T.imgOk('bmi'), 'ok');
t.eq('BMI 24.2 圖片分級是過重', T.card('bmi').grade, 'over');
run({'meld-cr': 2, 'meld-bili': 3, 'meld-inr': 1.5, 'meld-na': 130, 'meld-date': ''}, 'meld-na');
t.eq('MELD 沒填檢驗日期，圖片不能按', T.imgOk('meld'), 'need-date');
t.eq('MELD-Na 26 圖片分級是高風險', T.card('meld').grade, 'high');
t.eq('GBS 只做文字不做圖片', T.imgOk('gbs'), 'none');
T.ocrApply('fib4', {age: 61, ast: 30, alt: 30, plt: 200}, '2026-11-20');
t.eq('截圖辨識帶入 FIB-4 檢驗日期', doc.getElementById('fib-date').value, '2026-11-20');
T.ocrApply('rfactor', {alt: 80, alp: 100}, '2026-11-21');
t.eq('截圖辨識帶入 R factor 檢驗日期', doc.getElementById('rf-date').value, '2026-11-21');
T.ocrApply('childpugh', {bil: 1, alb: 4, inr: 1}, '2026-11-22');
t.eq('截圖辨識帶入 Child-Pugh 檢驗日期', doc.getElementById('cp-date').value, '2026-11-22');
// 數值換算成分數：膽紅素 <2、2 至 3、>3；白蛋白 >3.5、2.8 至 3.5、<2.8；INR <1.7、1.7 至 2.3、>2.3
const pts = v=> { ['cp-bili', 'cp-alb', 'cp-pt'].forEach(id=> { const e = doc.getElementById(id); e.value = ''; delete e.dataset.manual; }); T.ocrApply('childpugh', v); return ['cp-bili', 'cp-alb', 'cp-pt'].map(id=> doc.getElementById(id).value).join(''); };
t.eq('分數：正常', pts({bil: 1.2, alb: 4.1, inr: 1.02}), '111');
t.eq('分數：中間', pts({bil: 2.5, alb: 3.0, inr: 2.0}), '222');
t.eq('分數：邊界', pts({bil: 3, alb: 2.8, inr: 2.3}), '222');
t.eq('分數：嚴重', pts({bil: 3.1, alb: 2.7, inr: 2.4}), '333');

// 降血脂給付（健保 2.6.1 表一）
const lxIds = ['lx-acs', 'lx-dm', 'lx-htn', 'lx-life3'];
const lx = v=> { const base = {'lx-sex': 'F', 'lx-age': 40, 'lx-hdl': 60, 'lx-tc': '', 'lx-tg': ''}; lxIds.forEach(id=> base[id] = false); run(Object.assign(base, v), 'lx-ldl'); return T.copy('lipidrx'); };
t.has('ACS、LDL 75', lx({'lx-acs': true, 'lx-ldl': 75}), '非常高風險'); t.has('ACS、LDL 75 表一', lx({'lx-acs': true, 'lx-ldl': 75}), '表一 符合');
t.has('ACS、LDL 65 未達 70', lx({'lx-acs': true, 'lx-ldl': 65}), '表一 未符合');
t.has('ACS 合併糖尿病', lx({'lx-acs': true, 'lx-dm': true, 'lx-ldl': 60}), '極高風險');
t.has('糖尿病、LDL 105', lx({'lx-dm': true, 'lx-ldl': 105}), '表一 符合'); t.has('糖尿病、LDL 95', lx({'lx-dm': true, 'lx-ldl': 95}), '表一 未符合');
t.has('無風險因子、LDL 165 先調整生活', lx({'lx-ldl': 165}), '表一 需先生活型態調整');
t.has('無風險因子、已調整生活', lx({'lx-ldl': 165, 'lx-life3': true}), '表一 符合');
// 115/12/1 修訂：Livalo 2 mg、Livalo OD 2 mg 移出「只適用表二」清單（改適用表一）；Zovastin、Livazebe HD 不必再滿 3 個月；PCSK9 新增 inclisiran
const lxMore = v=> { lx(v); return T.copyMore('lipidrx'); };
const lxTab1 = lxMore({'lx-htn': true, 'lx-life3': true, 'lx-ldl': 135}).split('\n').find(l=> l.startsWith('・可開立 statin'));
t.has('Livalo 改列表一', lxTab1.split('表二：')[0], 'Livalo 2 mg、OD 2 mg');
t.eq('只符合表一時不列表二品項', lxTab1.includes('表二：'), false);
// 測試環境的 plain() 取不到文字，卡片內容改看結果區的 HTML
const lxHtml = v=> { lx(v); return doc.getElementById('lipidrx-result').innerHTML; };
const lx6w = lxHtml({'lx-dm': true, 'lx-ldl': 105, 'lx-statin': '6w'});
t.has('statin 6 至 8 週：仍列 Zoliton 需滿 3 個月', lx6w, 'Zoliton');
t.eq('statin 6 至 8 週：Zovastin、Livazebe 不再列需滿 3 個月', /Zovastin|Livazebe/.test(lx6w), false);
t.has('PCSK9 符合時列出 inclisiran', lxHtml({'lx-dm': true, 'lx-ldl': 120, 'lx-event1y': true, 'lx-pcskPre': true}), 'inclisiran');

// 血脂、B 肝的複製文字：一行、日期只在結尾
const lxLine = (()=> { lx({'lx-dm': true, 'lx-ldl': 105}); doc.set({'lx-date': '2026-12-02'}); return T.copyLine('lipidrx'); })();
t.eq('血脂一行、日期只在結尾', [lxLine.includes('\n'), lxLine.split('2026-12-02').length - 1, lxLine.endsWith('（檢驗日期 2026-12-02）')].join(), 'false,1,true');
t.has('血脂列出 Ezetimibe 與 PCSK9 是否符合', lxLine, 'Ezetimibe ');
run({'hb-hbsag': true, 'hb-eag': 'N', 'hb-alt1': 90, 'hb-uln': 40, 'hb-dna': 30000, 'hb-date1': '2026-12-03'}, 'hb-alt1');
const hbLine = T.copyLine('hbvrx');
t.eq('B 肝一行、日期只在結尾', [hbLine.includes('\n'), hbLine.split('2026-12-03').length - 1, hbLine.endsWith('（檢驗日期 2026-12-03）')].join(), 'false,1,true');
t.has('B 肝列出符合的條件', hbLine, '符合條件：');

// 十年心血管風險（PREVENT 與 TwCCCC，算法在 lab/lab.js，不另寫）：preventr 範例病人，BMI 35 用 160 cm、89.6 kg
// TwCCCC 手算：年齡 50 → 3、女 0、BMI 35 → 2、SBP 160 → 4、LDL 120 → 1、HDL 45 → 3、不吸菸 0，共 13 分 → 1.9%
const cvBase = {'cv-sex': 'F', 'cv-age': 50, 'cv-tc': 200, 'cv-hdl': 45, 'cv-ldl': 120, 'cv-sbp': 160, 'cv-egfr': 90, 'cv-smoke': 'N',
  'cv-height': 160, 'cv-weight': 89.6, 'cv-a1c': '', 'cv-bptx': true, 'cv-dm': true, 'cv-statin': false, 'cv-cvd': false, 'cv-date': ''};
const cv = v=> { run(Object.assign({}, cvBase, v), 'cv-sbp'); return T.copyLine('cvrisk'); };
t.eq('心血管風險一行（檢驗日期未填）', cv({}),
  'PREVENT 10 年總心血管 14.7%、ASCVD 9.2%；TwCCCC 10 年冠心病 1.9%（13 分）｜女 50、TC 200、HDL 45、LDL 120、SBP 160（服降壓藥）、DM、不吸菸、eGFR 90、BMI 35.0（檢驗日期未填）');
t.has('心血管風險檢驗日期', cv({'cv-date': '2026-12-01'}), '（檢驗日期 2026-12-01）');
t.eq('心血管風險沒填檢驗日期，圖片不能按', (cv({}), T.imgOk('cvrisk')), 'need-date');
t.eq('心血管風險填了檢驗日期，圖片可以按', (cv({'cv-date': '2026-12-01'}), T.imgOk('cvrisk')), 'ok');
t.eq('心血管風險圖片主數值是 PREVENT 10 年總心血管', (cv({'cv-date': '2026-12-01'}), T.card('cvrisk').value), '14.7');
t.has('心血管風險圖片第二行是 TwCCCC', T.card('cvrisk').second, 'TwCCCC');
t.has('已有心血管疾病：次級預防不適用', (cv({'cv-cvd': true}), doc.getElementById('cv-msg').textContent), '次級預防');
t.eq('已有心血管疾病：不能複製', T.copyLine('cvrisk'), '');
t.has('30 歲：TwCCCC 不適用，PREVENT 照算', cv({'cv-age': 30}), 'TwCCCC 不適用（35 歲以上）');
t.has('缺 LDL：PREVENT 照算、TwCCCC 寫缺值', cv({'cv-ldl': ''}), 'TwCCCC 缺 LDL');
t.has('吸菸', cv({'cv-smoke': 'Y'}), '、吸菸、');
T.ocrApply('cvrisk', {tc: 210, hdl: 50, ldl: 130, egfr: 85, a1c: 6.1}, '2026-11-23');
t.eq('截圖辨識帶入心血管風險', ['cv-tc', 'cv-hdl', 'cv-ldl', 'cv-egfr', 'cv-a1c', 'cv-date'].map(id=> doc.getElementById(id).value).join(','), '210,50,130,85,6.1,2026-11-23');
const cvOcr = T.ocrRead('cvrisk', 'Cholesterol 200 mg/dL\nHDL-C 45\nLDL-C 120\neGFR 90 mL/min/1.73m2\nHbA1c 6.1 %');
t.eq('截圖文字讀出 eGFR 與 HbA1c', [cvOcr.egfr, cvOcr.a1c].join(','), '90,6.1');

// lab/lab.js：FIB-4 與 PREVENT
const L = loadGlobals(['lab/lab.js'], ['ckFib4', 'ckPrevent']);
const rows = (a, b, c)=> [{key: 'ast', raw: a}, {key: 'alt', raw: b}, {key: 'plt', raw: c}];
t.near('lab FIB-4', L.ckFib4(rows('40', '40', '200'), {age: 50}).v, 1.581, 0.001);
t.eq('lab FIB-4 與 calc 分級一致', L.ckFib4(rows('40', '40', '200'), {age: 50}).g, 1);
t.eq('lab FIB-4 血小板填 0 當缺值', !!L.ckFib4(rows('40', '40', '0'), {age: 50}).miss, true);
const pv = L.ckPrevent({sexOk: true, male: false, age: 50, tc: 200, hdl: 45, sbp: 160, bptx: true, dm: true, smoke: false, smokeSet: true, egfr: 90, bmi: 35});
t.near('PREVENT 10 年總心血管 14.7%', pv.cvd10 * 100, 14.7, 0.05); t.near('PREVENT 10 年 ASCVD 9.2%', pv.ascvd10 * 100, 9.2, 0.05);
t.near('PREVENT 30 年 53.0%', pv.cvd30 * 100, 53.0, 0.05); t.near('PREVENT 10 年心衰竭 8.1%', pv.hf10 * 100, 8.1, 0.05);

// weight/app.js：eGFR（CKD-EPI 2021）
const eg = (cr, age, sex)=> { const wd = makeDoc(); wd.set({'lab-cr': cr, 'p-age': age, 'p-gender': sex}); return pickFunction('weight/app.js', 'egfrEstimate', {WD: wd})(); };
t.near('eGFR 男 50 歲 Cr 1.0', eg(1.0, 50, 'M'), 91.7, 0.2); t.near('eGFR 女 60 歲 Cr 0.7', eg(0.7, 60, 'F'), 99.0, 0.3);

// 給付規定的最後查核日（calc/rules.js）：超過 RX_STALE_DAYS 天沒查，就請 aria 查健保署新公告後更新 checked
const RX = loadGlobals(['calc/rules.js'], ['RX_RULES', 'RX_STALE_DAYS', 'rxCheckedAgo']);
t.eq('查核天數：同一天', RX.rxCheckedAgo({checked: '2026-11-04'}, '2026-11-04'), 0);
t.eq('查核天數：40 天', RX.rxCheckedAgo({checked: '2026-11-04'}, '2026-12-14'), 40);
t.eq('查核天數：日期寫錯算過期', RX.rxCheckedAgo({checked: '2026/11/04'}, '2026-11-04') === Infinity, true);
const rxToday = process.env.RX_TODAY;   // 只在測試這個檢查本身時用：RX_TODAY=2027-01-01 node tests/calc.test.js 應該失敗
Object.entries(RX.RX_RULES).forEach(([k, r])=> {
  t.eq(k + ' 查核日格式 YYYY-MM-DD', /^\d{4}-\d{2}-\d{2}$/.test(r.checked), true);
  const ago = RX.rxCheckedAgo(r, rxToday);
  t.eq(k + ' 最後查核 ' + r.checked + '（' + ago + ' 天前）要在 ' + RX.RX_STALE_DAYS + ' 天內：超過就請 aria 查健保署新公告，確認後改 calc/rules.js 的 checked', ago <= RX.RX_STALE_DAYS, true);
});

// 病人版已拿掉（2026-12-09）：臨床計算只在工作台用，calc/index.html 只留轉址頁，
// 保留是因為已封存的 muzi-calc 與舊連結都指向 tools/calc/。?tool= 要帶過去，工作台照樣跳到該工具。
const fs = require('fs'), path = require('path');
const readT = f=> fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const entry = readT('calc/index.html');
t.eq('calc/index.html 是轉址頁：設定 hub-view 為 calc', /sessionStorage\.setItem\('hub-view', 'calc'\)/.test(entry), true);
t.eq('calc/index.html 轉址時帶上 ?tool=', /location\.replace\('\.\.\/' \+ location\.search\)/.test(entry), true);
t.eq('calc/index.html 不再載入畫面', /mountView\(|<script src=/.test(entry), false);
const view = readT('calc/view.html');
t.eq('view.html 不再有病人版頁首與 QR 彈窗', /id="qr-overlay"|id="qr-open"|class="header"/.test(view), false);
t.eq('app.js 不再綁 QR 彈窗', /qr-overlay|qr-open/.test(readT('calc/app.js')), false);
t.eq('app.js 不再有病人版分支（HUB）', /\bHUB\b/.test(readT('calc/app.js')), false);

// MELD-Na 截圖讀取：肌酸酐與鈉（UACR、Alb/Cre ratio、肌酸酐廓清率不能當成肌酸酐）
const mv = T.ocrRead('meld', 'Creatinine 1.2 mg/dL\nNa 135 mmol/L\nT-Bil 2.1 mg/dL\nINR 1.4');
t.eq('MELD 讀到肌酸酐', mv.cr, 1.2); t.eq('MELD 讀到鈉', mv.na, 135);
t.eq('MELD 讀到膽紅素', mv.bil, 2.1); t.eq('MELD 讀到 INR', mv.inr, 1.4);
t.eq('UACR 不當成肌酸酐', T.ocrRead('meld', 'UACR 25 mg/g\nCreatinine 0.9 mg/dL').cr, 0.9);
t.eq('Alb/Cre ratio 不當成肌酸酐', T.ocrRead('meld', 'Alb/Cre ratio 25 mg/g').cr, undefined);
t.eq('肌酸酐廓清率不當成肌酸酐', T.ocrRead('meld', 'Creatinine clearance 85 mL/min').cr, undefined);
t.eq('中文肌酸酐', T.ocrRead('meld', '肌酸酐 0.85 mg/dL').cr, 0.85);
// 腎功能分期截圖讀取：肌酸酐（Creatinine、Cr、Scr）、報告 eGFR、UACR（mg/mmol 換算成 mg/g，× 8.84）
const kv = T.ocrRead('ckd', '性別 男 年齡 66\nScr 1.42 mg/dL\neGFR 52 mL/min/1.73m2\nUACR 45 mg/g');
t.eq('腎功能讀到 Scr', kv.cr, 1.42); t.eq('腎功能讀到報告 eGFR', kv.egfr, 52); t.eq('腎功能讀到 UACR', kv.uacr, 45);
t.eq('腎功能讀到年齡與性別', [kv.age, kv.sex].join(','), '66,M');
t.eq('S-Cr 寫法', T.ocrRead('ckd', 'S-Cr 0.9 mg/dL').cr, 0.9);
t.eq('Micro Alb/Cr ratio 讀成 UACR', T.ocrRead('ckd', 'Micro Alb/Cr ratio 120 mg/g').uacr, 120);
t.eq('中文尿液微量白蛋白/肌酸酐比值', T.ocrRead('ckd', '尿液微量白蛋白/肌酸酐比值 35.5 mg/g\n肌酸酐 1.1 mg/dL').uacr, 35.5);
t.eq('中文白蛋白/肌酸酐不當成肌酸酐', T.ocrRead('ckd', '白蛋白/肌酸酐比值 35.5 mg/g').cr, undefined);
t.eq('中文蛋白/肌酸酐比值不當成 UACR', T.ocrRead('ckd', '尿蛋白/肌酸酐比值 150 mg/g').uacr, undefined);
t.eq('UACR mg/mmol 換算成 mg/g', T.ocrRead('ckd', 'UACR 5.0 mg/mmol').uacr, 44.2);
T.ocrApply('ckd', {cr: 1.42, egfr: 52, uacr: 45, age: 66, sex: 'M'}, '2026-12-01');
t.eq('截圖辨識帶入腎功能欄位', ['ckd-date', 'ckd-cr', 'ckd-egfr', 'ckd-uacr', 'ckd-age', 'ckd-sex'].map(id=> doc.getElementById(id).value).join(','), '2026-12-01,1.42,52,45,66,M');
T.ocrApply('meld', {cr: 1, bil: 1, inr: 1, na: 140}, '2026-11-23');
t.eq('截圖辨識帶入 MELD 檢驗日期', doc.getElementById('meld-date').value, '2026-11-23');
t.eq('截圖辨識帶入 MELD 肌酸酐', doc.getElementById('meld-cr').value, '1');

// 檢驗總覽：同一份報告交給每個工具既有的帶入函式，分成已判讀、還差一點、其他
{
  const O = loadCalc();
  const report = '姓名 王小明 性別 男 年齡 58 歲\nAST 45 U/L\nALT 50 U/L\nPLT 150 x10^3/uL\nALP 100 U/L\nT-Bil 1.2 mg/dL\nAlbumin 4.0 g/dL\nINR 1.1\n' +
    'Cholesterol 220 mg/dL\nHDL-C 45 mg/dL\nLDL-C 150 mg/dL\neGFR 80\nCreatinine 1.0 mg/dL\nNa 138 mmol/L';
  let s = O.T.overview(report);
  const near = tool=> (s.near.find(x=> x.tool === tool) || {}).text || '';
  t.eq('總覽：FIB-4 已判讀', s.done.includes('fib4'), true);
  t.eq('總覽：MELD-Na 已判讀', s.done.includes('meld'), true);
  t.eq('總覽：降血脂已判讀', s.done.includes('lipidrx'), true);
  t.eq('總覽：Child-Pugh 還差一點', near('childpugh'), '補腹水、肝性腦病變即可判定');
  t.eq('總覽：R factor 缺正常上限', near('rfactor'), '補 ALT 正常上限、ALP 正常上限即可判定');
  t.eq('總覽：心血管風險只差血壓（病史沒勾視為不抽菸）', near('cvrisk'), '補收縮壓即可判定');
  t.eq('總覽：GBS 不讀報告，放其他', s.other.includes('gbs'), true);
  t.eq('總覽：沒有 B 肝項目就沒有入口卡', s.hbv, false);
  t.eq('總覽：報告的年齡回填共用欄位', O.doc.getElementById('ov-age').value, '58');
  t.eq('總覽：報告的性別回填共用欄位', O.doc.getElementById('ov-sex').value, 'M');
  t.eq('總覽：讀到的數值帶進原工具欄位', O.doc.getElementById('fib-ast').value, '45');
  t.eq('總覽：肌酸酐帶進 MELD', O.doc.getElementById('meld-cr').value, '1');
  // 共用欄位補上收縮壓，心血管風險就判定
  O.run({'ov-sbp': 128}, 'ov-sbp');
  s = O.T.overviewState();
  t.eq('總覽：補收縮壓後心血管風險已判讀', s.done.includes('cvrisk'), true);
  t.eq('總覽：收縮壓推到心血管風險頁', O.doc.getElementById('cv-sbp').value, '128');
  // 共用病史推到各工具
  O.run({'ov-dm': true, 'ov-smoke': true}, 'ov-dm');
  t.eq('總覽：糖尿病推到降血脂', O.doc.getElementById('lx-dm').checked, true);
  t.eq('總覽：糖尿病推到心血管風險', O.doc.getElementById('cv-dm').checked, true);
  t.eq('總覽：抽菸推到心血管風險', O.doc.getElementById('cv-smoke').value, 'Y');
  // 手動改過的欄位不覆蓋
  const ag = O.doc.getElementById('fib-age'); ag.value = '61'; ag.dataset.manual = '1';
  O.run({'ov-age': 59}, 'ov-age');
  t.eq('總覽：不覆蓋手動改過的欄位', ag.value, '61');
  t.eq('總覽：年齡推到心血管風險', O.doc.getElementById('cv-age').value, '59');
  // 心血管疾病勾選時提示去降血脂頁補細項
  O.run({'ov-cvd': true}, 'ov-cvd');
  t.has('總覽：勾心血管疾病提示補細項', O.T.overviewState().cvdHint, '降血脂給付');
  // 複製病歷文字：醫療人員版沿用各工具單行格式與日期；病人版白話
  const staff = O.T.overviewCopy('staff');
  t.has('醫療人員版含 FIB-4 單行', staff, O.T.copyLine('fib4'));
  t.has('醫療人員版含 MELD-Na 單行', staff, O.T.copyLine('meld'));
  t.eq('醫療人員版不含還沒判定的工具', /Child-Pugh/.test(staff), false);
  const pat = O.T.overviewCopy('patient');
  t.has('病人版寫白話', pat, '肝臟纖維化');
  t.eq('病人版 LDL 目標不被括號截斷', /建議控制在低於 \d+ mg\/dL。/.test(pat), true);
  t.eq('病人版不寫 FIB-4 公式數值格式', /AST 45、ALT 50/.test(pat), false);
  // B 肝：報告有 HBsAg 或 HBV DNA 才出現入口卡
  s = O.T.overview('HBsAg 陽性\nHBV DNA 2500 IU/mL');
  t.eq('總覽：報告有 HBsAg 出現 B 肝入口卡', s.hbv, true);
}
// 空腹血糖截圖讀取：只認明寫空腹（AC、飯前、空腹、FBS、FPG）的，飯後與尿糖不當成空腹血糖
[['Glucose AC 112 mg/dL', 112], ['GLU-AC 98 70-99 mg/dL', 98], ['AC Sugar 105', 105], ['Sugar(AC) 126', 126],
 ['飯前血糖 101 mg/dL', 101], ['空腹血糖 99', 99], ['FBS 130 mg/dL', 130], ['FPG 100', 100], ['Glucose (AC) 95 mg/dL', 95]]
  .forEach(([text, want])=> t.eq('空腹血糖：' + text, T.ocrRead('mets', text).glu, want));
[['Glucose PC 180 mg/dL'], ['飯後血糖 160'], ['Urine Glucose 100'], ['尿糖 (-)']]
  .forEach(([text])=> t.eq('不是空腹血糖：' + text, T.ocrRead('mets', text).glu, undefined));
const msOcr = T.ocrRead('mets', '性別 女 年齡 52\nGlucose AC 108 mg/dL\nTriglyceride 180 mg/dL\nHDL-C 45 mg/dL\nHbA1c 5.9 %');
t.eq('代謝症候群截圖讀到 TG、HDL、HbA1c、性別', [msOcr.tg, msOcr.hdl, msOcr.a1c, msOcr.sex].join(','), '180,45,5.9,F');

// 代謝症候群（國健署五項，三項以上）與 MASLD（脂肪肝＋任一項心血管代謝條件）
{
  const M = loadCalc();
  const msBase = {'ms-sex': 'M', 'ms-waist': '', 'ms-sbp': '', 'ms-dbp': '', 'ms-glu': '', 'ms-tg': '', 'ms-hdl': '', 'ms-a1c': '',
    'ms-height': '', 'ms-weight': '', 'ms-bptx': false, 'ms-dmtx': false, 'ms-lipidtx': false, 'ms-fatty': false};
  const ms = v=> { M.run(Object.assign({}, msBase, v), 'ms-glu'); return M.T.mets() || {}; };
  let s = ms({'ms-waist': 95, 'ms-sbp': 120, 'ms-dbp': 80, 'ms-glu': 108, 'ms-tg': 180, 'ms-hdl': 50});
  t.eq('代謝症候群：腰圍、血糖、TG 三項符合', [s.mets, s.bad.join('、')].join('|'), 'yes|腰圍、空腹血糖、三酸甘油酯');
  t.has('代謝症候群複製文字', M.T.copy('mets'), '代謝症候群符合（3／5');
  s = ms({'ms-waist': 85, 'ms-sbp': 120, 'ms-dbp': 80, 'ms-glu': 108, 'ms-tg': 180, 'ms-hdl': 50});
  t.eq('代謝症候群：兩項未達', s.mets, 'no');
  s = ms({'ms-waist': 85, 'ms-sbp': 120, 'ms-dbp': 80, 'ms-glu': 95, 'ms-tg': 120, 'ms-hdl': 50, 'ms-bptx': true, 'ms-dmtx': true, 'ms-lipidtx': true});
  t.eq('代謝症候群：服藥算該項異常', [s.mets, s.bad.join('、')].join('|'), 'yes|空腹血糖、血壓、三酸甘油酯');
  s = ms({'ms-waist': 85, 'ms-height': 160, 'ms-weight': 70, 'ms-glu': 108, 'ms-tg': 180});
  t.eq('代謝症候群：腰圍未達、BMI ≧ 27 也算第一項', [s.mets, s.bad.join('、')].join('|'), 'yes|BMI 27.3、空腹血糖、三酸甘油酯');
  t.eq('BMI 顯示', M.doc.text('ms-bmi'), '27.3');
  const ms2 = {'ms-glu': 108, 'ms-tg': 180, 'ms-sbp': 120, 'ms-dbp': 80, 'ms-hdl': 50};   // 其他四項剛好兩項異常
  s = ms(Object.assign({'ms-height': 160, 'ms-weight': 70}, ms2));
  t.eq('代謝症候群：沒量腰圍、BMI ≧ 27 就算第一項', [s.mets, s.miss.join('、')].join('|'), 'yes|');
  s = ms(Object.assign({'ms-sex': '', 'ms-height': 160, 'ms-weight': 70}, ms2));
  t.eq('代謝症候群：BMI ≧ 27 不需要性別', s.bad.indexOf('BMI 27.3') >= 0, true);
  s = ms(Object.assign({'ms-waist': 95, 'ms-height': 160, 'ms-weight': 70}, ms2));
  t.eq('代謝症候群：腰圍與 BMI 都超標只算一項', [s.bad.length, s.bad[0]].join('|'), '3|腰圍');
  s = ms(Object.assign({'ms-height': 160, 'ms-weight': 60}, ms2));
  t.eq('代謝症候群：BMI 未達 27、沒有腰圍，請補腰圍', [s.mets, s.miss.join('、')].join('|'), 'miss|腰圍');
  s = ms(Object.assign({'ms-waist': 85, 'ms-height': 160, 'ms-weight': 60}, ms2));
  t.eq('代謝症候群：腰圍與 BMI 都未達，兩項不符合', s.mets, 'no');
  t.eq('BMI 有填就不提醒補身高體重', M.doc.text('ms-interp').includes('身高體重'), false);
  s = ms(Object.assign({'ms-waist': 85}, ms2));
  t.has('腰圍未達、沒填 BMI、差一項時提醒補身高體重', M.doc.text('ms-interp'), '身高體重');
  t.has('複製文字也註明 BMI 未填', M.T.copy('mets'), 'BMI 未填');
  s = ms({'ms-glu': 108, 'ms-tg': 180});
  t.eq('代謝症候群：兩項異常其他未填，尚無法判定', [s.mets, s.miss.join('、')].join('|'), 'miss|腰圍、血壓、HDL');
  s = ms({'ms-sex': 'F', 'ms-waist': 82, 'ms-hdl': 48, 'ms-glu': 101});
  t.eq('女性腰圍 80、HDL 50 的切點', s.bad.join('、'), '腰圍、空腹血糖、HDL');
  s = ms({'ms-sex': '', 'ms-hdl': 45, 'ms-glu': 90});
  t.eq('沒選性別：HDL 不判定', s.miss.indexOf('性別') >= 0, true);
  // TDEE 營養素：與減重報告同一算法（脂肪 25%、蛋白質 1.2 至 1.5 g/kg、其餘碳水；BMI ≧ 40 用調整體重）
  Object.assign(M.doc.getElementById('tdee-activity'), {options: [{text: '輕度活動（測試）'}], selectedIndex: 0});
  const TD = v=> { M.run(Object.assign({'tdee-sex': 'male', 'tdee-age': '40', 'tdee-height': '170', 'tdee-weight': '80', 'tdee-activity': '1.375'}, v), 'tdee-weight'); return M.T.copy('tdee'); };
  t.has('TDEE 營養素：80 kg', TD({}), '蛋白質 96 至 120 g、碳水 216 至 240 g、脂肪 50 g');
  t.has('TDEE 營養素：BMI 41.5 用調整體重', TD({'tdee-weight': '120'}), '蛋白質 93 至 117 g');
  t.has('TDEE 飲水同圖卡', M.doc.text('tdee-water'), '1,500 至 2,000 mL');
  // MASLD
  s = ms({'ms-glu': 90, 'ms-tg': 120, 'ms-hdl': 50, 'ms-sbp': 120, 'ms-dbp': 80, 'ms-waist': 85});
  t.eq('沒勾脂肪肝不判定 MASLD', s.masld, 'off');
  s = ms({'ms-fatty': true, 'ms-glu': 90, 'ms-tg': 120, 'ms-hdl': 50, 'ms-sbp': 120, 'ms-dbp': 80, 'ms-waist': 85, 'ms-a1c': 5.8});
  t.eq('MASLD：只有 HbA1c 5.8 也算血糖條件', [s.masld, s.conds.join('、')].join('|'), 'yes|HbA1c 5.8');
  s = ms({'ms-fatty': true, 'ms-glu': 90, 'ms-tg': 120, 'ms-hdl': 50, 'ms-sbp': 120, 'ms-dbp': 80, 'ms-height': 170, 'ms-weight': 68});
  t.eq('MASLD：亞洲 BMI 23 切點', [s.masld, s.conds.join('、')].join('|'), 'yes|BMI 23.5');
  s = ms({'ms-fatty': true, 'ms-glu': 90, 'ms-tg': 120, 'ms-hdl': 50, 'ms-sbp': 120, 'ms-dbp': 80, 'ms-waist': 85, 'ms-height': 170, 'ms-weight': 60});
  t.eq('MASLD：五項都沒有，非 MASLD', s.masld, 'no');
  s = ms({'ms-fatty': true, 'ms-glu': 90, 'ms-tg': 120, 'ms-hdl': 40, 'ms-sbp': 120, 'ms-dbp': 80, 'ms-waist': 85, 'ms-height': 170, 'ms-weight': 60});
  t.eq('MASLD：男性 HDL 剛好 40 算條件（共識用 ≦），代謝症候群不算（國健署用 <）', [s.masld, s.conds.join('、'), s.bad.indexOf('HDL') >= 0].join('|'), 'yes|HDL 40|false');
  s = ms({'ms-fatty': true, 'ms-glu': 90, 'ms-tg': 120, 'ms-hdl': 50, 'ms-sbp': 120, 'ms-dbp': 80, 'ms-waist': 85, 'ms-lipidtx': true});
  t.eq('MASLD：服降血脂藥只列一次', s.conds.join('、'), '服降血脂藥');
  t.eq('MASLD 判定才顯示到 FIB-4 按鈕', (ms({'ms-fatty': true, 'ms-glu': 110}), M.doc.getElementById('ms-gofib').hidden), false);
  t.has('MASLD 沒算 FIB-4 時提示去算', M.doc.text('ms-fib'), '到 FIB-4 頁');
  M.run({'fib-age': 50, 'fib-ast': 40, 'fib-alt': 40, 'fib-plt': 200}, 'fib-plt');
  t.has('MASLD 接上 FIB-4 中間值：安排彈性超音波', M.doc.text('ms-fib'), '彈性超音波');
  // 總覽：共用欄位與病史推到代謝症候群頁
  M.run({'ov-sex': 'F', 'ov-waist': 88, 'ov-sbp': 135, 'ov-dbp': 82, 'ov-htn': true, 'ov-lipidtx': true, 'ov-fatty': true}, 'ov-waist');
  t.eq('總覽：腰圍、血壓推到代謝症候群頁', ['ms-sex', 'ms-waist', 'ms-sbp', 'ms-dbp'].map(id=> M.doc.getElementById(id).value).join(','), 'F,88,135,82');
  t.eq('總覽：降血壓、降血脂、脂肪肝勾選推過去', ['ms-bptx', 'ms-lipidtx', 'ms-fatty'].map(id=> M.doc.getElementById(id).checked).join(), 'true,true,true');
  t.eq('總覽：降血脂藥也推到心血管風險', M.doc.getElementById('cv-statin').checked, true);
}

// 腎功能分期：CKD-EPI 2021（Inker LA et al. NEJM 2021）＋ KDIGO G／A 分期
{
  const K = loadCalc();
  const base = {'ckd-sex': 'M', 'ckd-age': '', 'ckd-cr': '', 'ckd-egfr': '', 'ckd-uacr': ''};
  const ck = v=> { K.run(Object.assign({}, base, v), 'ckd-cr'); return K.T.ckd() || {}; };
  [[1.0, 50, 'M', 91.69], [1.3, 65, 'M', 60.97], [0.8, 40, 'F', 95.46], [2.5, 70, 'F', 20.18], [0.6, 30, 'M', 133.18]]
    .forEach(([cr, age, sex, want])=> t.eq('CKD-EPI 2021：Cr ' + cr + '、' + age + ' 歲、' + sex, K.T.ckdEgfr(cr, age, sex).toFixed(2), want.toFixed(2)));
  [[95, 'G1'], [90, 'G1'], [89, 'G2'], [60, 'G2'], [59, 'G3a'], [45, 'G3a'], [44, 'G3b'], [30, 'G3b'], [29, 'G4'], [15, 'G4'], [14, 'G5']]
    .forEach(([g, want])=> t.eq('G 分期 eGFR ' + g, K.T.ckdG(g), want));
  [[10, 'A1'], [29.9, 'A1'], [30, 'A2'], [300, 'A2'], [301, 'A3']].forEach(([u, want])=> t.eq('A 分期 UACR ' + u, K.T.ckdA(u), want));
  let s = ck({'ckd-age': 65, 'ckd-cr': 1.6});
  t.eq('eGFR 四捨五入到整數並分期', [s.egfr, s.g].join(','), '48,G3a');
  t.eq('eGFR < 60 沒有 UACR：提示加驗', s.needUacr, true);
  t.has('畫面提示加驗 UACR', K.doc.text('ckd-interp'), '建議加驗 UACR 才能完成 KDIGO 分期');
  t.eq('沒有 UACR 不畫熱圖', K.doc.getElementById('ckd-heat').hidden, true);
  t.has('複製文字含 eGFR 與分期', K.T.copy('ckd'), 'eGFR 48');
  s = ck({'ckd-age': 65, 'ckd-cr': 1.6, 'ckd-uacr': 45});
  t.eq('有 UACR：A 分期與 KDIGO 風險', [s.a, s.risk].join(','), 'A2,high');
  t.eq('有 UACR 才畫熱圖', K.doc.getElementById('ckd-heat').hidden, false);
  t.has('熱圖標出本次那一格', K.doc.getElementById('ckd-heat').innerHTML, 'data-cell="G3a-A2" class="hit');
  t.eq('KDIGO 熱圖切點', ['G1-A1', 'G2-A2', 'G1-A3', 'G3a-A1', 'G3b-A1', 'G3b-A2', 'G4-A1', 'G5-A3'].map(c=> K.T.ckdRisk(...c.split('-'))).join(','),
    'low,mod,high,mod,high,vhigh,vhigh,vhigh');
  s = ck({'ckd-age': 50, 'ckd-cr': 1.0, 'ckd-egfr': 85});
  t.eq('報告 eGFR 並列', s.egfrRep, 85);
  t.has('報告 eGFR 與計算值不同時寫明差異來源', K.doc.text('ckd-cmp'), '不同公式');
  s = ck({'ckd-age': 50, 'ckd-cr': 1.0, 'ckd-egfr': 92});
  t.eq('數值相同時不寫差異說明', /不同公式/.test(K.doc.text('ckd-cmp')), false);
  s = ck({'ckd-age': 50, 'ckd-cr': 1.0});
  t.eq('eGFR ≥ 60 沒有 UACR 不提示加驗', s.needUacr, false);
  s = ck({'ckd-egfr': 52, 'ckd-uacr': 400});
  t.eq('沒填肌酸酐時依報告 eGFR 分期', [s.egfr, s.g, s.a, s.src].join(','), '52,G3a,A3,report');
  s = ck({'ckd-age': 16, 'ckd-cr': 1.0});
  t.eq('未滿 18 歲不計算', s.egfr, undefined);
  // 總覽：年齡、性別推到腎功能頁；eGFR < 60 時 CKD 顯示建議勾選，不自動勾
  K.run({'ov-age': 72, 'ov-sex': 'F'}, 'ov-age');
  t.eq('總覽年齡、性別推到腎功能頁', ['ckd-age', 'ckd-sex'].map(id=> K.doc.getElementById(id).value).join(','), '72,F');
  K.run({'ckd-uacr': '', 'ckd-egfr': '', 'ckd-cr': 1.5}, 'ckd-cr');
  let o = K.T.overviewState();
  t.eq('總覽：腎功能已判讀', o.done.includes('ckd'), true);
  t.has('總覽：eGFR < 60 建議勾選 CKD', o.ckdHint, '建議勾選');
  t.eq('總覽：CKD 不自動勾選', K.doc.getElementById('ov-ckd').checked, false);
  t.has('病人版寫白話', K.T.overviewCopy('patient'), '腎功能');
  K.run({'ckd-cr': 0.8}, 'ckd-cr');
  t.eq('總覽：eGFR ≥ 60 不提示', K.T.overviewState().ckdHint, '');
}

// 降血糖給付（GLP-1／SGLT2）：健保藥品給付規定 5.1、5.1.3.2（109/12/1 版與 116/1/1 版）、2.16。條文原文 2026-12-22 核對
{
  const G = loadCalc();
  const OLD = '2026-12-22', NEW = '2027-01-01';
  const ids = Array.from(new Set((readT('calc/view.html').match(/id="gx-[\w-]+"/g) || []).map(s=> s.slice(4, -1))))
    .filter(id=> id !== 'gx-ocrFile');
  t.eq('降血糖給付頁有欄位', ids.length > 20, true);
  const checks = new Set((readT('calc/view.html').match(/<input type="checkbox" id="gx-[\w-]+"/g) || []).map(s=> s.match(/id="([^"]+)"/)[1]));
  const gx = (on, vals)=> {
    if (!ids.length || !G.T.glucoserx) return {glp: {}, sglt2: {}, ckd: {}, hf: {}, miss: []};
    const v = {}; ids.forEach(id=> { v[id] = checks.has(id) ? false : ''; });
    on.split(' ').filter(Boolean).forEach(k=> { if (!checks.has('gx-' + k)) t.eq('有勾選欄位 gx-' + k, false, true); v['gx-' + k] = true; });
    Object.keys(vals || {}).forEach(k=> { v['gx-' + k] = vals[k]; });
    G.run(v, 'gx-a1c');
    return G.T.glucoserx();
  };
  const glp = (name, on, a1c, day, want, label)=> {
    const s = gx(on, {a1c: a1c, rxdate: day}).glp;
    t.eq('GLP-1：' + name, s.st, want);
    if (label) t.has('GLP-1 標籤：' + name, s.label, label);
    return s;
  };
  // 開立日期決定採用哪一版條文；空白＝今天
  t.eq('開立日期 2026-12-31 用現行版', gx('', {rxdate: '2026-12-31'}).ver, 'old');
  t.eq('開立日期 2027-01-01 起用新版', gx('', {rxdate: NEW}).ver, 'new');
  const today = new Date(), nowVer = today >= new Date(2027, 0, 1) ? 'new' : 'old';
  t.eq('開立日期空白依今天', gx('', {}).ver, nowVer);
  // 一般途徑：metformin 及/或 SU，併用任一類滿 6 個月，HbA1c 仍高於 8.5%
  glp('併用 DPP-4 滿 6 個月、8.6，需先停 DPP-4', 'dm met dpp4 dpp4-6', 8.6, OLD, 'part', '符合，需換藥');
  glp('併用胰島素滿 6 個月、8.6', 'dm met ins ins-6', 8.6, OLD, 'yes');
  glp('只用 SU 也算', 'dm su ins ins-6', 9, OLD, 'yes');
  glp('併用未滿 6 個月', 'dm met ins', 9, OLD, 'no');
  glp('沒有併用第二類藥', 'dm met', 9, OLD, 'no');
  glp('現行版 8.3', 'dm met ins ins-6', 8.3, OLD, 'no');
  t.has('GLP-1：現行版剛好 8.5 註明條文文字有歧義', glp('現行版剛好 8.5 保守列未符合', 'dm met ins ins-6', 8.5, OLD, 'no').txt, '8.5%以上');
  glp('新版 8.6', 'dm met ins ins-6', 8.6, NEW, 'yes');
  glp('新版 8.5 只有 Ozempic', 'dm met ins ins-6', 8.5, NEW, 'part', '限 Ozempic');
  glp('新版 8.1 只有 Ozempic', 'dm met ins ins-6', 8.1, NEW, 'part', '限 Ozempic');
  glp('新版 8.0 不符', 'dm met ins ins-6', 8.0, NEW, 'no');
  t.has('GLP-1：Ozempic 又在用 SGLT-2', glp('新版 8.3 併用 SGLT-2', 'dm met sglt2 sglt2-6', 8.3, NEW, 'part', '限 Ozempic').label, '需換藥');
  // 心血管途徑：不看 HbA1c 數字
  t.has('GLP-1：心血管途徑列出三種成分', glp('心肌梗塞、metformin 後未控制', 'dm met unctl mi', '', OLD, 'yes').txt, 'semaglutide');
  glp('心血管事件但沒勾未控制、7.5', 'dm met mi', 7.5, OLD, 'na', '需確認');
  glp('心血管事件、只用 SU 不算', 'dm su unctl mi', 7.5, OLD, 'no');
  t.has('GLP-1：現行版未明列 TIA', glp('現行版只有 TIA', 'dm met unctl tia', 7.5, OLD, 'no').txt, '116/1/1');
  glp('新版 TIA', 'dm met unctl tia', 7.5, NEW, 'yes');
  glp('新版有症狀周邊動脈疾病', 'dm met unctl pad', 7.5, NEW, 'yes');
  glp('心血管途徑正在用 SGLT-2', 'dm met unctl mi sglt2', 7.5, OLD, 'part', '需換藥');
  // 前提與缺資料
  glp('沒勾糖尿病', 'met', 9, OLD, 'na');
  glp('第 1 型', 'dm t1 met ins ins-6', 9, OLD, 'no');
  glp('沒有用藥史', 'dm', 9, OLD, 'na');
  t.eq('缺用藥史列在缺項', gx('dm', {a1c: 9}).miss.join('、'), '用藥史');
  t.has('GLP-1：尚未用藥先用 metformin', glp('尚未使用降血糖藥', 'dm naive', 9, OLD, 'no').txt, 'metformin');
  t.eq('GLP-1：缺 HbA1c', glp('缺 HbA1c', 'dm met ins ins-6', '', OLD, 'na').txt.includes('HbA1c'), true);
  // SGLT-2（5.1）：最大耐受劑量 metformin 仍無法理想控制，條文沒有 HbA1c 數字
  const sg = (on, a1c)=> gx(on, {a1c: a1c, rxdate: OLD}).sglt2;
  t.eq('SGLT-2：metformin 後未控制', sg('dm met unctl', 7.4).st, 'yes');
  t.eq('SGLT-2：metformin 後 8.6 視為未控制', sg('dm met', 8.6).st, 'yes');
  t.eq('SGLT-2：是否理想控制待醫師確認', [sg('dm met', 7.4).st, sg('dm met', 7.4).label].join(), 'na,需確認');
  t.has('SGLT-2：使用 DPP-4 中', sg('dm met unctl dpp4', 7.4).label, '擇一');
  t.has('SGLT-2：使用 GLP-1 中', sg('dm met unctl glp1', 7.4).label, '需換藥');
  t.eq('SGLT-2：沒用過 metformin', sg('dm su', 9).st, 'no');
  t.eq('SGLT-2：第 1 型', sg('dm t1 met unctl', 9).st, 'no');
  // SGLT-2 慢性腎臟病（2.16）：不以糖尿病為前提
  const kd = (on, egfr, uacr)=> gx(on, {egfr: egfr, uacr: uacr}).ckd;
  t.eq('CKD：全部符合', kd('ckdplan raas', 45, 300).st, 'yes');
  t.eq('CKD：邊界值算符合', [kd('ckdplan raas', 25, 200).st, kd('ckdplan raas', 60, 5000).st].join(), 'yes,yes');
  t.eq('CKD：數值超出範圍', [kd('ckdplan raas', 24, 300).st, kd('ckdplan raas', 61, 300).st, kd('ckdplan raas', 45, 199).st, kd('ckdplan raas', 45, 5001).st].join(), 'no,no,no,no');
  t.eq('CKD：數值符合、條件未勾', [kd('raas', 45, 300).st, kd('raas', 45, 300).label].join(), 'na,需確認');
  t.eq('CKD：排除情形與第 1 型', [kd('ckdplan raas ckdex', 45, 300).st, kd('ckdplan raas t1', 45, 300).st].join(), 'no,no');
  t.has('CKD：缺 UACR 說明補什麼', kd('ckdplan raas', 45, '').txt, 'UACR');
  // SGLT-2 心衰竭（2.16）
  const hf = (on, ef)=> gx(on, {lvef: ef}).hf;
  t.eq('心衰竭：LVEF 40', hf('nyha hfmed', 40).st, 'yes');
  t.eq('心衰竭：LVEF 45 要住院史或專科診斷', [hf('nyha hfmed', 45).label, hf('nyha hfmed hfdx', 45).st].join(), '需確認,yes');
  t.eq('心衰竭：LVEF 50', hf('nyha hfmed hfdx', 50).st, 'no');
  t.eq('心衰竭：LVEF 40.5 條文沒有規定', hf('nyha hfmed hfdx', 40.5).st, 'na');
  // 複製文字
  gx('dm met ins ins-6', {a1c: 8.3, rxdate: NEW, date: '2026-12-20'});
  t.has('複製：HbA1c', G.T.copyLine('glucoserx'), 'HbA1c 8.3');
  t.has('複製：GLP-1 結論', G.T.copyLine('glucoserx'), '限 Ozempic');
  t.has('複製：採用版本', G.T.copyLine('glucoserx'), '116/1/1');
  t.has('複製：檢驗日期', G.T.copyLine('glucoserx'), '檢驗日期 2026-12-20');
  t.eq('複製只有一行', /\n/.test(G.T.copyLine('glucoserx')), false);
  gx('', {a1c: 9}); t.eq('資料不足不能複製', G.T.copy('glucoserx'), '');
  // 截圖帶入
  let v = G.T.ocrRead('glucoserx', 'HbA1c 8.7 4.0-5.6 %\nGlucose AC 168 70-99 mg/dL\neGFR 48 >60 mL/min\nUACR 40 <3 mg/mmol') || {};
  t.eq('截圖：HbA1c、空腹血糖、eGFR、UACR 換算', [v.a1c, v.glu, v.egfr, v.uacr].join(), '8.7,168,48,353.6');
  G.T.ocrApply('glucoserx', v, '2026-12-18');
  t.eq('截圖帶入欄位', ['gx-a1c', 'gx-glu', 'gx-egfr', 'gx-uacr', 'gx-date'].map(id=> (G.doc.getElementById(id) || {}).value).join(), '8.7,168,48,353.6,2026-12-18');
  // 總覽
  const O = loadCalc();
  let o = O.T.overview('檢驗日期 2026-09-01\nHbA1c 5.6 4.0-5.6 %\nGlucose AC 92 70-99 mg/dL');
  t.eq('總覽：血糖正常放在其他', o.other.includes('glucoserx'), true);
  O.T.overview('檢驗日期 2026-12-18\nHbA1c 9.1 4.0-5.6 %\nGlucose AC 188 70-99 mg/dL');
  O.run({'ov-dm': true}, 'ov-dm');
  o = O.T.overviewState();
  t.eq('總覽：缺用藥史', (o.near.find(x=> x.tool === 'glucoserx') || {}).text, '補用藥史即可判定');
  t.eq('總覽：糖尿病推到降血糖給付頁', (O.doc.getElementById('gx-dm') || {}).checked, true);
  O.run({'gx-met': true, 'gx-ins': true, 'gx-ins-6': true, 'gx-rxdate': OLD}, 'gx-met');
  t.eq('總覽：補用藥史後已判讀', O.T.overviewState().done.includes('glucoserx'), true);
  t.has('總覽：醫療版附給付結論', O.T.overviewCopy('staff'), 'GLP-1 符合');
  t.has('總覽：病人版白話', O.T.overviewCopy('patient'), '糖化血色素');
  t.eq('總覽：病人版不寫條文編號', /5\.1/.test(O.T.overviewCopy('patient')), false);
  O.run({'ov-cvd': true}, 'ov-cvd');
  t.has('總覽：心血管提示含降血糖給付', O.T.overviewState().cvdHint, '降血糖給付');
}

// 開啟臨床計算預設停在臨床判讀第一項（檢驗總覽），2026-12-20 定案
t.eq('預設分類是臨床判讀', (readT('calc/app.js').match(/var DEFAULT_GROUP = '(\w+)'/) || [])[1], 'calc');
const viewHtml = readT('calc/view.html');
t.eq('檢驗總覽排在臨床計算第一個', /id="tabs-calc"[^>]*>\s*<button[^>]*data-tool="overview"/.test(viewHtml), true);
t.eq('總覽按鈕寫「複製病歷文字」', /data-ov-copy[^>]*>複製病歷文字</.test(viewHtml), true);
t.eq('總覽不做匯出至 HIS', /HIS/.test(viewHtml), false);

if(t.done()) process.exit(1);
console.log('全部通過');
