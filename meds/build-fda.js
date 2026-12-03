/* 產生 meds/fda.js：院內藥品對應到食藥署許可證的外觀資料（形狀、顏色、刻痕、刻字、外觀照）。
   用法（在 tools 資料夾）：node meds/build-fda.js [drugs.json 路徑]
   沒給路徑就從 SeeUrMeds 的 GitHub 下載（約 5 MB）。資料源自食藥署開放資料，SeeUrMeds 整理，MIT 授權。
   對應方式：健保登錄的英文商品名正規化（去包裝字樣、只留英數與中文）後比對。
   只收院內有的藥（meds/data.js），所以檔案很小；藥品主檔新增藥品後重跑一次。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const URL_SRC = 'https://raw.githubusercontent.com/TLAN1012/SeeUrMeds/main/extension/data/drugs.json';
const PACK = /[(（](鋁箔|塑膠瓶|玻璃瓶|盒裝|瓶裝|PTP|塑瓶|鋁袋)[^)）]*[)）]/g;
const norm = n => (n || '').toUpperCase().replace(PACK, '').replace(/[^A-Z0-9一-鿿]/g, '').slice(0, 300);
const KEEP = ['license', 'name_zh', 'form', 'shape', 'colors', 'score', 'size_mm', 'marks', 'img'];

(async () => {
  const src = process.argv[2];
  const db = src ? JSON.parse(fs.readFileSync(src, 'utf8')) : await (await fetch(URL_SRC)).json();
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8'), ctx);
  const snap = vm.runInContext('MEDS_SNAPSHOT', ctx);
  const idx = KEEP.map(f => db.fields.indexOf(f));
  const m = {}; const miss = [];
  for (const r of [...snap.drugs, ...snap.inj]) {
    const k = norm(r.brand); if (!k || m[k]) continue;
    const i = db.names[k];
    if (i === undefined) { if (r.code && r.cat) miss.push(r.code + ' ' + (r.brand || '')); continue; }
    m[k] = idx.map(j => db.lic[i][j] || '');
  }
  const body = '/* 院內藥品的食藥署外觀資料，由 meds/build-fda.js 產生，不要手改。\n   資料源自食藥署開放資料，經 SeeUrMeds（github.com/TLAN1012/SeeUrMeds，MIT 授權）整理。\n   外觀照網址：https://mcp.fda.gov.tw/insert/shapeImg/<img> */\n' +
    'var MEDS_FDA = ' + JSON.stringify({ built: db.built, fields: KEEP, m }) + ';\n';
  fs.writeFileSync(path.join(__dirname, 'fda.js'), body);
  const n = Object.keys(m).length, img = Object.values(m).filter(v => v[8]).length;
  console.log('meds/fda.js：對到 ' + n + ' 項，有外觀照 ' + img + ' 項；沒對到 ' + miss.length + ' 項');
  if (miss.length) console.log('  ' + miss.join('\n  '));
})().catch(e => { console.error('產生失敗：' + e.message); process.exit(1); });
