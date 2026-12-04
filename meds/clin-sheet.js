/* 用藥查詢的臨床補充資料（懷孕、哺乳、磨粉、兒童劑量）和試算表「診所攻略」之間的轉換。
   YT 在試算表改，按「更新資料」後 Apps Script（用藥資料.gs）把三個分頁原樣送來，這裡轉成 MEDS_CLIN 的格式。
   試算表的寫法：
   - 等級寫中文（MEDS_CLIN_LV 的文字，例如「可使用」「不可磨粉或剝半」），也接受英文代碼；看不懂的當「資料不足」並列出警告。
   - 出處一行一筆：「名稱｜網址｜原文」。網址只收 https，其他的不顯示連結並列出警告。
   - 依年齡劑量一行一筆：「年齡｜劑量」。
   - 核對日期空白＝待核；寫日期（2026-12-03 或 2026/12/3）＝已核對。
   分頁與表頭定義 MEDS_CLIN_SHEETS 在 Apps Script 有一份一樣的，tests/meds-sheet.test.js 會比對。 */
var MEDS_CLIN_SHEETS = {
  ing: { sheet: '孕哺安全性', cols: { key: '成分鍵', name: '學名', term: '查詢詞', pregLv: '懷孕等級', pregText: '懷孕說明', pregSrc: '懷孕出處', lactLv: '哺乳等級', lactText: '哺乳說明', lactSrc: '哺乳出處', whoLact: 'WHO 哺乳分類', whoPreg: 'WHO 懷孕', note: '備註', chk: '核對日期' } },
  prod: { sheet: '磨粉', cols: { key: '院內藥碼', name: '品名', lv: '等級', text: '說明', basis: '依據', src: '出處', chk: '核對日期' } },
  ped: { sheet: '兒童劑量', cols: { key: '院內藥碼', name: '品名', conc: '濃度（mg/單位）', unit: '單位', perKgMin: '每次最低（mg/kg）', perKgMax: '每次最高（mg/kg）', maxDoseMg: '單次上限（mg）', maxDayPerKg: '每日上限（mg/kg）', maxDayMg: '每日上限（mg）', freq: '頻率', minAge: '年齡', byAge: '依年齡劑量', warn: '注意', src: '出處', chk: '核對日期' } }
};
var MEDS_CLIN_LV = {
  preg: { ok: '可使用', caution: '評估效益後使用', avoid: '盡量避免', no: '禁用', unknown: '資料不足' },
  crush: { ok: '可磨粉', open: '不可磨粉，可打開或分散', no: '不可磨粉或剝半', unknown: '資料不足' }
};
MEDS_CLIN_LV.lact = MEDS_CLIN_LV.preg;

/* 試算表三個分頁的列（每列是 { 欄位代碼: 文字 }）→ { clin: {ing, prod, ped}, warn: [文字] } */
function medsClinFromRows(raw) {
  raw = raw || {};
  var warn = [];
  var str = function (v) { return v == null ? '' : String(v).trim(); };
  var lv = function (kind, v, where) {
    v = str(v);
    var map = MEDS_CLIN_LV[kind];
    if (!v) return 'unknown';
    if (Object.prototype.hasOwnProperty.call(map, v)) return v;
    for (var k in map) if (map[k] === v) return k;
    warn.push(where + '等級看不懂「' + v + '」，當作資料不足');
    return 'unknown';
  };
  var srcs = function (v, where) {
    return str(v).split(/\r?\n/).map(str).filter(Boolean).map(function (line) {
      var p = line.split('｜');
      var t = str(p[0]), u = str(p[1]), quote = str(p.slice(2).join('｜'));
      if (u && !/^https:\/\//i.test(u)) { warn.push(where + '出處「' + t + '」的網址不是 https，不顯示連結'); u = ''; }
      return { t: t, u: u, quote: quote };
    });
  };
  var chk = function (v, where) {
    v = str(v);
    if (!v) return '';
    var m = v.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/);
    if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    warn.push(where + '核對日期看不懂「' + v + '」，當作待核');
    return '';
  };
  var num = function (v, where, label) {
    v = str(v);
    if (!v) return undefined;
    var n = Number(v.replace(/,/g, ''));
    if (!isFinite(n) || n <= 0) { warn.push(where + label + '不是正數「' + v + '」，不填'); return undefined; }
    return n;
  };
  var each = function (kind, fn) {
    var out = {};
    (Array.isArray(raw[kind]) ? raw[kind] : []).forEach(function (r, i) {
      r = r || {};
      var key = str(r.key);
      var where = MEDS_CLIN_SHEETS[kind].sheet + (key ? '「' + key + '」' : '第 ' + (i + 1) + ' 列') + '：';
      if (!key) { warn.push(where + '沒有' + MEDS_CLIN_SHEETS[kind].cols.key + '，略過'); return; }
      out[key] = fn(r, where);
    });
    return out;
  };

  var ing = each('ing', function (r, w) {
    var e = { chk: chk(r.chk, w) };
    ['preg', 'lact'].forEach(function (f) {
      var name = f === 'preg' ? '懷孕' : '哺乳';
      e[f] = { lv: lv(f, r[f + 'Lv'], w + name), text: str(r[f + 'Text']), src: srcs(r[f + 'Src'], w + name) };
    });
    if (str(r.note)) e.note = str(r.note);
    if (str(r.whoLact) || str(r.whoPreg)) e.who = { lact: str(r.whoLact), preg: str(r.whoPreg) };
    return e;
  });
  var prod = each('prod', function (r, w) {
    return { chk: chk(r.chk, w), crush: { lv: lv('crush', r.lv, w), text: str(r.text), basis: str(r.basis), src: srcs(r.src, w) } };
  });
  var ped = each('ped', function (r, w) {
    var e = { chk: chk(r.chk, w) };
    var conc = num(r.conc, w, '濃度');
    if (conc !== undefined) e.conc = conc;
    ['unit', 'freq', 'minAge', 'warn'].forEach(function (f) { if (str(r[f])) e[f] = str(r[f]); });
    var lo = num(r.perKgMin, w, '每次最低'), hi = num(r.perKgMax, w, '每次最高');
    if (lo !== undefined && hi !== undefined) {
      if (lo <= hi) e.perKg = [lo, hi];
      else warn.push(w + '每次最低大於最高，不提供體重換算');
    } else if (lo !== undefined || hi !== undefined) warn.push(w + '每公斤劑量只填了一格，不提供體重換算');
    [['maxDoseMg', '單次上限'], ['maxDayPerKg', '每日上限（mg/kg）'], ['maxDayMg', '每日上限（mg）']].forEach(function (x) {
      var n = num(r[x[0]], w, x[1]);
      if (n !== undefined) e[x[0]] = n;
    });
    var by = str(r.byAge).split(/\r?\n/).map(str).filter(Boolean).map(function (line) {
      var p = line.split('｜');
      if (p.length < 2) warn.push(w + '依年齡劑量「' + line + '」缺「｜劑量」');
      return { age: str(p[0]), dose: str(p.slice(1).join('｜')) };
    });
    if (by.length) e.byAge = by;
    e.src = srcs(r.src, w);
    return e;
  });
  return { clin: { ing: ing, prod: prod, ped: ped }, warn: warn };
}

