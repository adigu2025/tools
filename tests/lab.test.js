/* 共用檢驗判讀（lab/lab.js）的測試。用法（在 tools 資料夾）：node tests/lab.test.js
   健檢報告與減重報告都用這一份，改判讀規則時兩邊同時生效，所以單獨測。
   全部通過時最後一行是「全部通過」，結束碼 0。
   預期值依判讀標準寫（國健署、ADA 糖尿病前期、血脂 200/240、ALT 正常上限 3 倍），
   不是抄程式目前的輸出。FIB-4 與 PREVENT 在 calc.test.js。
   「異常」的切點 2026-12-22 定案，減重與健檢兩份報告相同：三酸甘油酯 200、尿酸 9、TSH 大於 10 或小於 0.1、
   eGFR 未滿 60（60 至未滿 90 列「注意」）、中度以上脂肪肝；幽門桿菌陽性與高風險腺瘤也列「異常」。 */
const {loadGlobals, pickFunction, pickConst, suite, makeDoc, read} = require('./load.js');
const t = suite('檢驗判讀');
const L = loadGlobals(['lab/lab.js'], ['ckNum', 'ckRoc', 'ckKeyOf', 'ckRefRange', 'ckFlag', 'ckNeg', 'ckJudge', 'ckParseRepLines', 'ckTwcccc', 'ckScaleFix', 'ckBarDef']);

// 數值與日期
t.eq('數值：一般', L.ckNum('5.6'), 5.6);
t.eq('數值：千分位', L.ckNum('4,500'), 4500);
t.eq('數值：小於符號', L.ckNum('<0.5'), 0.5);
t.eq('數值：後面接箭頭', L.ckNum('180 ↑'), 180);
t.eq('數值：文字', L.ckNum('Negative'), null);
t.eq('民國日期', L.ckRoc('115/10/27'), '2026-10-27');
t.eq('民國日期：補零', L.ckRoc('083/9/8'), '1994-09-08');
t.eq('民國日期：看不懂', L.ckRoc('2026-10-27'), '');

// 檢驗所代碼 → 項目
[['S-GOT', 'ast'], ['GPT', 'alt'], ['ALT', 'alt'], ['Cholesterol', 'tc'], ['T-CHO', 'tc'], ['HDL-C', 'hdl'], ['LDL-C', 'ldl'],
 ['Glucose AC', 'glu'], ['HbA1c', 'a1c'], ['BUN', 'bun'], ['Triglyceride', 'tg']]
  .forEach(([code, key])=> t.eq('代碼 ' + code, L.ckKeyOf(code), key));
t.eq('不認得的代碼', L.ckKeyOf('XYZ123'), '');

// 參考區間與 ↑↓
t.eq('區間 70-99', JSON.stringify(L.ckRefRange('70-99')), '{"lo":70,"hi":99}');
t.eq('區間 ≦50', JSON.stringify(L.ckRefRange('≦50')), '{"hi":50,"strict":false}');
t.eq('區間 <130 (見報告說明)', JSON.stringify(L.ckRefRange('<130 (見報告說明)')), '{"hi":130,"strict":true}');
t.eq('區間 >40', JSON.stringify(L.ckRefRange('>40')), '{"lo":40,"strict":true}');
t.eq('區間看不懂', L.ckRefRange('見報告說明'), null);
t.eq('≦50 時 50 不算高', L.ckFlag({raw: '50', ref: '≦50'}), '');
t.eq('≦50 時 51 算高', L.ckFlag({raw: '51', ref: '≦50'}), 'H');
t.eq('<130 時 130 算高', L.ckFlag({raw: '130', ref: '<130'}), 'H');
t.eq('70-99 時 65 算低', L.ckFlag({raw: '65', ref: '70-99'}), 'L');
t.eq('區間看不懂時沿用檢驗所標記', L.ckFlag({raw: '3', ref: '', labFlag: 'H'}), 'H');
t.eq('陰性：Negative', L.ckNeg('Negative'), true);
t.eq('陰性：(-)', L.ckNeg('(-)'), true);
t.eq('陽性：(+)', L.ckNeg('(+)'), false);

