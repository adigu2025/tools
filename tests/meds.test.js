/* 用藥查詢（meds/）的資料安全檢查。用法（在 tools 資料夾）：node tests/meds.test.js
   1. meds/fields.js 的白名單和 Apps Script 端點（../AppsScript/診所攻略/用藥資料.gs）的 MEDS_FIELDS 一致。
      .gs 在主 repo（Desktop/Claude），兩個 repo 並排 clone 才檢查得到，沒有就跳過這一項。
   2. medsClean 會丟掉白名單以外的欄位（例如進價、倍率），端點設定錯了也不會存進瀏覽器或 repo。
   3. 內建快照 meds/data.js 沒有進價、倍率等欄位，三類資料都有內容。
   為什麼要查：tools 是公開網站，自費商品的進價與進貨條件絕對不可以出現在這裡。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const { MEDS_FIELDS, medsClean } = require(path.join(ROOT, 'meds/fields.js'));

let fail = 0;
const ok = (cond, msg) => { if (cond) console.log('  ✓ ' + msg); else { fail++; console.log('  ✗ ' + msg); } };

// 1. 白名單兩邊一致
const gsFile = process.env.MEDS_GS || path.join(ROOT, '../AppsScript/診所攻略/用藥資料.gs');
if (fs.existsSync(gsFile)) {
  const gs = fs.readFileSync(gsFile, 'utf8');
  const m = gs.match(/var MEDS_FIELDS = (\{[\s\S]*?\n\});/);
  ok(!!m, '用藥資料.gs 找得到 MEDS_FIELDS');
  if (m) {
    const gsFields = vm.runInNewContext('(' + m[1] + ')');
    ok(JSON.stringify(gsFields) === JSON.stringify(MEDS_FIELDS), '用藥資料.gs 與 meds/fields.js 的白名單一致');
  }
} else console.log('  － 找不到 ' + gsFile + '，略過白名單比對');

// 2. 白名單外的欄位丟掉，空白列丟掉
const FORBID = /進價|倍率|成本|供應商|cost|margin/i;
const allCols = Object.values(MEDS_FIELDS).flatMap(t => Object.entries(t.cols));
// 藥品主檔的備註寫的是庫存、供應商與進貨狀況（例如「二樓庫存」「量少要先問」），2026-12-03 YT 決定不公開
ok(!('note' in MEDS_FIELDS.drugs.cols), '藥品主檔不送備註欄');
ok(!allCols.some(([k, h]) => FORBID.test(k) || FORBID.test(h)), '白名單沒有進價、倍率、成本、供應商欄位');
const fake = { v: 1, updated: '2026-01-01 08:00',
  drugs: [{ code: 'TST0', brand: '  Testdrug 1 mg  ', cost: '12' }, { code: '', brand: '' }],
  inj: [{ zh: '測試針', sell: '500', 進價: '100' }],
  goods: [{ item: '測試商品', sell: '300', cost: '90', margin: '3.3', 備註: '供應商甲' }] };
const clean = medsClean(fake);
ok(clean.drugs.length === 1 && clean.drugs[0].brand === 'Testdrug 1 mg', '保留白名單欄位並去掉頭尾空白，整列空白的丟掉');
ok(!FORBID.test(JSON.stringify(clean)) && !JSON.stringify(clean).includes('備註'), 'medsClean 丟掉進價、倍率、商品備註');
let threw = false; try { medsClean({ v: 1, drugs: [], inj: [] }); } catch (e) { threw = true; }
ok(threw, '缺少分頁時拒收');

// 3. 內建快照
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'meds/data.js'), 'utf8') + ';this.S=MEDS_SNAPSHOT;', ctx);
const snap = ctx.S;
ok(snap && snap.drugs.length > 0 && snap.inj.length > 0 && snap.goods.length > 0, '快照三類都有資料（藥品 ' + snap.drugs.length + '、針劑點滴 ' + snap.inj.length + '、自費商品 ' + snap.goods.length + '）');
const extra = new Set();
for (const k of Object.keys(MEDS_FIELDS)) {
  const keys = Object.keys(MEDS_FIELDS[k].cols);
  snap[k].forEach(r => Object.keys(r).forEach(f => { if (!keys.includes(f)) extra.add(k + '.' + f); }));
}
ok(!extra.size, '快照只有白名單欄位' + (extra.size ? '（多了 ' + [...extra].join('、') + '）' : ''));
ok(!/進價|倍率/.test(fs.readFileSync(path.join(ROOT, 'meds/data.js'), 'utf8')), 'meds/data.js 不含「進價」「倍率」字樣');

// 4. 外觀照網址取自食藥署開放資料（InfoId=42）的「外觀圖檔連結」。
//    SeeUrMeds 整理時把網址結尾的 _img_1 去掉、也丟了第二張，食藥署對這種網址回空檔，畫面就顯示「外觀照載入失敗」。
const { fdaImgIds } = require(path.join(ROOT, 'meds/build-fda.js'));
ok(JSON.stringify(fdaImgIds('https://mcp.fda.gov.tw/insert/shapeImg/30f0a4fd-6e82-41e8-8c9e-2427cb1cace7_img_1?c=o;;;https://mcp.fda.gov.tw/insert/shapeImg/609e8965-1731-4411-a36d-3fbd4f910660?c=o'))
  === JSON.stringify(['30f0a4fd-6e82-41e8-8c9e-2427cb1cace7_img_1', '609e8965-1731-4411-a36d-3fbd4f910660']), 'fdaImgIds 保留 _img_1 結尾，也收第二張');
const fdaSrc = fs.readFileSync(path.join(ROOT, 'meds/fda.js'), 'utf8');
ok(!/"30f0a4fd-6e82-41e8-8c9e-2427cb1cace7"/.test(fdaSrc), 'meds/fda.js 沒有已知回空檔的外觀照網址（百適歐 1.25 毫克）');

// 4b. 外觀資料用健保碼對許可證（2026-12-08）：健保署「健保用藥品項」的藥品代碼超連結帶 licId（前兩碼是許可證類別），
//     以前用英文商品名比對，止膿敏點眼液（SIN2）被對到另一張舊許可證。栓劑、藥膏、眼藥水等食藥署本來就沒有外觀照，改顯示劑型說明。
const { nhiLicense } = require(path.join(ROOT, 'meds/build-fda.js'));
ok(typeof nhiLicense === 'function', 'build-fda.js 有 nhiLicense');
if (typeof nhiLicense === 'function') {
  ok(nhiLicense('https://lmspiq.fda.gov.tw/web/DRPIQ/DRPIQ1000Result?licId=01009250') === '衛署藥製字第009250號', 'licId 01 → 衛署藥製字');
  ok(nhiLicense('https://x?licId=52001234') === '衛部藥輸字第001234號', 'licId 52 → 衛部藥輸字');
  ok(nhiLicense('https://x?licId=99001234') === '' && nhiLicense('') === '', '不認得的類別回空字串（改用商品名對）');
}
const fctx = {}; vm.createContext(fctx);
vm.runInContext(fdaSrc + ';this.F=MEDS_FDA;', fctx);
const FDA = fctx.F;
const licOf = r => (FDA.nhi || {})[r.nhi];
ok(licOf({ nhi: 'AC09250500' }) === '衛署藥製字第009250號', '無秘栓劑（BIS1）用健保碼對到許可證');
ok(licOf({ nhi: 'AC45960435' }) === '衛署藥製字第045960號', '止膿敏點眼液（SIN2）對到健保署登錄的許可證，不是商品名撞名的那張');
const noLic = snap.drugs.filter(r => r.nhi && !licOf(r)).map(r => r.code);
ok(!noLic.length, '快照裡有健保碼的藥都對得到許可證' + (noLic.length ? '（缺 ' + noLic.join('、') + '）' : ''));
ok(typeof F_formNote() === 'function', 'fields.js 有 medsFormNote');
function F_formNote() { return require(path.join(ROOT, 'meds/fields.js')).medsFormNote; }
if (typeof F_formNote() === 'function') {
  const fn = F_formNote();
  ok(/肛門/.test(fn('栓劑')), '栓劑的說明寫塞入肛門');
  ok(/眼/.test(fn('點眼液劑')) && /皮膚/.test(fn('乳膏劑')) && /鼻/.test(fn('鼻用噴液劑')), '眼藥、乳膏、鼻噴劑各有說明');
  ok(fn('膜衣錠') === '' && fn('') === '', '口服錠劑與空白不給劑型說明');
}

// 5. 小類標籤（2026-12-06）：選了大類才列出該大類的小類與筆數，依試算表出現順序，沒填小類的歸「其他」排最後
const { medsSubOf, medsSubs } = require(path.join(ROOT, 'meds/fields.js'));
ok(typeof medsSubs === 'function' && typeof medsSubOf === 'function', 'fields.js 有 medsSubs、medsSubOf');
if (typeof medsSubs === 'function') {
  const cv = medsSubs(snap.drugs, '心血管');
  const arb = cv.filter(s => s[0] === 'ARB')[0];
  ok(!!arb && arb[1] === snap.drugs.filter(r => r.cat === '心血管' && r.sub === 'ARB').length, '心血管的小類有 ARB，筆數正確');
  ok(cv.reduce((n, s) => n + s[1], 0) === snap.drugs.filter(r => r.cat === '心血管').length, '心血管各小類筆數加起來等於大類筆數');
  const picked = snap.drugs.filter(r => r.cat === '心血管' && medsSubOf(r) === 'ARB');
  ok(picked.length > 0 && picked.every(r => r.sub === 'ARB'), '點 ARB 只剩 ARB 藥品（' + picked.length + ' 項）');
  const mix = medsSubs([{ cat: 'X', sub: '乙' }, { cat: 'X' }, { cat: 'X', sub: '甲' }, { cat: 'X', sub: '乙' }, { cat: 'Y', sub: '丙' }], 'X');
  ok(JSON.stringify(mix) === JSON.stringify([['乙', 2], ['甲', 1], ['其他', 1]]), '依出現順序排列，沒填小類的歸「其他」排最後，不混進別的大類');
}

// 6. 搜尋（2026-12-07）：院內代碼、健保碼、學名、商品名（英文與中文）都找得到；打錯一兩個字母、
//    全形數字、少打空白或標點也找得到（模糊比對），但模糊結果排在完全符合的後面。
const F = require(path.join(ROOT, 'meds/fields.js'));
ok(typeof F.medsIndex === 'function' && typeof F.medsMatch === 'function', 'fields.js 有 medsIndex、medsMatch');
if (typeof F.medsIndex === 'function') {
  const ome = snap.drugs.filter(r => r.code === 'OME2')[0];
  const ix = F.medsIndex([ome.code, ome.brand, ome.zh, ome.generic, ome.nhi]);
  const m = t => F.medsMatch(ix, t);
  [['ome2', '院內代碼'], ['AC43445100', '健保碼'], ['omeprazole', '學名'], ['OMELON', '英文商品名'], ['護胃康', '中文商品名'],
   ['護胃康腸溶微粒膠囊20', '中文商品名配半形數字（資料是全形）'], ['enteric microencapsulated', '少打連字號']]
    .forEach(([t, why]) => ok(t.split(' ').every(x => m(x) === 2), '完全符合：' + why + '「' + t + '」'));
  [['omeprazle', '學名少一個字母'], ['omelin', '商品名錯一個字母'], ['omeparzole', '學名兩個字母對調'], ['護康腸', '中文漏字（依序出現）']]
    .forEach(([t, why]) => ok(m(t) === 1, '模糊符合：' + why + '「' + t + '」'));
  [['xyzqw', '無關字'], ['omx', '三個字以內不做模糊'], ['康護', '中文順序相反'],
   ['ome3', '含數字（代碼、健保碼、劑量）只做完全比對'], ['AC43445101', '健保碼錯一碼不算']]
    .forEach(([t, why]) => ok(m(t) === 0, '不符合：' + why + '「' + t + '」'));
  const nex = snap.drugs.filter(r => r.code === 'NEX0')[0];
  ok(F.medsMatch(F.medsIndex([nex.code, nex.brand, nex.zh, nex.generic]), 'omeprazle') === 1, 'Esomeprazole 也算模糊符合 omeprazle');
}

// 5. /新藥 的學名改寫（meds/fill-new.js）：健保署「成分」欄 → 試算表寫法
{
  const { genericOf, shortMaker } = require(path.join(ROOT, 'meds/fill-new.js'));
  [['TRAMADOL HCL 100 MG', 'Tramadol 100mg'],
   ['CHLORZOXAZONE 250 MG+ACETAMINOPHEN (=PARACETAMOL) 300 MG', 'Chlorzoxazone 250mg + Acetaminophen 300mg'],
   ['ACETAMINOPHEN (=PARACETAMOL) 250 MG+CHLORZOXAZONE 150 MG+CAFFEINE ANHYDROUS 20 MG+THIAMINE DISULFIDE 7.7 MG', 'Acetaminophen 250mg + Chlorzoxazone 150mg + Caffeine 20mg + Thiamine disulfide 7.7mg']]
    .forEach(([a, b]) => { const g = genericOf(a); ok(g === b, '學名改寫：' + a + ' → ' + g); });
  ok(shortMaker('美時化學製藥股份有限公司南投廠') === '美時', '製造廠簡稱：去掉公司字樣與廠區');
}
// 6. 這台電腦存的「更新資料」比內建快照舊時改用快照（2026-12-09）：新增 MUA0 後重建了快照，
//    但先前按過「更新資料」的電腦一直讀舊的存檔，查不到新藥。
{
  const { medsUseSaved } = require(path.join(ROOT, 'meds/fields.js'));
  ok(typeof medsUseSaved === 'function', 'fields.js 有 medsUseSaved');
  if (typeof medsUseSaved === 'function') {
    ok(medsUseSaved('2026-12-09 21:20', '2026-12-09 20:24') === true, '存檔比快照新：用存檔');
    ok(medsUseSaved('2026-12-08 10:00', '2026-12-09 20:24') === false, '存檔比快照舊：用快照');
    ok(medsUseSaved('2026-12-09 20:24', '2026-12-09 20:24') === true, '同一份：用存檔');
    ok(medsUseSaved('', '2026-12-09 20:24') === false, '存檔沒有日期：用快照');
    ok(medsUseSaved('2026-12-08 10:00', '') === true, '快照沒有日期：用存檔');
  }
}
console.log(fail ? '用藥查詢檢查：' + fail + ' 項失敗' : '用藥查詢檢查：全部通過');
process.exit(fail ? 1 : 0);
