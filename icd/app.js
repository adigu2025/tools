/* ICD-10（工作台第 6 個分頁，Alt+6）。畫面在 icd/view.html，由 hub.js 的 mountIcd 裝進 shadow root；
   ID 是 shadow root、IB 是 .i-body。搜尋與分類規則在 fields.js，常用碼與醫令代號在 data.js（build-data.js 產生）。
   左邊點器官圖；右邊上方是分類，下面隔開的一列是部位（手機的器官也在這一列）。選了部位，分類就換成那個部位專屬的，再往下是細分。
   滑過圖只標亮、不展開。線稿與可點範圍由 build-organs.js 產生。分類規則在 fields.js 的 ICD_CLASSES、ICD_MARKS。
   沒有搜尋字也沒選按鈕：器官圖加上消化以外的常用碼（消化的點器官就有）。有搜尋或選按鈕：醫令代號、常用碼、完整碼三區。
   選了器官、部位或分類，三區裡再照 fields.js 的 ICD_KINDS 排：常見疾病在前，良性、惡性腫瘤在後。
   完整碼 full.bin 第一次搜尋時才載入（瀏覽器內解壓縮）；載入失敗時常用碼照樣能查。
   點一下複製代碼，不加小數點。不替醫師預選：Enter 不複製，相近的碼並列、不同處加粗。不輸入也不儲存病人資料。 */
