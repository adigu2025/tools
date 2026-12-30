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
  const TOOLS = ['abd', 'thy', 'car', 'egd', 'cfs', 'opd', 'cert'];
  // 換掉實際寫入剪貼簿的那一步，回傳被複製的文字；沒有複製就回傳 null
  const fakeCopy = fn => { const o = _doCopyBase; let got = null; _doCopyBase = (t, ok) => { got = t; ok(); }; try { fn(); } finally { _doCopyBase = o; } return got; };
  const RECO_ST = ['ast-areco', 'tst-treco', 'cst-creco2', 'est-ereco', 'cst-creco'];
  const recoInit = RECO_ST.map(id => $(id).className + '|' + $(id).textContent);
  const nodPanel = i => $('tnp-' + i);
  const nodTag = (i, text) => { const e = [...nodPanel(i).querySelectorAll('.ftag')].find(x => x.textContent.trim().startsWith(text)); if (!e) throw new Error('找不到結節選項 ' + text); return e; };
  const nod = (i, list) => list.forEach(x => nodTag(i, x).click());
  const nodSize = (i, v) => type(nodPanel(i).querySelector('input[type=text]'), v);

  // ── 頸動脈 ──
  T('頸動脈：IMT 1.2 mm 時，報告不可同時寫正常', () => {
    start('car'); type('imt-rcca', '1.2');
    has(rep('car'), 'R-CCA: 1.2 mm'); not(rep('car'), /within normal limits/i); has(imp('car'), 'Increased carotid IMT');
  });
  T('頸動脈：IMT 0.9 mm 判為 borderline', () => {
    start('car'); type('imt-lica', '0.9');
    has(imp('car'), 'Borderline carotid IMT'); not(rep('car'), /within normal limits/i);
  });
  T('頸動脈：IMT 0.7 mm 維持正常', () => {
    start('car'); type('imt-rcca', '0.7');
    has(imp('car'), 'Carotid IMT within normal limits'); has(rep('car'), 'R-CCA: 0.7 mm');
  });
  T('頸動脈：點「Mildly increased」判為 borderline，不是 increased', () => {
    start('car'); val('car', 'mildly increased IMT (0.8–1.0mm)').click();
    has(imp('car'), 'Borderline carotid IMT'); not(imp('car'), 'Increased carotid IMT');
  });
  T('頸動脈：清掉 IMT 數值後，報告與片語回到正常', () => {
    start('car'); type('imt-rcca', '1.2'); type('imt-rcca', '');
    not(rep('car'), '1.2 mm'); has(imp('car'), 'Carotid IMT within normal limits');
  });
  T('頸動脈：填了數值後仍可手動改選片語', () => {
    start('car'); type('imt-rcca', '0.85'); val('car', 'IMT within normal limits bilaterally').click();
    has(imp('car'), 'Carotid IMT within normal limits');
  });
  T('頸動脈：斑塊沒選狹窄程度時，不可寫 less than 50%', () => {
    start('car'); $('c-hasplaq').click();
    if (!cPlaques.length) addPlaqueRow();
    not(imp('car'), /less than 50%/); has(imp('car'), /plaque identified/i);
  });
  T('頸動脈：流速段選 R-ICA ≥70% 時，斑塊結論不可寫 less than 50%', () => {
    start('car'); $('c-hasplaq').click(); val('car', 'right ICA severe stenosis (≥70%)').click();
    not(imp('car'), /less than 50%/); has(imp('car'), /severe stenosis/i);
  });
  T('頸動脈：狹窄程度 <50% 照原本寫法', () => {
    start('car'); $('c-hasplaq').click(); if (!cPlaques.length) addPlaqueRow();
    const s = $('plaq-body').querySelectorAll('select'); pick(s[s.length - 1], '<50%');
    has(imp('car'), 'less than 50% stenosis');
  });
  T('頸動脈：斑塊沒填的欄位不可留下「—」或多餘空白', () => {
    start('car'); $('c-hasplaq').click(); if (!cPlaques.length) addPlaqueRow();
    const l = rep('car').split('\n').find(x => /Plaque 1/.test(x)) || ''; has(l, 'Plaque 1');
    not(l, '—'); not(l, /  | ,/);
  });
  T('頸動脈：新增與刪除斑塊列，報告立刻跟著變', () => {
    start('car'); $('c-hasplaq').click(); while (cPlaques.length < 2) addPlaqueRow();
    has(rep('car'), 'Plaque 2'); removePlaqueRow(1); not(rep('car'), 'Plaque 2');
  });
  T('頸動脈：改回 No plaque 後，斑塊特徵片語一起取消', () => {
    start('car'); $('c-hasplaq').click(); val('car', 'calcified plaque').click(); $('c-noplaq').click();
    not(rep('car'), /calcified plaque/); eq(val('car', 'calcified plaque').className.includes('sel-'), false, '片語選取狀態 ');
  });
  T('頸動脈：斑塊尺寸打字時就更新報告', () => {
    start('car'); $('c-hasplaq').click(); if (!cPlaques.length) addPlaqueRow();
    type($('plaq-body').querySelector('input[type=text]'), '3.2 mm'); has(rep('car'), '3.2 mm');
  });
  T('頸動脈：下一位病人後，斑塊表格收起並清空', () => {
    start('car'); $('c-hasplaq').click(); if (!cPlaques.length) addPlaqueRow(); carClear();
    eq($('c-plaq-ws').style.display, 'none', '斑塊區 '); eq($('plaq-body').children.length, 0, '斑塊列數 ');
  });
  T('頸動脈：流速數值不當成異常寫進 IMPRESSION', () => {
    start('car'); type('cot-flow', 'R-ICA PSV 82 cm/s, EDV 25 cm/s');
    has(rep('car'), 'PSV 82'); not(imp('car'), 'PSV 82');
  });
  T('頸動脈：流速異常片語照樣寫進 IMPRESSION', () => {
    start('car'); val('car', 'turbulent flow at carotid bifurcation').click();
    has(imp('car'), 'Flow abnormality: turbulent flow at carotid bifurcation');
  });

  // ── 甲狀腺 ──
  T('甲狀腺：4 分是 TR4（ACR TI-RADS 2017）', () => { eq(tiCat(4).l, 'TR4'); eq(tiCat(3).l, 'TR3'); eq(tiCat(2).l, 'TR2'); eq(tiCat(6).l, 'TR4'); eq(tiCat(7).l, 'TR5'); });
  T('甲狀腺：4 分、1.6 cm 建議 FNA', () => {
    start('thy'); $('t-hasnod').click(); nod(0, ['Solid', 'Hypo ', 'Wider', 'Smooth', 'None']); nodSize(0, '1.6 x 1.1');
    has(rep('thy'), 'TI-RADS score 4 (TR4'); has(reco('thy'), 'FNA recommended');
  });
  T('甲狀腺：結節沒選特徵時，不可寫 TR1 良性', () => {
    start('thy'); $('t-hasnod').click();
    not(rep('thy'), /TR\d/); has(imp('thy'), 'Thyroid nodule'); not($('tst-nod').textContent, 'TR1'); not(nodPanel(0).textContent, 'TR1');
  });
  T('甲狀腺：只選一部分特徵時，報告不下 TI-RADS 結論', () => {
    start('thy'); $('t-hasnod').click(); nod(0, ['Solid', 'Hypo ']);
    has(rep('thy'), 'Composition: solid'); not(rep('thy'), /TR\d/);
  });
  T('甲狀腺：spongiform 直接算 0 分，不加其他分數', () => {
    start('thy'); $('t-hasnod').click(); nod(0, ['Spongiform', 'Hypo ']);
    has(rep('thy'), 'TI-RADS score 0 (TR1');
  });
  T('甲狀腺：鈣化可以複選並相加', () => {
    start('thy'); $('t-hasnod').click(); nod(0, ['Solid', 'Hyper', 'Wider', 'Smooth', 'Macrocalc', 'Punctate']);
    has(rep('thy'), 'TI-RADS score 7 (TR5'); has(rep('thy'), /macrocalcifications.*punctate/);
  });
  T('甲狀腺：鈣化選 None 會取消其他鈣化，反過來也是', () => {
    start('thy'); $('t-hasnod').click(); nod(0, ['Solid', 'Hyper', 'Wider', 'Smooth', 'Macrocalc', 'None']);
    has(rep('thy'), 'TI-RADS score 3 (TR3'); nod(0, ['Rim']); has(rep('thy'), 'TI-RADS score 5 (TR4'); not(rep('thy'), 'comet-tail');
  });
  T('甲狀腺：再點一次可以取消選項', () => {
    start('thy'); $('t-hasnod').click(); nod(0, ['Taller']); nod(0, ['Taller']); not(rep('thy'), 'taller than wide');
  });
  T('甲狀腺：尺寸寫 12 mm 時換算成 1.2 cm', () => { eq(tiMaxCm('12 mm'), 1.2); eq(tiMaxCm('12x8mm'), 1.2); eq(tiMaxCm('1.2 x 0.8'), 1.2); eq(tiMaxCm('1.2 x 0.8 cm'), 1.2); });
  T('甲狀腺：尺寸大於 10 且沒寫單位時，不下 FNA 建議', () => {
    start('thy'); $('t-hasnod').click(); nod(0, ['Solid', 'Hypo ', 'Wider', 'Smooth', 'None']); nodSize(0, '12 x 8');
    eq(reco('thy'), '', 'RECOMMENDATION ');
  });
  T('甲狀腺：尺寸只填數字時補上 cm，已寫單位就照原文', () => {
    start('thy'); $('t-hasnod').click(); nodSize(0, '1.6 x 1.1'); has(rep('thy'), 'size 1.6 x 1.1 cm'); nodSize(0, '12 mm'); has(rep('thy'), 'size 12 mm;'); not(rep('thy'), 'mm cm');
  });
  T('甲狀腺：尺寸打字時就更新報告', () => { start('thy'); $('t-hasnod').click(); nodSize(0, '2.7'); has(rep('thy'), 'size 2.7'); });
  T('甲狀腺：刪除結節後報告立刻更新', () => {
    start('thy'); $('t-hasnod').click(); tAddNod(); has(rep('thy'), 'Nodule 2'); tRemNod(1); not(rep('thy'), 'Nodule 2');
  });
  T('甲狀腺：備註有引號或角括號時不破壞面板', () => {
    start('thy'); $('t-hasnod').click(); nodSize(0, '1.2 "a" <b>'); nod(0, ['Solid']);
    eq(nodPanel(0).querySelector('input[type=text]').value, '1.2 "a" <b>');
  });
  T('甲狀腺：結節備註換行後的文字要保留', () => {
    start('thy'); $('t-hasnod').click(); const a = nodPanel(0).querySelector('textarea'); type(a, 'near capsule\nLymph nodes: none');
    has(rep('thy'), 'near capsule'); has(rep('thy'), 'Lymph nodes: none'); has(rep('thy'), /THYROID NODULES: Nodule 1[^\n]*Lymph nodes: none/);
  });
  T('甲狀腺：自由輸入換行後的文字要保留', () => {
    start('thy'); type('tot-gland', 'first line\nsecond line'); has(rep('thy'), 'first line; second line');
  });

  // ── 腹超 ──
  T('腹超：自由輸入換行後的文字要保留', () => {
    start('abd'); type('aot-liver', 'hepatic lesion A\nhepatic lesion B'); has(rep('abd'), 'hepatic lesion A; hepatic lesion B');
  });
  T('腹超：每個器官的換行都要保留', () => {
    ['gb', 'pan', 'spl', 'kid', 'aoth'].forEach(o => { start('abd'); type('aot-' + o, 'xx alpha\nyy beta'); has(rep('abd'), 'xx alpha; yy beta', o + ' 段應該有'); });
  });
  T('腹超：脂肪肝加上自由輸入的異常，兩個都進 IMPRESSION', () => {
    start('abd'); $('ftag-fatty-btn').click(); $('fatty-moderate').click(); type('aot-liver', 'biloma at S6');
    has(imp('abd'), 'Moderate fatty liver'); has(imp('abd'), 'Biloma at S6');
  });
  T('腹超：自由輸入用 One 開頭也要進 IMPRESSION', () => {
    ['liver', 'gb', 'pan', 'spl', 'kid'].forEach(o => { start('abd'); type('aot-' + o, 'One 2cm calcified lesion'); has(imp('abd'), 'One 2cm calcified lesion', o + ' 段應該有'); });
  });
  T('腹超：面板病灶不可在 IMPRESSION 重複', () => {
    start('abd'); $('ftag-lcyst-btn').click(); const s = imp('abd'); has(s, /cyst/i); not(s, /^One |\. One /);
  });
  T('腹超：完全正常時維持原本結論', () => { start('abd'); has(imp('abd'), 'No significant abnormality'); });

  // ── 胃鏡、大腸鏡 ──
  T('胃鏡：EJ 段自由輸入的異常要進 IMPRESSION', () => {
    start('egd'); type('eot-ej', 'submucosal lesion just below EJ'); has(imp('egd'), /submucosal lesion just below EJ/i);
  });
  T('胃鏡：段落標題後面沒有多餘空白', () => { start('egd'); not(rep('egd'), /:  \S/); });
  T('胃鏡：建議欄自由輸入補句點', () => { start('egd'); type('eot-ereco', 'Repeat EGD in 1 year'); has(rep('egd'), /Repeat EGD in 1 year\./); });
  T('大腸鏡：Terminal ileum 自由輸入的異常要進 IMPRESSION', () => {
    ['aphthous erosions', 'several small ulcers', 'lymphoid hyperplasia'].forEach(x => { start('cfs'); type('cot-term', x); has(imp('cfs').toLowerCase(), x); });
  });

  T('胃鏡：EJ 段自由輸入寫正常時不進 IMPRESSION', () => { start('egd'); type('eot-ej', 'Z-line regular'); has(imp('egd'), 'No significant abnormality'); });
  T('胃鏡：建議欄每一行各自補句點', () => { start('egd'); type('eot-ereco', 'Repeat EGD in 1 year\nAvoid NSAIDs'); has(rep('egd'), 'Repeat EGD in 1 year. Avoid NSAIDs.'); });
  T('胃鏡：橡皮筋填 1 用單數', () => {
    start('egd'); $('ftag-eband-btn').click(); type('eband-n', '1'); updateEband(); has(rep('egd'), 'I applied 1 rubber band to'); type('eband-n', '4'); updateEband(); has(rep('egd'), 'I applied 4 rubber bands to');
  });
  T('大腸鏡：Terminal ileum 寫正常時不進 IMPRESSION', () => {
    ['normal mucosa', 'unremarkable', 'no ulcer or erosion'].forEach(x => { start('cfs'); type('cot-term', x); has(imp('cfs'), 'No significant abnormality', x + '：應該有'); });
  });
  T('草稿：手動改過的追蹤間隔要一起存', () => {
    ['cfsRepeatManual', 'cfsPendManual'].forEach(n => { if (!DRAFT_PRIM.includes(n) || !COMBO_VARS.cfs.includes(n)) throw new Error(n + ' 沒有存'); });
    if (!DRAFT_PRIM.includes('imtAuto') || !COMBO_VARS.car.includes('imtAuto')) throw new Error('imtAuto 沒有存');
  });
  T('舊的常用組合：結節鈣化存成單一字串也能算分', () => {
    start('thy'); tAddNod(); Object.assign(tNods[0].sc, { composition: 'solid or almost completely solid', echogenicity: 'hypoechoic', shape: tiF.shape.opts[0].v, margin: tiF.margin.opts[0].v, foci: tiF.foci.opts[0].v });
    eq(tiCat(tiScore(tNods[0].sc)).l, 'TR4'); thyAutoPreview(); has(rep('thy'), 'TR4');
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
    wipe(); start('abd'); type('abd-id', '12345'); type('aot-liver', 'One 2cm calcified lesion'); $('ftag-lcyst-btn').click(); const s = rep('abd');
    next('abd'); not(rep('abd'), 'calcified lesion'); has(barText(), '腹部超音波');
    bar().querySelector('.ub-undo').click();
    eq(rep('abd'), s); eq($('abd-id').value, '12345'); has($('ftag-lcyst-btn').className, 'sel-'); eq(!!bar(), false, '提示列 ');
  });
  T('換病人：甲狀腺結節與計分也能復原', () => {
    wipe(); start('thy'); $('t-hasnod').click(); nodSize(0, '1.2'); nod(0, ['Solid', 'Hypo']); const s = rep('thy');
    next('thy'); has(rep('thy'), 'No thyroid nodule'); bar().querySelector('.ub-undo').click();
    eq(rep('thy'), s); eq(tNods.length, 1); nod(0, ['Smooth']); has(rep('thy'), 'Margin: ');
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
  T('結節面板：五個分類名稱完整、逐列顯示分數、備註看得到標籤', () => {
    wipe(); start('thy'); $('t-hasnod').click(); nod(0, ['Solid']);
    const rows = [...nodPanel(0).querySelectorAll('.ti-row')];
    eq(rows.map(r => r.querySelector('.fl').textContent).join('|'), Object.values(tiF).map(f => f.label).join('|'));
    eq(rows.map(r => r.querySelector('.ti-pt').textContent.trim()).join('|'), '2 分|—|—|—|—');
    rows.forEach(r => { const l = r.querySelector('.fl'); eq(l.scrollWidth <= l.clientWidth, true, l.textContent + ' 被切掉 '); });
    eq(nodPanel(0).querySelectorAll('.sc-box').length, 1, '總分格 ');
    eq(nodPanel(0).querySelector('.ot-field label').offsetHeight > 10, true, '備註標籤 ');
  });
  // 量浮出後實際看到的尺寸；2026-12-30 以前量到的是浮出前的單欄寬度，和畫面不符
  T('結節面板：浮出後高度不超過 500px，1366×768 放得下', () => {
    wipe(); start('thy'); $('t-hasnod').click(); popSync($('t-nod-ws')); const h = $('t-nod-ws').offsetHeight; thyClear(); popSync($('t-nod-ws')); eq(h > 100 && h <= 500, true, '高度 ' + h + ' ');
  });
  T('結節面板：舊組合套用後改用目前版本的面板', () => {
    wipe(); start('thy'); $('t-hasnod').click(); nod(0, ['Solid']);
    const v = {}; COMBO_VARS.thy.forEach(n => { v[n] = JSON.parse(JSON.stringify(draftGet(n))); });
    const p = $('page-thy'), path = []; for (let el = $('t-npanels'); el !== p; el = el.parentNode) path.unshift(comboKids(el.parentNode).indexOf(el));
    thyClear(); const s = comboSig($('t-npanels'));
    comboApply('thy', { n: '舊組合', d: [{ p: path, s: s, h: '<div class="nodule-panel active" id="tnp-0">舊版面板</div>' }], v: v });
    not($('t-npanels').textContent, '舊版面板'); eq($('t-npanels').querySelectorAll('.ti-row').length, 5);
  });
  T('結節面板：TOTAL 小字深淺色對比都要 4.5 以上，選項分數不可變淡', () => {
    const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
    const root = document.documentElement, was = root.getAttribute('data-theme');
    wipe(); start('thy'); $('t-hasnod').click();
    const low = ['light', 'dark'].filter(th => {
      root.setAttribute('data-theme', th);
      const box = document.querySelector('#t-npanels .sc-box.hl'), p = lum(getComputedStyle(box.querySelector('.sl')).color), q = lum(getComputedStyle(box).backgroundColor);
      return (Math.max(p, q) + .05) / (Math.min(p, q) + .05) < 4.5;
    });
    if (was) root.setAttribute('data-theme', was); else root.removeAttribute('data-theme');
    eq(low.join('、'), '');
    eq([...document.querySelectorAll('.ti-row .ftag span')].filter(x => getComputedStyle(x).opacity !== '1').length, 0, '選項分數變淡的個數 ');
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
    wipe(); start('egd'); $('ftag-eband-btn').click(); type('eband-n', ''); updateEband();
    if (!/__/.test(rep('egd'))) { type('egd-rtxt', rep('egd') + '\nA __ cm ulcer, __ in number'); }
    const n = (rep('egd').match(/_{2,}/g) || []).length; has(shown('egd'), n + ' 處沒填');
  });
  T('提醒：點「沒填」會選到報告裡的第一處', () => {
    wipe(); start('egd'); type('egd-rtxt', 'A __ cm ulcer'); page('egd').querySelector('.rep-warn button').click();
    eq($('egd-rtxt').selectionStart, 2); eq($('egd-rtxt').selectionEnd, 4);
  });
  T('提醒：結節沒選完、沒位置、沒尺寸都列出來，補完就消失', () => {
    wipe(); start('thy'); $('t-hasnod').click(); has(shown('thy'), /Nodule 1/); has(shown('thy'), '位置'); has(shown('thy'), '尺寸'); has(shown('thy'), 'Composition');
    pick($('tn-loc-0'), 'right lobe mid'); nodSize(0, '1.2'); nod(0, ['Solid', 'Hypo']); tRestZero(0); eq(shown('thy'), '');
  });
  T('提醒：兩顆結節各自列出，補完第一顆只剩第二顆', () => {
    wipe(); start('thy'); $('t-hasnod').click(); tAddNod(); has(shown('thy'), 'Nodule 1'); has(shown('thy'), 'Nodule 2');
    pick($('tn-loc-0'), 'right lobe mid'); nodSize(0, '1.2'); nod(0, ['Solid', 'Hypo']); tRestZero(0); not(shown('thy'), 'Nodule 1'); has(shown('thy'), 'Nodule 2');
  });
  T('提醒：結節尺寸寫 12（沒單位）要請確認', () => {
    wipe(); start('thy'); $('t-hasnod').click(); pick($('tn-loc-0'), 'right lobe mid'); nod(0, ['Solid', 'Hypo']); tRestZero(0); nodSize(0, '12'); has(shown('thy'), '單位');
    nodSize(0, '12mm'); eq(shown('thy'), '');
  });
  T('提醒：斑塊沒選狹窄程度', () => {
    wipe(); start('car'); $('c-hasplaq').click(); if (!cPlaques.length) addPlaqueRow(); has(shown('car'), '狹窄');
    const s = $('plaq-body').querySelectorAll('select'); pick(s[s.length - 1], '<50%'); not(shown('car'), '狹窄');
  });
  T('提醒：體溫打成 385 要請確認', () => { wipe(); start('opd'); type('opd-temp', '385'); has(shown('opd'), '體溫'); type('opd-temp', '38.5'); eq(shown('opd'), ''); });
  T('提醒：診斷書日期沒填', () => { wipe(); showTool('cert'); type('cert-mo', ''); $('cert-mo').dispatchEvent(new Event('change', { bubbles: true })); has(shown('cert'), '日期'); certClear(); eq(shown('cert'), ''); });
  T('提醒：複製後又改過，再複製一次就消失', () => {
    wipe(); start('abd'); type('aot-liver', 'One 2cm calcified lesion'); fakeCopy(() => copyRpt('abd-rtxt')); eq(shown('abd'), '');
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
    wipe(); start('thy'); $('t-hasnod').click(); const e = nodTag(0, 'Hypo'); e.setAttribute('tabindex', '0'); e.focus();
    e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    eq(document.activeElement, nodTag(0, 'Hypo'), '焦點 '); has(document.activeElement.className, 'sel-');
  });
  T('鍵盤：結節分頁可以用鍵盤切換', () => {
    wipe(); start('thy'); $('t-hasnod').click(); tAddNod(); const b = $('t-ntabs').children[0]; b.setAttribute('tabindex', '0'); b.focus();
    b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); eq(tActiveN, 0); eq(document.activeElement, $('t-ntabs').children[0], '焦點 ');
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
  const press = (key, o, at) => { const e = new KeyboardEvent('keydown', Object.assign({ key, code: /^\d$/.test(key) ? 'Digit' + key : '', bubbles: true, composed: true, cancelable: true }, o)); (at || RB).dispatchEvent(e); return e; };
  T('常用組合：舊網址存的組合搬過來後全部套得上，報告文字相同', () => {
    const day = s => s.replace(/\d+年\d+月\d+日/g, '某日');
    const o = rdToast; let msg = '';
    rdToast = m => { msg += m + '｜'; };
    try {
      TOOLS.forEach(t => {
        start(t); comboApply(t, OLD.combos[t][0]);
        const now = [...page(t).querySelectorAll('textarea.rep-content')].map(x => x.value).join('\n@@\n');
        eq(day(now), day(OLD.text[t]), t + ' ');
      });
    } finally { rdToast = o; }
    not(msg, '沒有套上'); TOOLS.forEach(t => window[t + 'Clear']());
  });
  T('進出：Alt＋8 進來、再按回原分頁；封面上只有右上角按鈕', () => {
    setView('calc'); press('8', { altKey: true }, D.body); eq(view(), 'drlin');
    press('8', { altKey: true }); eq(view(), 'calc');
    openCover(); eq(String(cover.querySelectorAll('[data-to="drlin"]').length), '0', '封面不放 Dr. Lin 入口 '); D.getElementById('btn-drlin').click(); eq(view(), 'drlin'); eq(String(cover.hidden), 'true');
    eq(D.getElementById('btn-drlin').getAttribute('aria-pressed'), 'true');
  });
  T('Alt＋1 至 7：在 Dr. Lin 裡切換報告，焦點在外面也一樣；在封面上切換分頁', () => {
    setView('drlin');
    TOOLS.forEach((t, i) => { press(String(i + 1), { altKey: true }); eq(currentTool, t); eq(view(), 'drlin'); });
    press('1', { altKey: true }, D.body); eq(currentTool, 'abd'); eq(view(), 'drlin');
    openCover(); press('2', { altKey: true }, D.body); eq(view(), 'calc');
    press('1', { altKey: true }, D.body); eq(view(), 'quote'); setView('drlin');
  });
  T('Esc：離開輸入欄、回報告首頁、再叫出封面', () => {
    setView('drlin'); start('egd');
    const box = [...page('egd').querySelectorAll('textarea, input[type="text"]')].find(x => x.checkVisibility()); box.focus();
    if (RD.activeElement !== box) throw new Error('輸入欄沒有取得焦點');
    press('Escape', {}, box);
    eq(String(cover.hidden), 'true', '輸入欄裡按 Esc 不該叫出封面 '); eq(currentTool, 'egd');
    press('Escape', {}); eq(String(page('egd').classList.contains('active')), 'false', '應該回到報告首頁 '); eq(String(cover.hidden), 'true');
    press('Escape', {}); eq(String(cover.hidden), 'false', '應該叫出封面 '); setView('drlin');
  });
  T('/：快速前往找得到七個報告；在輸入欄裡打 / 不攔', () => {
    setView('drlin'); start('egd'); eq(String(press('/', {}, $('eot-ej')).defaultPrevented), 'false');
    press('/', {}); eq(String(D.getElementById('jump-modal').hidden), 'false');
    const names = [...D.querySelectorAll('#jump-modal *')].map(x => x.textContent).join(' ');
    ['胃鏡', '大腸鏡', '甲狀腺', '頸動脈', '診斷書'].forEach(x => has(names, x)); press('Escape', {}, D.body);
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
  const files = [...new Set([...hub.matchAll(/BASE \+ '([\w/-]+\.js)'/g), ...index.matchAll(/<script src="([\w/-]+\.js)"/g)].map(m => m[1]))].filter(f => f !== 'drlin/app.js');
  const mine = names('drlin/app.js');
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
