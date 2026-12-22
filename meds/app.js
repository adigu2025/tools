/* 用藥查詢（工作台第 3 個分頁，Alt+3）。畫面在 meds/view.html，由 hub.js 的 mountMeds 裝進 shadow root；
   MD 是 shadow root、MB 是 .m-body。資料來源依序：
   1. 這台電腦上次按「更新資料」存下的（localStorage meds_data_v1），但比快照舊就不用（fields.js 的 medsUseSaved）
   2. data.js 的快照（MEDS_SNAPSHOT，push 時一起更新）
   外觀資料在 fda.js（MEDS_FDA），用健保碼對許可證字號（健保署資料），健保碼沒有的才用英文商品名；白名單與清理在 fields.js（medsClean）。
   第一階段：搜尋、同成分與同類互查、外觀照與外觀反查、點藥碼複製、更新資料。
   大類按鈕：全部、藥品主檔的每個「大類」（依試算表出現順序）、針劑與點滴、自費商品。state.kind 是 all、cat:大類、drug、inj、goods。
   小類標籤（2026-12-06）：選了某個大類才在第二排出現，第一顆是「全部」，其餘依試算表順序，沒填小類的歸「其他」（fields.js 的 medsSubs）。
   state.sub 是選中的小類，空字串＝全部；再點一次取消，換大類時清掉。清單每列右側也標出小類。
   第二階段：詳細資料區的懷孕、哺乳、磨粉、兒童劑量（clinBlock 產生，體重存在 state.wt 換藥時保留）。
   臨床資料來源依序：上次「更新資料」從試算表三個分頁讀到的（localStorage meds_clin_v1，轉換在 clin-sheet.js），沒有就用 clinical.js 的 MEDS_CLIN。
   「更新實證」呼叫端點的 ?action=evidence，查 LactMed、DailyMed、openFDA，比出處新的列在詳細資料區，不寫進試算表。
   版面：詳細資料左欄是外觀照（點了放大，Esc 或再點一下關閉），右欄是欄位、臨床卡片、同成分與同類藥；出處收在「出處」裡，目標是一個畫面看完，只有右邊清單需要捲動。 */