(function(){
  var MAX = 200, MAX_ORGAN = 400;   // 選了器官要全列：腫瘤排在後面，截斷就看不到
  var $ = function(id){ return ID.getElementById(id); };
  var q = $('i-q'), listEl = $('i-list'), statusEl = $('i-status');
  var f = {organ: '', part: '', mech: '', mark: '', side: '', visit: ''};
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

  /* ── 回上一層 ── 階層規則在 fields.js 的 icdPath。path 是目前的階層，空的就是首頁。
     每次改變條件後呼叫 step()；tops 記每一層離開時的捲動位置，退回去時還原，回到首頁就重新記 */
  var KEYS = ['organ', 'part', 'mech', 'mark', 'side', 'visit'], path = [], cur = snap(), tops = {};
  function snap(){ var s = {q: q.value.trim()}; KEYS.forEach(function(k){ s[k] = f[k]; }); return s; }
  function layerText(s, p){ return p.map(function(l){ return ICD_LAYERS[l].map(function(k){ return s[k]; }).filter(Boolean).join(' › '); }); }
  function topKey(){ return path.map(function(l, i){ return l + '=' + layerText(cur, path)[i]; }).join('|'); }
  function step(){
    var now = snap();
    if(now.q === cur.q && KEYS.every(function(k){ return now[k] === cur[k]; })) return;
    if(!path.length) tops = {};
    tops[topKey()] = listEl.scrollTop;
    path = icdPath(path, now); cur = now; failed = '';   // 完整碼載入失敗過：換條件時再試一次
  }
  function back(){
    if(!path.length) return false;
    step();
    var s = icdUp(path, cur); q.value = s.q; KEYS.forEach(function(k){ f[k] = s[k]; });
    step(); render(); listEl.scrollTop = tops[topKey()] || 0; focusQ();
    return true;
  }
  // 觸控裝置不搶焦點，免得跳出鍵盤
  function focusQ(){ if(!window.matchMedia('(pointer:coarse)').matches) q.focus({preventScroll: true}); }

  /* ── 按鈕 ── 每組單選，再點一次取消。部位固定；分類跟著部位換；細分只列能把目前結果切開的 */
  function chip(key, v){
    var b = el('button', 'i-chip', v); b.type = 'button'; b.dataset.key = key; b.dataset.v = v; b.setAttribute('aria-pressed', 'false'); return b;
  }
  ICD_ORGANS.forEach(function(x){ $('i-organ').appendChild(chip('organ', x[0])); });
  ICD_PARTS.forEach(function(x){ $('i-part').appendChild(chip('part', x[0])); });
  // 內容一樣就不重建，焦點與左右捲動的位置才會留著
  var moreEl = $('i-more');
  function setChips(box, list){
    var id = list.join('|'); if(box.dataset.list === id) return;
    var a = ID.activeElement, had = a && box.contains(a) ? a.dataset.v : '';
    box.dataset.list = id; box.replaceChildren.apply(box, list.map(function(x){ return x[0] === 'br' ? el('span', 'i-br') : chip(x[0], x[1]); })); box.scrollLeft = 0;
    if(had){ var b = box.querySelector('[data-v="' + had + '"]'); if(b) b.focus({preventScroll: true}); }
  }
  function syncChips(){
    ID.querySelectorAll('.i-chip').forEach(function(b){ b.setAttribute('aria-pressed', String(f[b.dataset.key] === b.dataset.v)); });
    mapEl.querySelectorAll('[data-fig]').forEach(function(p){
      var n = p.dataset.fig, on = n === f[figKey(n)]; p.classList.toggle('on', on);
      if(p.hasAttribute('role')) p.setAttribute('aria-pressed', String(on));
    });
  }
  /* 和清單同一種算法：常用碼加完整碼，重複的只算一次 */
  function rowsOf(text, g){
    var mine = icdSearch(common, text, g), used = new Set(mine.map(function(r){ return r.c; }));
    return full ? mine.concat(icdSearch(full, text, g).filter(function(r){ return r.codes.length > 1 || !used.has(r.c); })) : mine;
  }
  function number(b, n, bare){
    b.classList.toggle('none', n === 0); if(bare) return;   // 首頁不寫筆數，也不留空位
    var s = b.querySelector('.i-n') || b.appendChild(el('span', 'i-n'));
    s.textContent = n == null ? '' : n;
  }
  function nav(text){
    var place = f.organ || f.part, base = place || text ? rowsOf(text, {organ: f.organ, part: f.part}) : null;
    var names = icdClasses(f), g = {organ: f.organ, part: f.part, mech: f.mech};
    var list = names.map(function(n){ return ['mech', n]; });
    if(!place) list.splice(names.indexOf('外傷'), 0, ['br']);   // 首頁：外傷起的 5 個放第二列（院長指定）
    $('i-mech').classList.toggle('home', !place);
    setChips($('i-mech'), list);
    $('i-mech').querySelectorAll('.i-chip').forEach(function(b){
      number(b, base && full ? base.filter(function(r){ return icdFilter(r, {organ: f.organ, part: f.part, mech: b.dataset.v}); }).length : null, !place);
    });
    var rows = f.mech ? (base || rowsOf(text, g)).filter(function(r){ return icdFilter(r, g); }) : base;
    var more = rows && (f.mech || text) ? icdRefines(rows, g) : [];   // 先選分類再細分，一次只問一件事
    // 已選的一定要看得到，才取消得掉
    ['mark', 'side', 'visit'].forEach(function(k){ if(f[k] && !more.some(function(x){ return x[0] === k && x[1] === f[k]; })) more.push([k, f[k]]); });
    setChips(moreEl, more);
    moreEl.querySelectorAll('.i-chip').forEach(function(b){
      var t = {organ: f.organ, part: f.part, mech: f.mech, mark: f.mark, side: f.side, visit: f.visit}; t[b.dataset.key] = b.dataset.v;
      number(b, rows && full ? rows.filter(function(r){ return icdFilter(r, t); }).length : null);
    });
    var at = layerText(cur, path);
    $('i-back').classList.toggle('off', !at.length); $('i-back').title = at.length ? '回到「' + (at.slice(0, -1).join(' › ') || '首頁') + '」' : '';
    $('i-crumb').textContent = at.join(' › ') || '常用診斷碼';
    syncChips();
    // 手機的按鈕是一排左右滑：已選的部位要在畫面內
    var row = $('i-places'), on = narrow.matches && row.querySelector('.i-chip[aria-pressed="true"]');
    if(on){ var a = on.getBoundingClientRect(), r = row.getBoundingClientRect(); if(a.left < r.left || a.right > r.right) row.scrollLeft += a.left - r.left - (r.width - a.width) / 2; }
  }

  /* ── 器官圖 ── 文字位置是線稿的座標；細小的器官（thin）把可點範圍加寬 */
  // CENTER 的名稱置中：泌尿系統放在左右兩側的中間，其他的放在圖形裡
  var MID = 1365, CENTER = /^(腎臟|輸尿管|膀胱|攝護腺|肺臟|心臟|胸|腹|背脊|症狀|全身|皮膚)$/, INSIDE = /^(胃|小腸|大腸|肝臟|膀胱|肺臟|心臟|胸|腹|背脊|症狀|全身|皮膚)$/, LABELS = {'食道': [248, 92], '胃': [328, 262], '十二指腸': [62, 530], '小腸': [780, 300], '大腸': [762, 211], '闌尾': [630, 512], '直腸與肛門': [835, 558], '肝臟': [165, 792], '膽囊': [562, 865], '膽管': [782, 738], '胰臟': [920, 932], '腎臟': [MID, 1201], '輸尿管': [MID, 1415], '膀胱': [MID, 1625], '攝護腺': [MID - 150, 1735],
    '肺臟': [1234, 424], '心臟': [1378, 392], '甲狀腺': [1400, 850], '頭頸': [312, 1132], '胸': [255, 1275], '腹': [255, 1352], '泌尿生殖': [337, 1500], '上肢': [22, 1300], '下肢': [66, 1640], '背脊': [740, 1350], '症狀': [1017, 1269], '全身': [1017, 1389], '皮膚': [1017, 1509]};
  // 圖上每一塊是器官還是部位，由規則表決定
  function figKey(n){ return ICD_PARTS.some(function(x){ return x[0] === n; }) ? 'part' : 'organ'; }
  var mapEl = $('i-map'), narrow = window.matchMedia('(max-width:900px)');
  (function(){
    var NS = 'http://www.w3.org/2000/svg', fig = el('div', 'i-fig'), svg = document.createElementNS(NS, 'svg'), ink = el('div', 'i-ink'), top = document.createElementNS(NS, 'svg');
    [svg, top].forEach(function(s){ s.setAttribute('viewBox', '0 0 ' + ICD_FIG.w + ' ' + ICD_FIG.h); });
    svg.setAttribute('role', 'group'); svg.setAttribute('aria-label', '器官與部位'); top.setAttribute('aria-hidden', 'true');
    top.style.pointerEvents = 'none';
    ink.style.maskImage = ink.style.webkitMaskImage = 'url("' + new URL(BASE + 'icd/organs.png', document.baseURI).href + '")';
    ink.style.width = ICD_FIG.ink / ICD_FIG.w * 100 + '%'; ink.style.height = ICD_FIG.inkH / ICD_FIG.h * 100 + '%';
    var ln = document.createElementNS(NS, 'path'); ln.setAttribute('d', ICD_FIG.lines); ln.setAttribute('class', 'i-line'); top.appendChild(ln);
    Object.keys(ICD_FIG.shapes).sort(function(a, b){ return thin(a) - thin(b); }).forEach(function(n){
      var p = document.createElementNS(NS, 'path'); p.setAttribute('d', ICD_FIG.shapes[n]); p.setAttribute('class', 'i-shape' + (thin(n) ? ' thin' : '')); p.dataset.fig = n;
      p.setAttribute('role', 'button'); p.setAttribute('tabindex', '0'); p.setAttribute('aria-label', n); p.setAttribute('aria-pressed', 'false'); svg.appendChild(p);
      var t = document.createElementNS(NS, 'text'); t.setAttribute('x', LABELS[n][0]); t.setAttribute('y', LABELS[n][1]); t.setAttribute('class', 'i-lab' + (INSIDE.test(n) ? ' in' : '')); t.dataset.fig = n; t.textContent = n; if(CENTER.test(n)) t.setAttribute('text-anchor', 'middle');
      // 名稱也能點：膽管、輸尿管這類細小的器官不好點，範圍比字大一圈。鍵盤與報讀走器官本身，這裡不重複
      var h = document.createElementNS(NS, 'rect'), at = LABELS[n]; h.setAttribute('class', 'i-hit'); h.dataset.fig = n;
      h.setAttribute('x', at[0] - 14 - (CENTER.test(n) ? n.length * 19 : 0)); h.setAttribute('y', at[1] - 46); h.setAttribute('width', n.length * 38 + 28); h.setAttribute('height', 66);
      // 滑過時的底線另外畫一條：text-decoration 會先畫線再畫字，線被字的描邊啃成碎片，看起來像殘影
      var u = document.createElementNS(NS, 'line'); u.setAttribute('class', t.getAttribute('class').replace('i-lab', 'i-under')); u.dataset.fig = n;
      top.appendChild(h); top.appendChild(t); top.appendChild(u);
    });
    function thin(n){ return n === '闌尾' ? 2 : n === '膽管' || n === '輸尿管' ? 1 : 0; }
    fig.appendChild(svg); fig.appendChild(ink); fig.appendChild(top); mapEl.appendChild(fig);
    mapEl.addEventListener('click', function(e){ var p = e.target.closest('[data-fig]'); if(p) pick(figKey(p.dataset.fig), p.dataset.fig); });
    mapEl.addEventListener('keydown', function(e){
      if(e.isComposing || e.keyCode === 229) return;
      var p = e.target.closest('.i-shape');
      if(p && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); pick(figKey(p.dataset.fig), p.dataset.fig); }
    });
  })();
  // 圖與按鈕互相標亮
  var overNow = '';
  function over(n){
    if(n === overNow) return;
    overNow = n;
    var t = n && mapEl.querySelector('.i-lab[data-fig="' + n + '"]');
    if(t){   // 字級隨畫面寬度變，底線的位置滑過時才量
      var r = t.getBBox(), u = mapEl.querySelector('.i-under[data-fig="' + n + '"]'), y = +t.getAttribute('y') + parseFloat(getComputedStyle(t).fontSize) * .33;
      u.setAttribute('x1', r.x); u.setAttribute('x2', r.x + r.width); u.setAttribute('y1', y); u.setAttribute('y2', y);
    }
    mapEl.querySelectorAll('[data-fig]').forEach(function(p){ p.classList.toggle('over', p.dataset.fig === n); });
    $('i-places').querySelectorAll('.i-chip').forEach(function(b){ b.classList.toggle('over', b.dataset.v === n); });
  }
  [mapEl, $('i-places')].forEach(function(box){
    box.addEventListener('pointerover', function(e){
      if(e.pointerType === 'touch') return;
      var t = e.target.closest('[data-fig], .i-chip'); over(t ? t.dataset.fig || t.dataset.v : '');
    });
    box.addEventListener('pointerleave', function(){ over(''); });
  });
  // 電腦：圖固定在左邊。手機與直放平板：圖放在首頁清單最上面，選了器官就讓位給清單，用上面那排按鈕換器官
  function placeMap(any, out){
    if(!narrow.matches){ if(mapEl.parentNode !== $('i-left')) $('i-left').appendChild(mapEl); }
    else if(any){ over(''); mapEl.remove(); }   // 圖拿掉時收不到游標移開，標亮要自己清
    else out.insertBefore(mapEl, out.firstChild);
  }
  narrow.addEventListener('change', function(){ render(); });
  function pick(key, v){
    f[key] = f[key] === v ? '' : v;
    // 器官與部位是兩種找法，選一個就取消另一個，才不會選到沒有交集的組合
    if(f[key] && key === 'organ') f.part = '';
    if(f[key] && key === 'part') f.organ = '';
    // 換部位：新部位也有這個分類就留著，細分一律重選；換分類：部位細節（肩、踝、急性…）重選，側別與就診別留著
    if(key === 'organ' || key === 'part'){ if(icdClasses(f).indexOf(f.mech) < 0) f.mech = ''; f.mark = f.side = f.visit = ''; }
    if(key === 'mech') f.mark = '';
    step(); render();
    // 手機的按鈕是單排左右滑：從圖上選的器官，對應的按鈕要捲進畫面
    var row = $('i-places'), on = row.querySelector('[aria-pressed="true"]');
    if(on && narrow.matches && (key === 'organ' || key === 'part')) row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2;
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
      var top = listEl.scrollTop; full = icdParse(t); loading = null; render(); listEl.scrollTop = top;
    }).catch(function(e){
      console.error('ICD-10 完整清單', e); loading = null; failed = '完整碼載入失敗，目前只列常用碼。連上網路後再搜尋一次';
      var top = listEl.scrollTop; render(); listEl.scrollTop = top;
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
    else kinds.forEach(function(k){ s.appendChild(el('h3', 'i-kind', k.n + ' ' + k.rows.length + ' 筆' + (k.max < k.rows.length ? '，先列前 ' + k.max + ' 筆' : ''))); fill(s, k.max < k.rows.length ? k.rows.slice(0, k.max) : k.rows, detail); });
    return s;
  }
  function source(){
    return el('p', 'i-src', '資料來源：衛生福利部中央健康保險署「2023 年版 ICD-10-CM」，健保自 2025-01-01 起依就醫日期適用（data.gov.tw/dataset/177507，政府資料開放授權條款第 1 版）。常用碼取自診所攻略，' + ICD_META.day + ' 快照。');
  }

  // 詞語不跨行：kit/keep-words.js 由 hub.js 先載入，不等它，沒載到就照一般換行
  // 完整碼載入完會重畫一次：這時游標若已經用方向鍵移到清單，重畫後留在同一筆
  /* 細分按鈕固定是清單的第一個元素，跟著清單捲動：排數會隨分類變，放在外面會推動清單 */
  function show(out){
    var a = ID.activeElement, code = a && listEl.contains(a) ? a.dataset.copy : '', on = a && moreEl.contains(a) ? a : null, top = listEl.scrollTop;
    listEl.replaceChildren(moreEl, out); if(typeof keepWords === 'function') keepWords(listEl);
    var back = code && listEl.querySelector('[data-copy="' + code + '"]');
    listEl.scrollTop = back ? top : 0;
    if(back) back.focus();
    else if(on && on.isConnected) on.focus({preventScroll: true});
  }

  /* ── 畫面 ── */
  function render(){
    clearTimeout(timer);   // 打字後馬上按按鈕：這次就會畫到，不要再畫一次把捲動歸零
    var text = q.value.trim(), any = text || f.organ || f.part || f.mech || f.mark || f.side || f.visit;
    var out = document.createDocumentFragment();
    $('i-clear').classList.toggle('off', !any);
    statusEl.className = 'i-status'; statusEl.textContent = ''; nav(text);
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
    var note = ICD_NOTES[(f.organ || f.part) + '＋' + f.mech];
    if(note) out.appendChild(el('p', 'i-tip', note));
    if(!full && !failed) loadFull();   // 失敗後不自己重試，不然會一直重畫
    if(failed){ statusEl.className = 'i-status warn'; statusEl.textContent = failed; }
    else if(!full) statusEl.textContent = '完整碼載入中……';

    var key = icdNorm(text).toUpperCase().replace(/\s/g, ''), used = new Set(), total = 0;
    var orders = key.length < 2 || f.organ || f.part || f.mech || f.mark || f.side || f.visit ? [] : ICD_ORDERS.filter(function(o){ return o.k.indexOf(key) >= 0; });
    orders.forEach(function(o){
      var rows = o.c.map(function(c){ return byCode.get(c); }).filter(Boolean);
      rows.forEach(function(r){ used.add(r.c); }); total += rows.length;
      out.appendChild(section('i-res', '醫令 ' + key + '（' + o.n + '）', rows, true));
    });
    var place = f.organ || f.part, name = place || f.mech;   // 有選圖示或分類才分段排，只打字照相關程度排
    var parent = full ? icdParent(full, text) : '';
    if(parent && !byCode.has(parent)) out.appendChild(el('p', 'i-tip', parent + ' 是分類碼，不能申報，請選下面的細項。'));
    var mine = icdSearch(common, text, f).filter(function(r){ return !used.has(r.c); });
    mine.forEach(function(r){ used.add(r.c); }); total += mine.length;
    if(mine.length) out.appendChild(section('i-res', (name ? name + '：診所攻略 ' : '常用碼 ') + mine.length + ' 筆', mine, true, name && icdKinds(mine, name, '診所')));
    if(full){
      var rest = icdSearch(full, text, f).filter(function(r){ return r.codes.length > 1 || !used.has(r.c); });
      total += rest.length;
      var max = f.organ ? MAX_ORGAN : MAX;
      if(name){
        // 用整個部位的診所攻略碼來比，加了搜尋字或分類也不會換段
        if(f.part && !f.mech && !text) rest = icdByClass(rest, f.part);
        var two = icdNear(rest, icdSearch(common, '', place ? {organ: f.organ, part: f.part} : {mech: f.mech}));
        var kinds = [icdKinds(two[0], name, '相近'), icdKinds(two[1], name, '其他')], all = kinds[0].concat(kinds[1]);
        icdQuota(all.map(function(k){ return k.rows.length; }), max).forEach(function(n, i){ all[i].max = n; });
        if(rest.length > max) out.appendChild(el('p', 'i-tip', '完整碼共 ' + rest.length + ' 筆，每一類先列前面幾筆，請加搜尋字或選按鈕縮小範圍。'));
        ['和診所攻略相同開頭 ', '其他完整碼 '].forEach(function(t, i){
          if(two[i].length) out.appendChild(section('i-res', t + two[i].length + ' 筆', two[i], true, kinds[i]));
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
  function clearAll(){ q.value = ''; f.organ = f.part = f.mech = f.mark = f.side = f.visit = ''; step(); render(); }

  /* ── 事件 ── */
  var timer = null;
  q.addEventListener('input', function(){ step(); clearTimeout(timer); timer = setTimeout(render, 120); });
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
    var all = e.target.closest('[data-q]');
    if(all){ q.value = all.dataset.q; step(); render(); focusQ(); return; }
    var b = e.target.closest('[data-copy]'); if(b) copy(b.dataset.copy);
  });
  IB.addEventListener('click', function(e){
    var b = e.target.closest('.i-chip'); if(b) pick(b.dataset.key, b.dataset.v);
  });
  $('i-back').addEventListener('click', back);
  $('i-clear').addEventListener('click', function(){ clearAll(); q.focus(); });

  render();
  window.ICD_FOCUS = function(){ if(!window.matchMedia('(pointer:coarse)').matches){ q.focus(); q.select(); } };
  // 封面捷徑：直接帶入器官、部位或機制
  window.ICD_GO = function(k){
    q.value = ''; f.organ = f.part = f.mech = f.mark = f.side = f.visit = '';
    var p = k.split('=');
    if(p[0] in f) f[p[0]] = p[1];
    // 從目錄進來：重新算階層，不留之前的捲動位置
    step(); path = icdPath([], cur); tops = {};
    render();
  };
  window.ICD_BACK = back;
})();