// 判讀：g 0 正常、1 注意、2 異常
const g = (key, raw, ref, P)=> L.ckJudge({key, raw: String(raw), ref: ref || ''}, P || {}).g;
t.eq('血糖 99', g('glu', 99), 0); t.eq('血糖 100', g('glu', 100), 1); t.eq('血糖 126', g('glu', 126), 2);
t.eq('A1c 5.6', g('a1c', 5.6), 0); t.eq('A1c 5.7', g('a1c', 5.7), 1); t.eq('A1c 6.5', g('a1c', 6.5), 2);
t.eq('總膽固醇 199', g('tc', 199), 0); t.eq('總膽固醇 200', g('tc', 200), 1); t.eq('總膽固醇 240', g('tc', 240), 2);
t.eq('TG 149', g('tg', 149), 0); t.eq('TG 150', g('tg', 150), 1); t.eq('TG 199', g('tg', 199), 1);
t.eq('TG 200 是異常', g('tg', 200), 2); t.eq('TG 500 是異常', g('tg', 500), 2);
t.eq('TG 499 給一般血脂建議', L.ckJudge({key: 'tg', raw: '499'}, {}).adv, 'lipid');
t.eq('TG 500 給胰臟炎建議', L.ckJudge({key: 'tg', raw: '500'}, {}).adv, 'tg500');
t.eq('LDL 190 寫出家族性高膽固醇血症', L.ckJudge({key: 'ldl', raw: '195'}, {}).d.includes('家族性'), true);
t.eq('HDL 45 男性正常', g('hdl', 45, '', {male: true}), 0); t.eq('HDL 45 女性偏低', g('hdl', 45, '', {male: false}), 1);
t.eq('ALT 依檢驗所上限 50：50 正常', g('alt', 50, '≦50'), 0);
t.eq('ALT 依檢驗所上限 50：150 注意', g('alt', 150, '≦50'), 1);
t.eq('ALT 依檢驗所上限 50：151 超過 3 倍', g('alt', 151, '≦50'), 2);
t.eq('ALT 沒有區間時上限用 40', g('alt', 41), 1);
t.eq('eGFR 90 正常', g('egfr', 90), 0); t.eq('eGFR 89 注意', g('egfr', 89), 1); t.eq('eGFR 60 注意', g('egfr', 60), 1);
t.eq('eGFR 59 異常', g('egfr', 59), 2); t.eq('eGFR 44 異常', g('egfr', 44), 2);
t.eq('eGFR 只報「>60」時看不出有沒有到 90，不列注意', g('egfr', '>60', '>60'), 0); t.eq('eGFR 報「<60」是異常', g('egfr', '<60'), 2);
t.eq('eGFR 60 至 89 的建議是每年追蹤，不是 3 個月內回診', L.ckJudge({key: 'egfr', raw: '75', ref: ''}, {}).adv, 'kidney1');
// 檢驗所另外列 MDRD 公式算的腎絲球過濾率時，切點要一樣，不可數值 52 還寫「正常」
[[95, 0], [89, 1], [60, 1], [59, 2]].forEach(([v, w])=> t.eq(`MDRD ${v}`, g('mdrd', v), w));
t.eq('MDRD 的位置長條和 eGFR 同一組切點', JSON.stringify((L.ckBarDef('mdrd', {}, {}) || {}).cuts), JSON.stringify(L.ckBarDef('egfr', {}, {}).cuts));
// 優品報告印的參考值是「≧60」，判讀改用 90，參考區間與 ↓ 也要跟著換，否則會印出「78、參考 ≥ 60、注意」
[['egfr', '78', '≧60', '≧90', 'L'], ['egfr', '95', '≧60', '≧90', ''], ['egfr', '<60', '≧60', '≧90', 'L'], ['mdrd', '78', '≧60', '≧90', 'L'],
 ['egfr', '>60', '≧60', '≧60', ''], ['egfr', '>60', '≧90', '≧60', ''], ['egfr', '>90', '≧60', '≧90', ''], ['cr', '1.05', '0.7-1.20', '0.7-1.20', '']].forEach(([key, raw, ref, want, flag])=>{
  const r = L.ckScaleFix({key, raw, ref});
  t.eq(`${key} ${raw} 檢驗所參考 ${ref}：報告上的參考區間`, r.ref, want);
  t.eq(`${key} ${raw} 檢驗所參考 ${ref}：↑↓`, L.ckFlag(r), flag);
});
t.eq('eGFR 只報「>60」時不畫位置（不知道在哪裡）', L.ckBarDef('egfr', {}, {raw: '>60'}), null);
t.eq('eGFR 未滿 60 的建議是回診複查', L.ckJudge({key: 'egfr', raw: '55', ref: ''}, {}).adv, 'kidney');
t.eq('尿酸 8.9', g('ua', 8.9, '3.4-7.0'), 1); t.eq('尿酸 9', g('ua', 9, '3.4-7.0'), 2);
t.eq('血色素 12.5 男性輕度貧血', g('hgb', 12.5, '', {male: true}), 1); t.eq('血色素 12.5 女性正常', g('hgb', 12.5, '', {male: false}), 0);
t.eq('血色素 9.5 異常', g('hgb', 9.5), 2);
t.eq('血小板 90 異常', g('plt', 90, '140-440'), 2);
t.eq('B 肝表面抗原陰性', g('hbsag', 'Negative'), 0); t.eq('B 肝表面抗原陽性', g('hbsag', 'Positive'), 1);
t.eq('B 肝表面抗體 10 以上有保護力', g('antihbs', 12), 0); t.eq('B 肝表面抗體 <10 沒有保護力', g('antihbs', 5), 1);
t.eq('沒有數值', g('glu', ''), -1);
t.eq('β-HCG 育齡女性升高要先確認懷孕', L.ckJudge({key: 'bhcg', raw: '30', ref: '<5'}, {female: true, age: 30}).pill, '需確認');

