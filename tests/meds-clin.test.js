/* 用藥查詢的臨床補充資料（meds/clinical.js：懷孕、哺乳、磨粉、兒童劑量）檢查。用法（在 tools 資料夾）：node tests/meds-clin.test.js
   為什麼要查：這些內容會直接影響開藥，畫面上一律標出處與核對狀態，所以：
   1. 每一筆都要有核對狀態 chk（空字串＝待核，YYYY-MM-DD＝YT 核對的日期），畫面才知道要不要標「待核」。
   2. 每一筆都要有等級、結論文字與至少一個出處；出處要有名稱，網址只能是 https。等級 unknown（查無資料）與劑型推論可以沒有出處。
      磨粉依劑型推論的（basis 是「劑型推論」）可以沒有網址，其他都要有網址可以點開對照。
   3. 鍵要對得到院內資料：ing 用 medsIngKey(學名)、prod 與 ped 用院內藥碼（沒有藥碼的用商品名）。
      試算表改了學名或藥碼，這裡會變成孤兒資料，畫面上就不會顯示。
   4. 兒童劑量的數字合理：濃度大於 0、每公斤劑量最低不大於最高；換算出的 mL 用畫面同一個函式算。
   5. 結論文字是正體中文、全形標點，不用破折號，數值範圍寫「至」。
   全部通過時最後一行是「全部通過」。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const { medsIngKey } = require(path.join(ROOT, 'meds/fields.js'));

let fail = 0;
const ok = (cond, msg) => { if (cond) console.log('  ✓ ' + msg); else { fail++; console.log('  ✗ ' + msg); } };
const load = (file, name) => {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8') + ';this.X=' + name + ';', ctx);
  return ctx.X;
};

const clinFile = path.join(ROOT, 'meds/clinical.js');
ok(fs.existsSync(clinFile), 'meds/clinical.js 存在');
if (!fs.existsSync(clinFile)) { console.log('用藥臨床資料檢查：' + fail + ' 項失敗'); process.exit(1); }
const C = load('meds/clinical.js', 'MEDS_CLIN');
const S = load('meds/data.js', 'MEDS_SNAPSHOT');

const LV = {
  preg: ['ok', 'caution', 'avoid', 'no', 'unknown'],
  lact: ['ok', 'caution', 'avoid', 'no', 'unknown'],
  crush: ['ok', 'open', 'no', 'unknown'],
};
const errs = [];
const bad = (where, msg) => errs.push(where + '：' + msg);
const TEXT_RULES = [[/[—–]|──/, '用了破折號'], [/\d\s*[-~～]\s*\d/, '數值範圍要寫「至」'], [/[,;:!?](?=[一-鿿])|(?<=[一-鿿])[,;:!?]/, '中文旁用了半形標點']];
const checkText = (where, t) => {
  if (!t || typeof t !== 'string') return bad(where, '沒有結論文字');
  TEXT_RULES.forEach(([re, m]) => { if (re.test(t)) bad(where, m + '「' + t + '」'); });
};
const checkSrc = (where, src, allowNoUrl, allowEmpty) => {
  if (!Array.isArray(src)) return bad(where, '沒有出處');
  if (!src.length) return allowEmpty ? undefined : bad(where, '沒有出處');
  src.forEach((s, i) => {
    if (!s || !s.t) bad(where, '第 ' + (i + 1) + ' 個出處沒有名稱');
    if (s && s.u && !/^https:\/\//.test(s.u)) bad(where, '出處網址不是 https：' + s.u);
    if (s && !s.u && !allowNoUrl) bad(where, '出處「' + (s.t || '') + '」沒有網址');
  });
};
const checkChk = (where, e) => {
  if (typeof e.chk !== 'string' || !(e.chk === '' || /^\d{4}-\d{2}-\d{2}$/.test(e.chk))) bad(where, 'chk 要是空字串（待核）或 YYYY-MM-DD');
};

// 鍵對照
const ingKeys = new Set(S.drugs.concat(S.inj).map(r => medsIngKey(r.generic)).filter(Boolean));
const prodKeys = new Set(S.drugs.concat(S.inj).map(r => r.code || r.brand).filter(Boolean));

// 1、2、3、5：懷孕哺乳
Object.entries(C.ing || {}).forEach(([k, e]) => {
  const w = 'ing.' + k;
  if (!ingKeys.has(k)) bad(w, '院內資料沒有這個成分鍵');
  checkChk(w, e);
  ['preg', 'lact'].forEach(f => {
    const x = e[f];
    if (!x) return bad(w, '缺 ' + f);
    if (!LV[f].includes(x.lv)) bad(w + '.' + f, '等級不在 ' + LV[f].join('、'));
    checkText(w + '.' + f, x.text);
    checkSrc(w + '.' + f, x.src, x.lv === 'unknown', x.lv === 'unknown');
  });
});
// 磨粉
Object.entries(C.prod || {}).forEach(([k, e]) => {
  const w = 'prod.' + k;
  if (!prodKeys.has(k)) bad(w, '院內資料沒有這個藥碼');
  checkChk(w, e);
  const x = e.crush;
  if (!x) return bad(w, '缺 crush');
  if (!LV.crush.includes(x.lv)) bad(w, '等級不在 ' + LV.crush.join('、'));
  checkText(w, x.text);
  checkSrc(w, x.src, x.basis === '劑型推論' || x.lv === 'unknown', x.basis === '劑型推論' || x.lv === 'unknown');
});
// 4：兒童劑量
const pedDose = load('meds/clinical.js', 'medsPedDose');
Object.entries(C.ped || {}).forEach(([k, e]) => {
  const w = 'ped.' + k;
  if (!prodKeys.has(k)) bad(w, '院內資料沒有這個藥碼');
  checkChk(w, e);
  checkSrc(w, e.src, false);
  if (e.warn) checkText(w + '.warn', e.warn);
  (e.byAge || []).forEach((a, i) => { if (!a.age || !a.dose) bad(w, '第 ' + (i + 1) + ' 個年齡分級缺年齡或劑量'); else checkText(w + '.byAge', a.age + a.dose); });
  if (e.perKg) {
    if (!(e.conc > 0)) bad(w, '有每公斤劑量但濃度不是正數');
    if (!(e.perKg[0] > 0 && e.perKg[0] <= e.perKg[1])) bad(w, '每公斤劑量要「最低 ≤ 最高」且大於 0');
  } else if (!(e.byAge || []).length) bad(w, '沒有每公斤劑量也沒有年齡分級');
});
// 換算函式：10 kg、acetaminophen 24 mg/mL、10 至 15 mg/kg → 100 至 150 mg、4.2 至 6.3 mL；單次上限會截斷
const r1 = pedDose({ conc: 24, perKg: [10, 15] }, 10);
ok(r1 && r1.mg[0] === 100 && r1.mg[1] === 150 && r1.ml[0] === 4.2 && r1.ml[1] === 6.3, '兒童劑量換算：10 kg × 10 至 15 mg/kg ÷ 24 mg/mL = 4.2 至 6.3 mL');
const r2 = pedDose({ conc: 24, perKg: [10, 15], maxDoseMg: 500 }, 60);
ok(r2 && r2.mg[1] === 500 && r2.capped, '超過單次上限時截在上限並標示');
ok(pedDose({ conc: 24, perKg: [10, 15] }, 0) === null && pedDose({ conc: 24, perKg: [10, 15] }, 'abc') === null, '體重不是正數時不算');

ok(!errs.length, '每一筆都有核對狀態、等級、結論、出處，鍵對得到院內資料' + (errs.length ? '\n    ' + errs.slice(0, 40).join('\n    ') + (errs.length > 40 ? '\n    （還有 ' + (errs.length - 40) + ' 項）' : '') : ''));
const n = o => Object.keys(o || {}).length;
const pending = [C.ing, C.prod, C.ped].reduce((s, o) => s + Object.values(o || {}).filter(e => !e.chk).length, 0);
console.log('  － 懷孕哺乳 ' + n(C.ing) + ' 種成分、磨粉 ' + n(C.prod) + ' 項、兒童劑量 ' + n(C.ped) + ' 項；待 YT 核對 ' + pending + ' 筆');
console.log(fail ? '用藥臨床資料檢查：' + fail + ' 項失敗' : '用藥臨床資料檢查：全部通過');
process.exit(fail ? 1 : 0);
