/* 報告邏輯情境測試：照看診時的操作順序點選與輸入，檢查報告文字、狀態燈與提醒對不對。
   用法（在 tools 資料夾）：
     node tests/drlin-logic.test.js            全部跑一次，列出沒過的項目
     node tests/drlin-logic.test.js --all      連通過的項目也列出來
   和 drlin-baseline.test.js 的差別：drlin-baseline.test.js 確認「改版前後文字相同」，這一支確認「文字本身合理」。
   修錯之前先在這裡加一個會失敗的案例，看到失敗再改 drlin/app.js。
   全部通過時最後一行是「全部通過」。 */
const fs = require('fs');
const path = require('path');
const { run, ROOT } = require('./drlin-page.js');
// 併入前在舊網址（report repo）存的七個組合，與當時套用後的報告文字。用來確認診間電腦裡的舊組合還能用，不可重新產生
const OLD = fs.readFileSync(path.join(__dirname, 'drlin-combos.json'), 'utf8').trim();

// ── 以下整個函式在頁面裡執行 ──
function probe() {
  const res = [];
  const $ = id => document.getElementById(id);
  const page = t => $('page-' + t);
  const rep = t => $(t + '-rtxt').value;
  const imp = t => (rep(t).split('IMPRESSION:')[1] || '').split('RECOMMENDATION:')[0].trim();
  const reco = t => (rep(t).split('RECOMMENDATION:')[1] || '').trim();
  const start = t => { showTool(t); window[t + 'Clear'](); };
  const type = (el, v) => { el = typeof el === 'string' ? $(el) : el; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
  const pick = (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
  const val = (t, v) => { const e = [...page(t).querySelectorAll('.ftag')].find(x => x.dataset.val === v); if (!e) throw new Error('找不到片語 ' + v); return e; };
  const has = (s, x, m) => { if (!(x instanceof RegExp ? x.test(s) : s.includes(x))) throw new Error((m || '應該有') + '「' + x + '」，實際：' + s.replace(/\n/g, '⏎').slice(0, 260)); };
  const not = (s, x, m) => { if (x instanceof RegExp ? x.test(s) : s.includes(x)) throw new Error((m || '不應該有') + '「' + x + '」，實際：' + s.replace(/\n/g, '⏎').slice(0, 260)); };
  const eq = (a, b, m) => { if (a !== b) throw new Error((m || '') + '應為「' + b + '」，實際「' + a + '」'); };
  const T = (name, fn) => { try { fn(); res.push([1, name]); } catch (e) { res.push([0, name, e.message]); } };
  // 腹超新版固定先寫肝臟大小、再寫回音；舊版是依點選順序
  const OLD_THY = OLD.text.thy.replace('Post-thyroidectomy — thyroid bed unremarkable. Thyroid nodule(s) identified. Cystic changes in cervical lymph node.', 'Thyroid nodule. Cystic changes in cervical lymph node. Post-thyroidectomy — thyroid bed unremarkable.');
  const OLD_CAR = OLD.text.car.replace(/IMPRESSION:\n.*/, 'IMPRESSION:\nRight CCA mild stenosis (<50%). Left ICA mild stenosis (<50%). Reversed flow. No significant carotid plaque identified. Borderline carotid IMT (0.8–1.0 mm). Intermediate cardiovascular risk. Left vertebral artery reversed flow (subclavian steal).');
  const OLD_ABD = s => s.replace('homogeneous echotexture; enlarged liver', 'enlarged liver; homogeneous echotexture');
  const TOOLS = ['abd', 'thy', 'car', 'egd', 'cfs', 'opd', 'cert'];
  // 換掉實際寫入剪貼簿的那一步，回傳被複製的文字；沒有複製就回傳 null
  const fakeCopy = fn => { const o = _doCopyBase; let got = null; _doCopyBase = (t, ok) => { got = t; ok(); }; try { fn(); } finally { _doCopyBase = o; } return got; };
  const RECO_ST = ['ast-areco', 'tst-treco', 'cst-creco2', 'est-ereco', 'cst-creco'];
  const recoInit = RECO_ST.map(id => $(id).className + '|' + $(id).textContent);
  // 甲狀腺、頸動脈共用：選片語、點圖新增、加病灶並填好欄位、必填提醒
  const uf = t => (k, v) => { const e = page(t).querySelector('[data-ak="' + k + '"][data-av="' + v + '"]'); if (!e) throw new Error('找不到選項 ' + k + '：' + v); e.click(); return e; };
  const tf = uf('thy'), kf = uf('car');
  const useg = (t, loc) => { const e = page(t).querySelector('[data-aseg="' + loc + '"]'); if (!e) throw new Error('圖上沒有 ' + loc); e.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
  const ules = (t, loc, o) => { useg(t, loc); Object.keys(o).forEach(k => /^(la|lb|lc|lnote)$/.test(k) ? type(t + '-' + k, o[k]) : [].concat(o[k]).forEach(v => uf(t)('l-' + k, v))); };
  const uask = t => repIssues(t).map(x => x.msg).join('、');
  const TR4 = { composition: 'solid or almost completely solid', echogenicity: 'hypoechoic', zero: 'zero' };
  const PL = { la: '2', echo: 'Calcified', surface: 'Smooth', sten: '<50%' };

  // ── 頸動脈 ──
  const carOk = () => { type('imt-rcca', '0.7'); kf('both', 'ok'); kf('vert', 'ok'); };
  T('甲狀腺、頸動脈：手改過的報告不可被後來的點選蓋掉', () => {
    [['thy', () => tf('gland', 'big')], ['car', () => kf('imt', 'mild')]].forEach(x => {
      start(x[0]); const o = $(x[0] + '-rtxt'); type(o.id, 'my text'); x[1](); eq(o.value, 'my text'); has(uask(x[0]), '後來選的沒有帶入'); window[x[0] + 'Clear'](); not(o.value, 'my text');
    });
  });
  T('頸動脈：IMT 1.2 mm 時，報告不可同時寫正常', () => {
    start('car'); type('imt-rcca', '1.2');
    has(rep('car'), 'R-CCA: 1.2 mm'); not(rep('car'), /IMT within normal limits/i); has(imp('car'), 'Increased carotid IMT');
  });
  T('頸動脈：IMT 0.9 mm 判為 borderline', () => {
    start('car'); type('imt-lica', '0.9'); has(imp('car'), 'Borderline carotid IMT'); not(rep('car'), /IMT within normal limits/i);
  });
  T('頸動脈：IMT 0.7 mm 維持正常', () => { start('car'); type('imt-rcca', '0.7'); has(imp('car'), 'Carotid IMT within normal limits'); has(rep('car'), 'R-CCA: 0.7 mm'); });
  T('頸動脈：判讀選 0.8 至 1.0 是 borderline，不是 increased', () => { start('car'); kf('imt', 'mild'); has(imp('car'), 'Borderline carotid IMT'); not(imp('car'), 'Increased carotid IMT'); });
  T('頸動脈：清掉 IMT 數值後回到還沒填，不留舊判讀', () => { start('car'); kf('ind', 'health examination'); type('imt-rcca', '1.2'); type('imt-rcca', ''); not(rep('car'), '1.2 mm'); not(imp('car'), 'IMT'); has(uask('car'), 'IMT'); });
  T('頸動脈：填了數值後仍可手動改判讀，並提醒兩者不同', () => { start('car'); type('imt-rcca', '0.85'); kf('imt', 'ok'); has(imp('car'), 'Carotid IMT within normal limits'); has(uask('car'), '判讀不同'); });
  T('頸動脈：沒看的項目不可自動寫正常，也擋下第一次複製', () => {
    start('car'); kf('ind', 'health examination'); not(rep('car'), /carotid flow normal|vertebral arteries normal|IMT within/); ['IMT', '右側血流', '左側血流', '椎動脈'].forEach(x => has(uask('car'), x));
    eq(fakeCopy(() => copyRpt('car-rtxt')), null, '第一次複製 ');
    carOk(); eq(uask('car'), ''); has(fakeCopy(() => copyRpt('car-rtxt')) || '', 'No significant carotid plaque identified');
  });
  T('頸動脈：斑塊沒選狹窄程度時，不可寫 <50%', () => { start('car'); useg('car', 'left ICA'); not(rep('car'), '<50%'); has(imp('car'), 'Left ICA plaque'); not(imp('car'), 'No significant carotid plaque'); });
  T('頸動脈：兩側血流正常一鍵選好，單側選異常就換掉那一側', () => {
    start('car'); kf('both', 'ok'); has(rep('car'), 'right carotid flow normal'); has(rep('car'), 'left carotid flow normal');
    kf('flowR', 'i3'); not(rep('car'), 'right carotid flow normal'); has(rep('car'), 'left carotid flow normal'); has(imp('car'), 'Right ICA severe stenosis (≥70%)');
  });
  T('頸動脈：≥70% 斑塊排最前，同側不可寫血流正常，血管科會診不自動寫', () => {
    start('car'); carOk(); ules('car', 'left CCA', PL); ules('car', 'right ICA', { la: '3', sten: '≥70%' });
    eq(imp('car').startsWith('Severe stenosis (≥70%) at right ICA with plaque, 3 mm'), true, imp('car')); not(rep('car'), 'right carotid flow normal'); eq(reco('car'), ''); has(uask('car'), '還沒選建議');
    kf('flowR', 'i3'); eq((imp('car').match(/severe stenosis/gi) || []).length, 1, '同一處狹窄寫的次數 ');
  });
  T('頸動脈：多顆 <50% 斑塊寫部位與最大顆', () => {
    start('car'); ules('car', 'right carotid bifurcation', PL); ules('car', 'left ICA', { la: '3.2', sten: '<50%' });
    has(imp('car'), 'Carotid plaques (right carotid bifurcation, left ICA), largest 3.2 mm at left ICA, all with stenosis <50%');
  });
  T('頸動脈：斑塊沒填的欄位不可留下「—」或多餘空白', () => { start('car'); useg('car', 'left ICA'); const l = rep('car').split('\n').find(x => /Plaque 1/.test(x)) || ''; has(l, 'Plaque 1'); not(l, '—'); not(l, /  | ,/); });
  T('頸動脈：刪除斑塊，報告立刻跟著變', () => { start('car'); useg('car', 'left ICA'); useg('car', 'left CCA'); has(rep('car'), 'Plaque 2'); page('car').querySelector('[data-adel="1"]').click(); not(rep('car'), 'Plaque 2'); });
  T('頸動脈：下一位病人後，斑塊、IMT、流速、椎動脈全部清空', () => {
    start('car'); const blank = rep('car'); carOk(); ules('car', 'right ICA', PL); type('car-rpsv', '150'); kf('vert', 'lrev'); type('cot-plaque', 'x'); kf('reco', 'm6'); carClear();
    eq(rep('car'), blank); eq(carS.les.length, 0); eq($('car-rpsv').value + $('imt-rcca').value + $('cot-plaque').value, '');
  });
  T('頸動脈：流速只寫數值與比值，不當成異常寫進 IMPRESSION', () => {
    start('car'); type('car-rpsv', '82'); type('car-redv', '25'); type('car-rcca', '60'); has(rep('car'), 'right ICA PSV 82 cm/s, EDV 25 cm/s'); has(rep('car'), 'ratio 1.4'); not(imp('car'), 'PSV');
    type('car-rpsv', '240'); has(uask('car'), 'PSV 240'); not(imp('car'), 'stenosis (');
  });
  T('頸動脈：血流異常寫進 IMPRESSION', () => { start('car'); kf('flow', 'turb'); has(imp('car'), 'Turbulent flow at carotid bifurcation'); });
  T('頸動脈：椎動脈選一側異常，不可再寫兩側正常；單純優勢不算異常', () => {
    start('car'); kf('vert', 'ok'); kf('vert', 'rdom'); has(rep('car'), 'bilateral vertebral arteries normal flow'); not(imp('car'), 'vertebral');
    kf('vert', 'lrev'); not(rep('car'), 'bilateral vertebral arteries normal'); has(imp('car'), 'Left vertebral artery reversed flow (subclavian steal)');
  });

  // ── 甲狀腺 ──
  T('甲狀腺：4 分是 TR4（ACR TI-RADS 2017）', () => { eq(tiCat(4).l, 'TR4'); eq(tiCat(3).l, 'TR3'); eq(tiCat(2).l, 'TR2'); eq(tiCat(6).l, 'TR4'); eq(tiCat(7).l, 'TR5'); });
  T('甲狀腺：一打開就是完整的正常報告，淋巴結沒看不寫', () => { start('thy'); has(rep('thy'), 'normal in size and shape'); eq(imp('thy').includes('No thyroid nodule identified'), true); not(rep('thy'), 'lymphadenopathy'); eq(uask('thy'), ''); });
  T('甲狀腺：4 分、1.6 cm 達 FNA 門檻，選了才寫建議', () => {
    start('thy'); ules('thy', 'mid right lobe', Object.assign({ la: '1.6', lb: '1.1' }, TR4));
    has(rep('thy'), 'TI-RADS score 4 (TR4'); eq(reco('thy'), ''); has(uask('thy'), '還沒選建議'); has($('thy-ed-t').textContent, 'FNA');
    tf('reco', 'ti'); has(reco('thy'), 'Nodule 1 (TR4, 1.6 cm): FNA recommended'); has(imp('thy'), 'Thyroid nodule, 1.6cm at mid right lobe, ACR TI-RADS TR4 (moderately suspicious)');
  });
  T('甲狀腺：TI-RADS 門檻邊界（TR3、TR4、TR5）', () => {
    const mk = (a, x) => Object.assign(THY_ITEM('isthmus'), { a: a, composition: 'solid or almost completely solid', echogenicity: 'hyperechoic or isoechoic', shape: 'wider than tall', margin: 'smooth', foci: ['none or comet-tail artifacts'] }, x);
    const t4 = { echogenicity: 'hypoechoic' }, t5 = { echogenicity: 'hypoechoic', shape: 'taller than wide' };
    [['2.5', {}, 'fna'], ['2.4', {}, 'fu'], ['1.4', {}, 'no'], ['1.5', t4, 'fna'], ['1.4', t4, 'fu'], ['0.9', t4, 'no'], ['1', t5, 'fna'], ['0.5', t5, 'fu'], ['0.4', t5, 'no']].forEach(x => eq(tiAct(mk(x[0], x[1])), x[2], x[0] + ' '));
  });
  T('甲狀腺：結節沒選特徵時，不可寫 TR1 良性', () => { start('thy'); useg('thy', 'isthmus'); not(rep('thy'), /TR\d/); has(imp('thy'), 'Thyroid nodule'); not(page('thy').querySelector('.sec-flow').textContent, 'TR1'); });
  T('甲狀腺：只選一部分特徵時，報告不下 TI-RADS 結論', () => { start('thy'); ules('thy', 'isthmus', { composition: TR4.composition, echogenicity: 'hypoechoic' }); has(rep('thy'), 'Composition: solid'); not(rep('thy'), /TR\d/); });
  T('甲狀腺：spongiform 直接算 0 分，其他特徵仍可選、已選的不清掉', () => {
    start('thy'); ules('thy', 'isthmus', { echogenicity: 'hypoechoic', composition: 'spongiform' }); has(rep('thy'), 'TI-RADS score 0 (TR1'); has(rep('thy'), 'Echo: hypoechoic');
    ['echogenicity', 'shape', 'margin', 'foci', 'zero'].forEach(k => eq(page('thy').querySelectorAll('[data-ak="l-' + k + '"]:disabled').length, 0, k + ' '));
    tf('l-shape', 'taller than wide'); tf('l-foci', 'macrocalcifications'); has(rep('thy'), 'Shape: taller than wide'); has(rep('thy'), 'macrocalcifications'); has(rep('thy'), 'TI-RADS score 0 (TR1');
  });
  T('甲狀腺：spongiform 改回實質，剛才選的特徵還在並計分', () => {
    start('thy'); ules('thy', 'isthmus', TR4); tf('l-composition', 'spongiform'); has(rep('thy'), 'TI-RADS score 0 (TR1'); tf('l-composition', TR4.composition); has(rep('thy'), 'TI-RADS score 4 (TR4');
  });
  T('甲狀腺：鈣化可以複選並相加', () => {
    start('thy'); ules('thy', 'isthmus', { composition: TR4.composition, echogenicity: 'hyperechoic or isoechoic', shape: 'wider than tall', margin: 'smooth', foci: ['macrocalcifications', 'punctate echogenic foci (microcalcifications)'] });
    has(rep('thy'), 'TI-RADS score 7 (TR5'); has(rep('thy'), /macrocalcifications.*punctate/);
  });
  T('甲狀腺：鈣化選「無」會取消其他鈣化，反過來也是', () => {
    start('thy'); ules('thy', 'isthmus', { composition: TR4.composition, echogenicity: 'hyperechoic or isoechoic', shape: 'wider than tall', margin: 'smooth', foci: ['macrocalcifications', 'none or comet-tail artifacts'] });
    has(rep('thy'), 'TI-RADS score 3 (TR3'); tf('l-foci', 'rim calcifications'); has(rep('thy'), 'TI-RADS score 5 (TR4'); not(rep('thy'), 'comet-tail');
  });
  T('甲狀腺：再點一次可以取消選項', () => { start('thy'); ules('thy', 'isthmus', { shape: ['taller than wide', 'taller than wide'] }); not(rep('thy'), 'taller than wide'); });
  T('甲狀腺：尺寸打 mm 換算成 cm，打字時就更新報告', () => { start('thy'); ules('thy', 'isthmus', { la: '12 mm', lb: '8mm' }); has(rep('thy'), 'size 1.2 x 0.8 cm'); });
  T('甲狀腺：尺寸大於 10 且沒寫單位時，不下建議並請確認單位', () => { start('thy'); ules('thy', 'isthmus', Object.assign({ la: '12' }, TR4)); tf('reco', 'ti'); not(reco('thy'), 'FNA'); has(uask('thy'), '單位'); });
  T('甲狀腺：刪除結節後報告立刻更新', () => { start('thy'); useg('thy', 'isthmus'); useg('thy', 'mid left lobe'); has(rep('thy'), 'Nodule 2'); page('thy').querySelector('[data-adel="1"]').click(); not(rep('thy'), 'Nodule 2'); });
  T('甲狀腺：備註有引號或角括號時不破壞畫面', () => { start('thy'); ules('thy', 'isthmus', { lnote: '"a" <b>' }); tf('l-shape', 'wider than tall'); eq($('thy-lnote').value, '"a" <b>'); eq($('thy-list').querySelectorAll('span b').length, 0); has(rep('thy'), '"a" <b>'); });
  T('甲狀腺：囊腫不算結節，也不要求 TI-RADS', () => { start('thy'); ules('thy', 'mid left lobe', { kind: 'cyst', la: '0.4' }); has(rep('thy'), 'one 0.4cm cystic lesion at mid left lobe'); has(imp('thy'), 'Thyroid cystic lesion'); has(imp('thy'), 'No thyroid nodule identified'); eq(uask('thy'), '適應症'); });
  T('甲狀腺：切除術後不可寫腺體正常', () => { start('thy'); tf('gland', 'post'); not(rep('thy'), /normal in size|normal echogenicity/); has(rep('thy'), 'post-thyroidectomy'); });
  T('甲狀腺：可疑淋巴結沒選建議時提醒，不自動寫切片', () => { start('thy'); tf('lymph', 'susp'); eq(reco('thy'), ''); has(uask('thy'), '淋巴結'); });
  T('甲狀腺：固定月數與逐顆 TI-RADS 建議只留一個', () => { start('thy'); tf('reco', 'm6'); tf('reco', 'ti'); eq(!!thyS.reco.m6, false); tf('reco', 'm12'); eq(!!thyS.reco.ti, false); });
  T('甲狀腺：下一位病人後全部清空', () => { start('thy'); const b = rep('thy'); ules('thy', 'isthmus', Object.assign({ la: '2', lnote: 'x' }, TR4)); tf('lymph', 'calc'); tf('reco', 'fna'); type('tot-gland', 'y'); thyClear(); eq(rep('thy'), b); eq(thyS.les.length, 0); eq($('thy-la').value + $('thy-lnote').value + $('tot-gland').value, ''); });
  T('甲狀腺：自由輸入換行後的文字要保留', () => {
    start('thy'); type('tot-gland', 'first line\nsecond line'); has(rep('thy'), 'first line; second line');
  });

  // ── 腹超 ──
  const af = (k, v) => { const e = page('abd').querySelector('[data-ak="' + k + '"][data-av="' + v + '"]'); if (!e) throw new Error('找不到選項 ' + k + '：' + v); e.click(); return e; };
  const aseg = loc => { const e = page('abd').querySelector('[data-aseg="' + loc + '"]'); if (!e) throw new Error('腹部圖沒有 ' + loc); e.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
  const ales = (loc, o) => { aseg(loc); Object.keys(o).forEach(k => k === 'cm' || k === 'note' ? type('abd-l' + k, o[k]) : af('l-' + k, o[k])); };
  const aask = () => repIssues('abd').map(x => x.msg).join('、');
  T('腹超：一打開就是完整的正常報告，不提醒也能複製', () => {
    start('abd'); eq(aask(), ''); eq(abdHold(), false);
    ['1. LIVER: normal size; homogeneous echotexture; no focal lesion.', '2. GALLBLADDER AND BILE DUCT: gallbladder normal; CBD within normal limits.', '3. PANCREAS: pancreas unremarkable.', '5. KIDNEYS: right kidney unremarkable; left kidney unremarkable.', '6. OTHER FINDINGS: no ascites; aorta normal caliber.'].forEach(x => has(rep('abd'), x));
  });
  T('腹超：點圖新增病灶，寫出肝段與大小', () => {
    start('abd'); ales('S6', { cm: '2' }); has(rep('abd'), 'normal size; homogeneous echotexture; One 2cm simple cyst at S6.'); not(rep('abd'), 'no focal lesion'); eq(imp('abd'), 'Hepatic cyst.');
    ales('S8', { cm: '1' }); has(imp('abd'), 'Hepatic cysts.');
  });
  T('腹超：結節與腫塊的結論帶大小與部位，而且放在囊腫、脂肪肝前面', () => {
    start('abd'); af('echo', 'f2'); ales('S2', { cm: '1' }); ales('S6', { kind: 'nod', echo: 'hypoechoic', cm: '1.5' }); ales('S8', { kind: 'mass', cm: '4' });
    has(rep('abd'), 'One 1.5cm hypoechoic nodule at S6'); has(rep('abd'), 'One 4cm tumor (suspicious for malignancy) at S8');
    eq(imp('abd'), 'Liver tumor, 4cm at S8 (suspicious for malignancy). Liver nodule, 1.5cm at S6. Moderate fatty liver. Hepatic cyst.');
  });
  T('腹超：多發病灶寫最大的大小，結論用複數', () => {
    start('abd'); ales('S6', { cm: '2', multi: 'multi', pos: 'both lobes' }); has(rep('abd'), 'Multiple simple cysts in both lobes, up to 2cm'); eq(imp('abd'), 'Hepatic cysts.');
  });
  T('腹超：膽囊瘜肉依大小決定結論', () => {
    [['0.4', 'Gallbladder polyp (0.4cm).'], ['0.5', 'Gallbladder polyp (0.5cm, surveillance recommended).'], ['0.9', 'Gallbladder polyp (0.9cm, surveillance recommended).'], ['1', 'Gallbladder polyp (1cm, surgical consultation recommended).']].forEach(x => {
      start('abd'); ales('gb', { kind: 'polyp', cm: x[0] }); eq(imp('abd'), x[1]); has(rep('abd'), 'One ' + x[0] + 'cm gallbladder polyp;');
    });
    start('abd'); ales('gb', { kind: 'polyp', cm: '0.4' }); ales('gb', { kind: 'polyp', cm: '1.2' }); eq(imp('abd'), 'Gallbladder polyps (largest 1.2cm, surgical consultation recommended).');
  });
  T('腹超：結石沒填大小不可自己寫 0.5cm，先擋下複製', () => {
    start('abd'); aseg('gb'); not(rep('abd'), /\dcm/); has(aask(), '大小'); eq(abdHold(), true); has(page('abd').querySelector('.rep-warn').textContent, '仍要複製');
    eq(fakeCopy(() => copyRpt('abd-rtxt')), null); has(fakeCopy(() => abdGo('force')) || '', 'gallbladder stone'); type('abd-lcm', '0.8'); eq(abdHold(), false); has(rep('abd'), 'One 0.8cm gallbladder stone with posterior acoustic shadowing');
  });
  T('腹超：選異常就取消同段正常，取消後正常回來', () => {
    start('abd'); af('cbd', 'dil'); not(rep('abd'), 'CBD within normal'); has(rep('abd'), 'gallbladder normal; dilated CBD'); af('cbd', 'dil'); has(rep('abd'), 'CBD within normal limits');
    af('rk', 'hydro'); has(rep('abd'), 'right hydronephrosis; left kidney unremarkable'); af('rk', 'ok'); has(rep('abd'), 'right kidney unremarkable; left');
    af('spl', 'acc'); has(rep('abd'), 'spleen normal in size and echotexture; accessory spleen');
  });
  T('腹超：膽囊切除後不能再加膽囊病灶，原本的也移除', () => {
    start('abd'); ales('gb', { cm: '1' }); af('gb', 'chol'); not(rep('abd'), 'stone'); aseg('gb'); eq(abdS.les.length, 0); has(rep('abd'), 'post-cholecystectomy (gallbladder absent); CBD within normal limits');
  });
  T('腹超：整段的正常都取消，要提醒而不是自己寫正常', () => {
    start('abd'); af('pan', 'ok'); not(rep('abd'), 'PANCREAS'); has(aask(), '胰臟'); eq(abdHold(), true); type('aot-pan', 'partly obscured'); eq(abdHold(), false);
  });
  T('腹超：建議不會自動寫，重要異常沒選建議只提醒', () => {
    start('abd'); ales('S6', { kind: 'mass', cm: '3' }); eq(reco('abd'), ''); has(aask(), '建議'); eq(abdHold(), false); af('reco', 'refer'); not(aask(), '建議');
    af('reco', 'm6'); af('reco', 'm3'); not(reco('abd'), '6 months'); has(reco('abd'), 'in 3 months');
  });
  T('腹超：血管瘤與各器官的腫塊都可以選回音', () => {
    start('abd'); ales('S6', { kind: 'hem', cm: '2' }); af('l-echo', 'hyperechoic'); has(rep('abd'), 'One 2cm hyperechoic hemangioma at S6');
    aseg('rk'); af('l-kind', 'mass'); af('l-cm', '3'); af('l-echo', 'hypoechoic'); has(rep('abd'), 'One 3cm hypoechoic right renal mass');
  });
  T('腹超：不適用的欄位停用，換器官時清掉不適用的內容', () => {
    start('abd'); aseg('rk'); eq(page('abd').querySelector('[data-ak="l-kind"][data-av="polyp"]').disabled, true); eq(page('abd').querySelector('[data-ak="l-echo"]').disabled, true);
    aseg('S6'); af('l-kind', 'nod'); af('l-echo', 'hypoechoic'); af('l-kind', 'cyst'); not(rep('abd'), 'hypoechoic');
  });
  T('腹超：換病人全部清空', () => {
    start('abd'); const clean = rep('abd'); ales('S6', { cm: '2', note: 'septated' }); af('pan', 'ok'); af('reco', 'refer'); type('aot-kid', 'x'); abdClear();
    eq(rep('abd'), clean); eq(abdS.les.length, 0); eq(Object.keys(abdS.hide).length, 0); eq($('abd-lnote').value, '');
  });
  T('腹超：舊組合的細項面板轉成病灶，備註照原字', () => {
    start('abd'); abdFromOld({ d: [], v: { aS: { liver: { 'normal size': 'ok', __Lnod__: 'warn' }, gb: { 'CBD within normal limits': 'ok' }, pan: {}, spl: {}, kid: { 'left kidney unremarkable': 'ok' }, aoth: {} }, fattyGrade: 'moderate', gbCholType: 'chronic',
      abdPlusItems: { Lnod: [{ echo: 'hypoechoic', note: '1.2cm at S5' }], Rkcyst: [{ note: '' }] }, gbStoneItems: [{ type: 'sludge', note: '' }], gbPolyItems: [{ type: 'p59', note: '' }], abdRecoSel: ['Repeat abdominal ultrasound in 6 months for follow-up.'] } });
    abdDraw(); abdAutoPreview(); const s = rep('abd');
    ['moderate fatty liver', 'One hypoechoic nodule 1.2cm at S5', 'right renal cyst', 'gallbladder sludge', 'gallbladder polyp', 'contracted gallbladder', 'left kidney unremarkable', 'in 6 months'].forEach(x => has(s, x)); not(aask(), 'S5：大小');
  });
  T('腹超：自由輸入換行後的文字要保留', () => {
    start('abd'); type('aot-liver', 'hepatic lesion A\nhepatic lesion B'); has(rep('abd'), 'hepatic lesion A; hepatic lesion B');
  });
  T('腹超：每個器官的換行都要保留', () => {
    ['gb', 'pan', 'spl', 'kid', 'aoth'].forEach(o => { start('abd'); type('aot-' + o, 'xx alpha\nyy beta'); has(rep('abd'), 'xx alpha; yy beta', o + ' 段應該有'); });
  });
  T('腹超：脂肪肝加上自由輸入的異常，兩個都進 IMPRESSION', () => {
    start('abd'); af('echo', 'f2'); type('aot-liver', 'biloma at S6');
    has(imp('abd'), 'Moderate fatty liver'); has(imp('abd'), 'Biloma at S6');
  });
  T('腹超：自由輸入用 One 開頭也要進 IMPRESSION', () => {
    ['liver', 'gb', 'pan', 'spl', 'kid'].forEach(o => { start('abd'); type('aot-' + o, 'One 2cm calcified lesion'); has(imp('abd'), 'One 2cm calcified lesion', o + ' 段應該有'); });
  });
  T('腹超：面板病灶不可在 IMPRESSION 重複', () => {
    start('abd'); aseg('S6'); const s = imp('abd'); has(s, /cyst/i); not(s, /^One |\. One /);
  });
  T('腹超：完全正常時維持原本結論', () => { start('abd'); has(imp('abd'), 'No significant abnormality'); });

  // ── 胃鏡、大腸鏡 ──
  T('胃鏡：EJ 段自由輸入的異常要進 IMPRESSION', () => {
    start('egd'); type('eot-ej', 'submucosal lesion just below EJ'); has(imp('egd'), /submucosal lesion just below EJ/i);
  });
  T('胃鏡：段落標題後面沒有多餘空白', () => { start('egd'); not(rep('egd'), /:  \S/); });
  T('胃鏡：建議欄自由輸入補句點', () => { start('egd'); type('eot-ereco', 'Repeat EGD in 1 year'); has(rep('egd'), /Repeat EGD in 1 year\./); });
  // ef：點某一組的選項；eseg：點上消化道圖新增病灶；eles：新增一顆並填好
  const ef = (k, v) => { const e = page('egd').querySelector('[data-ek="' + k + '"][data-ev="' + v + '"]'); if (!e) throw new Error('找不到選項 ' + k + '：' + v); e.click(); return e; };
  const eseg = loc => { const e = page('egd').querySelector('[data-eseg="' + loc + '"]'); if (!e) throw new Error('胃圖沒有 ' + loc); e.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
  const ask = () => repIssues('egd').map(x => x.msg).join('、');
  const eles = (loc, o) => { eseg(loc); Object.keys(o).forEach(k => ef('l-' + k, o[k])); };
  T('胃鏡：一打開就是正常報告，沒有提醒', () => {
    start('egd'); has(rep('egd'), 'Adequate prep; Without sedation'); has(rep('egd'), 'No obvious mucosa lesion nor mass along the lumen'); has(imp('egd'), 'No significant abnormality');
  });
  T('胃鏡：點圖新增瘜肉，寫部位、壁位、大小、處置', () => {
    start('egd'); eles('antrum', { cm: '0.5', wall: 'anterior wall', paris: '0-Is', tx: 'biopsy' });
    has(rep('egd'), 'antrum'); has(rep('egd'), 'anterior wall'); has(rep('egd'), '0.5'); has(rep('egd'), '0-Is'); has(imp('egd'), /gastric polyp/i); has(imp('egd'), 's/p biopsy');
  });
  T('胃鏡：沒選處置不寫切片，潰瘍、黏膜下病灶、疑似惡性都一樣', () => {
    ['polyp', 'ulcer', 'sml', 'mal'].forEach(k => { start('egd'); eles('antrum', { kind: k }); not(rep('egd').toLowerCase(), 'biopsy', k + '：'); });
  });
  T('胃鏡：選未處理就不寫處置', () => { start('egd'); eles('antrum', { cm: '0.5', tx: 'none' }); not(rep('egd').toLowerCase(), 'biopsy'); not(ask(), '處置'); });
  T('胃鏡：沒填大小或處置先擋複製', () => {
    start('egd'); eseg('antrum'); has(ask(), '大小'); has(ask(), '處置'); eq(egdHold(), true); has(ask(), '仍要複製');
    ef('l-cm', '0.5'); ef('l-tx', 'biopsy'); eq(egdHold(), false);
  });
  T('胃鏡：潰瘍用 Forrest、瘜肉用 Paris', () => {
    start('egd'); eles('antrum', { kind: 'ulcer', cm: '1.0', forrest: 'III', tx: 'biopsy' }); has(rep('egd'), /Forrest.*III/); not(rep('egd'), 'Paris');
  });
  T('胃鏡：食道病灶寫在食道段、十二指腸病灶寫在十二指腸段', () => {
    start('egd'); eles('lower third', { cm: '0.3', tx: 'biopsy' }); has(imp('egd'), /esophageal polyp/i); eles('bulb', { cm: '0.4', tx: 'biopsy' }); has(imp('egd'), /duodenal polyp/i);
  });
  T('胃鏡：選異常就取消同段正常', () => {
    start('egd'); ef('la', 'A'); not(rep('egd'), 'No obvious mucosa lesion nor mass'); has(rep('egd'), 'Mucosal breaks < 5 mm'); ef('sto', 'antral'); not(imp('egd'), 'No significant abnormality');
  });
  T('胃鏡：換病人全部清空', () => {
    start('egd'); const clean = rep('egd'); eles('antrum', { cm: '0.5', tx: 'biopsy' }); ef('la', 'B'); ef('rut', 'POSITIVE'); ef('reco', 'hp'); type('eot-ej', 'x'); type('egdn-band', '3');
    egdClear(); eq(rep('egd'), clean); eq(egdS.les.length, 0); eq($('eot-ej').value, ''); eq(page('egd').querySelectorAll('[data-ek="la"].sel-ok').length, 0);
  });
  T('胃鏡：舊的常用組合轉換後內容都在', () => {
    start('egd'); egdClear();
    egdFromOld({ d: [], v: { egdSel: { prep: ['fair preparation', 'performed under conscious sedation'], esoph: [], ej: [], stomach: [], duo: [], eoth: [], ereco: [] }, laGrade: 'B', rutResult: 'POSITIVE',
      egdMlState: { gpolyp: { lesions: [{ grade: '0-Is', cm: '0.5', cm2: '', loc: 'antrum', loc2: 'anterior wall', procs: [] }] } } } });
    egdDraw(); egdAutoPreview();
    has(rep('egd'), 'Fair prep; Conscious sedation'); has(rep('egd'), 'Mucosal breaks > 5 mm'); has(rep('egd'), 'POSITIVE'); has(rep('egd'), '0.5'); not(rep('egd').toLowerCase(), 'biopsy'); egdClear();
  });
  // ── 大腸鏡（點大腸圖，2026-12-30 改版） ──
  // cf：點某一組的選項；cseg：點大腸圖的部位新增病灶；les：新增一顆並填好
  const cf = (k, v) => { const e = page('cfs').querySelector('[data-ck="' + k + '"][data-cv="' + v + '"]'); if (!e) throw new Error('找不到選項 ' + k + '：' + v); e.click(); return e; };
  const cseg = loc => { const e = page('cfs').querySelector('[data-seg="' + loc + '"]'); if (!e) throw new Error('大腸圖沒有 ' + loc); e.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
  const les = (loc, o) => { cseg(loc); Object.keys(o).forEach(k => cf('l-' + k, o[k])); };
  T('大腸鏡：一打開就是預設值', () => {
    start('cfs');
    has(rep('cfs'), '* Bowel preparation: good (BBPS 6: right 2, transverse 2, left 2)'); has(rep('cfs'), '* Insertion level: cecum');
    has(rep('cfs'), 'Rectum and Anus: internal hemorrhoids (grade 2, prolapse with spontaneous reduction).');
    eq(imp('cfs'), 'Internal hemorrhoids (grade 2, prolapse with spontaneous reduction).'); not(rep('cfs'), 'Sedation'); has(rep('cfs'), 'insertion time 5 min; withdrawal time 9 min'); not(rep('cfs'), 'RECOMMENDATION');
  });
  T('大腸鏡：清腸分三段給分，總分與等級自動算', () => {
    start('cfs'); cf('bb1', '3'); cf('bb2', '3'); has(rep('cfs'), 'excellent (BBPS 8: right 2, transverse 3, left 3)');
    cf('bb0', '0'); cf('bb1', '1'); cf('bb2', '1'); has(rep('cfs'), 'inadequate (BBPS 2: right 0, transverse 1, left 1), repeat exam recommended');
  });
  T('大腸鏡：內痔再點一次取消，全部清除後回到預設', () => {
    start('cfs'); cf('hemo', 'int2'); has(rep('cfs'), 'Rectum unremarkable.'); has(imp('cfs'), 'No significant abnormality');
    cfsClear(); has(imp('cfs'), 'grade 2');
  });
  T('大腸鏡：一顆瘜肉的句子與印象', () => {
    start('cfs'); cf('hemo', 'int2'); les('S-colon', { cm: '0.5', paris: '0-Is', nice: 'NICE 2', tx: 'cold snare polypectomy', full: 'complete resection', ret: 'specimen retrieved' });
    has(rep('cfs'), '2. Rectum and Anus'); has(rep('cfs'), '1. Colon: One 0.5cm Paris 0-Is (sessile, broad-based) NICE 2 polypoid lesion at S-colon, s/p cold snare polypectomy, complete resection, specimen retrieved.');
    eq(imp('cfs'), 'Colon polyp at S-colon s/p cold snare polypectomy.');
  });
  T('大腸鏡：印象依處置分組，直腸另外寫', () => {
    start('cfs'); cf('hemo', 'int2');
    les('A-colon', { cm: '0.5', tx: 'cold snare polypectomy' }); les('T-colon', { cm: '0.4', tx: 'cold snare polypectomy' }); les('S-colon', { cm: '0.2', tx: 'biopsy' }); les('rectum', { cm: '0.3', tx: 'biopsy' });
    eq(imp('cfs'), 'Colon polyps at A-colon, T-colon s/p cold snare polypectomy; at S-colon s/p biopsy. Rectal polyp s/p biopsy.');
  });
  T('大腸鏡：沒選處置不可自動寫切片', () => { start('cfs'); les('S-colon', { cm: '0.5' }); not(rep('cfs'), 'biopsy'); });
  T('大腸鏡：病理未回只寫暫定間隔，取消等病理才寫風險分類', () => {
    start('cfs'); les('S-colon', { cm: '1.0', paris: '0-Ip', nice: 'NICE 2', tx: 'hot snare polypectomy' });
    has(reco('cfs'), 'Pending pathology report.'); has(reco('cfs'), 'Tentative surveillance colonoscopy interval: 3 years, to be confirmed after pathology report.'); not(reco('cfs'), /risk/i);
    cf('reco', 'pend'); not(reco('cfs'), 'Tentative'); not(reco('cfs'), 'Pending'); has(reco('cfs'), /high-risk/i);
  });
  T('大腸鏡：全部 NICE 1 不自動帶間隔，混合時只算其他顆', () => {
    start('cfs'); for (let i = 0; i < 3; i++) les('S-colon', { cm: '1.2', nice: 'NICE 1', tx: 'biopsy' });
    eq(reco('cfs'), 'Pending pathology report.'); les('A-colon', { cm: '0.4', nice: 'NICE 2', tx: 'biopsy' }); has(reco('cfs'), 'interval: 3–5 years');
  });
  T('大腸鏡：10 顆以上 1 年，手動點過間隔就不再改', () => {
    start('cfs'); for (let i = 0; i < 10; i++) les('S-colon', { cm: '0.4', nice: 'NICE 2', tx: 'biopsy' });
    has(reco('cfs'), 'interval: 1 year'); cf('reco', 'high'); has(reco('cfs'), 'interval: 3 years'); les('A-colon', { cm: '0.4', nice: 'NICE 2', tx: 'biopsy' }); has(reco('cfs'), 'interval: 3 years'); not(reco('cfs'), '1 year,');
  });
  T('大腸鏡：潰瘍、黏膜下、疑似惡性', () => {
    start('cfs'); cf('hemo', 'int2'); cseg('D-colon'); cf('l-kind', 'ulcer'); cf('l-cm', '0.8'); cf('l-forrest', 'III'); cf('l-tx', 'biopsy');
    has(rep('cfs'), 'One Forrest III (Clean ulcer base) ulcer around 0.8cm at D-colon, s/p biopsy'); has(imp('cfs'), 'Colon ulcer at D-colon s/p biopsy');
    cseg('rectum'); cf('l-kind', 'sml'); cf('l-cm', '1.0'); cf('l-tx', 'bite-on-bite biopsy');
    has(rep('cfs'), 'One submucosal lesion 1.0cm at rectum, s/p bite-on-bite biopsy'); has(imp('cfs'), 'Rectal submucosal lesion s/p bite-on-bite biopsy');
    cseg('A-colon'); cf('l-kind', 'mal'); cf('l-cm', '2.0'); cf('l-paris', '0-III'); cf('l-nice', 'NICE 3'); cf('l-tx', 'biopsy');
    has(rep('cfs'), 'One suspicious malignancy (Paris 0-III NICE 3) 2.0cm at A-colon, s/p biopsy'); has(imp('cfs'), 'Colon suspicious malignancy at A-colon s/p biopsy'); eq(reco('cfs'), 'Pending pathology report.');
  });
  T('黏膜下病灶切片後可以選止血（胃鏡、大腸鏡）', () => {
    start('egd'); eles('antrum', { kind: 'sml', cm: '1.0', tx: 'bite-on-bite biopsy' }); ef('l-hs', 'hemostasis with hemoclip'); has(rep('egd'), 's/p bite-on-bite biopsy, s/p hemostasis with hemoclip');
    start('cfs'); cseg('rectum'); cf('l-kind', 'sml'); cf('l-cm', '1.0'); cf('l-tx', 'bite-on-bite biopsy'); cf('l-hs', 'hemostasis with hemoclip'); has(rep('cfs'), 's/p bite-on-bite biopsy, s/p hemostasis with hemoclip');
  });
  T('大腸鏡：改種類時，不適用的分類與處置要清掉', () => {
    start('cfs'); les('S-colon', { cm: '0.5', paris: '0-Is', nice: 'NICE 2', tx: 'cold snare polypectomy', full: 'complete resection' }); cf('l-kind', 'ulcer');
    not(rep('cfs'), 'Paris'); not(rep('cfs'), 'snare'); not(rep('cfs'), 'complete resection');
  });
  T('大腸鏡：漏大小、處置、鎮靜先擋複製，按「仍要複製」才放行', () => {
    start('cfs'); les('S-colon', { paris: '0-Is' });
    eq(fakeCopy(() => copyRpt('cfs-rtxt')), null, '漏填時複製'); eq(fakeCopy(() => copyRpt('cfs-rtxt')), null, '連按第二次'); const w = [...page('cfs').querySelectorAll('.rep-warn')].map(e => e.textContent).join('');
    has(w, '鎮靜'); has(w, '第 1 顆 乙狀結腸：大小'); has(w, '第 1 顆 乙狀結腸：處置'); has(w, '仍要複製');
    const got = fakeCopy(() => page('cfs').querySelector('.rep-warn [data-go="force"]').click()); has(got || '', 'S-colon');
    start('cfs'); cf('sed', 'performed without sedation'); has(fakeCopy(() => copyRpt('cfs-rtxt')) || '', 'COLONOSCOPY');
  });
  T('大腸鏡：手改過的報告不再擋複製', () => {
    start('cfs'); type('cfs-rtxt', 'my own report'); eq(fakeCopy(() => copyRpt('cfs-rtxt')), 'my own report'); cfsClear();
  });
  T('大腸鏡：點未填項目跳到那一顆', () => {
    start('cfs'); les('A-colon', { tx: 'biopsy' }); les('S-colon', { cm: '0.5', tx: 'biopsy' });
    [...page('cfs').querySelectorAll('.rep-warn button')].find(e => e.textContent.includes('第 1 顆')).click(); eq(cfsS.cur, 0);
  });
  T('大腸鏡：全部完整、已回收只補切除的病灶；刪除病灶', () => {
    start('cfs'); les('A-colon', { cm: '0.5', tx: 'cold snare polypectomy' }); les('S-colon', { cm: '0.2', tx: 'biopsy' }); cf('allok', '1');
    eq((rep('cfs').match(/complete resection, specimen retrieved/g) || []).length, 1); page('cfs').querySelectorAll('[data-del]')[0].click(); not(rep('cfs'), 'A-colon'); has(rep('cfs'), 'S-colon');
  });
  T('大腸鏡：大小可自己輸入，只收數字', () => { start('cfs'); cseg('S-colon'); type('cfs-lcm', '3.5'); has(rep('cfs'), 'One 3.5cm'); type('cfs-lcm', 'abc'); has(rep('cfs'), 'One __cm'); });
  T('大腸鏡：到達位置用 cm 輸入時取代部位', () => { start('cfs'); type('cfs-ins-cm', '45'); has(rep('cfs'), '* Insertion level: 45cm level'); cf('ins', 'cecum'); has(rep('cfs'), '* Insertion level: cecum'); eq($('cfs-ins-cm').value, ''); });
  T('大腸鏡：更多片語（末端迴腸、結腸炎、異物、止血、未完成、EMR）', () => {
    start('cfs'); cf('hemo', 'int2'); cf('term', 'terminal ileum unremarkable'); has(rep('cfs'), '1. Terminal ileum: terminal ileum unremarkable.'); has(imp('cfs'), 'No significant');
    cf('term', 'backwash ileitis'); not(rep('cfs'), 'terminal ileum unremarkable'); has(imp('cfs'), 'Backwash ileitis.');
    cf('colitis', 'mild'); cf('colitis', 'severe'); has(imp('cfs'), 'Severe colitis'); not(rep('cfs'), 'mild colitis'); cf('colitis', 'ischemic'); has(imp('cfs'), 'Ischemic colitis');
    cf('rx', 'rectal proctitis'); has(imp('cfs'), 'Rectal proctitis'); cf('fb', 'snare'); has(imp('cfs'), 'Foreign body retrieval');
    cf('heal', 'epi'); cf('heal', 'clip'); type('chemo-clipN', '2'); has(rep('cfs'), 'total 6mL'); has(rep('cfs'), '2 hemoclips were applied'); has(imp('cfs'), 'Endoscopic hemostasis with epinephrine injection + hemoclips');
    cf('inc', 'food stasis'); cf('inc', 'patient intolerance'); has(imp('cfs'), 'Incomplete colonoscopy due to food stasis, patient intolerance'); cf('emr', '1'); has(rep('cfs'), 'submucosal injection & lifting');
  });
  T('大腸鏡：憩室、黑變與自由輸入', () => {
    start('cfs'); cf('hemo', 'int2'); cf('muc', 'diverticulosis of colon'); cf('muc', 'melanosis'); type('cot-polyp', 'lipoma at T-colon'); type('ind-free-cfs', 'weight loss'); cf('ind', 'polyp surveillance');
    eq(imp('cfs'), 'Diverticulosis of colon. Melanosis coli. Lipoma at T-colon.'); has(rep('cfs'), 'Indication: polyp surveillance; weight loss'); has(rep('cfs'), 'Others: lipoma at T-colon.');
  });
  T('大腸鏡：草稿還原後，畫面與報告都回來', () => {
    start('cfs'); cf('sed', 'performed under conscious sedation'); les('S-colon', { cm: '0.5', tx: 'biopsy' }); const before = rep('cfs'), d = JSON.parse(JSON.stringify(draftMake())); cfsClear(); draftPending = d; draftRestore(); showTool('cfs');
    eq(rep('cfs'), before); eq(page('cfs').querySelectorAll('.cfs-li').length, 1); eq(page('cfs').querySelector('[data-ck="sed"][aria-pressed="true"]').dataset.cv, 'performed under conscious sedation');
  });
  T('大腸鏡：新組合存了再套，內容相同', () => {
    start('cfs'); cf('sed', 'performed under conscious sedation'); cf('ind', 'polyp surveillance'); les('S-colon', { cm: '0.5', tx: 'biopsy' }); type('cot-colon', 'mild edema'); type('cfs-wd-time', '9'); const before = rep('cfs'), old = localStorage.getItem(COMBO_KEY);
    try { comboSave('cfs', '測試'); start('cfs'); comboApply('cfs', comboAll().cfs.find(c => c.n === '測試')); eq(rep('cfs'), before); } finally { old == null ? localStorage.removeItem(COMBO_KEY) : localStorage.setItem(COMBO_KEY, old); }
  });
  T('大腸鏡：舊組合的瘜肉、潰瘍、痔瘡自動轉換', () => {
    start('cfs'); const L = (o) => ({ lesions: [Object.assign({ grade: '', nice: '', cm: '', loc: '', procs: [] }, o)], activeIdx: 0 });
    comboApply('cfs', { n: '舊', d: [], v: { cfsSel: { cprep: ['Split dose prep (PEG)', 'performed under conscious sedation', 'good (BBPS 6–7)'], term: [], colon: ['mild colitis', 'diverticulosis of colon'], rectum: [], polyp: [], creco: [] }, hemoSel: { mixed: false, int: false, ext: false, grade: 'gr3' },
      cpolypState: L({ grade: '0-Is', nice: 'NICE 2', cm: '0.5', loc: 'S-colon', procs: ['csp', 'hemo1'] }), rulcerState: L({ grade: 'III', cm: '1', loc: 'rectum', procs: ['bx'] }), cfsInsLevel: 'cecum', ccolitisGrade: 'mild', cincompReasons: ['food stasis'] } });
    has(rep('cfs'), 'good (BBPS 6–7)'); has(rep('cfs'), 'One 0.5cm Paris 0-Is (sessile, broad-based) NICE 2 polypoid lesion at S-colon, s/p cold snare polypectomy, s/p hemostasis with hemoclip'); has(rep('cfs'), 'One Forrest III');
    has(rep('cfs'), 'grade 3'); has(rep('cfs'), 'mild colitis'); has(rep('cfs'), 'diverticulosis'); has(rep('cfs'), 'Incomplete colonoscopy due to food stasis'); has(rep('cfs'), 'conscious sedation'); has(rep('cfs'), 'insertion time 5 min');
    cfsClear();
  });
  // YT 2026-12-30 回報：選了 0.3 公分，報告沒帶入、還說沒填
  const segClick = (loc, detail) => page('cfs').querySelector('[data-seg="' + loc + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: detail || 1 }));
  const need = () => [...page('cfs').querySelectorAll('.cfs-need')];
  const needHas = sel => need().some(e => e.matches(sel) || e.querySelector(sel));
  T('大腸鏡：圖上同一段點兩下，不多出一顆空白病灶', () => {
    start('cfs'); segClick('S-colon', 1); segClick('S-colon', 2); segClick('S-colon', 1); cf('l-cm', '0.3');
    eq(cfsS.les.length, 1); has(rep('cfs'), 'One 0.3cm polypoid lesion at S-colon'); not(rep('cfs'), '__');
    segClick('S-colon', 1); eq(cfsS.les.length, 2, '第 1 顆填過後要能再加：');
  });
  T('大腸鏡：選項連點兩下不會被取消，隔一下再點才取消', () => {
    start('cfs'); segClick('S-colon'); const b = () => page('cfs').querySelector('[data-ck="l-cm"][data-cv="0.3"]');
    [1, 2].forEach(n => b().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: n }))); has(rep('cfs'), 'One 0.3cm');
    b().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); eq(cfsS.les[0].cm, '');
  });
  T('大腸鏡：自填大小接受 .3、0.3cm、3mm、全形', () => {
    [['.3', '0.3'], ['0.3cm', '0.3'], ['0.3 公分', '0.3'], ['3mm', '0.3'], ['12 mm', '1.2'], ['０．３', '0.3'], ['0.3', '0.3'], ['abc', '']].forEach(([v, r]) => { start('cfs'); segClick('S-colon'); type('cfs-lcm', v); eq(cfsS.les[0].cm, r, v + '：'); });
  });
  T('大腸鏡：手動改過報告後再選，要說明沒有帶入', () => {
    start('cfs'); segClick('S-colon'); type('cfs-rtxt', rep('cfs') + ' x'); const w = () => (page('cfs').querySelector('.rep-warn') || { textContent: '' }).textContent;
    not(w(), '沒有帶入'); cf('l-cm', '0.3'); has(w(), '沒有帶入'); cfsGenerate(); has(rep('cfs'), 'One 0.3cm'); not(w(), '沒有帶入');
  });
  T('大腸鏡：手改過的報告還原後，「沒有帶入」的提示和還原前一樣', () => {
    const back = () => { const d = JSON.parse(JSON.stringify(draftMake())); cfsClear(); draftPending = d; draftRestore(); showTool('cfs'); return cfsStale(); };
    start('cfs'); segClick('S-colon'); type('cfs-rtxt', rep('cfs') + ' x'); eq(back(), false, '沒有再選：');
    start('cfs'); segClick('S-colon'); type('cfs-rtxt', rep('cfs') + ' x'); cf('l-cm', '0.3'); eq(back(), true, '又選了大小：'); has(rep('cfs'), '__cm'); cfsGenerate(); has(rep('cfs'), 'One 0.3cm'); eq(cfsStale(), false);
  });
  T('大腸鏡：沒填的欄位要標示，填了就消失', () => {
    start('cfs'); eq(need().length, 0, '剛開啟：'); segClick('S-colon');
    ['[data-ck="sed"]', '[data-ck="l-cm"]', '[data-ck="l-tx"]', '[data-ck="l-paris"]', '[data-ck="ind"]', '[data-li="0"]'].forEach(x => { if (!needHas(x)) throw new Error('沒有標示 ' + x); });
    cf('l-cm', '0.3'); if (needHas('[data-ck="l-cm"]')) throw new Error('大小填了還標示'); cf('sed', 'performed under conscious sedation'); if (needHas('[data-ck="sed"]')) throw new Error('鎮靜填了還標示');
    type('cfs-wd-time', ''); if (!needHas('#cfs-wd-time')) throw new Error('退鏡時間清掉沒有標示'); cfsClear(); eq(need().length, 0, '清空後：');
  });
  T('大腸鏡：預設進鏡 5 分鐘、退鏡 9 分鐘', () => {
    start('cfs'); has(rep('cfs'), '* Timing: insertion time 5 min; withdrawal time 9 min'); type('cfs-wd-time', '12'); has(rep('cfs'), 'withdrawal time 12 min'); cfsClear(); has(rep('cfs'), 'withdrawal time 9 min');
  });
  T('大腸鏡：Terminal ileum 自由輸入的異常要進 IMPRESSION', () => {
    ['aphthous erosions', 'several small ulcers', 'lymphoid hyperplasia'].forEach(x => { start('cfs'); type('cot-term', x); has(imp('cfs').toLowerCase(), x); });
  });

  T('胃鏡：EJ 段自由輸入寫正常時不進 IMPRESSION', () => { start('egd'); type('eot-ej', 'Z-line regular'); has(imp('egd'), 'No significant abnormality'); });
  T('胃鏡：建議欄每一行各自補句點', () => { start('egd'); type('eot-ereco', 'Repeat EGD in 1 year\nAvoid NSAIDs'); has(rep('egd'), 'Repeat EGD in 1 year. Avoid NSAIDs.'); });
  T('胃鏡：橡皮筋填 1 用單數', () => {
    start('egd'); ef('band', '1'); type('egdn-band', '1'); has(rep('egd'), 'I applied 1 rubber band to'); type('egdn-band', '4'); has(rep('egd'), 'I applied 4 rubber bands to');
  });
  T('大腸鏡：Terminal ileum 寫正常時不進 IMPRESSION', () => {
    ['normal mucosa', 'unremarkable', 'no ulcer or erosion'].forEach(x => { start('cfs'); cf('hemo', 'int2'); type('cot-term', x); has(imp('cfs'), 'No significant abnormality', x + '：應該有'); });
  });
  T('草稿：手動改過的追蹤間隔要一起存', () => {
    if (!DRAFT_OBJ.includes('cfsS') || !COMBO_VARS.cfs.includes('cfsS')) throw new Error('cfsS 沒有存');
    [['thyS', 'thy'], ['carS', 'car']].forEach(x => { if (!DRAFT_OBJ.includes(x[0]) || !COMBO_VARS[x[1]].includes(x[0])) throw new Error(x[0] + ' 沒有存'); });
  });
  T('舊的常用組合：甲狀腺結節的部位、尺寸、計分與建議都轉得過來', () => {
    start('thy'); comboApply('thy', { n: '舊', d: [], v: { tS: { gland: {}, lymph: {} }, thyRecoSel: [], thyCystItems: [], tNods: [{ loc: 'right lobe mid', size: '16 x 11 mm', notes: 'near capsule', sc: { composition: 'solid or almost completely solid', echogenicity: 'hypoechoic', shape: 'wider than tall', margin: 'smooth', foci: 'none or comet-tail artifacts' } }] } });
    has(rep('thy'), 'mid right lobe, size 1.6 x 1.1 cm'); has(rep('thy'), 'TR4'); has(rep('thy'), 'near capsule'); has(reco('thy'), 'FNA recommended');
  });
  T('舊的常用組合：頸動脈斑塊轉得過來，兩側的拆成左右各一顆', () => {
    start('car'); comboApply('car', { n: '舊', d: [], v: { cS: { imt: {}, plaque: { 'calcified plaque': true }, flow: { 'right ICA severe stenosis (≥70%)': true }, vert: {} }, carRecoSel: [], cHasPlaq: true, cPlaques: [{ side: 'Bilateral', loc: 'Bifurcation', size: '2.1 mm', echo: 'Calcified', surface: 'Smooth', sten: '<50%' }] } });
    eq(carS.les.map(l => l.loc + ' ' + l.a).join('|'), 'right carotid bifurcation 2.1|left carotid bifurcation 2.1'); has(rep('car'), 'calcified plaque'); has(imp('car'), 'Right ICA severe stenosis');
  });

  // ── 門診病歷 ──
  T('門診：清掉體溫後提示一起清空', () => {
    start('opd'); const t = $('opd-temp') || [...page('opd').querySelectorAll('input')].find(e => /temp|bt/i.test(e.id));
    if (!t) throw new Error('找不到體溫欄');
    type(t, '39'); type(t, ''); const h = [...page('opd').querySelectorAll('[id*="hint"]')].map(e => e.textContent).join('');
    eq(h.trim(), '', '體溫提示 ');
  });

  // ── 日期 ──
  T('日期：台灣清晨也要是當地日期', () => {
    if (typeof localToday !== 'function') throw new Error('沒有 localToday()');
    eq(localToday(new Date(2026, 11, 23, 6, 30)), '2026-12-23');
  });

  // ── 換下一位病人 ──
  const bar = () => document.querySelector('.undo-bar');
  const barText = () => { const b = bar(); return b ? b.textContent : ''; };
  const next = t => { showTool(t); page(t).querySelector('.btn-clr').click(); };
  const wipe = () => { TOOLS.forEach(t => window[t + 'Clear']()); if (typeof undoDrop === 'function') undoDrop(); };
  T('換病人：清空後可以復原，文字、選取與病歷號都回來', () => {
    wipe(); start('abd'); type('abd-id', '12345'); type('aot-liver', 'One 2cm calcified lesion'); aseg('S6'); const s = rep('abd');
    next('abd'); not(rep('abd'), 'calcified lesion'); has(barText(), '腹部超音波');
    bar().querySelector('.ub-undo').click();
    eq(rep('abd'), s); eq($('abd-id').value, '12345'); eq(abdS.les.length, 1); eq(!!bar(), false, '提示列 ');
  });
  T('換病人：甲狀腺結節與計分也能復原', () => {
    wipe(); start('thy'); ules('thy', 'mid right lobe', Object.assign({ la: '1.2' }, TR4)); const s = rep('thy');
    next('thy'); has(rep('thy'), 'No thyroid nodule'); bar().querySelector('.ub-undo').click();
    eq(rep('thy'), s); eq(thyS.les.length, 1); tf('l-margin', 'lobulated or irregular'); has(rep('thy'), 'TI-RADS score 6');
  });
  T('換病人：頸動脈斑塊、IMT 與流速也能復原', () => {
    wipe(); start('car'); type('imt-lcca', '1.1'); ules('car', 'left ICA', PL); type('car-lpsv', '90'); const s = rep('car');
    next('car'); not(rep('car'), 'Plaque 1'); bar().querySelector('.ub-undo').click(); eq(rep('car'), s); eq($('imt-lcca').value + $('car-lpsv').value, '1.190');
  });
  T('換病人：開始輸入下一位後，復原鈕收掉', () => {
    wipe(); start('abd'); type('aot-liver', 'One 2cm calcified lesion'); next('abd'); eq(!!bar(), true, '提示列 ');
    showTool('egd'); showTool('abd'); eq(!!bar(), true, '只切換工具時，提示列 ');
    type('aot-liver', 'x'); eq(!!bar(), false, '輸入後，提示列 '); eq(undoSnap, null, '快照 ');
  });
  T('換病人：先填下一位的病歷號也要收掉復原鈕', () => {
    wipe(); start('abd'); type('aot-liver', 'One 2cm calcified lesion'); next('abd'); type('abd-id', '999'); eq(!!bar(), false, '提示列 ');
  });
  T('換病人：本來就空白時不出現提示列', () => { wipe(); TOOLS.forEach(t => { next(t); eq(!!bar(), false, t + ' 提示列 '); }); });
  T('換病人：清空後七個工具都算沒有內容', () => { wipe(); TOOLS.forEach(t => eq(toolDirty(t), false, t + ' ')); });
  T('換病人：還沒複製的報告要講出來，複製過就不講', () => {
    wipe(); start('abd'); type('aot-liver', 'One 2cm calcified lesion'); next('abd'); has(barText(), '還沒複製');
    wipe(); start('abd'); type('aot-liver', 'One 2cm calcified lesion'); fakeCopy(() => copyRpt('abd-rtxt')); next('abd'); not(barText(), '還沒複製');
  });
  T('換病人：其他工具還留著內容時提醒，一起清空後也能一起復原', () => {
    wipe(); start('abd'); type('aot-liver', 'One 2cm calcified lesion'); start('egd'); type('eot-ej', 'submucosal lesion'); const a = rep('abd'), e = rep('egd');
    next('egd'); has(barText(), '腹部超音波'); not(barText(), '大腸鏡'); bar().querySelector('.ub-all').click();
    eq(toolDirty('abd'), false, '腹超 '); eq(!!bar().querySelector('.ub-all'), false, '一起清空鈕 ');
    bar().querySelector('.ub-undo').click(); eq(rep('abd'), a); eq(rep('egd'), e);
  });
  T('換病人：一起清空後，還是要講出有內容沒複製', () => {
    wipe(); start('abd'); type('aot-liver', 'x'); start('egd'); type('egd-n', '測試'); page('egd').querySelector('.ftag').click(); type('egd-rtxt', rep('egd') + '\n補一行');
    outText[OUT_IDS.abd[0]] = rep('abd');
    next('abd'); has(bar().textContent, '還留著內容'); not(bar().textContent, '還沒複製');
    bar().querySelector('.ub-all').click(); has(bar().textContent, '還沒複製');
  });
  T('換病人：診斷書清空後可以復原', () => {
    wipe(); showTool('cert'); page('cert').querySelectorAll('#csec-dx .cert-phrase')[0].click(); [...page('cert').querySelectorAll('.cert-phrase')].find(e => e.textContent.trim() === '接受胃鏡檢查').click();
    const s = $('cert-dx-text').value, o = $('cert-order-text').value; if (!s) throw new Error('診斷沒有內容'); has(o, '接受胃鏡檢查');
    next('cert'); eq($('cert-dx-text').value, ''); not($('cert-order-text').value, '接受胃鏡檢查');
    bar().querySelector('.ub-undo').click(); eq($('cert-dx-text').value, s); eq($('cert-order-text').value, o); eq(certDxSel.length, 1);
  });
  ['abd', 'thy', 'car', 'egd', 'cfs', 'opd'].forEach(t => T('換病人：清空再復原，報告要和清空前一樣（' + t + '）', () => {
    wipe(); start(t); [0, 2, 5].forEach(i => page(t).querySelectorAll('.ftag')[i].click());
    const read = () => [...page(t).querySelectorAll('.report-out textarea')].map(e => e.value).join('\n'), before = read(), picked = page(t).querySelectorAll('.ftag[class*=" "]').length;
    next(t); const empty = read(); if (empty === before) throw new Error('清空後報告沒變');
    bar().querySelector('.ub-undo').click(); eq(read(), before); eq(page(t).querySelectorAll('.ftag[class*=" "]').length, picked);
  }));
  T('換病人：套用常用組合不可跳出復原列', () => { wipe(); start('abd'); type('aot-liver', 'One 2cm calcified lesion'); abdClear(); eq(!!bar(), false, '提示列 '); });
  T('換病人：復原列不可存進草稿', () => { wipe(); start('abd'); type('aot-liver', 'x'); next('abd'); not(draftPagesHTML(), 'undo-bar'); });

  // ── 複製前提醒 ──
  const warn = t => repIssues(t).map(x => x.msg).join('｜');
  const shown = t => [...page(t).querySelectorAll('.rep-warn')].map(e => e.textContent).join('');
  T('換病人：復原後，開啟時還沒處理的草稿詢問要留著', () => {
    wipe(); const d = { rev: RD_DRAFT_REV, ts: Date.now(), tool: 'abd', html: draftPagesHTML(), state: {} };
    start('thy'); type('tot-treco', 'keep me'); draftPending = d; $('restore-bar').classList.add('on');
    next('thy'); bar().querySelector('.ub-undo').click();
    eq(draftPending === d, true, '草稿 '); eq($('restore-bar').classList.contains('on'), true, '詢問列 '); draftDiscard();
  });
  T('換病人：復原列固定在下緣時，提示訊息不可蓋住它', () => {
    wipe(); showTool('cert'); page('cert').querySelector('#csec-dx .cert-phrase').click(); next('cert');
    const b = document.querySelector('.undo-bar'); eq(getComputedStyle(b).position, 'fixed');
    rdToast('已複製'); const t = document.querySelector('.toast');
    const gap = parseFloat(getComputedStyle(t).bottom) - parseFloat(getComputedStyle(b).bottom) - b.offsetHeight;
    eq(gap >= 0, true, '間距 ' + gap + ' ');
  });
  T('提醒：七個工具在空白狀態都沒有提醒', () => { wipe(); TOOLS.forEach(t => { showTool(t); eq(warn(t), '', t + ' '); eq(shown(t), '', t + ' 畫面 '); }); });
  T('提醒：報告裡有 __ 沒填時列出處數', () => {
    wipe(); start('egd'); type('egd-rtxt', rep('egd') + '\nA __ cm ulcer, __ in number');
    const n = (rep('egd').match(/_{2,}/g) || []).length; has(shown('egd'), n + ' 處沒填');
  });
  T('提醒：點「沒填」會選到報告裡的第一處', () => {
    wipe(); start('egd'); type('egd-rtxt', 'A __ cm ulcer'); page('egd').querySelector('.rep-warn button').click();
    eq($('egd-rtxt').selectionStart, 2); eq($('egd-rtxt').selectionEnd, 4);
  });
  T('提醒：結節沒選完、沒尺寸都列出來，補完就消失', () => {
    wipe(); start('thy'); tf('ind', 'health examination'); useg('thy', 'mid right lobe'); ['結節 1', '大小', '組成', '回音', '形狀', '邊緣', '鈣化'].forEach(x => has(shown('thy'), x));
    type('thy-la', '0.6'); tf('l-composition', TR4.composition); tf('l-echogenicity', 'hypoechoic'); tf('l-zero', 'zero'); eq(shown('thy'), '');
  });
  T('提醒：兩顆結節各自列出，補完第一顆只剩第二顆', () => {
    wipe(); start('thy'); ules('thy', 'mid right lobe', Object.assign({ la: '0.6' }, TR4)); useg('thy', 'isthmus'); not(shown('thy'), '結節 1'); has(shown('thy'), '結節 2');
  });
  T('提醒：斑塊沒選狹窄程度', () => { wipe(); start('car'); useg('car', 'left ICA'); has(shown('car'), '狹窄'); kf('l-sten', '<50%'); not(shown('car'), '狹窄'); });
  T('提醒：體溫打成 385 要請確認', () => { wipe(); start('opd'); type('opd-temp', '385'); has(shown('opd'), '體溫'); type('opd-temp', '38.5'); eq(shown('opd'), ''); });
  T('提醒：診斷書日期沒填', () => { wipe(); showTool('cert'); type('cert-mo', ''); $('cert-mo').dispatchEvent(new Event('change', { bubbles: true })); has(shown('cert'), '日期'); certClear(); eq(shown('cert'), ''); });
  T('提醒：複製後又改過，再複製一次就消失', () => {
    wipe(); start('abd'); af('ind', 'health examination'); type('aot-liver', 'One 2cm calcified lesion'); fakeCopy(() => copyRpt('abd-rtxt')); eq(shown('abd'), '');
    type('aot-liver', 'One 3cm calcified lesion'); has(shown('abd'), '複製後'); fakeCopy(() => copyRpt('abd-rtxt')); eq(shown('abd'), '');
    type('aot-liver', 'x'); next('abd'); not(shown('abd'), '複製後');
  });
  T('提醒：複製時訊息會帶出還沒處理的項目，但照樣複製', () => {
    wipe(); start('egd'); type('egd-rtxt', 'A __ cm ulcer'); eq(fakeCopy(() => copyRpt('egd-rtxt')), 'A __ cm ulcer'); has($('toast').textContent, '沒填');
  });

  // ── 空白不複製、快捷鍵、焦點 ──
  T('門診：空白病歷不複製，並說明原因', () => {
    wipe(); start('opd'); eq(fakeCopy(() => opdCopyNote()), null, '複製內容 '); has($('toast').textContent, '沒有內容');
    type('opd-s-free', 'fever'); has(fakeCopy(() => opdCopyNote()) || '', 'fever');
  });
  T('空白報告按複製或列印要有訊息', () => {
    wipe(); start('abd'); type('abd-rtxt', ''); $('toast').textContent = ''; eq(fakeCopy(() => copyRpt('abd-rtxt')), null); has($('toast').textContent, '沒有內容');
    $('toast').textContent = ''; printRpt('abd-rtxt'); has($('toast').textContent, '沒有內容');
  });
  T('診斷書：Ctrl＋Enter 複製診斷，Ctrl＋Shift＋Enter 複製醫囑', () => {
    wipe(); showTool('cert'); page('cert').querySelector('#csec-dx .cert-phrase').click();
    const key = s => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', ctrlKey: true, shiftKey: s, bubbles: true, cancelable: true }));
    eq(fakeCopy(() => key(false)), $('cert-dx-text').value); eq(fakeCopy(() => key(true)), $('cert-order-text').value);
  });
  T('鍵盤：選結節選項後，焦點留在同一個選項', () => {
    wipe(); start('thy'); useg('thy', 'isthmus'); const q = () => page('thy').querySelector('[data-ak="l-echogenicity"][data-av="hypoechoic"]'); q().focus(); q().click();
    eq(document.activeElement, q(), '焦點 '); eq(q().getAttribute('aria-pressed'), 'true');
  });
  T('左側的圖由右側翻轉，路徑不可出錯或超出畫面', () => {
    THY_SEG.concat(CAR_SEG).forEach(x => { if (/NaN|undefined/.test(x[3])) throw new Error(x[2] + ' ' + x[3]); });
    showTool('car'); const box = l => page('car').querySelector('[data-aseg="' + l + '"] path').getBBox();
    ['ICA', 'proximal ICA', 'ECA', 'carotid bifurcation', 'CCA'].forEach(v => { const r = box('right ' + v), l = box('left ' + v); eq(Math.round(l.x + l.width), Math.round(350 - r.x), v + ' 左右對稱 '); eq(Math.round(l.width), Math.round(r.width), v + ' 寬 '); });
  });
  T('建議段：剛開啟與清空後的狀態標籤一致', () => { wipe(); RECO_ST.forEach((id, i) => eq($(id).className + '|' + $(id).textContent, recoInit[i], id + ' ')); });
  T('過夜：沒內容的工具日期自動換成今天，有內容的不動', () => {
    wipe(); start('egd'); type('eot-ej', 'submucosal lesion'); ['abd', 'egd', 'cfs'].forEach(t => { $(t + '-d').value = '2026-12-22'; }); $('cfs-d').value = '2026-12-01';
    dayNow = '2026-12-22'; certInitDate(new Date(2026, 11, 22)); certRenderOrder(); dayRoll(new Date(2026, 11, 23, 0, 1));
    eq($('abd-d').value, '2026-12-23', '腹超 '); eq($('egd-d').value, '2026-12-22', '胃鏡 '); eq($('cfs-d').value, '2026-12-01', '大腸鏡 '); has($('cert-order-text').value, '12月23日');
    dayNow = localToday(); wipe();
  });

  // ── 併入工作台後才有的情境 ──
  const D = document.real;
  const view = () => main.dataset.view;
  const press = (key, o, at) => { const e = new KeyboardEvent('keydown', Object.assign({ key, code: /^\d$/.test(key) ? 'Digit' + key : /^[a-z]$/i.test(key) ? 'Key' + key.toUpperCase() : '', bubbles: true, composed: true, cancelable: true }, o)); (at || RB).dispatchEvent(e); return e; };
  T('常用組合：舊網址存的組合搬過來後全部套得上，報告文字相同', () => {
    const day = s => s.replace(/\d+年\d+月\d+日/g, '某日');
    const o = rdToast; let msg = '';
    rdToast = m => { msg += m + '｜'; };
    try {
      TOOLS.forEach(t => {
        start(t); comboApply(t, OLD.combos[t][0]);
        const now = [...page(t).querySelectorAll('textarea.rep-content')].map(x => x.value).join('\n@@\n');
        // 大腸鏡退鏡時間的預設值 2026-12-30 由 8 改 9 分鐘；舊組合沒記時間，跟著用新預設
        const want = t === 'abd' ? OLD_ABD(OLD.text[t]) : t === 'cfs' ? OLD.text[t].replace('withdrawal time 8 min', 'withdrawal time 9 min') : t === 'thy' ? OLD_THY : t === 'car' ? OLD_CAR : OLD.text[t];
        eq(day(now), day(want), t + ' ');
      });
    } finally { rdToast = o; }
    not(msg, '沒有套上'); TOOLS.forEach(t => window[t + 'Clear']());
  });
  const US = { abd: 'a', thy: 't', car: 'c' }, LIN = ['egd', 'cfs', 'opd', 'cert'];
  const pressed = () => D.getElementById('btn-drlin').getAttribute('aria-pressed');
  T('進出：Alt＋8 進來、再按回原分頁；封面上 Dr. Lin 只有右上角按鈕', () => {
    setView('calc'); press('8', { altKey: true }, D.body); eq(view(), 'drlin'); has(['cover', ...LIN].join(), currentTool);
    press('8', { altKey: true }); eq(view(), 'calc');
    openCover(); eq(String(cover.querySelectorAll('[data-to="drlin"]').length), '0', '封面目錄不放 Dr. Lin '); D.getElementById('btn-drlin').click(); eq(view(), 'drlin'); eq(String(cover.hidden), 'true');
    eq(pressed(), 'true');
  });
  T('封面左下三個超音波按鈕：點了直接開報告，Esc 與首頁鈕都直接回封面', () => {
    openCover(); const b = [...cover.querySelectorAll('.cv-mast .cv-us-btn')];
    eq(b.map(x => x.dataset.act).join(), 'd:abd,d:thy,d:car,p:form'); b.forEach(x => { if (!x.checkVisibility()) throw new Error('按鈕看不到'); });
    Object.keys(US).forEach((t, i) => {
      openCover(); b[i].click(); eq(view(), 'drlin'); eq(currentTool, t); eq(String(cover.hidden), 'true'); eq(pressed(), 'false', '看超音波時 Dr. Lin 按鈕不該亮 ');
      press('Escape', {}); eq(String(cover.hidden), 'false', t + ' 按 Esc 應該直接回封面 '); eq(D.activeElement.dataset.act, 'd:' + t, '焦點要在剛才的按鈕 ');
      b[i].click(); RD.querySelector('.nav-home').click(); eq(String(cover.hidden), 'false', t + ' 首頁鈕應該直接回封面 ');
    });
  });
  T('超音波的字母鍵：每一頁都是 Alt＋字母，封面單按字母不作用；中文輸入法也能用', () => {
    Object.entries(US).forEach(([t, k]) => {
      openCover(); press(k, {}, D.body); eq(String(cover.hidden), 'false', '單按字母不該開報告 ');
      press(k, { altKey: true }, D.body); eq(currentTool, t); eq(String(cover.hidden), 'true');
      setView('calc'); press(k, { altKey: true }, D.body); eq(view(), 'drlin'); eq(currentTool, t);
    });
    openCover(); press('Process', { code: 'KeyC', altKey: true }, D.body); eq(currentTool, 'car'); eq(String(cover.hidden), 'true');
    openCover(); press('a', { ctrlKey: true }, D.body); eq(String(cover.hidden), 'false', 'Ctrl＋A 不該開報告 '); setView('drlin');
  });
  T('Alt＋1 至 7：在哪裡都是切換分頁，Dr. Lin 與超音波裡也一樣', () => {
    const tabs = ['quote', 'calc', 'meds', 'edu', 'report', 'icd', 'trauma'];
    ['egd', 'abd'].forEach(t => tabs.forEach((v, i) => {
      openRd(t); press(String(i + 1), { altKey: true });
      if (v === 'report') { if (!['weight', 'checkup', 'report'].includes(view())) throw new Error('Alt＋5 到了 ' + view()); } else eq(view(), v);
    }));
    setView('drlin');
  });
  T('看過超音波後，Dr. Lin 按鈕仍回到上次的 Dr. Lin 報告；再按一次回超音波', () => {
    openRd('cfs'); openRd('abd'); D.getElementById('btn-drlin').click(); eq(currentTool, 'cfs'); eq(pressed(), 'true');
    press('8', { altKey: true }); eq(view(), 'drlin'); eq(currentTool, 'abd');
  });
  T('Dr. Lin 首頁：單按數字不作用，用上下鍵選、Enter 開報告', () => {
    openRd('cover'); press('1', {}); eq(currentTool, 'cover');
    LIN.forEach((t, i) => { openRd('cover'); if (RD.activeElement) RD.activeElement.blur(); for (let k = 0; k <= i; k++) press('ArrowDown', {}); press('Enter', {}, RD.activeElement || RB); eq(currentTool, t); });
    openRd('cover');
  });
  T('Esc：離開輸入欄、回報告首頁、再叫出封面', () => {
    openRd('egd'); start('egd');
    const box = [...page('egd').querySelectorAll('textarea, input[type="text"]')].find(x => x.checkVisibility()); box.focus();
    if (RD.activeElement !== box) throw new Error('輸入欄沒有取得焦點');
    press('Escape', {}, box);
    eq(String(cover.hidden), 'true', '輸入欄裡按 Esc 不該叫出封面 '); eq(currentTool, 'egd');
    press('Escape', {}); eq(String(page('egd').classList.contains('active')), 'false', '應該回到報告首頁 '); eq(String(cover.hidden), 'true');
    press('Escape', {}); eq(String(cover.hidden), 'false', '應該叫出封面 ');
    press('Escape', {}, D.body); eq(String(cover.hidden), 'false', '目錄是最上層，再按 Esc 不該回到報告 '); setView('drlin');
  });
  T('Dr. Lin 只有四項、超音波只有三項；首頁鈕在每一頁都是同一個位置', () => {
    const tabs = () => [...RD.querySelectorAll('.tt')].filter(x => x.checkVisibility()).map(x => x.dataset.tool).join();
    const home = () => { const r = RD.querySelector('.nav-home').getBoundingClientRect(); return Math.round(r.left) + ',' + Math.round(r.top); };
    openRd('cover'); eq(tabs(), '', '報告首頁不該有分頁列 '); const h = home();
    eq([...page('cover').querySelectorAll('.tc')].map(x => x.getAttribute('onclick').match(/'(\w+)'/)[1]).join(), LIN.join());
    openRd('egd'); eq(tabs(), LIN.join()); eq(home(), h, '首頁鈕不可移位 ');
    openRd('abd'); eq(tabs(), 'abd,thy,car'); eq(home(), h, '首頁鈕不可移位 ');
  });
  T('快捷鍵說明只有一份：底列按鈕或 ? 開啟，封面與報告側欄不再各放一份', () => {
    const m = D.getElementById('keys-modal'), b = D.getElementById('btn-keys');
    eq(String(D.querySelectorAll('.cv-keys').length + RD.querySelectorAll('.cover-keys, .sb-keys').length), '0');
    openRd('abd'); b.click(); eq(String(m.hidden), 'false'); ['Alt', '分頁', '超音波', '複製'].forEach(x => has(m.textContent, x));
    const c = m.querySelector('.modal-card'); if (c.scrollWidth > c.clientWidth || c.scrollHeight > c.clientHeight + 1 || c.offsetWidth < 700) throw new Error('說明視窗太窄或要捲動：寬 ' + c.offsetWidth + '、內容 ' + c.scrollWidth + 'x' + c.scrollHeight);
    press('Escape', {}, D.body); eq(String(m.hidden), 'true'); eq(String(cover.hidden), 'true', '關說明時不該回封面 '); eq(currentTool, 'abd');
    openRd('egd'); press('?', { shiftKey: true }); eq(String(m.hidden), 'false'); press('?', { shiftKey: true }, D.body); eq(String(m.hidden), 'true');
    eq(String(press('?', { shiftKey: true }, $('eot-ej')).defaultPrevented), 'false'); eq(String(m.hidden), 'true', '輸入欄裡打 ? 不該開說明 ');
    openCover(); press('?', { shiftKey: true }, D.body); eq(String(m.hidden), 'false'); press('2', { altKey: true }, D.body); eq(String(m.hidden), 'true'); eq(view(), 'calc'); setView('drlin');
  });
  T('配色與工作台同一套：底色、文字、分隔線都取自工作台', () => {
    const hub = n => getComputedStyle(D.documentElement).getPropertyValue(n).trim(), rd = n => getComputedStyle(RB).getPropertyValue(n).trim();
    [['--bg', '--bg'], ['--surface', '--surface'], ['--text', '--ink'], ['--border', '--line'], ['--text-muted', '--muted']].forEach(([a, b]) => eq(rd(a).toLowerCase(), hub(b).toLowerCase(), a + ' '));
  });
  T('右上角「首頁」用滑鼠點：第 1 下回報告首頁，第 2 下叫出封面（和 Esc 一致）', () => {
    openRd('egd'); start('egd'); const b = RD.querySelector('.nav-home');
    b.click(); eq(currentTool, 'cover'); eq(String(cover.hidden), 'true', '第 1 下不該叫出封面 ');
    b.click(); eq(String(cover.hidden), 'false', '第 2 下應該叫出封面 '); setView('drlin');
  });
  T('報告首頁刊頭：留「診間報告」，不放診所 LOGO', () => {
    eq(page('cover').querySelector('h1').textContent, '診間報告'); eq(String(RD.querySelectorAll('.logo').length), '0');
  });
  T('/：快速前往找得到七個報告；在輸入欄裡打 / 不攔', () => {
    setView('drlin'); start('egd'); eq(String(press('/', {}, $('eot-ej')).defaultPrevented), 'false');
    press('/', {}); eq(String(D.getElementById('jump-modal').hidden), 'false');
    const names = [...D.querySelectorAll('#jump-modal *')].map(x => x.textContent).join(' ');
    ['胃鏡', '大腸鏡', '甲狀腺', '頸動脈', '診斷書'].forEach(x => has(names, x));
    ['abd', 'thy', 'car'].forEach(t => eq(String(jumpItems.filter(x => x.name === RD.querySelector('.tt[data-tool="' + t + '"]').dataset.name).length), '1', t + ' 在快速前往只列一次 ')); press('Escape', {}, D.body);
    eq(String(D.getElementById('jump-modal').hidden), 'true');
  });
  T('Ctrl＋Enter：只在 Dr. Lin 複製報告', () => {
    setView('drlin'); start('egd'); type('eot-ej', 'submucosal lesion');
    has(fakeCopy(() => press('Enter', { ctrlKey: true })) || '', 'submucosal lesion');
    setView('calc'); eq(fakeCopy(() => press('Enter', { ctrlKey: true }, D.body)), null); setView('drlin'); window.egdClear();
  });
  T('全部清除：會清掉 Dr. Lin 的草稿，留下常用組合', () => {
    const keys = Object.values(CLEAR_KEYS).flat().map(x => x[1]);
    eq(String(keys.includes(RD_DRAFT_KEY)), 'true'); eq(String(keys.includes(COMBO_KEY)), 'false');
  });
  return res;
}

