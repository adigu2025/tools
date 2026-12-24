/* 產生診斷碼的兩份資料：data.js（診所常用碼快照）與 full.bin（健保署完整碼，gzip 壓縮的純文字）。
   用法（在 tools 資料夾）：node icd/build-data.js <健保署 CSV> <常用碼 JSON>
   · 健保署 CSV：https://data.gov.tw/dataset/177507 下載的「2023 年版 ICD-10-CM/PCS」診斷碼檔（UTF-8）。
     欄位是 代碼、USE、英文名稱、中文名稱、狀態、修訂日期；USE=1 是最末層、可以申報的碼。
   · 常用碼 JSON：試算表「診所攻略」的兩個分頁 {"ICD10":[標題列, …], "醫令範本":[標題列, …]}。
     醫令範本只取代號、名稱、診斷碼三欄，其餘欄位（含價格）不帶進來。
   full.bin 解壓後每行是「代碼<Tab>中文<Tab>英文」，只放可以申報的碼。用壓縮檔是因為原始文字約 10 MB，超過單檔 5 MB 的上限。
   副檔名用 .bin：寫成 .gz 時，有些伺服器會自動加上解壓縮的標頭，瀏覽器端再解一次就會失敗。 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

/* 常用清單裡已經不能申報的碼，要改用哪些碼。細項由官方檔的下一層帶出；這裡只寫官方檔查不到的。
   Z2251、Z2252：美國版 2016 年 10 月刪除，肝炎帶原改歸 B18 慢性病毒性肝炎。 */
const REPLACED = { Z2251: ['B181'], Z2252: ['B182'] };
/* 不是診斷碼，不收進清單 */
const notDiagnosis = c=> /-$/.test(c) || /^L100[12]C$/.test(c);

function parseCsv(text){
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  for(let i = 0; i < text.length; i++){
    const ch = text[i];
    if(q){ if(ch === '"'){ if(text[i + 1] === '"'){ cell += '"'; i++; } else q = false; } else cell += ch; }
    else if(ch === '"') q = true;
    else if(ch === ','){ row.push(cell); cell = ''; }
    else if(ch === '\n'){ row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if(cell || row.length){ row.push(cell); rows.push(row); }
  return rows.slice(1).filter(r=> r[0]);
}

/* 醫令範本的診斷碼是自由文字：「K2100/K219 -GERD, R1310 -吞嚥困難」「K2970/2971」。
   只認「一個字母＋兩個以上數字」，而且要在官方檔查得到，才不會把 HC2、IN6 當成診斷碼。 */
function orderCodes(text, known){
  const out = [];
  let head = '';
  for(const m of String(text).matchAll(/(^|[^A-Za-z0-9])([A-Z]?)(\d{2}[0-9A-Z]{0,5})(?![A-Za-z0-9])/g)){
    const slash = m[1] === '/';
    if(m[2]) head = m[2]; else if(!slash || !head) continue;
    const c = head + m[3];
    if(known(c) && !out.includes(c)) out.push(c);
  }
  return out;
}
/* DM0/1/2/3 → DM0、DM1、DM2、DM3 */
function orderNames(k){
  const p = String(k).trim().split('/');
  if(p.length === 1) return p;
  const stem = p[0].replace(/\d+$/, '');
  return p.map((x, i)=> i ? stem + x : x);
}

function build(csvText, sheet){
  // 官方檔的壞字：「瘻管」的瘻變成問號（8 筆）；一筆細胞的「細」誤植成另一個字（U+7EC6）
  const tidy = s=> String(s).replace(/\?管/g, '瘻管').replace(/\u7EC6/g, '\u7D30').replace(/\s+/g, ' ').trim();
  const all = parseCsv(csvText).map(r=> ({c: r[0].replace(/\./g, ''), use: r[1] === '1', en: tidy(r[2]), zh: tidy(r[3])}));
  const use = all.filter(r=> r.use).sort((a, b)=> a.c < b.c ? -1 : 1);
  const map = new Map(use.map(r=> [r.c, r]));

  const orders = [];
  for(const r of sheet['醫令範本'].slice(1)){
    const codes = orderCodes(r[2] || '', c=> map.has(c));
    if(codes.length) orders.push({k: orderNames(r[0]), n: tidy(r[1]).replace(/\*$/, ''), c: codes});
  }
  const common = [];
  for(const [g, c, , zh, note] of sheet.ICD10.slice(1)){
    if(!c || notDiagnosis(c)) continue;
    const o = map.get(c), row = {c, g, zh: tidy(zh)};
    if(o){ row.en = o.en; row.of = o.zh; }
    else row.alt = REPLACED[c] || use.filter(x=> x.c.startsWith(c)).map(x=> x.c);
    if(note && !/醫令範本用到|ICD-9/.test(note)) row.note = tidy(note);
    common.push(row);
  }
  // 換碼要顯示的名稱
  const alt = {};
  for(const r of common) for(const c of r.alt || []) alt[c] = {zh: map.get(c).zh, en: map.get(c).en};
  return {use, common, alt, orders};
}

if(require.main === module){
  const [csv, sheetFile, day] = process.argv.slice(2);
  if(!csv || !sheetFile){ console.log('用法：node icd/build-data.js <健保署 CSV> <常用碼 JSON> [快照日期]'); process.exit(1); }
  const {use, common, alt, orders} = build(fs.readFileSync(csv, 'utf8'), JSON.parse(fs.readFileSync(sheetFile, 'utf8')));
  const line = a=> a.map(x=> '  ' + JSON.stringify(x)).join(',\n');
  fs.writeFileSync(path.join(__dirname, 'data.js'),
`/* 診斷碼常用清單（由 icd/build-data.js 產生，不要手改）。
   來源：試算表「診所攻略」的 ICD10 與 醫令範本 分頁（${day || new Date().toISOString().slice(0, 10)} 快照）；en、of 是健保署官方英文與中文名稱。
   alt：這個碼在 2023 年版不能申報，要改用的碼。 */
const ICD_META = {rows: ${use.length}, day: ${JSON.stringify(day || new Date().toISOString().slice(0, 10))}};
const ICD_COMMON = [
${line(common)}
];
const ICD_ALT = ${JSON.stringify(alt)};
const ICD_ORDERS = [
${line(orders)}
];
`);
  const bin = zlib.gzipSync(use.map(r=> r.c + '\t' + r.zh + '\t' + r.en).join('\n'), {level: 9});
  fs.writeFileSync(path.join(__dirname, 'full.bin'), bin);
  console.log(`常用碼 ${common.length} 筆（${common.filter(r=> r.alt).length} 筆要換碼）、醫令 ${orders.length} 組、完整碼 ${use.length} 筆，full.bin ${bin.length} bytes`);
}
module.exports = {orderCodes, orderNames, parseCsv, build};
