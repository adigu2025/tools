/* 找出試算表「藥品主檔」裡欄位沒填完的藥，用健保署資料列出建議值（/新藥 skill 用）。
   用法（在 tools 資料夾）：node meds/fill-new.js [端點 JSON 檔] [健保用藥品項 CSV] [--all]
   預設只列 meds/data.js 還沒有的院內藥碼（也就是上次重建後新增的），所以要在 build-data.js 之前跑；
   加 --all 列出所有欄位沒填完的藥（含沒有健保碼的自費品項）。
   沒給檔案就下載（健保署 CSV 約 100 MB，約 1 分鐘）。只印建議，不寫試算表也不改 repo。
   建議值的來源：
   - 商品名、中文名、ATC：健保署原文。
   - 健保價：有效期間涵蓋今天的那一筆；沒有就取有效起日最新的一筆，並標「非現行」。
   - 學名：健保署「成分」欄改寫（去掉鹽類、MG 改 mg），複方用 + 連接。要再看一次。
   - 製造廠：院內已有同一家廠（健保署全名相同）就沿用院內簡稱；沒有的去掉公司字樣，標「新廠商」。
   - 大類、小類：院內同 ATC 前綴最長的藥；對不到的標「需判斷」。
   輸出 JSON：每項 { code, nhi, have（試算表已填的）, suggest（只列空白欄）, flags }。 */
const fs = require('fs');
const path = require('path');
const { parseCsv } = require('./build-fda.js');
const { MEDS_FIELDS } = require('./fields.js');
const ENDPOINT = 'https://script.google.com/macros/s/AKfycby0fcBkg3fvJ7RcdlUjL98Kla6OmzWAPZCCeBWmWDYSIMJxIBUEYWlmcelno0h7RT1bLA/exec';
const URL_NHI = 'https://info.nhi.gov.tw/api/iode0000s01/Dataset?rId=A21030000I-E41001-001';
const NEED = Object.keys(MEDS_FIELDS.drugs.cols);   /* cat sub code generic brand zh nhi price maker atc */

