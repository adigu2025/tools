/* 產生 meds/data.js（離線用的資料快照，第一次開啟或抓不到雲端時用）。
   用法（在 tools 資料夾）：node meds/build-data.js <端點網址或 JSON 檔>
   端點是 Apps Script「用藥資料.gs」部署後的網址；回傳格式見 meds/fields.js。
   只保留 fields.js 白名單裡的欄位，所以就算端點多送了進價也不會進到 repo。 */
const fs = require('fs');
const path = require('path');
const { medsClean, MEDS_FIELDS } = require('./fields.js');

async function load(src) {
  if (/^https?:\/\//.test(src)) {
    const r = await fetch(src, { redirect: 'follow' });
    if (!r.ok) throw new Error('下載失敗：HTTP ' + r.status);
    return r.json();
  }
  return JSON.parse(fs.readFileSync(src, 'utf8'));
}

(async () => {
  const src = process.argv[2];
  if (!src) { console.error('用法：node meds/build-data.js <端點網址或 JSON 檔>'); process.exit(1); }
  const d = medsClean(await load(src));
  const body = '/* 用藥查詢的資料快照，由 meds/build-data.js 產生，不要手改。\n   來源：試算表「診所攻略」（' +
    Object.values(MEDS_FIELDS).map(x => x.sheet).join('、') + '），只含公開欄位。\n   工作台按「更新資料」會抓最新版存在瀏覽器，這份只在第一次開啟或抓不到時用。 */\n' +
    'var MEDS_SNAPSHOT = ' + JSON.stringify(d) + ';\n';
  fs.writeFileSync(path.join(__dirname, 'data.js'), body);
  console.log('meds/data.js：' + d.updated + '，藥品 ' + d.drugs.length + '、針劑點滴 ' + d.inj.length + '、自費商品 ' + d.goods.length);
})().catch(e => { console.error('產生失敗：' + e.message); process.exit(1); });
