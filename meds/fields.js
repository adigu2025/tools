/* 用藥查詢的公開欄位白名單：試算表「診所攻略」三個分頁，各取哪些欄位（鍵 → 試算表表頭）。
   三個地方共用同一份：Apps Script 端點（AppsScript/診所攻略/用藥資料.gs 內抄一份）、meds/build-data.js、meds/app.js（更新按鈕）。
   不在這裡的欄位一律丟掉：自費商品的進價、倍率、備註（進貨條件、供應商），以及藥品主檔的備註（庫存與進貨狀況），絕對不可以加進來，tools 是公開網站。
   改這份要同步改 用藥資料.gs 裡的 MEDS_FIELDS，tests/meds.test.js 會比對兩邊是否一致。 */
var MEDS_FIELDS = {
  drugs: { sheet: '藥品主檔', cols: { cat: '大類', sub: '小類', code: '院內藥碼', generic: '學名／成分', brand: '商品名（健保登錄）', zh: '中文名（健保登錄）', nhi: '健保碼', price: '健保價', maker: '製造廠', atc: 'ATC' } },
  inj: { sheet: '自費針劑與點滴', cols: { type: '類型', zh: '中文名', generic: '學名／成分', brand: '商品名', spec: '規格', code: '院內藥碼', nhi: '健保碼', price: '健保價', sell: '售價', note: '備註' } },
  goods: { sheet: '自費商品', cols: { cat: '類別', item: '品項', spec: '規格', sell: '售價' } },
};
/* 收到的資料只留白名單欄位，值一律轉成去頭尾空白的字串；整列空白的丟掉。端點設定錯了也不會把進價帶進來。 */
function medsClean(raw) {
  if (!raw || raw.v !== 1) throw new Error('資料格式不是 v1');
  const out = { v: 1, updated: String(raw.updated || '').slice(0, 20) };
  for (const k of Object.keys(MEDS_FIELDS)) {
    const keys = Object.keys(MEDS_FIELDS[k].cols);
    if (!Array.isArray(raw[k])) throw new Error('缺少「' + MEDS_FIELDS[k].sheet + '」');
    out[k] = raw[k].map(r => {
      const o = {};
      for (const f of keys) { const v = r && r[f] != null ? String(r[f]).trim() : ''; if (v) o[f] = v; }
      return o;
    }).filter(o => Object.keys(o).length);
  }
  return out;
}
/* 成分比對用的鍵：去掉劑量與單位、括號說明，只留成分名稱。同成分互查與 clinical.js 的懷孕哺乳都用這個鍵。 */
function medsIngKey(g) {
  return String(g || '').toLowerCase().replace(/[(（][^)）]*[)）]/g, '')
    .replace(/[\d.,]+\s*(mg|mcg|μg|ug|g|ml|iu|u|%|公絲|毫克|公克)?(\/\s*[\d.]*\s*(ml|g|tab|cap)?)?/g, '')
    .replace(/[^a-z+一-鿿]/g, '');
}
/* 小類標籤：沒填小類的藥歸「其他」。medsSubs 列出某大類的小類與筆數，依試算表出現順序，「其他」排最後。 */
function medsSubOf(r) { return (r && r.sub) || '其他'; }
function medsSubs(drugs, cat) {
  const cnt = {}, order = [];
  drugs.forEach(r => {
    if ((r.cat || '未分類') !== cat) return;
    const s = medsSubOf(r);
    if (!cnt[s]) { cnt[s] = 0; if (s !== '其他') order.push(s); }
    cnt[s]++;
  });
  if (cnt['其他']) order.push('其他');
  return order.map(s => [s, cnt[s]]);
}
if (typeof module !== 'undefined') module.exports = { MEDS_FIELDS, medsClean, medsIngKey, medsSubOf, medsSubs };
