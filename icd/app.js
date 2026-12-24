/* 診斷碼（工作台第 6 個分頁，Alt+6）。畫面在 icd/view.html，由 hub.js 的 mountIcd 裝進 shadow root；
   ID 是 shadow root、IB 是 .i-body。搜尋與分類規則在 fields.js，常用碼與醫令代號在 data.js（build-data.js 產生）。
   器官圖：點圖或點「器官」那排按鈕是同一個選取，滑過只標亮、不展開。線稿與可點範圍由 build-organs.js 產生。
   沒有搜尋字也沒選按鈕：器官圖加上消化以外的常用碼（消化的點器官就有）。有搜尋或選按鈕：醫令代號、常用碼、完整碼三區。
   完整碼 full.bin 第一次搜尋時才載入（瀏覽器內解壓縮）；載入失敗時常用碼照樣能查。
   點一下複製代碼，不加小數點。不替醫師預選：Enter 不複製，相近的碼並列、不同處加粗。不輸入也不儲存病人資料。 */
(function(){
  var MAX = 200, MAX_ORGAN = 400;   // 選了器官要全列：腫瘤排在後面，截斷就看不到
  var $ = function(id){ return ID.getElementById(id); };
  var q = $('i-q'), listEl = $('i-list'), statusEl = $('i-status');
  var f = {organ: '', part: '', mech: '', side: '', visit: ''};
  var full = null, loading = null, failed = '';

  var common = ICD_COMMON.concat(ICD_EXTRA.filter(function(x){ return !ICD_COMMON.some(function(r){ return r.c === x.c; }); })).map(function(r){
    var c = {c: r.c};
    if(/^[A-Z].{5}[A-S]$/.test(r.c)) c.visit = icdVisitOf(r.c[6]);
    var alt = (r.alt || []).map(function(a){ return ICD_ALT[a].zh; }).join(' ');
    var row = icdRow(r.c, r.zh, r.en || '', [c].concat((r.alt || []).map(function(a){ return {c: a}; })), (r.of || '') + ' ' + alt);
    row.src = r; return row;
  });
  var byCode = new Map(common.map(function(r){ return [r.c, r]; }));

  function el(tag, cls, text){ var e = document.createElement(tag); if(cls) e.className = cls; if(text != null) e.textContent = text; return e; }

  /* ── 回上一層 ── 每點一次按鈕、每次搜尋（連續打字算一次）是一層，past 是走過的各層，首頁是最底層。
     每次改變條件後呼叫 step()；退回去時連捲動位置一起還原 */
  var KEYS = ['organ', 'part', 'mech', 'side', 'visit'], past = [], cur = snap(), typing = false;
  function snap(){ var s = {q: q.value.trim(), top: 0}; KEYS.forEach(function(k){ s[k] = f[k]; }); return s; }
  function same(a, b){ return a.q === b.q && KEYS.every(function(k){ return a[k] === b[k]; }); }
  function stateName(s){ return KEYS.map(function(k){ return s[k]; }).concat(s.q).filter(Boolean).join('＋') || '首頁'; }
  function step(typed){
    var now = snap(), last = past[past.length - 1];
    if(same(now, cur)) return;
    cur.top = listEl.scrollTop;
    if(stateName(now) === '首頁') past = [];
    else if(last && same(now, last)) past.pop();
    else if(!(typed && typing)) past.push(cur);
    typing = !!typed && past.length > 0; cur = now;
  }
  function back(){
    if(!past.length) return false;
    clearTimeout(timer);
    var s = past.pop(); q.value = s.q; KEYS.forEach(function(k){ f[k] = s[k]; });
    cur = s; typing = false; syncChips(); render(); listEl.scrollTop = s.top; focusQ();
    return true;
  }
  // 觸控裝置不搶焦點，免得跳出鍵盤
  function focusQ(){ if(!window.matchMedia('(pointer:coarse)').matches) q.focus({preventScroll: true}); }

  /* ── 分類按鈕：每排單選，再點一次取消 ── */
  function chips(id, title, key, names){
    var box = $(id);
    if(box.children.length) box.appendChild(el('span', 'i-gap'));
    box.appendChild(el('span', 'i-t', title));
    names.forEach(function(n){
      var b = el('button', 'i-chip', n); b.type = 'button'; b.dataset.key = key; b.dataset.v = n; b.setAttribute('aria-pressed', 'false');
      box.appendChild(b);
    });
  }
  chips('i-organ', '器官', 'organ', ICD_ORGANS.map(function(x){ return x[0]; }));
  chips('i-part', '部位', 'part', ICD_PARTS.map(function(x){ return x[0]; }));
  chips('i-mech', '機制', 'mech', ICD_MECHS.map(function(x){ return x[0]; }));
  chips('i-more', '側別', 'side', ICD_SIDES);
  chips('i-more', '就診', 'visit', ICD_VISITS);
  function syncChips(){
    ID.querySelectorAll('.i-chip').forEach(function(b){ b.setAttribute('aria-pressed', String(f[b.dataset.key] === b.dataset.v)); });
    mapEl.querySelectorAll('[data-organ]').forEach(function(p){ p.classList.toggle('on', p.dataset.organ === f.organ); });
    // 選了器官：查不到東西的機制標成虛線框
    var rows = f.organ ? common.concat(full || []).filter(function(r){ return icdFilter(r, {organ: f.organ}); }) : [];
    $('i-mech').querySelectorAll('.i-chip').forEach(function(b){ b.classList.toggle('none', !!f.organ && !!full && !rows.some(function(r){ return icdFilter(r, {mech: b.dataset.v}); })); });
  }

  /* ── 器官圖 ── 文字位置是線稿的座標；細小的器官（thin）把可點範圍加寬 */
  var LABELS = {'食道': [238, 92], '胃': [318, 262], '十二指腸': [52, 530], '小腸': [735, 300], '大腸': [712, 203], '闌尾': [585, 512], '直腸與肛門': [790, 558], '肝臟': [165, 722], '膽囊': [492, 795], '膽管': [712, 668], '胰臟': [850, 862]};
  var mapEl = $('i-map'), narrow = window.matchMedia('(max-width:900px)');
  (function(){
    var NS = 'http://www.w3.org/2000/svg', fig = el('div', 'i-fig'), svg = document.createElementNS(NS, 'svg'), ink = el('div', 'i-ink'), top = document.createElementNS(NS, 'svg');
    [svg, top].forEach(function(s){ s.setAttribute('viewBox', '0 0 ' + ICD_FIG.w + ' ' + ICD_FIG.h); s.setAttribute('aria-hidden', 'true'); });   // 鍵盤與報讀用「器官」那排按鈕
    top.style.pointerEvents = 'none';
    ink.style.maskImage = ink.style.webkitMaskImage = 'url("' + new URL(BASE + 'icd/organs.png', document.baseURI).href + '")';
    Object.keys(ICD_FIG.shapes).sort(function(a, b){ return thin(a) - thin(b); }).forEach(function(n){
      var p = document.createElementNS(NS, 'path'); p.setAttribute('d', ICD_FIG.shapes[n]); p.setAttribute('class', 'i-shape' + (thin(n) ? ' thin' : '')); p.dataset.organ = n; svg.appendChild(p);
      var t = document.createElementNS(NS, 'text'); t.setAttribute('x', LABELS[n][0]); t.setAttribute('y', LABELS[n][1]); t.setAttribute('class', 'i-lab' + (/^(胃|小腸|大腸|肝臟)$/.test(n) ? ' in' : '')); t.dataset.organ = n; t.textContent = n; top.appendChild(t);
    });
    function thin(n){ return n === '闌尾' ? 2 : n === '膽管' ? 1 : 0; }
    fig.appendChild(svg); fig.appendChild(ink); fig.appendChild(top); mapEl.appendChild(fig);
    mapEl.appendChild(el('p', 'i-cap', '點器官列出診斷碼，再點一次取消'));
    mapEl.addEventListener('click', function(e){ var p = e.target.closest('.i-shape'); if(p) pick('organ', p.dataset.organ); });
  })();
  // 圖與按鈕互相標亮
  function over(n){
    mapEl.querySelectorAll('.i-shape').forEach(function(p){ p.classList.toggle('over', p.dataset.organ === n); });
    $('i-organ').querySelectorAll('.i-chip').forEach(function(b){ b.classList.toggle('over', b.dataset.v === n); });
  }
  [mapEl, $('i-organ')].forEach(function(box){
    box.addEventListener('pointerover', function(e){
      if(e.pointerType === 'touch') return;
      var t = e.target.closest('.i-shape, .i-chip'); over(t ? t.dataset.organ || t.dataset.v : '');
    });
    box.addEventListener('pointerleave', function(){ over(''); });
  });
  // 電腦：圖固定在左邊。手機與直放平板：圖放在首頁清單最上面，選了器官就讓位給清單，用上面那排按鈕換器官
  function placeMap(any, out){
    if(!narrow.matches){ if(mapEl.parentNode !== $('i-main')) $('i-main').insertBefore(mapEl, listEl); }
    else if(any) mapEl.remove();
    else out.insertBefore(mapEl, out.firstChild);
  }
  narrow.addEventListener('change', function(){ render(); });
  function pick(key, v){
    f[key] = f[key] === v ? '' : v;
    // 器官與部位是兩種找法，選一個就取消另一個，才不會選到沒有交集的組合
    if(f[key] && key === 'organ') f.part = '';
    if(f[key] && key === 'part') f.organ = '';
    step(); syncChips(); render();
    // 手機的按鈕是單排左右滑：從圖上選的器官，對應的按鈕要捲進畫面
    var on = $('i-' + (key === 'organ' ? 'organ' : 'part')).querySelector('[aria-pressed="true"]');
    if(on && narrow.matches && (key === 'organ' || key === 'part')) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - (on.parentNode.clientWidth - on.offsetWidth) / 2;
  }

  /* ── 完整碼 ── */
  function loadFull(){
    if(full || loading) return loading;
    failed = '';
    if(typeof DecompressionStream === 'undefined'){ failed = '這個瀏覽器版本太舊，只能查常用碼'; return null; }
    loading = fetch(BASE + 'icd/full.bin').then(function(r){
      if(!r.ok) throw new Error('HTTP ' + r.status);
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
    }).then(function(t){
      var top = listEl.scrollTop; full = icdParse(t); loading = null; syncChips(); render(); listEl.scrollTop = top;
    }).catch(function(e){
      console.error('診斷碼完整清單', e); loading = null; failed = '完整碼載入失敗，目前只列常用碼。連上網路後再搜尋一次'; render();
    });
    return loading;
  }

  /* ── 列 ── */
  function nameEl(segs){
    var n = el('span', 'i-name');
    segs.forEach(function(s){ n.appendChild(s[1] ? el('b', '', s[0]) : document.createTextNode(s[0])); });
    return n;
  }
  function copyBtn(cls, code){ var b = el('button', cls); b.type = 'button'; b.dataset.copy = code; b.appendChild(el('span', 'i-code', code)); return b; }
  function item(row, segs, detail){
    var src = row.src, d;
    if(src && src.alt){
      d = el('div', 'i-item i-old'); d.appendChild(el('span', 'i-code no', row.c));
      var n = nameEl(segs); n.appendChild(el('span', 'i-why', '　不能申報，請選：')); d.appendChild(n);
      var v = el('span', 'i-visits');
      src.alt.forEach(function(a){ var b = copyBtn('i-visit', a); b.appendChild(document.createTextNode(ICD_ALT[a].zh)); v.appendChild(b); });
      d.appendChild(v); return d;
    }
    if(row.codes.length > 1){
      d = el('div', 'i-item'); d.appendChild(el('span', 'i-code', row.c)); d.appendChild(nameEl(segs));
      if(detail) d.appendChild(el('span', 'i-en', row.en));
      var box = el('span', 'i-visits');
      row.codes.forEach(function(x){
        if(f.visit && x.visit !== f.visit) return;
        var b = copyBtn('i-visit', x.c); b.appendChild(document.createTextNode(x.label)); box.appendChild(b);
      });
      d.appendChild(box); return d;
    }
    d = copyBtn('i-item', row.codes[0].c); d.appendChild(nameEl(segs));
    if(detail){ if(src && src.of && src.of !== row.zh) d.appendChild(el('span', 'i-en', src.of)); d.appendChild(el('span', 'i-en', row.en)); }
    else if(src && src.of) d.title = src.of;
    return d;
  }
  /* 前三碼相同、排在一起的收成一框，名稱不同的段落加粗 */
  function fill(box, rows, detail){
    for(var i = 0; i < rows.length;){
      var j = i + 1;
      while(j < rows.length && rows[j].c.slice(0, 3) === rows[i].c.slice(0, 3)) j++;
      var part = rows.slice(i, j), segs = icdDiff(part.map(function(r){ return r.zh; })), near = el('div', 'i-near');
      part.forEach(function(r, k){ near.appendChild(item(r, segs[k], detail)); });
      box.appendChild(near); i = j;
    }
  }
  function section(cls, title, rows, detail, kinds){
    var s = el('section', cls); s.appendChild(el('h2', '', title));
    if(!kinds) fill(s, rows, detail);
    else kinds.forEach(function(k){ s.appendChild(el('h3', 'i-kind', k.n + ' ' + k.rows.length + ' 筆')); fill(s, k.rows, detail); });
    return s;
  }
  function source(){
    return el('p', 'i-src', '資料來源：衛生福利部中央健康保險署「2023 年版 ICD-10-CM」，健保自 2025-01-01 起依就醫日期適用（data.gov.tw/dataset/177507，政府資料開放授權條款第 1 版）。常用碼取自診所攻略，' + ICD_META.day + ' 快照。');
  }

  // 詞語不跨行：kit/keep-words.js 由 hub.js 先載入，不等它，沒載到就照一般換行
  // 完整碼載入完會重畫一次：這時游標若已經用方向鍵移到清單，重畫後留在同一筆
  function show(out){
    var a = ID.activeElement, code = a && listEl.contains(a) ? a.dataset.copy : '', top = listEl.scrollTop;
    listEl.replaceChildren(out); if(typeof keepWords === 'function') keepWords(listEl);
    var back = code && listEl.querySelector('[data-copy="' + code + '"]');
    listEl.scrollTop = back ? top : 0;
    if(back) back.focus();
  }

  /* ── 畫面 ── */
  function render(){
    var text = q.value.trim(), any = text || f.organ || f.part || f.mech || f.side || f.visit;
    var out = document.createDocumentFragment();
    $('i-clear').classList.toggle('off', !any);
    statusEl.className = 'i-status'; statusEl.textContent = '';
    if(!any){
      var home = el('div', 'i-home');
      icdHome(common.map(function(r){ return r.src; })).forEach(function(x){
        var s = el('section', 'i-g'); s.appendChild(el('h2', '', x.g));
        x.subs.forEach(function(sub){
          var d = el('div', 'i-sub');
          if(sub.n){
            var h = el('div', 'i-subh'); h.appendChild(el('h3', '', sub.n));
            if(sub.q){
              var b = el('button', 'i-all', '全部'); b.type = 'button'; b.dataset.q = sub.q;
              b.setAttribute('aria-label', '搜尋全部「' + sub.q + '」的診斷碼'); h.appendChild(b);
            }
            d.appendChild(h);
          }
          fill(d, sub.rows.map(function(r){ return byCode.get(r.c); }), false); s.appendChild(d);
        });
        home.appendChild(s);
      });
      out.appendChild(home); out.appendChild(source()); placeMap(false, out);
      show(out); return;
    }
    placeMap(true);
    if(past.length){
      var bar = el('div', 'i-bar'), bk = el('button', 'i-back', '← 回上一層：' + stateName(past[past.length - 1])); bk.type = 'button';
      bar.appendChild(bk); out.appendChild(bar);
    }
    if(!full) loadFull();
    if(failed){ statusEl.className = 'i-status warn'; statusEl.textContent = failed; }
    else if(!full) statusEl.textContent = '完整碼載入中……';

    var key = icdNorm(text).toUpperCase().replace(/\s/g, ''), used = new Set(), total = 0;
    var orders = key.length < 2 || f.organ || f.part || f.mech || f.side || f.visit ? [] : ICD_ORDERS.filter(function(o){ return o.k.indexOf(key) >= 0; });
    orders.forEach(function(o){
      var rows = o.c.map(function(c){ return byCode.get(c); }).filter(Boolean);
      rows.forEach(function(r){ used.add(r.c); }); total += rows.length;
      out.appendChild(section('i-res', '醫令 ' + key + '（' + o.n + '）', rows, true));
    });
    var parent = full ? icdParent(full, text) : '';
    if(parent && !byCode.has(parent)) out.appendChild(el('p', 'i-tip', parent + ' 是分類碼，不能申報，請選下面的細項。'));
    var mine = icdSearch(common, text, f).filter(function(r){ return !used.has(r.c); });
    mine.forEach(function(r){ used.add(r.c); }); total += mine.length;
    if(mine.length) out.appendChild(section('i-res', (f.organ ? f.organ + '：診所攻略 ' : '常用碼 ') + mine.length + ' 筆', mine, true, f.organ && icdKinds(mine, f.organ, '診所')));
    if(full){
      var rest = icdSearch(full, text, f).filter(function(r){ return r.codes.length > 1 || !used.has(r.c); });
      total += rest.length;
      var max = f.organ ? MAX_ORGAN : MAX;
      if(f.organ){
        // 用整個器官的診所攻略碼來比，加了搜尋字或機制也不會換段
        var two = icdNear(rest.slice(0, max), icdSearch(common, '', {organ: f.organ}));
        [['相近', '和診所攻略相同開頭 '], ['其他', '其他完整碼 ']].forEach(function(p, i){
          if(two[i].length) out.appendChild(section('i-res', p[1] + two[i].length + ' 筆', two[i], true, icdKinds(two[i], f.organ, p[0])));
        });
      }else if(rest.length){
        out.appendChild(section('i-res', '完整碼 ' + rest.length + ' 筆' + (rest.length > max ? '，先列前 ' + max + ' 筆，請加搜尋字或選按鈕縮小範圍' : ''), rest.slice(0, max), true));
      }
    }
    if(!total && (full || failed)) out.appendChild(el('p', 'i-none', '查不到符合的診斷碼。換個說法，或用空格分開部位與病名，例如「右 踝 扭傷」。'));
    out.appendChild(source());
    show(out);
  }

  /* ── 複製與提示 ── */
  var noticeTimer = null;
  function notice(msg, bad){
    var old = ID.querySelector('.i-notice'); if(old) old.remove();
    var n = el('div', 'i-notice' + (bad ? ' bad' : ''), msg); n.setAttribute('role', 'status');
    IB.appendChild(n);
    clearTimeout(noticeTimer); noticeTimer = setTimeout(function(){ n.remove(); }, bad ? 6000 : 2200);
  }
  function copy(v){
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(function(){ notice('已複製 ' + v); }, function(){ notice('無法複製，請手動輸入 ' + v, true); });
    else notice('這個瀏覽器不能自動複製，請手動輸入 ' + v, true);
  }
  function clearAll(){ q.value = ''; f.organ = f.part = f.mech = f.side = f.visit = ''; step(); syncChips(); render(); }

  /* ── 事件 ── */
  var timer = null;
  q.addEventListener('input', function(){ step(true); clearTimeout(timer); timer = setTimeout(render, 120); });
  q.addEventListener('keydown', function(e){
    if(e.isComposing || e.keyCode === 229) return;   // 注音選字的方向鍵不處理
    if(e.key === 'ArrowDown'){ var b = listEl.querySelector('[data-copy]'); if(b){ e.preventDefault(); b.focus(); } }
  });
  // 清單裡上下鍵換列，第一列再往上回到搜尋框
  listEl.addEventListener('keydown', function(e){
    if(e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    var all = Array.from(listEl.querySelectorAll('[data-copy]')), i = all.indexOf(ID.activeElement);
    if(i < 0) return;
    e.preventDefault();
    var to = e.key === 'ArrowDown' ? all[i + 1] : i ? all[i - 1] : q;
    if(to) to.focus();
  });
  IB.addEventListener('keydown', function(e){
    if(e.isComposing || e.keyCode === 229) return;
    if(e.key === 'Escape' && back()) e.preventDefault();
  });
  listEl.addEventListener('click', function(e){
    if(e.target.closest('.i-back')){ back(); return; }
    var all = e.target.closest('[data-q]');
    if(all){ q.value = all.dataset.q; step(); render(); focusQ(); return; }
    var b = e.target.closest('[data-copy]'); if(b) copy(b.dataset.copy);
  });
  ID.querySelector('.i-top').addEventListener('click', function(e){
    var b = e.target.closest('.i-chip'); if(!b) return;
    pick(b.dataset.key, b.dataset.v);
  });
  $('i-clear').addEventListener('click', function(){ clearAll(); q.focus(); });

  render();
  window.ICD_FOCUS = function(){ if(!window.matchMedia('(pointer:coarse)').matches){ q.focus(); q.select(); } };
  // 封面捷徑：直接帶入器官、部位或機制
  window.ICD_GO = function(k){
    q.value = ''; f.organ = f.part = f.mech = f.side = f.visit = '';
    var p = k.split('=');
    if(p[0] in f) f[p[0]] = p[1];
    // 從目錄進來：上一層就是首頁
    var home = {q: '', top: 0}; KEYS.forEach(function(k){ home[k] = ''; });
    cur = snap(); past = same(cur, home) ? [] : [home]; typing = false;
    syncChips(); render();
  };
  window.ICD_BACK = back;
})();