// 兩份報告的切點要一致：減重報告與健康紀錄表用 LAB_META，健檢報告用 ckJudge 與 ckBarDef，同一個數值不可判成不同等級
const F = loadGlobals(['kit/report-kit.js', 'forms/forms.js', 'lab/lab.js'], ['rGrade', 'LAB_META', 'ckJudge', 'ckBarDef', 'CK_MANUAL_REF']);
const PAIR = {ac: 'glu', hba1c: 'a1c', tcho: 'tc', tg: 'tg', hdl: 'hdl', ldl: 'ldl', alt: 'alt', ast: 'ast', cr: 'cr', egfr: 'egfr', ua: 'ua', tsh: 'tsh'};
const TRY = {ac: [99, 100, 125, 126], hba1c: [5.6, 5.7, 6.4, 6.5], tcho: [199, 200, 239, 240], tg: [149, 150, 199, 200, 499, 500], hdl: [39, 40, 49, 50],
  ldl: [129, 130, 159, 160, 190], alt: [35, 36, 50, 51, 105, 106, 150, 151], ast: [35, 36, 50, 51, 105, 106, 150, 151], cr: [.9, .91, 1.2, 1.21],
  egfr: [29, 30, 44, 45, 59, 60, 89, 90], ua: [5.7, 5.8, 7, 7.1, 8.9, 9, 9.1], tsh: [.09, .1, .26, .27, 4.2, 4.21, 10, 10.1]};