const SALT = /\b(HCL|HYDROCHLORIDE|HBR|HYDROBROMIDE|SODIUM|POTASSIUM|CALCIUM|MAGNESIUM|MALEATE|MESYLATE|MESILATE|SULFATE|SULPHATE|CITRATE|TARTRATE|FUMARATE|SUCCINATE|BESYLATE|BESILATE|ACETATE|PHOSPHATE|SESQUIHYDRATE|DIHYDRATE|MONOHYDRATE|TRIHYDRATE|HEMIHYDRATE|ANHYDROUS)\b/g;
function genericOf(ing) {
  /* 複方用 + 分隔；括號內是別名，例如 (=PARACETAMOL)，去掉（含全形括號與沒關上的括號） */
  return String(ing || '').replace(/[(（][^)）]*(?:[)）]|$)/g, ' ').replace(/[)）]/g, ' ').split(/\s*[+;]\s*/).map(s => s.trim()).filter(Boolean).map(s => {
    const m = /^(.*?)\s+([\d.]+)\s*(MG|MCG|G|ML|IU|%|UNIT)\b/i.exec(s);
    const name = (m ? m[1] : s).replace(SALT, '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/^./, c => c.toUpperCase());
    return m ? name + ' ' + Number(m[2]) + m[3].toLowerCase().replace('unit', 'U').replace('iu', 'IU') : name;
  }).join(' + ');
}
function rocToday() {
  const d = new Date();
  return (d.getFullYear() - 1911) * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
function shortMaker(full) {
  /* 取第一個公司字樣之前的部分：「美時化學製藥股份有限公司南投廠」→「美時」 */
  return String(full || '').split(/化學製藥|製藥|化學工業|股份有限公司|有限公司|生技|藥品|工業|藥廠/)[0].trim() || String(full || '');
}

async function main() {
  const argv = process.argv.slice(2), all = argv.includes('--all'), files = argv.filter(a => a !== '--all');
  process.argv = [process.argv[0], process.argv[1]].concat(files);
  const ctx = {}; require('vm').runInNewContext(fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8'), ctx);
  const known = new Set(ctx.MEDS_SNAPSHOT.drugs.map(d => d.code));
  const live = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : await (await fetch(ENDPOINT, { redirect: 'follow' })).json();
  const text = process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : await (await fetch(URL_NHI)).text();
  const rows = parseCsv(text.replace(/^﻿/, ''));
  const H = rows[0], col = n => { const i = H.indexOf(n); if (i < 0) throw new Error('健保署 CSV 找不到「' + n + '」欄'); return i; };
  const C = { code: col('藥品代號'), en: col('藥品英文名稱'), zh: col('藥品中文名稱'), ing: col('成分'), price: col('支付價'), from: col('有效起日'), to: col('有效迄日'), maker: col('製造廠名稱'), atc: col('ATC代碼') };
  const byCode = {};
  rows.slice(1).forEach(r => { if (r[C.code]) (byCode[r[C.code]] = byCode[r[C.code]] || []).push(r); });

  const drugs = live.drugs || [];
  const makerMap = {};   /* 健保署製造廠全名 → 院內簡稱 */
  drugs.forEach(d => { const r = (byCode[d.nhi] || [])[0]; if (r && d.maker) makerMap[r[C.maker]] = d.maker; });
  const today = rocToday();
  const out = [];
  for (const d of drugs) {
    const blank = NEED.filter(f => !d[f]);
    if (!blank.length || !d.code || (!all && known.has(d.code))) continue;
    const flags = [], sug = {};
    const list = (byCode[d.nhi] || []).slice().sort((a, b) => Number(b[C.from]) - Number(a[C.from]));
    if (!d.nhi) flags.push('沒有健保碼，只能人工補');
    else if (!list.length) flags.push('健保署查無此健保碼（可能已停用或打錯）');
    const cur = list.find(r => Number(r[C.from]) <= today && today <= Number(r[C.to])) || list[0];
    if (cur) {
      if (cur !== list.find(r => Number(r[C.from]) <= today && today <= Number(r[C.to]))) flags.push('健保價非現行（今天不在任何一筆有效期間內，可能已取消給付）');
      const full = cur[C.maker];
      const v = { brand: cur[C.en], zh: cur[C.zh], price: Number(cur[C.price]).toFixed(2), atc: cur[C.atc], generic: genericOf(cur[C.ing]), maker: makerMap[full] || shortMaker(full) };
      if (!makerMap[full]) flags.push('新廠商：健保署全名「' + full + '」，簡稱請確認');
      flags.push('學名由健保署成分「' + cur[C.ing] + '」改寫，請確認');
      let best = null, len = 0;
      drugs.forEach(o => { if (o === d || !o.atc || !o.cat || !v.atc) return; let n = 0; while (n < o.atc.length && o.atc[n] === v.atc[n]) n++; if (n > len) { len = n; best = o; } });
      if (best && len >= 3) { v.cat = best.cat; v.sub = best.sub || ''; flags.push('大類小類比照 ' + best.code + '（ATC 前 ' + len + ' 碼相同）'); }
      else flags.push('大類小類需判斷（院內沒有相近 ATC）');
      blank.forEach(f => { if (v[f]) sug[f] = v[f]; });
    }
    const have = {}; NEED.forEach(f => { if (d[f]) have[f] = d[f]; });
    out.push({ code: d.code, nhi: d.nhi || '', have, suggest: sug, flags });
  }
  console.log(JSON.stringify(out, null, 2));
  console.error((all ? '' : '新增且') + '欄位沒填完的藥：' + out.length + ' 項' + (out.length ? '（' + out.map(o => o.code).join('、') + '）' : ''));
}

if (require.main === module) main().catch(e => { console.error('執行失敗：' + e.message); process.exit(1); });
module.exports = { genericOf, shortMaker };
