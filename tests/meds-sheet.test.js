/* 用藥查詢：臨床補充資料（孕哺、磨粉、兒童劑量）改放試算表之後的檢查。用法（在 tools 資料夾）：node tests/meds-sheet.test.js
   為什麼要查：YT 在試算表「診所攻略」改孕哺、磨粉、兒童劑量，按「更新資料」就生效，所以
   1. 試算表一列 ↔ MEDS_CLIN 一筆要能來回轉換不掉資料（meds/clin-sheet.js 的 medsClinToRows、medsClinFromRows）。
   2. 試算表打錯等級、放了 javascript: 網址，畫面上要變成「資料不足」、不顯示連結，並列出警告。
   3. 分頁與表頭定義（MEDS_CLIN_SHEETS）和 Apps Script「用藥資料.gs」抄的那份一致。
   4. 「更新實證」的判斷（用藥資料.gs 的 medsEvidenceAnalyze_）：LactMed 改版、LactMed 有條目可補、仿單改版、美國仿單有懷孕段落可補。
   全部通過時最後一行是「全部通過」。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');

let fail = 0;
const ok = (cond, msg) => { if (cond) console.log('  ✓ ' + msg); else { fail++; console.log('  ✗ ' + msg); } };
const sheetFile = path.join(ROOT, 'meds/clin-sheet.js');
ok(fs.existsSync(sheetFile), 'meds/clin-sheet.js 存在');
if (!fs.existsSync(sheetFile)) { console.log('用藥試算表檢查：' + fail + ' 項失敗'); process.exit(1); }
const { MEDS_CLIN_SHEETS, medsClinToRows, medsClinFromRows } = require(sheetFile);
const { MEDS_CLIN } = require(path.join(ROOT, 'meds/clinical.js'));

// 比較時忽略空字串欄位與鍵的順序
const canon = v => Array.isArray(v) ? v.map(canon)
  : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => { const x = canon(v[k]); if (x !== '' && x != null) o[k] = x; return o; }, {})
  : v;

// 1. 來回轉換
const rows = medsClinToRows(MEDS_CLIN, k => 'name-' + k);
ok(rows.ing.length === Object.keys(MEDS_CLIN.ing).length && rows.prod.length === Object.keys(MEDS_CLIN.prod).length && rows.ped.length === Object.keys(MEDS_CLIN.ped).length,
  '每一筆都轉成一列（孕哺 ' + rows.ing.length + '、磨粉 ' + rows.prod.length + '、兒童 ' + rows.ped.length + '）');
ok(rows.ing.every(r => Object.keys(r).every(k => k in MEDS_CLIN_SHEETS.ing.cols)), '孕哺列只用定義過的欄位');
ok(rows.ing.every(r => /^[\x20-\x7e]*$/.test(r.term || '')) && rows.ing.every(r => r.term), '每個成分都有英文查詢詞');
const back = medsClinFromRows(JSON.parse(JSON.stringify(rows)));
ok(!back.warn.length, '來回轉換沒有警告' + (back.warn.length ? '（' + back.warn.slice(0, 3).join('；') + '）' : ''));
for (const k of ['ing', 'prod', 'ped']) {
  const a = JSON.stringify(canon(MEDS_CLIN[k])), b = JSON.stringify(canon(back.clin[k]));
  ok(a === b, k + ' 來回轉換後內容相同');
  if (a !== b) {
    const bad = Object.keys(MEDS_CLIN[k]).find(x => JSON.stringify(canon(MEDS_CLIN[k][x])) !== JSON.stringify(canon(back.clin[k][x])));
    console.log('    第一筆不同：' + bad + '\n    原本 ' + JSON.stringify(canon(MEDS_CLIN[k][bad])).slice(0, 300) + '\n    轉回 ' + JSON.stringify(canon(back.clin[k] && back.clin[k][bad])).slice(0, 300));
  }
}
ok(rows.ing.some(r => r.pregLv === '可使用') && rows.prod.some(r => r.lv === '不可磨粉或剝半'), '等級在試算表寫中文');

// 2. 打錯的資料
const badRows = { ing: [{ key: 'testdrug', pregLv: '大概可以', pregText: '測試', pregSrc: '惡意｜javascript:alert(1)｜x\n正常｜https://example.org/a｜引文', lactLv: 'ok', lactText: '測試' }],
  prod: [{ key: '', lv: '可磨粉', text: '沒有藥碼' }], ped: [{ key: 'TST0', conc: '每 mL 20', perKgMin: '5', perKgMax: '3', byAge: '1 歲｜5 mL\n亂寫一行' }] };
const r2 = medsClinFromRows(badRows);
const t = r2.clin.ing.testdrug;
ok(t && t.preg.lv === 'unknown', '打錯的等級變成資料不足');
ok(t && t.lact.lv === 'ok', '等級也接受英文代碼');
ok(t && t.preg.src.length === 2 && t.preg.src[0].u === '' && t.preg.src[1].u === 'https://example.org/a', '只留 http(s) 網址');
ok(!('' in r2.clin.prod), '沒有藥碼的列丟掉');
const p = r2.clin.ped.TST0;
ok(p && !('conc' in p), '濃度不是數字就不填');
ok(p && p.byAge.length === 2 && p.byAge[1].age === '亂寫一行' && p.byAge[1].dose === '', '依年齡劑量一行一筆');
ok(r2.warn.length >= 4, '列出警告（' + r2.warn.length + ' 則）：' + r2.warn.join('；'));
ok(Object.keys(medsClinFromRows({}).clin.ing).length === 0, '沒有分頁時回傳空的資料');

// 3. 和 .gs 一致；4. 更新實證的判斷
const gsFile = process.env.MEDS_GS || path.join(ROOT, '../AppsScript/診所攻略/用藥資料.gs');
if (fs.existsSync(gsFile)) {
  const gs = fs.readFileSync(gsFile, 'utf8');
  const m = gs.match(/var MEDS_CLIN_SHEETS = (\{[\s\S]*?\n\});/);
  ok(!!m && JSON.stringify(vm.runInNewContext('(' + m[1] + ')')) === JSON.stringify(MEDS_CLIN_SHEETS), '用藥資料.gs 的 MEDS_CLIN_SHEETS 與 meds/clin-sheet.js 一致');
  const ctx = { Utilities: { formatDate: d => d.toISOString().slice(0, 16).replace('T', ' ') } }; vm.createContext(ctx);
  vm.runInContext(gs, ctx);
  ok(typeof ctx.medsEvidenceAnalyze_ === 'function', '用藥資料.gs 有 medsEvidenceAnalyze_');
  if (typeof ctx.medsEvidenceAnalyze_ === 'function') {
    ok(ctx.medsDateOf_('LactMed: Senna（2024-11-15 修訂）') === '2024-11-15' && ctx.medsDateOf_('DailyMed Levsin 錠（2025-07）') === '2025-07' && ctx.medsDateOf_('沒有日期') === '', '從出處名稱讀出日期');
    const ing = [
      { key: 'senna', term: 'Senna', lactLv: '可使用', lactSrc: 'LactMed: Senna（2024-11-15 修訂）｜https://www.ncbi.nlm.nih.gov/books/NBK501349/｜x', pregLv: '評估效益後使用', pregSrc: '' },
      { key: 'famotidine', term: 'Famotidine', lactLv: '可使用', lactSrc: 'MotherToBaby Famotidine（2024-04-01 版）｜https://mothertobaby.org/fact-sheets/famotidine/｜x', pregLv: '資料不足', pregSrc: '' },
      { key: 'sucralfate', term: 'Sucralfate', lactLv: '可使用', lactSrc: 'LactMed: Sucralfate（2021-08-16 修訂）｜https://www.ncbi.nlm.nih.gov/books/NBK501350/｜x', pregLv: '評估效益後使用',
        pregSrc: 'DailyMed Sucralfate 錠（Mylan，2025-07-22）｜https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=989ca8a8-3ad6-4ee4-aa9c-eed731828753｜x' },
    ];
    const res = {
      lactmed: { senna: { title: 'Senna', date: '2026-05-15', nbk: 'NBK501349', abs: 'Usual doses of senna are acceptable.' },
        famotidine: { title: 'Famotidine', date: '2024-08-15', nbk: 'NBK501267', abs: 'Famotidine would not be expected to cause any adverse effects.' },
        sucralfate: { title: 'Sucralfate', date: '2021-08-16', nbk: 'NBK501350', abs: 'x' } },
      labels: { '989ca8a8-3ad6-4ee4-aa9c-eed731828753': '2025-07-24' },
      fda: { famotidine: 'Pregnancy: Risk Summary. Available data with famotidine use in pregnant women...' },
    };
    const f = ctx.medsEvidenceAnalyze_({ ing: ing, prod: [], ped: [] }, res);
    const has = (key, kind) => f.some(x => x.key === key && x.kind === kind);
    ok(has('senna', 'LactMed 改版'), 'LactMed 比出處新：列為改版');
    ok(!has('sucralfate', 'LactMed 改版'), 'LactMed 日期相同：不列');
    ok(has('famotidine', 'LactMed 可補'), '哺乳沒用 LactMed、但 LactMed 有條目：列為可補');
    ok(!has('sucralfate', '仿單改版'), '仿單同月份（出處只記到月或差幾天）：不列，只比到月');
    ok(has('famotidine', '仿單懷孕段落可補'), '懷孕資料不足、美國仿單有懷孕段落：列為可補');
    const f2 = ctx.medsEvidenceAnalyze_({ ing: ing, prod: [], ped: [] }, Object.assign({}, res, { labels: { '989ca8a8-3ad6-4ee4-aa9c-eed731828753': '2026-02-01' } }));
    ok(f2.some(x => x.key === 'sucralfate' && x.kind === '仿單改版' && x.newDate === '2026-02-01' && x.oldDate === '2025-07-22'), '仿單比出處新：列為改版，附新舊日期');
  }
} else console.log('  － 找不到 ' + gsFile + '，略過 .gs 比對與更新實證判斷');

console.log(fail ? '用藥試算表檢查：' + fail + ' 項失敗' : '用藥試算表檢查：全部通過');
process.exit(fail ? 1 : 0);