[true, false].forEach(male=> F.LAB_META(male).filter(x=> x.cuts).forEach(x=>{
  const key = PAIR[x.k], ref = [].concat(F.CK_MANUAL_REF[key]), rf = ref.length > 1 ? ref[male ? 0 : 1] : ref[0];
  TRY[x.k].forEach(v=>{
    const nm = `兩份報告一致：${x.zh} ${v}（${male ? '男' : '女'}）`, w = F.rGrade(v, x.cuts);
    const r = {key, raw: String(v), ref: rf};
    t.eq(nm, w, F.ckJudge(r, {male, female: !male}).g);
    const bar = F.ckBarDef(key, {male, female: !male}, r);
    if(bar) t.eq(nm + '，長條圖分區', F.rGrade(v, bar.cuts), w);
  });
  // 長條圖看得到每一個等級，刻度不可停在「異常」之前
  t.eq(`刻度涵蓋各等級：${x.zh}`, x.cuts.slice(0, -1).every(([lim])=> lim > x.scale[0] && lim < x.scale[1]), true);
}));

// 減重製作畫面欄位旁的偏高、偏低標示（LAB_REF）要和報告同一套切點：判讀為注意或異常的數值一定有標示，正常的沒有
const REF = pickConst('weight/app.js', 'LAB_REF');
[true, false].forEach(male=> F.LAB_META(male).filter(x=> x.cuts && REF[x.k]).forEach(x=> TRY[x.k].forEach(v=>{
  const m = REF[x.k], on = !!((m.hi && m.hi(v, male)) || (m.lo && m.lo(v, male)));
  t.eq(`欄位標示和報告一致：${x.zh} ${v}（${male ? '男' : '女'}）`, on, F.rGrade(v, x.cuts) >= 1);
})));

// 健檢的影像與內視鏡判讀等級
const ABD = pickConst('checkup/app.js', 'CK_ABD'), EGDPATH = pickConst('checkup/app.js', 'CK_EGDPATH');
t.eq('輕度脂肪肝 注意', ABD.fatty1.g, 1); t.eq('中度脂肪肝 異常', ABD.fatty2.g, 2); t.eq('重度脂肪肝 異常', ABD.fatty3.g, 2);
t.eq('胃鏡病理幽門桿菌陽性 異常', EGDPATH.hp.g, 2);
const colon = (mod, fam)=> pickFunction('checkup/app.js', 'ckColonNext', {CK: {mod}, ckNum: L.ckNum, ckFamCancer: ()=> !!fam,
  ckWhenOf: pickFunction('checkup/app.js', 'ckWhenOf')})();
const cg = (name, mod, g2, t2)=> { const r = colon(mod); t.eq('大腸鏡：' + name, r.g, g2); t.eq('大腸鏡：' + name + '的間隔', r.t, t2); };
cg('沒有瘜肉', {cHist: 'none'}, 0, '改為每 2 年糞便潛血檢查');
cg('低風險腺瘤 2 顆 6 mm', {cHist: 'tubular', cNum: '2', cSize: '6'}, 1, '3 至 5 年');
cg('腺瘤 12 mm', {cHist: 'tubular', cNum: '1', cSize: '12'}, 2, '3 年');
cg('腺瘤 3 顆', {cHist: 'tubular', cNum: '3', cSize: '5'}, 2, '3 年');
cg('進行性腺瘤', {cHist: 'advanced', cNum: '1', cSize: '8'}, 2, '3 年');
cg('鋸齒狀病灶合併分化不良', {cHist: 'ssldys', cNum: '1', cSize: '8'}, 2, '3 年');
cg('腺瘤 10 顆', {cHist: 'tubular', cNum: '10', cSize: '5'}, 2, '1 年');
cg('增生性瘜肉 12 mm', {cHist: 'hyper', cNum: '1', cSize: '12'}, 1, '3 至 5 年');
cg('腺瘤 25 mm 分片切除，不可降回注意', {cHist: 'tubular', cNum: '1', cSize: '25', cPiece: 'yes'}, 2, '6 個月');
cg('高風險腺瘤加清腸不佳，不可降回注意', {cHist: 'tubular', cNum: '1', cSize: '12', cPrep: 'poor'}, 2, '盡快重做大腸鏡');
cg('沒有瘜肉但清腸不佳', {cHist: 'none', cPrep: 'poor'}, 1, '盡快重做大腸鏡');
const modJ = mod=> pickFunction('checkup/app.js', 'ckModJudge', {CK: {mod}, ckNum: L.ckNum, ckColonNext: ()=> null, CK_CAR: {}, CK_EGD: {}, CK_EGDPATH: EGDPATH, CK_CDX: {}, CK_EGDPROC: {}, CK_CPROC: {}, CK_LUNG: {}})();
t.eq('碳 13 呼氣檢查陽性 異常', modJ({ubt: 'pos'})[0].g, 2); t.eq('碳 13 呼氣檢查陰性 正常', modJ({ubt: 'neg'})[0].g, 0);
t.eq('快速尿素酶檢查陽性 異常', modJ({egdProc: ['clo'], clo: 'pos'})[0].g, 2);
t.eq('糞便潛血陽性、還沒做大腸鏡 異常', modJ({fit: 'pos'})[0].g, 2);