/* MEDS_CLIN → 試算表的列（建立分頁、寫入初始資料用）。nameOf(鍵) 回傳學名或品名，沒有就空白。 */
function medsClinToRows(clin, nameOf) {
  nameOf = nameOf || function () { return ''; };
  var srcText = function (src) {
    return (src || []).map(function (s) { return [s.t || '', s.u || '', s.quote || ''].join('｜').replace(/｜+$/, ''); }).join('\n');
  };
  var termOf = function (k, e) {
    var all = [].concat(e.lact && e.lact.src || [], e.preg && e.preg.src || []);
    for (var i = 0; i < all.length; i++) {
      var m = /^LactMed:\s*([^（(]+)/.exec(all[i].t || '');
      if (m) return m[1].trim();
    }
    // 學名常帶劑量（Omeprazole 20mg），查詢詞去掉劑量
    var n = String(nameOf(k) || '').replace(/\s*\d[\d.]*\s*(mg|mcg|g|ml|iu|%)(\/\s*(ml|g))?(?![a-z])/gi, '').replace(/\s+/g, ' ').trim();
    return /^[\x20-\x7e]+$/.test(n) ? n : k;
  };
  var ing = Object.keys(clin.ing || {}).map(function (k) {
    var e = clin.ing[k];
    var r = { key: k, name: nameOf(k) || '', term: termOf(k, e) };
    ['preg', 'lact'].forEach(function (f) {
      var x = e[f] || {};
      r[f + 'Lv'] = MEDS_CLIN_LV[f][x.lv] || x.lv || '';
      r[f + 'Text'] = x.text || '';
      r[f + 'Src'] = srcText(x.src);
    });
    r.whoLact = e.who && e.who.lact || '';
    r.whoPreg = e.who && e.who.preg || '';
    r.note = e.note || '';
    r.chk = e.chk || '';
    return r;
  });
  var prod = Object.keys(clin.prod || {}).map(function (k) {
    var x = clin.prod[k].crush || {};
    return { key: k, name: nameOf(k) || '', lv: MEDS_CLIN_LV.crush[x.lv] || x.lv || '', text: x.text || '', basis: x.basis || '', src: srcText(x.src), chk: clin.prod[k].chk || '' };
  });
  var ped = Object.keys(clin.ped || {}).map(function (k) {
    var p = clin.ped[k];
    var blank = function (v) { return v == null ? '' : v; };
    return { key: k, name: nameOf(k) || '', conc: blank(p.conc), unit: p.unit || '', perKgMin: p.perKg ? p.perKg[0] : '', perKgMax: p.perKg ? p.perKg[1] : '',
      maxDoseMg: blank(p.maxDoseMg), maxDayPerKg: blank(p.maxDayPerKg), maxDayMg: blank(p.maxDayMg), freq: p.freq || '', minAge: p.minAge || '',
      byAge: (p.byAge || []).map(function (a) { return a.age + '｜' + a.dose; }).join('\n'), warn: p.warn || '', src: srcText(p.src), chk: p.chk || '' };
  });
  return { ing: ing, prod: prod, ped: ped };
}
if (typeof module !== 'undefined') module.exports = { MEDS_CLIN_SHEETS, MEDS_CLIN_LV, medsClinFromRows, medsClinToRows };
