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
/* 搜尋（2026-12-07）：院內代碼、健保碼、學名、商品名都放進同一份索引。
   medsNorm：全形轉半形、轉小寫、去掉空白與標點，所以「２０」「20」、「ENTERIC-MICRO」「enteric micro」都算同一個字。
   medsMatch 回傳 2＝完全符合（字串包含）、1＝模糊符合、0＝不符合。
   模糊符合：英數 4 至 6 個字允許錯 1 個字母，7 個字以上允許錯 2 個（多、少、打錯、相鄰對調都算一個）；
   3 個字以內與含數字的字（代碼、健保碼、劑量）不做模糊。中文：每個字依序出現、中間跳過的字不多（例如「護康腸」對到「護胃康腸溶」）。 */
function medsNorm(s) { return String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); }
function medsIndex(fields) {
  const words = [];
  fields.forEach(f => String(f == null ? '' : f).normalize('NFKC').toLowerCase().split(/[^a-z0-9]+/)
    .forEach(w => { if (w.length >= 3 && words.indexOf(w) < 0) words.push(w); }));
  return { hay: fields.map(medsNorm).join(' '), words };
}
/* 近似子字串比對（Sellers 演算法，含相鄰對調）：t 是否以最多 k 個錯誤出現在 w 的任何位置 */
function medsNear(t, w, k) {
  const n = t.length;
  let pp = null, p = [];
  for (let i = 0; i <= n; i++) p.push(i);
  for (let j = 1; j <= w.length; j++) {
    const c = [0];
    for (let i = 1; i <= n; i++) {
      let v = Math.min(p[i] + 1, c[i - 1] + 1, p[i - 1] + (t[i - 1] === w[j - 1] ? 0 : 1));
      if (pp && i > 1 && t[i - 1] === w[j - 2] && t[i - 2] === w[j - 1]) v = Math.min(v, pp[i - 2] + 1);
      c.push(v);
    }
    if (c[n] <= k) return true;
    pp = p; p = c;
  }
  return false;
}
function medsMatch(ix, term) {
  const t = medsNorm(term);
  if (!t || ix.hay.indexOf(t) >= 0) return 2;
  if (/[㐀-鿿]/.test(t)) {
    if (t.length < 2) return 0;
    const hs = ix.hay.split(' ');
    for (let h = 0; h < hs.length; h++) {
      const s = hs[h];
      for (let st = s.indexOf(t[0]); st >= 0; st = s.indexOf(t[0], st + 1)) {
        let pos = st, okSeq = true;
        for (let i = 1; i < t.length && okSeq; i++) { pos = s.indexOf(t[i], pos + 1); okSeq = pos >= 0; }
        if (okSeq && pos - st < t.length * 3) return 1;
      }
    }
    return 0;
  }
  if (!/^[a-z]+$/.test(t) || t.length < 4) return 0;  /* 含數字的是代碼、健保碼或劑量，打錯一碼就是別的藥，不做模糊 */
  const k = t.length >= 7 ? 2 : 1;
  return ix.words.some(w => w.length >= t.length - k && medsNear(t, w, k)) ? 1 : 0;
}
/* 沒有外觀照時的劑型說明（2026-12-08）。食藥署的外觀資料以口服錠劑、膠囊為主，
   栓劑、藥膏、眼藥、鼻噴劑、液劑大多沒收；口服固體藥回空字串，畫面照舊寫「食藥署沒有這個藥的外觀照」。 */
const MEDS_FORM_NOTE = [
  [/栓/, '塞入肛門使用，不可口服'],
  [/眼/, '點在眼睛或塗在眼瞼，不可口服'],
  [/鼻/, '噴在鼻腔使用，不可口服'],
  [/口內/, '塗在口腔黏膜的患處'],
  [/軟膏|乳膏|凝膠|藥膏|霜|乳液劑|外用/, '塗在皮膚患處，不可口服'],
  [/貼片|膠布/, '貼在皮膚上使用'],
  [/注射/, '由醫護人員注射'],
  [/糖漿|液|乳劑|懸/, '口服液體，用量杯或量藥器量取']
];
function medsFormNote(form) {
  const f = String(form || '');
  for (const [re, t] of MEDS_FORM_NOTE) if (re.test(f)) return f + '：' + t + '。食藥署的外觀資料以口服錠劑、膠囊為主，這類劑型大多沒有外觀照。';
  return '';
}
// 這台電腦存的「更新資料」和內建快照（或 clinical.js）比日期：存檔不比較舊才用存檔，否則快照重建後查不到新藥。
// updated 是「yyyy-MM-dd HH:mm」或「yyyy-MM-dd」，字串比較即可。
function medsUseSaved(savedUpdated, snapUpdated) {
  const a = String(savedUpdated || ''), b = String(snapUpdated || '');
  if (!a) return false;
  return !b || a >= b;
}
if (typeof module !== 'undefined') module.exports = { medsUseSaved, MEDS_FIELDS, medsClean, medsIngKey, medsSubOf, medsSubs, medsNorm, medsIndex, medsMatch, medsFormNote };