// 評語草稿：同一個幽門桿菌感染由尿素酶、病理或呼氣檢查重複驗到，只提一次，不佔掉前三項的位置
const say = findings=> pickFunction('checkup/report.js', 'ckDraftComment', {})({findings, cv: {prevent: {}, tw: {}}});
const HP2 = [{g: 2, adv: 'colon', html: '<b>大腸鏡：管狀腺瘤（3 顆，最大 12 mm）</b>，高風險'}, {g: 2, adv: 'hp', html: '<b>胃鏡：快速尿素酶檢查陽性</b>，有幽門桿菌感染'},
  {g: 2, adv: 'hp', html: '<b>胃鏡病理：幽門桿菌陽性</b>'}, {g: 2, adv: 'lipid', html: '<b>三酸甘油酯 260</b>，達 200 以上'}];
t.eq('評語：幽門桿菌只提一次', say(HP2).includes('最需要優先處理的是大腸鏡管狀腺瘤、幽門桿菌陽性、三酸甘油酯 260。'), true);

// 減重治療分層：藥物治療為 BMI 30 以上，或 27 以上合併共病（腰圍超標本身不算共病）
const tier = (bmi, o)=> { const wd = makeDoc(); ['ms-waist', 'ms-bp', 'ms-glucose', 'ms-tg', 'ms-hdl'].forEach(id=> { wd.getElementById(id).checked = !!(o && o[id]); });
  wd.set({'b-weight': String(bmi), 'cm-note': (o && o.note) || ''});
  return pickFunction('weight/app.js', 'wTierAuto', {WD: wd, getTxChoices: ()=> (o && o.tx) || [], getHeightM: ()=> 1})(); };
t.eq('分層：BMI 23.9', tier(23.9), 0); t.eq('分層：BMI 24', tier(24), 1);
t.eq('分層：BMI 26 合併高血糖仍先做生活調整', tier(26, {'ms-glucose': true}), 1);
t.eq('分層：BMI 27 沒有共病', tier(27), 1); t.eq('分層：BMI 28 只有腰圍超標', tier(28, {'ms-waist': true}), 1);
t.eq('分層：BMI 27 合併血壓偏高', tier(27, {'ms-bp': true}), 2); t.eq('分層：BMI 28 有填共病症', tier(28, {note: '睡眠呼吸中止症'}), 2);
t.eq('分層：BMI 30', tier(30), 2); t.eq('分層：BMI 25 已選用藥', tier(25, {tx: ['wegovy']}), 2);
['weight/report.js', 'weight/view.html'].forEach(f=>{ const s = read(f).replace(/<br>/g, '');
  t.eq(f + ' 的藥物門檻文字', s.includes('BMI ≥ 30，或 BMI ≥ 27 合併共病'), true); t.eq(f + ' 沒有舊門檻', s.includes('BMI ≥ 24 合併代謝問題'), false);
  // 台灣肥胖醫學會第三版（2025 年 12 月）：BMI 24 至 27 要腰圍超標且有共病，先調整生活 3 至 6 個月
  t.eq(f + ' 的 BMI 24 至 27 條件', s.includes('BMI 24 至 27、腰圍超標且有共病者'), true); });

