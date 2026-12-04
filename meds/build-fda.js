/* 產生 meds/fda.js：院內藥品對應到食藥署許可證的外觀資料（形狀、顏色、刻痕、刻字、外觀照）。
   用法（在 tools 資料夾）：node meds/build-fda.js [drugs.json 路徑] [食藥署 42_2.csv 路徑]
   沒給路徑就下載：SeeUrMeds 的 GitHub（約 5 MB）與食藥署開放資料「藥品外觀」（InfoId=42，約 0.5 MB 壓縮檔）。
   資料源自食藥署開放資料，SeeUrMeds 整理，MIT 授權。
   對應方式：健保登錄的英文商品名正規化（去包裝字樣、只留英數與中文）後比對。
   外觀照網址改用食藥署原始資料的「外觀圖檔連結」：SeeUrMeds 把結尾的 _img_1 去掉、也丟了第二張，
   這種網址食藥署會回空檔（2026-12-04 查到 239 張有 18 張）。產生時逐張下載確認，第一張是空的就用下一張。
   只收院內有的藥（meds/data.js），所以檔案很小；藥品主檔新增藥品後重跑一次。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');
const URL_SRC = 'https://raw.githubusercontent.com/TLAN1012/SeeUrMeds/main/extension/data/drugs.json';
const URL_FDA = 'https://data.fda.gov.tw/opendata/exportDataList.do?method=ExportData&InfoId=42&logType=2';
const IMG = 'https://mcp.fda.gov.tw/insert/shapeImg/';
const PACK = /[(（](鋁箔|塑膠瓶|玻璃瓶|盒裝|瓶裝|PTP|塑瓶|鋁袋)[^)）]*[)）]/g;
const norm = n => (n || '').toUpperCase().replace(PACK, '').replace(/[^A-Z0-9一-鿿]/g, '').slice(0, 300);
const KEEP = ['license', 'name_zh', 'form', 'shape', 'colors', 'score', 'size_mm', 'marks', 'img'];

/* 「外觀圖檔連結」欄：多張用 ;;; 分隔，每張是完整網址加 ?c=o。回傳網址最後一段（含 _img_1 結尾）。 */
function fdaImgIds(cell) {
  return String(cell || '').split(';').map(u => u.trim()).filter(u => u.startsWith(IMG))
    .map(u => u.slice(IMG.length).split('?')[0]).filter(Boolean);
}

/* 雙引號 CSV（欄內的 "" 代表一個引號） */
function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

/* 壓縮檔裡只有一個 CSV：讀中央目錄找到第一個檔案再解壓 */
function unzipFirst(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const cd = buf.readUInt32LE(eocd + 16);
  const method = buf.readUInt16LE(cd + 10), size = buf.readUInt32LE(cd + 20), off = buf.readUInt32LE(cd + 42);
  const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
  const data = buf.subarray(start, start + size);
  return method === 8 ? zlib.inflateRawSync(data) : data;
}

async function imgOk(id) {
  try {
    const r = await fetch(IMG + id);   /* 和畫面用的網址一樣（不加 ?c=o） */
    return r.ok && (await r.arrayBuffer()).byteLength > 0;
  } catch (e) { return false; }
}

async function main() {
  const src = process.argv[2], csvSrc = process.argv[3];
  const db = src ? JSON.parse(fs.readFileSync(src, 'utf8')) : await (await fetch(URL_SRC)).json();
  const csvText = csvSrc ? fs.readFileSync(csvSrc, 'utf8')
    : unzipFirst(Buffer.from(await (await fetch(URL_FDA)).arrayBuffer())).toString('utf8');
  const csv = parseCsv(csvText.replace(/^﻿/, ''));
  const cLic = csv[0].indexOf('許可證字號'), cImg = csv[0].indexOf('外觀圖檔連結');
  if (cLic < 0 || cImg < 0) throw new Error('食藥署 CSV 找不到「許可證字號」或「外觀圖檔連結」欄');
  const fdaImg = {};
  csv.slice(1).forEach(r => { const ids = fdaImgIds(r[cImg]); if (r[cLic] && ids.length) fdaImg[r[cLic]] = (fdaImg[r[cLic]] || []).concat(ids); });

  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8'), ctx);
  const snap = vm.runInContext('MEDS_SNAPSHOT', ctx);
  const idx = KEEP.map(f => db.fields.indexOf(f));
  const iImg = KEEP.indexOf('img');
  const m = {}; const miss = []; const noImg = [];
  for (const r of [...snap.drugs, ...snap.inj]) {
    const k = norm(r.brand); if (!k || m[k]) continue;
    const i = db.names[k];
    if (i === undefined) { if (r.code && r.cat) miss.push(r.code + ' ' + (r.brand || '')); continue; }
    m[k] = idx.map(j => db.lic[i][j] || '');
  }
  /* 外觀照：食藥署的連結優先，SeeUrMeds 的放最後；逐張確認，取第一張有內容的 */
  for (const [k, v] of Object.entries(m)) {
    const cand = [...new Set([...(fdaImg[v[0]] || []), v[iImg]].filter(Boolean))];
    v[iImg] = '';
    for (const id of cand) if (await imgOk(id)) { v[iImg] = id; break; }
    if (cand.length && !v[iImg]) noImg.push(v[1] + '（' + cand.join('、') + '）');
  }
  const body = '/* 院內藥品的食藥署外觀資料，由 meds/build-fda.js 產生，不要手改。\n   資料源自食藥署開放資料，經 SeeUrMeds（github.com/TLAN1012/SeeUrMeds，MIT 授權）整理；外觀照網址取自食藥署原始資料並逐張確認過。\n   外觀照網址：https://mcp.fda.gov.tw/insert/shapeImg/<img> */\n' +
    'var MEDS_FDA = ' + JSON.stringify({ built: db.built, fields: KEEP, m }) + ';\n';
  fs.writeFileSync(path.join(__dirname, 'fda.js'), body);
  const n = Object.keys(m).length, img = Object.values(m).filter(v => v[iImg]).length;
  console.log('meds/fda.js：對到 ' + n + ' 項，有外觀照 ' + img + ' 項；沒對到 ' + miss.length + ' 項');
  if (miss.length) console.log('  ' + miss.join('\n  '));
  if (noImg.length) console.log('外觀照每一張都是空檔（食藥署那邊沒有圖）：\n  ' + noImg.join('\n  '));
}

if (require.main === module) main().catch(e => { console.error('產生失敗：' + e.message); process.exit(1); });
module.exports = { fdaImgIds, parseCsv };