/* drlin/app.js 是全域腳本，和其他工具同名的函式或變數會互相蓋掉而且不報錯，所以逐一比對 */
function clash() {
  const names = f => {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8'), out = new Set();
    for (const m of src.matchAll(/^(?:async )?function\*?\s+([\w$]+)/gm)) out.add(m[1]);
    for (const m of src.matchAll(/^(?:var|let|const|class)\s+(.+)$/gm)) for (const n of m[1].matchAll(/(?:^|,\s*)([A-Za-z_$][\w$]*)\s*(?==[^=>]|,|;|$|\{)/g)) out.add(n[1]);
    for (const m of src.matchAll(/^window\.([\w$]+)\s*=[^=]/gm)) out.add(m[1]);
    return out;
  };
  const hub = fs.readFileSync(path.join(ROOT, 'hub.js'), 'utf8'), index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const files = [...new Set([...hub.matchAll(/BASE \+ '([\w/-]+\.js)'/g), ...index.matchAll(/<script src="([\w/-]+\.js)"/g)].map(m => m[1]))].filter(f => !/^drlin\/(app|cfs|egd|abd|us|thy|car)\.js$/.test(f));
  const own = ['app', 'cfs', 'egd', 'abd', 'us', 'thy', 'car'].map(n => names('drlin/' + n + '.js')), mine = new Set(own.flatMap(x => [...x]));
  const twice = own.flatMap((x, i) => [...x].filter(n => own.some((y, j) => j > i && y.has(n))));
  if (own.some(x => !x.size) || twice.length) return ['drlin 的程式抓不到名稱，或互相重複：' + twice.join('、')];
  if (files.length < 15 || mine.size < 200) return ['抓不到程式清單（' + files.length + ' 個檔、' + mine.size + ' 個名稱）'];
  return files.flatMap(f => [...names(f)].filter(n => mine.has(n)).map(n => f + ' 的 ' + n));
}

(async () => {
  let list;
  try { [list] = await run('const OLD = ' + OLD + ';return (' + probe.toString() + ')();', [[1920, 1080]]); } catch (e) { console.log(e.message); process.exit(1); }
  const same = clash();
  list.push(same.length ? [0, '全域名稱不和其他工具重複', same.join('、')] : [1, '全域名稱不和其他工具重複']);
  const bad = list.filter(x => !x[0]);
  if (process.argv.includes('--all')) list.filter(x => x[0]).forEach(x => console.log('通過　' + x[1]));
  bad.forEach(x => console.log('沒過　' + x[1] + '\n　　　' + x[2]));
  console.log(list.length + ' 個情境，' + bad.length + ' 個沒過');
  console.log(bad.length ? '有情境沒通過' : '全部通過');
  process.exit(bad.length ? 1 : 0);
})();