(function(){
  // Apps Script「用藥資料.gs」部署後的網址（見 AppsScript/診所攻略/README.md）。空的時候按鈕會說明尚未設定。
  var MEDS_ENDPOINT = 'https://script.google.com/macros/s/AKfycby0fcBkg3fvJ7RcdlUjL98Kla6OmzWAPZCCeBWmWDYSIMJxIBUEYWlmcelno0h7RT1bLA/exec';
  var STORE = 'meds_data_v1', STORE_CLIN = 'meds_clin_v1';
  var IMG = 'https://mcp.fda.gov.tw/insert/shapeImg/';
  var KIND_NAME = { drug: '院內藥品', inj: '針劑與點滴', goods: '自費商品' };
  var COLOR_HEX = { '白':'#FFFFFF', '黃':'#F2D04B', '橘':'#F08C3A', '粉':'#F3B3C4', '紅':'#D2453A', '紫':'#8E5BB5', '藍':'#4A7BD0',
    '綠':'#4FA36B', '棕':'#8B5A34', '灰':'#9A9A9A', '黑':'#222222', '透明':'#E8F3F7' };

  var $ = function(id){ return MD.getElementById(id); };
  var q = $('m-q'), listEl = $('m-list'), detail = $('m-detail'), statusEl = $('m-status');
  var pane = detail;   // 臨床卡片與相關藥品要放進去的欄（open 時設定）
  var PACK = /[(（](鋁箔|塑膠瓶|玻璃瓶|盒裝|瓶裝|PTP|塑瓶|鋁袋)[^)）]*[)）]/g;
  var normBrand = function(n){ return (n || '').toUpperCase().replace(PACK, '').replace(/[^A-Z0-9一-鿿]/g, '').slice(0, 300); };
  var low = function(s){ return String(s || '').toLowerCase().replace(/\s+/g, ''); };
  var ingKey = medsIngKey;   // fields.js

  var data = null, items = [], src = '';
  var CLIN = typeof MEDS_CLIN === 'undefined' ? null : MEDS_CLIN, clinSrc = '內建';
  var state = { kind: 'all', sub: '', mode: 'text', colors: [], sel: 0, shown: [], openId: null, wt: '' };

  /* ── 資料 ── */
  function loadData(){
    var saved = null;
    try{ saved = JSON.parse(localStorage.getItem(STORE)); }catch(err){}
    if(saved && saved.data && medsUseSaved(saved.data.updated, MEDS_SNAPSHOT.updated)){
      try{ data = medsClean(saved.data); src = '雲端'; return; }catch(err){}
    }
    data = medsClean(MEDS_SNAPSHOT); src = '內建快照';
  }
  function loadClin(){
    var saved = null;
    try{ saved = JSON.parse(localStorage.getItem(STORE_CLIN)); }catch(err){}
    if(saved && saved.clin && saved.clin.ing && medsUseSaved(saved.updated, CLIN && CLIN.updated)){ CLIN = saved.clin; CLIN.updated = saved.updated || ''; clinSrc = '試算表'; }
  }
  function fdaOf(r){
    var lic = (MEDS_FDA.nhi || {})[r.nhi] || (MEDS_FDA.b || {})[normBrand(r.brand)];
    var v = lic && MEDS_FDA.m[lic];
    if(!v) return null;
    var o = {}; MEDS_FDA.fields.forEach(function(f, i){ o[f] = v[i]; });
    return o;
  }
  function build(){
    items = [];
    data.drugs.forEach(function(r, i){
      items.push({ id: 'd' + i, kind: 'drug', r: r, code: r.code || '', title: r.brand || r.generic || '', zh: r.zh || '',
        generic: r.generic || '', group: [r.cat, r.sub].filter(Boolean).join('／'), fda: fdaOf(r) });
    });
    data.inj.forEach(function(r, i){
      items.push({ id: 'i' + i, kind: 'inj', r: r, code: r.code || '', title: r.brand || r.zh || '', zh: r.zh || '',
        generic: r.generic || '', group: r.type || '', fda: null });
    });
    data.goods.forEach(function(r, i){
      items.push({ id: 'g' + i, kind: 'goods', r: r, code: '', title: r.item || '', zh: '', generic: '', group: r.cat || '', fda: null });
    });
    items.forEach(function(it){
      var r = it.r, f = it.fda || {};
      it.ix = medsIndex([it.code, it.title, it.zh, it.generic, it.group, r.atc, r.maker, r.nhi, r.spec, r.note, f.name_zh, f.marks]);
      it.ing = ingKey(it.generic);
    });
    renderKinds();
    buildShapeFilters();
    fitSubs(true);
  }
  /* 大類按鈕：依資料產生，試算表新增大類時自動多一顆；目前選的大類不見了就回到全部 */
  function renderKinds(){
    var cats = [], cnt = {};
    data.drugs.forEach(function(r){ var c = r.cat || '未分類'; if(!cnt[c]){ cnt[c] = 0; cats.push(c); } cnt[c]++; });
    var list = [['all', '全部', items.length]].concat(cats.map(function(c){ return ['cat:' + c, c, cnt[c]]; }),
      [['inj', KIND_NAME.inj, data.inj.length], ['goods', KIND_NAME.goods, data.goods.length]]);
    if(state.kind.indexOf('cat:') === 0 && !cnt[state.kind.slice(4)]) state.kind = 'all';
    var box = $('m-kinds'); box.innerHTML = '';
    list.forEach(function(k){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'm-kind'; b.dataset.kind = k[0]; b.textContent = k[1];
      var n = document.createElement('span'); n.className = 'n'; n.textContent = k[2]; b.appendChild(n);
      box.appendChild(b);
    });
    syncKinds();
  }
  function syncKinds(){ MD.querySelectorAll(".m-kind").forEach(function(b){ b.setAttribute("aria-pressed", String(b.dataset.kind === state.kind)); }); renderSubs(); }
  /* 換大類一律走這裡，小類跟著清掉 */
  function setKind(k){ if(k !== state.kind) state.sub = ''; state.kind = k; syncKinds(); }
  /* 小類標籤列：只有選了藥品大類才顯示；目前選的小類不見了（例如更新資料後）就回到全部。
     這一列一直佔著位置（沒有小類時用 visibility 藏起來），高度取所有大類裡最高的那一列（fitSubs），
     切換大類時下方清單與詳細區才不會上下跳（2026-12-06 YT：小類列跳出來整個畫面往下推）。 */
  function fillSubs(box, subs){
    box.innerHTML = '';
    var total = subs.reduce(function(n, s){ return n + s[1]; }, 0);
    [['', total]].concat(subs).forEach(function(s){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'm-subk'; b.dataset.sub = s[0]; b.textContent = s[0] || '全部';
      b.setAttribute('aria-pressed', String(s[0] === state.sub));
      var n = document.createElement('span'); n.className = 'n'; n.textContent = s[1]; b.appendChild(n);
      box.appendChild(b);
    });
  }
  function renderSubs(){
    var box = $('m-subs'), k = state.kind;
    var subs = k.indexOf('cat:') === 0 ? medsSubs(data.drugs, k.slice(4)) : [];
    if(!subs.some(function(s){ return s[0] === state.sub; })) state.sub = '';
    if(subs.length) fillSubs(box, subs); else box.innerHTML = '';
    box.classList.toggle('off', !subs.length);
    box.setAttribute('aria-hidden', String(!subs.length));
  }
  /* 每個大類的小類都排一次量高度，取最高的當這一列的固定高度；視窗寬度改變時重量 */
  var subsW = -1;
  function fitSubs(force){
    var box = $('m-subs'), w = box.clientWidth;
    if(!w || (w === subsW && !force)) return;
    subsW = w;
    var keep = state.sub, cats = [];
    data.drugs.forEach(function(r){ var c = r.cat || '未分類'; if(cats.indexOf(c) < 0) cats.push(c); });
    box.style.height = 'auto';
    var max = 0;
    cats.forEach(function(c){ fillSubs(box, medsSubs(data.drugs, c)); max = Math.max(max, box.offsetHeight); });
    state.sub = keep;
    box.style.height = max ? max + 'px' : '';
    renderSubs();
  }
  function inKind(it){
    var k = state.kind;
    if(k === 'all') return true;
    if(k.indexOf('cat:') === 0) return it.kind === 'drug' && (it.r.cat || '未分類') === k.slice(4) && (!state.sub || medsSubOf(it.r) === state.sub);
    return it.kind === k;
  }
  function renderStatus(warn){
    statusEl.classList.toggle('warn', !!warn);
    statusEl.innerHTML = '';
    var a = document.createElement('div');
    a.innerHTML = '資料：<b></b>（' + src + '）';
    a.querySelector('b').textContent = data.updated || '未標日期';
    var b = document.createElement('div');
    b.textContent = warn || ('藥品 ' + data.drugs.length + '・針劑與點滴 ' + data.inj.length + '・自費商品 ' + data.goods.length);
    statusEl.appendChild(a); statusEl.appendChild(b);
  }

  /* ── 更新資料：從 Apps Script 端點抓，只留白名單欄位，存在這台電腦 ── */
  function update(){
    var btn = $('m-update');
    if(!MEDS_ENDPOINT){ notice('尚未設定資料端點：Apps Script 部署後把網址填進 meds/app.js 的 MEDS_ENDPOINT。', true); return; }
    btn.disabled = true; btn.textContent = '讀取中…';
    fetch(MEDS_ENDPOINT, { redirect: 'follow', cache: 'no-store' })
      .then(function(r){ if(!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function(raw){
        if(raw && raw.error) throw new Error(raw.error);
        var d = medsClean(raw);
        if(!d.drugs.length) throw new Error('藥品主檔是空的');
        try{ localStorage.setItem(STORE, JSON.stringify({ data: d, at: Date.now() })); }catch(err){}
        data = d; src = '雲端';
        var miss = (raw.missing || []).concat(raw.clinMissing || []);
        var cw = [], cn = '';
        if(raw.clin && !(raw.clinMissing || []).some(function(m){ return /^分頁/.test(m); })){
          var c = medsClinFromRows(raw.clin);
          cw = c.warn; CLIN = c.clin; CLIN.updated = d.updated || ''; clinSrc = '試算表';
          try{ localStorage.setItem(STORE_CLIN, JSON.stringify({ clin: c.clin, updated: CLIN.updated, at: Date.now() })); }catch(err){}
          cn = '；孕哺 ' + Object.keys(c.clin.ing).length + '、磨粉 ' + Object.keys(c.clin.prod).length + '、兒童劑量 ' + Object.keys(c.clin.ped).length + ' 筆';
        }
        build(); search();
        renderStatus(miss.length ? '找不到：' + miss.join('、') : (cw.length ? '試算表臨床資料有 ' + cw.length + ' 處看不懂，清單在下方詳細資料區' : ''));
        if(cw.length) showWarn(cw);
        notice('已更新：藥品 ' + d.drugs.length + '、針劑與點滴 ' + d.inj.length + '、自費商品 ' + d.goods.length + ' 項' + cn);
      })
      .catch(function(err){ notice('更新失敗，沿用目前的資料。原因：' + err.message, true); })
      .then(function(){ btn.disabled = false; btn.textContent = '更新資料'; });
  }

  /* ── 外觀反查的條件 ── */
  function buildShapeFilters(){
    var shapes = {}, colors = {};
    items.forEach(function(it){
      if(!it.fda) return;
      if(it.fda.shape) shapes[it.fda.shape] = (shapes[it.fda.shape] || 0) + 1;
      String(it.fda.colors || '').split(';').forEach(function(c){ if(c) colors[c] = 1; });
    });
    var sh = $('m-sh'), keep = sh.value;
    sh.length = 1;
    Object.keys(shapes).sort(function(a, b){ return shapes[b] - shapes[a]; }).forEach(function(s){ sh.add(new Option(s, s)); });
    sh.value = keep;
    var box = $('m-colors'); box.innerHTML = '';
    Object.keys(COLOR_HEX).filter(function(c){ return colors[c]; }).forEach(function(c){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'm-chip'; b.dataset.color = c;
      b.setAttribute('aria-pressed', String(state.colors.indexOf(c) >= 0));
      b.innerHTML = '<i></i>'; b.querySelector('i').style.background = COLOR_HEX[c];
      b.appendChild(document.createTextNode(c));
      box.appendChild(b);
    });
  }
  function shapeMatch(it){
    var f = it.fda; if(!f) return false;
    var sh = $('m-sh').value, sc = $('m-sc').value, mk = low($('m-mk').value).replace(/[^a-z0-9]/g, '');
    if(sh && f.shape !== sh) return false;
    if(sc && f.score !== sc) return false;
    if(state.colors.length){
      var cs = String(f.colors || '').split(';');
      if(!state.colors.every(function(c){ return cs.indexOf(c) >= 0; })) return false;
    }
    if(mk && low(f.marks).replace(/[^a-z0-9]/g, '').indexOf(mk) < 0) return false;
    return true;
  }

  /* ── 搜尋與清單 ── */
  /* 每個字都要對得上（代碼、健保碼、學名、商品名…，見 fields.js 的 medsMatch）。
     完全符合的加 1000 排前面；有任何一個字只是模糊符合（拼錯一兩個字母）的排在後面，清單上方標出筆數。 */
  function score(it, terms){
    var s = 1000;
    for(var i = 0; i < terms.length; i++){
      var m = medsMatch(it.ix, terms[i]);
      if(!m) return -1;
      if(m === 1){ s -= 1000; continue; }
      var t = medsNorm(terms[i]), code = medsNorm(it.code), title = medsNorm(it.title);
      if(code === t) s += 100; else if(code.indexOf(t) === 0) s += 40;
      if(title.indexOf(t) === 0) s += 30; else if(title.indexOf(t) >= 0) s += 10;
      if(medsNorm(it.zh).indexOf(t) >= 0 || medsNorm(it.generic).indexOf(t) === 0) s += 8;
    }
    return Math.max(s, 0);
  }
  function search(){
    var terms = String(q.value || '').toLowerCase().split(/\s+/).filter(Boolean);
    var pool = items.filter(inKind);
    if(state.mode === 'shape') pool = pool.filter(shapeMatch);
    var shown;
    if(terms.length){
      shown = pool.map(function(it){ return { it: it, s: score(it, terms) }; })
        .filter(function(x){ return x.s >= 0; })
        .map(function(x){ x.it.fuzzy = x.s < 1000; return x; })
        .sort(function(a, b){ return b.s - a.s; })
        .map(function(x){ return x.it; });
    }else shown = pool;
    state.shown = shown; state.sel = 0;
    renderList();
    if(shown.length && (terms.length || state.mode === 'shape' || state.kind !== 'all')) open(shown[0], true);
  }
  function fuzzyNote(){
    if(!String(q.value || '').trim()) return '';
    var n = state.shown.filter(function(it){ return it.fuzzy; }).length;
    return n ? '（後面 ' + n + ' 項是拼法相近）' : '';
  }
  function renderList(){
    listEl.innerHTML = '';
    var head = document.createElement('li');
    head.className = 'm-count'; head.setAttribute('role', 'presentation');
    head.textContent = state.mode === 'shape' ? '外觀符合 ' + state.shown.length + ' 項（只含有食藥署外觀資料的口服藥）' : '共 ' + state.shown.length + ' 項' + fuzzyNote();
    listEl.appendChild(head);
    if(!state.shown.length){
      var none = document.createElement('li'); none.className = 'm-none'; none.setAttribute('role', 'presentation');
      none.textContent = '找不到符合的品項'; listEl.appendChild(none); return;
    }
    var frag = document.createDocumentFragment();
    state.shown.slice(0, 400).forEach(function(it, i){
      var li = document.createElement('li');
      li.className = 'm-item'; li.setAttribute('role', 'option'); li.dataset.i = i;
      li.setAttribute('aria-selected', String(it.id === state.openId));
      var th;
      if(it.fda && it.fda.img){ th = document.createElement('img'); th.loading = 'lazy'; th.alt = ''; th.addEventListener('error', thumbFail); th.src = IMG + it.fda.img; }
      else{ th = document.createElement('span'); th.textContent = it.kind === 'goods' ? '自費' : it.kind === 'inj' ? '針劑' : ''; }
      th.className = 'm-thumb';
      var nm = document.createElement('span'); nm.className = 'm-name'; nm.textContent = it.title || it.zh;
      var cd = document.createElement('span'); cd.className = 'm-code'; cd.textContent = it.code;
      var sb = document.createElement('span'); sb.className = 'm-sub';
      sb.textContent = [it.zh, it.generic, it.kind === 'goods' && it.r.sell ? '售價 ' + it.r.sell + ' 元' : ''].filter(Boolean).join('｜') || it.group;
      li.appendChild(th); li.appendChild(nm); li.appendChild(cd); li.appendChild(sb);
      if(it.kind === 'drug'){ li.classList.add('has-tag'); li.appendChild(el('span', 'm-tag', medsSubOf(it.r))); }
      frag.appendChild(li);
    });
    listEl.appendChild(frag);
  }
  // 清單縮圖載入失敗（離線）：換成空白底，不留破圖圖示
  function thumbFail(){ var s = document.createElement('span'); s.className = 'm-thumb'; this.replaceWith(s); }
  function markSel(){
    var rows = listEl.querySelectorAll('.m-item');
    rows.forEach(function(li){ li.setAttribute('aria-selected', String(+li.dataset.i === state.sel)); });
    var on = rows[state.sel]; if(on) on.scrollIntoView({ block: 'nearest' });
  }

  /* ── 詳細資料 ── */
  function row(dl, k, v, copy){
    if(!v) return;
    var dt = document.createElement('dt'); dt.textContent = k;
    var dd = document.createElement('dd');
    if(copy){ var b = document.createElement('button'); b.type = 'button'; b.className = 'd-copy'; b.dataset.copy = v; b.textContent = v; dd.appendChild(b); }
    else if(v.nodeType) dd.appendChild(v);
    else dd.textContent = v;
    dl.appendChild(dt); dl.appendChild(dd);
  }
  // 健保價預設與背景同色（病人在旁邊看不到），滑鼠反白選取才顯示
  function hidden(v){ if(!v) return ''; var sp = document.createElement('span'); sp.className = 'd-hide'; sp.textContent = v; return sp; }
  function money(v){ return v ? (/^[\d.,]+$/.test(v) ? v + ' 元' : v) : ''; }
  function open(it, keepFocus){
    state.openId = it.id;
    var idx = state.shown.indexOf(it); if(idx >= 0){ state.sel = idx; markSel(); }
    var r = it.r;
    detail.innerHTML = '';
    var head = document.createElement('div'); head.className = 'd-head';
    var h = document.createElement('h2'); h.textContent = it.title || it.zh;
    var zh = document.createElement('span'); zh.className = 'zh'; zh.textContent = it.kind === 'goods' ? '' : it.zh;
    var kd = document.createElement('span'); kd.className = 'd-kind'; kd.textContent = KIND_NAME[it.kind];
    head.appendChild(h); head.appendChild(zh); head.appendChild(kd);
    var page = document.createElement('div'); page.className = 'd-page';
    page.appendChild(head); detail.appendChild(page);

    var grid = document.createElement('div'); grid.className = 'd-grid' + (it.kind === 'drug' ? '' : ' solo');
    var main = document.createElement('div'); main.className = 'd-main';
    var dl = document.createElement('dl'); dl.className = 'd-fields';
    row(dl, '院內藥碼', it.code, true);
    if(it.kind === 'drug'){
      row(dl, '學名／成分', r.generic); row(dl, '分類', it.group); row(dl, 'ATC', r.atc);
      row(dl, '健保碼', r.nhi, true); row(dl, '健保價', hidden(money(r.price))); row(dl, '製造廠', r.maker);
    }else if(it.kind === 'inj'){
      row(dl, '類型', r.type); row(dl, '學名／成分', r.generic); row(dl, '規格', r.spec);
      row(dl, '健保碼', r.nhi, true); row(dl, '健保價', hidden(money(r.price))); row(dl, '售價', money(r.sell));
    }else{
      row(dl, '類別', r.cat); row(dl, '規格', r.spec); row(dl, '售價', money(r.sell));
    }
    if(r.note){ var nt = document.createElement('div'); nt.className = 'd-note'; nt.textContent = r.note; row(dl, '備註', nt); }
    if(it.kind === 'drug') grid.appendChild(lookCard(it.fda));
    main.appendChild(dl); grid.appendChild(main);
    page.appendChild(grid);
    pane = main;
    if(it.kind !== 'goods'){ clinBlock(it); related(it); }
    if(!keepFocus) detail.scrollTop = 0;
  }
  function lookCard(f){
    var box = document.createElement('div'); box.className = 'd-look';
    var h = document.createElement('h3'); h.textContent = '外觀'; box.appendChild(h);
    if(!f){
      var n = document.createElement('div'); n.className = 'd-noimg'; n.textContent = '食藥署資料裡找不到這個藥';
      box.appendChild(n); return box;
    }
    if(f.img){
      var zb = document.createElement('button'); zb.type = 'button'; zb.className = 'd-zoom'; zb.dataset.zoom = IMG + f.img; zb.title = '點一下放大';
      var im = document.createElement('img'); im.alt = (f.name_zh || '') + ' 外觀照'; im.src = IMG + f.img; im.loading = 'lazy';
      im.addEventListener('error', function(){ var n = document.createElement('div'); n.className = 'd-noimg'; n.textContent = '外觀照載入失敗（需要連網）'; zb.replaceWith(n); });
      zb.appendChild(im); zb.appendChild(el('span', 'd-zoom-t', '點一下放大'));
      box.appendChild(zb);
    }else{
      var n2 = document.createElement('div'); n2.className = 'd-noimg'; n2.textContent = medsFormNote(f.form) || '食藥署沒有這個藥的外觀照'; box.appendChild(n2);
    }
    var dl = document.createElement('dl');
    row(dl, '劑型', f.form); row(dl, '形狀', f.shape); row(dl, '顏色', String(f.colors || '').replace(/;/g, '、'));
    row(dl, '刻痕', f.score); row(dl, '大小', f.size_mm ? f.size_mm + ' mm' : ''); row(dl, '刻字', f.marks);
    row(dl, '許可證', f.license);
    box.appendChild(dl);
    var s = document.createElement('div'); s.className = 'd-src';
    s.textContent = '資料：健保署用藥品項（許可證）、食藥署開放資料（' + MEDS_FDA.built + ' 整理，經 SeeUrMeds）。外觀以實際藥品為準。';
    box.appendChild(s);
    return box;
  }
  /* ── 臨床補充：懷孕、哺乳、磨粉、兒童劑量（資料在 clinical.js 的 MEDS_CLIN） ── */
  var CLIN_LV = MEDS_CLIN_LV;   // clin-sheet.js
  var CLIN_TONE = { ok: 'ok', caution: 'warn', open: 'warn', avoid: 'bad', no: 'bad', unknown: 'none' };
  function el(tag, cls, text){ var e = document.createElement(tag); if(cls) e.className = cls; if(text != null) e.textContent = text; return e; }
  function chkTag(e){ return e.chk ? el('span', 'c-chk done', '已核對 ' + e.chk) : el('span', 'c-chk', '待核對'); }
  function srcList(src){
    var box = el('div', 'c-src');
    if(!src || !src.length){ box.textContent = '出處：無'; return box; }
    var dt = el('details'); dt.appendChild(el('summary', null, '出處（' + src.length + '）'));
    var ul = el('ul');
    src.forEach(function(s){
      var li = el('li');
      if(s.u && /^https:\/\//i.test(s.u)){ var a = el('a', null, s.t); a.href = s.u; a.target = '_blank'; a.rel = 'noopener'; li.appendChild(a); }
      else li.appendChild(el('span', null, s.t));
      if(s.quote) li.appendChild(el('q', null, s.quote));
      ul.appendChild(li);
    });
    dt.appendChild(ul); box.appendChild(dt); return box;
  }
  function clinCard(title, kind, x, e){
    var c = el('div', 'c-card');
    var h = el('h4', null, title); c.appendChild(h);
    if(!x){ c.appendChild(el('p', 'c-none', '尚未建立')); return c; }
    var top = el('div', 'c-top');
    top.appendChild(el('span', 'c-lv ' + (CLIN_TONE[x.lv] || 'none'), CLIN_LV[kind][x.lv] || x.lv));
    top.appendChild(chkTag(e)); c.appendChild(top);
    c.appendChild(el('p', 'c-text', x.text));
    if(x.basis) c.appendChild(el('div', 'c-basis', '依據：' + x.basis + (x.basis === '劑型推論' ? '（沒有查仿單）' : '')));
    c.appendChild(srcList(x.src));
    return c;
  }
  function pedCard(p){
    var c = el('div', 'c-card c-ped');
    c.appendChild(el('h4', null, '兒童劑量'));
    if(!p){ c.appendChild(el('p', 'c-none', '尚未建立')); return c; }
    var top = el('div', 'c-top'); top.appendChild(chkTag(p)); c.appendChild(top);
    var dl = el('dl', 'c-dl');
    if(p.conc) row(dl, '濃度', p.conc + ' mg/' + (p.unit || 'mL'));
    if(p.perKg) row(dl, '每公斤', p.perKg[0] + ' 至 ' + p.perKg[1] + ' mg/kg/次');
    row(dl, '頻率', p.freq); row(dl, '年齡', p.minAge);
    if(p.maxDayPerKg || p.maxDayMg) row(dl, '每日上限', [p.maxDayPerKg ? p.maxDayPerKg + ' mg/kg' : '', p.maxDayMg ? p.maxDayMg + ' mg' : ''].filter(Boolean).join('，不超過 '));
    c.appendChild(dl);
    if(p.perKg){
      var f = el('div', 'c-kg');
      var lb = el('label', null, '體重（kg）'); lb.htmlFor = 'm-ped-kg';
      var inp = el('input'); inp.id = 'm-ped-kg'; inp.type = 'text'; inp.inputMode = 'decimal'; inp.autocomplete = 'off'; inp.value = state.wt || '';
      var out = el('div', 'c-out'); out.setAttribute('aria-live', 'polite');
      var calc = function(){
        state.wt = inp.value.trim();
        var r = medsPedDose(p, state.wt);
        out.innerHTML = '';
        if(!r){ out.appendChild(el('span', 'c-none', state.wt ? '請輸入大於 0 的數字' : '輸入體重後算每次劑量')); return; }
        out.appendChild(el('strong', null, '每次 ' + r.mg[0] + ' 至 ' + r.mg[1] + ' mg' + (r.ml ? '（' + r.ml[0] + ' 至 ' + r.ml[1] + ' mL）' : '')));
        if(r.capped) out.appendChild(el('div', 'c-warn', '已截在單次上限 ' + p.maxDoseMg + ' mg'));
        if(r.dayMg) out.appendChild(el('div', null, '一天不超過 ' + r.dayMg + ' mg' + (p.conc ? '（' + Math.round(r.dayMg / p.conc * 10) / 10 + ' mL）' : '')));
      };
      inp.addEventListener('input', calc);
      f.appendChild(lb); f.appendChild(inp); c.appendChild(f); c.appendChild(out); calc();
    }
    if(p.byAge && p.byAge.length){
      var t = el('table', 'c-age'), tb = el('tbody');
      p.byAge.forEach(function(a){ var tr = el('tr'); tr.appendChild(el('th', null, a.age)); tr.appendChild(el('td', null, a.dose)); tb.appendChild(tr); });
      t.appendChild(tb); c.appendChild(t);
    }
    if(p.warn) c.appendChild(el('div', 'c-warn', p.warn));
    c.appendChild(srcList(p.src));
    return c;
  }
  function clinBlock(it){
    if(!CLIN) return;
    var ing = it.ing ? CLIN.ing[it.ing] : null;
    var key = it.code || it.r.brand || '';
    var sec = el('section', 'd-clin');
    sec.appendChild(el('h3', null, '懷孕、哺乳、磨粉、兒童劑量'));
    var hd = el('div', 'c-head'); hd.appendChild(sec.firstChild);
    hd.appendChild(el('p', 'c-lead', '出處多為美國、英國仿單與 LactMed，不是台灣仿單；「待核對」的開藥前請點出處對照。資料：' + (clinSrc === '試算表' ? '試算表（' + (CLIN.updated || '未標日期') + '）' : '內建（' + (CLIN.updated || '') + '）') + '。'));
    sec.appendChild(hd);
    var g = el('div', 'c-grid');
    g.appendChild(clinCard('懷孕', 'preg', ing && ing.preg, ing || {}));
    g.appendChild(clinCard('哺乳', 'lact', ing && ing.lact, ing || {}));
    var pr = CLIN.prod[key];
    g.appendChild(clinCard('磨粉、剝半', 'crush', pr && pr.crush, pr || {}));
    g.appendChild(pedCard(CLIN.ped[key]));
    sec.appendChild(g);
    if(ing && ing.who && (ing.who.lact || ing.who.preg)) sec.appendChild(el('div', 'c-note', 'WHO 分類：' + [ing.who.lact ? '哺乳 ' + ing.who.lact : '', ing.who.preg ? '懷孕 ' + ing.who.preg : ''].filter(Boolean).join('；')));
    if(ing && ing.note) sec.appendChild(el('div', 'c-note', '查證備註：' + ing.note));
    pane.appendChild(sec);
  }
  function related(it){
    var same = it.ing ? items.filter(function(x){ return x !== it && x.kind !== 'goods' && x.ing === it.ing; }) : [];
    var atc5 = (it.r.atc || '').slice(0, 5);
    var cls = atc5.length === 5 ? items.filter(function(x){ return x !== it && x.kind === 'drug' && same.indexOf(x) < 0 && (x.r.atc || '').indexOf(atc5) === 0; }) : [];
    var wrap = el('div', 'd-rels');
    relBlock(wrap, '同成分（' + (it.generic || '未填') + '）', same);
    if(it.kind === 'drug') relBlock(wrap, '同類藥（ATC ' + (atc5 || '未填') + '）', cls);
    pane.appendChild(wrap);
  }
  function relBlock(into, title, list){
    var sec = document.createElement('section'); sec.className = 'd-rel';
    var h = document.createElement('h3'); h.textContent = title; sec.appendChild(h);
    if(!list.length){ var p = document.createElement('div'); p.className = 'none'; p.textContent = '院內沒有其他品項'; sec.appendChild(p); }
    else{
      // 只放商品名與藥碼（成分寫在標題），超過 6 項先收起來，避免把畫面撐到要捲動
      var ul = document.createElement('ul'), MAX = 6;
      list.forEach(function(x, i){
        var li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button'; b.dataset.open = x.id; b.textContent = x.title || x.zh; b.title = [x.code, x.generic].filter(Boolean).join('　');
        if(x.code){ var sp = document.createElement('span'); sp.textContent = x.code; b.appendChild(sp); }
        if(i >= MAX) li.hidden = true;
        li.appendChild(b); ul.appendChild(li);
      });
      if(list.length > MAX){
        var mli = document.createElement('li'), more = document.createElement('button');
        more.type = 'button'; more.className = 'more'; more.textContent = '再顯示 ' + (list.length - MAX) + ' 項';
        more.addEventListener('click', function(){ ul.querySelectorAll('li[hidden]').forEach(function(l){ l.hidden = false; }); mli.remove(); });
        mli.appendChild(more); ul.appendChild(mli);
      }
      sec.appendChild(ul);
    }
    into.appendChild(sec);
  }

  /* ── 更新實證：端點查 LactMed、DailyMed、openFDA，結果只列在詳細資料區，不改任何結論 ── */
  function evidence(){
    var btn = $('m-evidence');
    if(!MEDS_ENDPOINT){ notice('尚未設定資料端點。', true); return; }
    btn.disabled = true; btn.textContent = '查詢中…';
    notice('正在查 LactMed、DailyMed、openFDA，約 30 秒');
    fetch(MEDS_ENDPOINT + '?action=evidence', { redirect: 'follow', cache: 'no-store' })
      .then(function(r){ if(!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function(raw){
        if(!raw || raw.error) throw new Error(raw && raw.error || '沒有回應');
        showEvidence(raw);
      })
      .catch(function(err){ notice('更新實證失敗。原因：' + err.message, true); })
      .then(function(){ btn.disabled = false; btn.textContent = '更新實證'; });
  }
  function evPanel(title){
    state.openId = null; detail.innerHTML = ''; pane = detail;
    var box = el('section', 'm-ev'); box.appendChild(el('h2', null, title)); detail.appendChild(box);
    return box;
  }
  function showEvidence(raw){
    var f = raw.findings || [];
    var box = evPanel('更新實證：待核 ' + f.length + ' 筆');
    box.appendChild(el('p', 'm-ev-lead', '查詢時間 ' + raw.at + (raw.cached ? '（10 分鐘內查過，這是上次的結果）' : '') + '，查了 ' + raw.checked + ' 個網址' + (raw.failed ? '，' + raw.failed + ' 個沒有回應' : '') +
      '。來源：LactMed（經 Europe PMC）、DailyMed 仿單版本、openFDA。只列出可能要更新的地方，結論不會自動改；看完到試算表改，再按「更新資料」。'));
    box.appendChild(el('p', 'm-ev-lead', 'WHO 哺乳分類是 2002 年的固定文件，不會自動檢查，寫在試算表「孕哺安全性」的 WHO 欄。'));
    if(!f.length){ box.appendChild(el('p', null, '沒有發現：所有出處都是最新版。')); return; }
    var t = el('table', 'm-ev-t'), hr = el('tr');
    ['項目', '發現', '說明', '現有日期', '最新日期', '出處'].forEach(function(h){ hr.appendChild(el('th', null, h)); });
    var th = el('thead'); th.appendChild(hr); t.appendChild(th);
    var tb = el('tbody');
    f.forEach(function(x){
      var tr = el('tr');
      tr.appendChild(el('td', null, x.item + (x.cat ? '（' + x.cat + '）' : '')));
      tr.appendChild(el('td', null, x.kind));
      var d = el('td', null, x.msg);
      if(x.abs){ var dt = el('details'); dt.appendChild(el('summary', null, '摘要（英文原文）')); dt.appendChild(el('q', null, x.abs)); d.appendChild(dt); }
      tr.appendChild(d);
      tr.appendChild(el('td', null, x.oldDate || '－'));
      tr.appendChild(el('td', null, x.newDate || '－'));
      var s = el('td');
      if(x.url && /^https:\/\//i.test(x.url)){ var a = el('a', null, x.src || '開啟'); a.href = x.url; a.target = '_blank'; a.rel = 'noopener'; s.appendChild(a); }
      else s.textContent = x.src || '';
      tr.appendChild(s);
      tb.appendChild(tr);
    });
    t.appendChild(tb); box.appendChild(t);
  }
  function showWarn(list){
    var box = evPanel('試算表臨床資料有 ' + list.length + ' 處看不懂');
    box.appendChild(el('p', 'm-ev-lead', '這些地方畫面上當作「資料不足」或不顯示連結。到試算表改好，再按「更新資料」。'));
    var ul = el('ul'); list.forEach(function(w){ ul.appendChild(el('li', null, w)); }); box.appendChild(ul);
  }

  /* ── 外觀照放大：蓋在用藥查詢上，點一下或按 Esc 關閉，焦點回到原本的圖 ── */
  function zoom(src, alt, from){
    var box = el('div', 'm-zoom'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', alt); box.tabIndex = -1;
    var im = el('img'); im.src = src; im.alt = alt; box.appendChild(im);
    box.appendChild(el('div', 'm-zoom-t', '點一下或按 Esc 關閉'));
    var close = function(){ box.remove(); if(from) from.focus(); };
    box.addEventListener('click', close);
    box.addEventListener('keydown', function(e){ if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); close(); } });
    MB.appendChild(box); box.focus();
  }

  /* ── 複製與提示 ── */
  var noticeTimer = null;
  function notice(msg, bad){
    var old = MD.querySelector('.m-notice'); if(old) old.remove();
    var n = document.createElement('div'); n.className = 'm-notice' + (bad ? ' bad' : ''); n.setAttribute('role', 'status'); n.textContent = msg;
    MB.appendChild(n);
    clearTimeout(noticeTimer); noticeTimer = setTimeout(function(){ n.remove(); }, bad ? 6000 : 2200);
  }
  function copy(v){
    if(!v) return;
    var done = function(){ notice('已複製 ' + v); };
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done, function(){ notice('無法複製，請手動選取', true); });
    else notice('這個瀏覽器不能自動複製', true);
  }

  /* ── 事件 ── */
  q.addEventListener('input', search);
  q.addEventListener('keydown', function(e){
    if(e.isComposing || e.keyCode === 229) return;   // 注音選字的 Enter、方向鍵不處理
    var n = Math.min(state.shown.length, 400);
    if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){
      if(!n) return;
      e.preventDefault();
      state.sel = (state.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      open(state.shown[state.sel], true);
    }else if(e.key === 'Enter' && !(e.isComposing || e.keyCode === 229)){
      e.preventDefault();
      var it = state.shown[state.sel]; if(it) copy(it.code || it.title);
    }else if(e.key === 'Escape' && q.value){
      e.preventDefault(); q.value = ''; search();
    }
  });
  listEl.addEventListener('click', function(e){
    var li = e.target.closest('.m-item'); if(li) open(state.shown[+li.dataset.i]);
  });
  detail.addEventListener('click', function(e){
    var c = e.target.closest('[data-copy]'); if(c){ copy(c.dataset.copy); return; }
    var z = e.target.closest('[data-zoom]'); if(z){ zoom(z.dataset.zoom, z.querySelector('img').alt, z); return; }
    var o = e.target.closest('[data-open]');
    if(o){
      var it = items.filter(function(x){ return x.id === o.dataset.open; })[0];
      if(it){ if(state.shown.indexOf(it) < 0){ q.value = ''; setKind('all'); search(); } open(it); }
    }
  });
  MD.querySelector('.m-kinds').addEventListener('click', function(e){
    var b = e.target.closest('.m-kind'); if(!b) return;
    setKind(b.dataset.kind); search(); q.focus();
  });
  // 小類：點選中的那顆（或「全部」）回到整個大類；焦點留在小類列，方便連續切換
  $('m-subs').addEventListener('click', function(e){
    var b = e.target.closest('.m-subk'); if(!b) return;
    state.sub = b.dataset.sub === state.sub ? '' : b.dataset.sub;
    renderSubs(); search();
    var on = $('m-subs').querySelector('[aria-pressed="true"]'); if(on) on.focus();
  });
  $('m-shape-btn').addEventListener('click', function(e){
    state.mode = state.mode === 'shape' ? 'text' : 'shape';
    MB.dataset.mode = state.mode;
    e.currentTarget.setAttribute('aria-pressed', String(state.mode === 'shape'));
    if(state.mode === 'shape' && (state.kind === 'inj' || state.kind === 'goods')) setKind('all');
    search();
  });
  $('m-colors').addEventListener('click', function(e){
    var b = e.target.closest('[data-color]'); if(!b) return;
    var c = b.dataset.color, i = state.colors.indexOf(c);
    if(i >= 0) state.colors.splice(i, 1); else state.colors.push(c);
    b.setAttribute('aria-pressed', String(i < 0));
    search();
  });
  ['m-sh', 'm-sc'].forEach(function(id){ $(id).addEventListener('change', search); });
  $('m-mk').addEventListener('input', search);
  $('m-shape-clear').addEventListener('click', function(){
    $('m-sh').value = ''; $('m-sc').value = ''; $('m-mk').value = ''; state.colors = [];
    MD.querySelectorAll('[data-color]').forEach(function(b){ b.setAttribute('aria-pressed', 'false'); });
    search();
  });
  $('m-update').addEventListener('click', update);
  $('m-evidence').addEventListener('click', evidence);
  // 焦點在用藥查詢裡（不在輸入欄位）時按 / 跳到搜尋
  MB.addEventListener('keydown', function(e){
    var t = e.composedPath()[0];
    if(e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !(t && t.closest && t.closest('input,select,textarea'))){
      e.preventDefault(); q.focus(); q.select();
    }
  });
  // 工作台在別處按 / 時呼叫這個（hub.js）
  window.MEDS_SEARCH = function(){ q.focus(); q.select(); };
  // 封面的捷徑（hub.js 的 COVER_ACT.m）：drug、inj、goods、all 切類別，其他字當成藥品大類（例如 消化系統），shape 打開外觀反查
  window.MEDS_GO = function(k){
    if(k === 'shape'){ if(state.mode !== 'shape') $('m-shape-btn').click(); return; }
    if(state.mode === 'shape') $('m-shape-btn').click();
    setKind(/^(all|drug|inj|goods)$/.test(k) ? k : 'cat:' + k); search(); q.focus();
  };

  loadData();
  loadClin();
  build();
  // 視窗或並排寬度改變、分頁從隱藏切回來時，小類列重量高度
  if(window.ResizeObserver) new ResizeObserver(function(){ fitSubs(); }).observe($('m-subs'));
  renderStatus();
  search();
})();