// 減重說法各處一致（2026-12-29，以減重門診衛教圖卡為準）：報告、健康紀錄表、用藥衛教寫同一件事時，重點字要一樣
const WARN = ['上腹劇痛延伸到背部', '右上腹痛合併發燒或眼白變黃', '吐到喝不下水', '排不出氣或大便', '突然看不清楚', '臉或喉嚨腫、呼吸困難', '先補充糖分'];
[['weight/app.js', '減重報告'], ['forms/forms.js', '健康紀錄表']].forEach(([f, n])=>{ const s = read(f);
  WARN.forEach(w=> t.eq(n + '的提早就醫：' + w, s.includes(w), true));
  t.eq(n + '的回診寫約每 4 週', s.includes('之後約每 4 週'), true); });
const wApp = read('weight/app.js'), wView = read('weight/view.html');
const tell = wApp.split('const MED_TELL')[1].split(/\r?\n/)[0];
['視網膜病變', '腎功能不佳', '麻醉或手術', '膽囊疾病'].forEach(w=> t.eq('用藥前主動告知：' + w, tell.includes(w), true));
t.eq('睡前 3 小時不進食', wApp.includes('睡前 3 小時不進食'), true);
t.eq('比較表沒有舊的 4 天註記', wView.includes('統一寫 4 天'), false);
t.eq('比較表順序同圖卡', wView.includes('<th>Mounjaro 猛健樂</th><th>Wegovy 週纖達</th><th>Rybelsus 瑞倍適</th>'), true);
// 2026-12-29 定案：維持劑量約 3 個月才評估藥效、先減 5% 再往 10%、所有人 3 個月抽血、營養素與飲水同一套
const plain = f=> read(f).replace(/<br>/g, '');
['weight/report.js', 'weight/view.html'].forEach(f=>{ t.eq(f + ' 的第三階：維持劑量約 3 個月', plain(f).includes('維持劑量約 3 個月，減重未達'), true);
  t.eq(f + ' 沒有舊的藥效評估時間', /藥物治療 3 個月，|最大劑量使用 3 個月/.test(plain(f)), false); });
['weight/report.js', 'weight/app.js', 'checkup/app.js'].forEach(f=> t.eq(f + ' 的階段目標', plain(f).includes('3 至 6 個月先減 5%，再往 10%'), true));
const eduFu = read('edu-src/weight.html').split('data-out="edu-follow-up-schedule"')[1].split('</section>')[0];
t.eq('圖卡：3 個月抽血是所有人', eduFu.includes('原本血糖、血脂或肝功能異常的人') || !eduFu.includes('每個人都要抽血'), false);
t.eq('代謝症候群第一項是腰圍或 BMI 27（2027-01-02 定案，照防治計畫書）', read('calc/app.js').includes('cm，或 BMI ≧ 27'), true);
t.eq('代謝症候群說明寫腰圍或 BMI 合計一項', read('calc/view.html').includes('腰圍或 BMI ≧ 27 合計一項'), true);
// 減重報告同一算法：腰圍或 BMI 27 合計一項；沒有 BMI 也沒有腰圍時，自動勾選要取消（打身高打到一半會短暫算出極大的 BMI）
const MSK = ['ms-waist', 'ms-bp', 'ms-glucose', 'ms-tg', 'ms-hdl'], MSB = Object.fromEntries(MSK.map(k=> [k, {}]));
const wMs = (v, o)=> { const wd = makeDoc(); MSK.forEach(k=> { wd.getElementById(k).checked = !!(o && o.on && o.on[k]); });
  wd.set(Object.assign({'p-gender': 'M', 'b-waist': '', 'b-height': '', 'b-weight': '', 'b-sbp': '', 'b-dbp': '', 'lab-ac': '', 'lab-tg': '', 'lab-hdl': ''}, v));
  const getHeightM = ()=> { const h = parseFloat(wd.getElementById('b-height').value); return h ? h / 100 : null; };
  const sug = pickFunction('weight/app.js', 'msSuggestions', {WD: wd, getHeightM}), man = {};
  if(o && o.old) pickFunction('weight/app.js', 'wRestoreMsManual', {MS_MANUAL: man, MS_BASIS: MSB, msSuggestions: sug})(o.old);
  pickFunction('weight/app.js', 'applyMsAuto', {WD: wd, MS_MANUAL: man, MS_BASIS: MSB, msSuggestions: sug})();
  return {hit: sug()['ms-waist'].hit, text: sug()['ms-waist'].text, on: wd.getElementById('ms-waist').checked}; };
const B27 = {'b-height': '160', 'b-weight': '70'}, B23 = {'b-height': '160', 'b-weight': '60'};
t.eq('減重報告：腰圍 85、BMI 27.3 算第一項', wMs(Object.assign({'b-waist': '85'}, B27)).on, true);
t.eq('減重報告：沒量腰圍、BMI 27.3 算第一項', wMs(B27).on, true);
t.eq('減重報告：實測依據寫出 BMI', wMs(B27).text.includes('BMI 27.3'), true);
t.eq('減重報告：沒選性別，BMI 27.3 也算', wMs(Object.assign({'p-gender': ''}, B27)).on, true);
t.eq('減重報告：腰圍 92、BMI 23.4 算第一項', wMs(Object.assign({'b-waist': '92'}, B23)).on, true);
t.eq('減重報告：腰圍 85、BMI 23.4 不算', wMs(Object.assign({'b-waist': '85'}, B23)).hit, false);
t.eq('減重報告：BMI 降到 27 以下又沒量腰圍，取消自動勾選', wMs(B23, {on: {'ms-waist': true}}).on, false);
t.eq('減重報告：舊紀錄沒量腰圍但有勾，保留勾選', wMs(B23, {on: {'ms-waist': true}, old: {'ms-waist': true}}).on, true);
['weight/report.js', 'weight/view.html'].forEach(f=> t.eq(f + ' 第一項寫腰圍或 BMI', read(f).replace(/<[^>]+>/g, '').includes('cm，或 BMI ≥ 27'), true));
t.eq('減重衛教圖卡第一項寫腰圍或 BMI', /<td>腰圍或 BMI<\/td><td>[^]{0,80}或 BMI 27 以上/.test(read('edu-src/weight.html')), true);
// 已勾選的卡片是深底，實測依據要跟著換淺色字；顏色寫在行內會蓋過樣式表，深色模式也讀不到
t.eq('實測依據的顏色不寫在行內', /note\.style\.color/.test(read('weight/app.js')), false);
t.eq('已勾選卡片的實測依據有自己的字色', /\.ms-item:has\(input:checked\) \.ms-basis\{color:rgba\(255,255,255,/.test(read('weight/view.html')), true);
t.eq('臨床計算營養素比例同減重報告', read('calc/view.html').includes('脂肪占總熱量 25%') && !read('calc/view.html').includes('碳水化合物 40%'), true);
t.eq('臨床計算飲水同圖卡', read('calc/view.html').includes('每日飲水 1,500 至 2,000 mL'), true);
t.eq('臨床計算的手術門檻', read('calc/view.html').includes('BMI ≥ 32.5 合併嚴重共病'), true);

// 報告逐列擷取：模擬優品 PDF 一頁（x 座標依頁寬 595）
const row = (y, ...cells)=> ({y, items: cells.map(([x, s])=> ({x, s}))});
const lines = [
  row(800, [40, '姓名：測試'], [200, '性別：女'], [300, '年齡：45歲']),
  row(780, [40, '收件日期：115/10/27'], [300, '報告日期：115/10/28']),
  row(760, [40, '檢驗項目'], [130, '中文名稱'], [260, '結果'], [360, '參考區間'], [470, '單位']),
  row(740, [40, '肝臟功能']),
  row(720, [40, 'S-GPT'], [130, '丙胺酸轉胺酶'], [260, '62 ↑'], [360, '≦35'], [470, 'U/L']),
  row(700, [40, 'Glucose AC'], [130, '飯前血糖'], [260, '95'], [360, '70-99'], [470, 'mg/dL']),
  row(680, [40, '[[ 報告說明 ]]'])
];
const rep = {rows: []};
L.ckParseRepLines(lines, rep, true, '');
t.eq('擷取：性別', rep.sex, 'F'); t.eq('擷取：年齡', rep.age, '45'); t.eq('擷取：收件日期', rep.date, '2026-10-27');
t.eq('擷取：列數（報告說明之後不算）', rep.rows.length, 2);
t.eq('擷取：ALT 數值去掉箭頭', rep.rows[0] && rep.rows[0].raw, '62');
t.eq('擷取：ALT 標記偏高', rep.rows[0] && rep.rows[0].labFlag, 'H');
t.eq('擷取：分組', rep.rows[0] && rep.rows[0].sec, '肝臟功能');
t.eq('擷取：血糖對到項目', rep.rows[1] && rep.rows[1].key, 'glu');

// 白血球與血小板的單位：有人習慣填 10³/µL（7.8），參考區間是 /µL（4000 至 11000），要先換成同一個單位再判讀
const fix = (key, raw, ref)=> L.ckScaleFix({key, raw, ref}).raw;
t.eq('單位：白血球 7.8 換成 7800', fix('wbc', '7.8', '4000-11000'), '7800');
t.eq('單位：白血球 12.35 換成 12350', fix('wbc', '12.35', '4000-11000'), '12350');
t.eq('單位：白血球 7800 不動', fix('wbc', '7800', '4000-11000'), '7800');
t.eq('單位：檢驗所本來就用 10³/µL 的不動', fix('wbc', '7.8', '4.0-11.0'), '7.8');
t.eq('單位：血小板 240000 換成 240', fix('plt', '240000', '140-440'), '240');
t.eq('單位：血小板 85 不動（真的偏低）', fix('plt', '85', '140-440'), '85');
t.eq('單位：其他項目不動', fix('hgb', '7.8', '13-17'), '7.8');
t.eq('單位：空白不動', fix('wbc', '', '4000-11000'), '');

// TwCCCC：35 至 39 歲女性、各項最低分，總分 0
const tw = L.ckTwcccc({sexOk: true, male: false, age: 36, bmi: 21, sbp: 105, ldl: 80, hdl: 85, smoke: false, smokeSet: true});
t.eq('TwCCCC 最低分', tw.pts, 0);
const tw2 = L.ckTwcccc({sexOk: true, male: true, age: 60, bmi: 27, sbp: 155, ldl: 160, hdl: 35, smoke: true, smokeSet: true});
t.eq('TwCCCC 60 歲吸菸男性：5＋3＋2＋3＋2＋4＋2', tw2.pts, 21);
t.eq('TwCCCC 已有心血管疾病不適用', !!L.ckTwcccc({cvd: true}).na, true);
t.eq('TwCCCC 缺值列出缺什麼', (L.ckTwcccc({sexOk: true, male: true, age: 50}).miss || []).includes('收縮壓'), true);

const bad = t.done();
console.log(bad ? `${bad} 項失敗` : '全部通過');
process.exit(bad ? 1 : 0);
