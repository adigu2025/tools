(function(){
  "use strict";

  var $ = function(id){ return CD.getElementById(id); };

  // 各工具最近一次的結果文字，供「複製結果」使用
  var COPY = {};
  // 「複製結果」在 COPY 那一行（數值摘要，「已完成的評估」也用這一行）下面，再附上判讀、建議、
  // 符合的條件與用藥建議（2026-11-17 YT 要求）。每項一行，貼進病歷就是完整的評估
  var COPY_MORE = {};
  var CARD = {};   // 複製圖片用的資料，格式見 card-image.js
  // 結果卡片的文字有些帶 HTML（<b>、&lt;），複製時轉成純文字
  function plain(h){ var d = document.createElement('div'); d.innerHTML = String(h || ''); return d.textContent.replace(/[ \t]+\n/g, '\n').trim(); }
  // 自我評估模組的分頁與面板由資料產生，必須早於下方所有事件綁定，
  // 因此這些狀態變數也必須在 buildAssessments() 之前就完成指派
  var RESETTERS = {};
  var QSTATE = {};
  var TONE = {
    green:{ color:'#2E7D4F', bg:'#E9F5EE' },
    amber:{ color:'#B45A00', bg:'#FFF5E6' },
    red:{ color:'#C0392B', bg:'#FBEBE9' }
  };
  TONE.none = { color:'#8A867C', bg:'#FAF9F5' };
  var ASSESS = calcAssessSpecs();   // 題組資料在 calc/assess.js
  buildAssessments();

  /* ======================================================
     Tabs + hash routing
     ====================================================== */
  var tabs = Array.prototype.slice.call(CD.querySelectorAll('.tab'));
  var groupBtns = Array.prototype.slice.call(CD.querySelectorAll('.group-btn'));
  var TOOL_GROUP = {};
  tabs.forEach(function(t){
    TOOL_GROUP[t.dataset.tool] = t.closest('.tabs').dataset.group;
  });

  // 預設停在臨床判讀的第一項（檢驗總覽）。臨床判讀排在目錄最上方、直接顯示，
  // 不再收在「醫療人員工具」後面（2026-12-20 定案）
  var DEFAULT_GROUP = 'calc';

  // 分類旁的數字依實際項目數產生，增減工具不必再手改
  groupBtns.forEach(function(b){
    var n = CD.querySelectorAll('.tabs[data-group="' + b.dataset.group + '"] .tab').length;
    var c = b.querySelector('.group-count');
    if (c) c.textContent = n;
  });

  function switchGroup(group){
    groupBtns.forEach(function(b){
      var on = b.dataset.group === group;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    CD.querySelectorAll('.tabs').forEach(function(row){
      row.hidden = row.dataset.group !== group;
    });
  }

  /* 高山醫學：另一位醫師的原檔（calc/altitude.html）以 iframe 原樣嵌入，第一次打開才載入。
     iframe 高度填滿捲動區剩下的空間；卡片在工作台會被 zoom 放大，量到的是放大後的像素，要除回去。 */
  function showAltitude(){
    var frame = $('alt-frame');
    if (!frame) return;
    if (!frame.getAttribute('src')) frame.src = frame.dataset.src;
    var card = CD.querySelector('.card');
    var z = parseFloat(card && card.style.zoom) || 1;
    var top = frame.getBoundingClientRect().top - CB.getBoundingClientRect().top;
    var h = (CB.clientHeight - top - 16) / z;
    frame.style.height = Math.max(560, Math.round(h)) + 'px';
  }
  window.addEventListener('resize', function(){
    var p = $('panel-altitude');
    if (p && !p.hidden) showAltitude();
  });

  // 「已完成的評估」彙整與列印只給自我評估用（病人要帶去門診的那種），以面板的 data-summary 標記。
  // BMI 這類當場看的計算與臨床判讀工具不需要。脂肪肝放在基本評估，但仍是自我評估，所以照樣收錄。
  function isSummaryTool(tool){
    var p = $('panel-' + tool);
    return !!(p && p.dataset.summary);
  }

  function firstToolOf(group){
    var first = CD.querySelector('.tabs[data-group="' + group + '"] .tab');
    return first ? first.dataset.tool : null;
  }

  function visibleGroupBtns(){
    return groupBtns.filter(function(b){ return !b.hidden; });
  }

  groupBtns.forEach(function(b){
    b.addEventListener('click', function(){
      // 切換分類時跳到該分類的第一個工具
      var first = firstToolOf(b.dataset.group);
      if (first) switchTool(first);
    });
    b.addEventListener('keydown', function(e){
      var list = visibleGroupBtns();
      var i = list.indexOf(b), next = null;
      if (e.key === 'ArrowRight') next = (i + 1) % list.length;
      else if (e.key === 'ArrowLeft') next = (i - 1 + list.length) % list.length;
      if (next === null) return;
      e.preventDefault();
      list[next].click();
      list[next].focus();
    });
  });

  var TOOLS = tabs.map(function(t){ return t.dataset.tool; });

  function switchTool(tool, opts){
    if (TOOLS.indexOf(tool) === -1) tool = firstToolOf(DEFAULT_GROUP) || TOOLS[0];
    opts = opts || {};
    tabs.forEach(function(t){
      var on = t.dataset.tool === tool;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && opts.scrollTab !== false) {
        t.scrollIntoView({ block:'nearest', inline:'nearest' });
      }
    });
    CD.querySelectorAll('.tool-panel').forEach(function(p){
      var on = p.id === 'panel-' + tool;
      p.classList.toggle('active', on);
      p.hidden = !on;
    });
    switchGroup(TOOL_GROUP[tool] || DEFAULT_GROUP);
    $('summary-zone').hidden = !isSummaryTool(tool);
    if (tool === 'altitude') showAltitude();
    if (tool === 'overview') ovRender();
    // 切換工具時「不」把工具名稱寫進網址。若寫進去，瀏覽器會記住帶錨點的網址，
    // 下次開啟就會停在上次那一項，而不是預設的 BMI。
  }

  tabs.forEach(function(t){
    // 滑鼠點的分頁本來就在畫面上，不捲動側欄（1366x768 側欄放不下全部項目時，點最後一項會讓整列上移）；
    // 鍵盤切換與檢驗總覽卡片跳轉才捲到看得見
    t.addEventListener('click', function(){ switchTool(t.dataset.tool, { scrollTab:false }); });
    t.addEventListener('keydown', function(e){
      var i = TOOLS.indexOf(t.dataset.tool), next = null;
      if (e.key === 'ArrowRight') next = (i + 1) % TOOLS.length;
      else if (e.key === 'ArrowLeft') next = (i - 1 + TOOLS.length) % TOOLS.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = TOOLS.length - 1;
      if (next === null) return;
      e.preventDefault();
      switchTool(TOOLS[next]);
      tabs[next].focus();
    });
  });

  // 網址錨點一律忽略。舊版會把工具名稱寫進錨點，瀏覽器記住後就會停在上次那一項；
  // 要直接指定工具請改用 ?tool=fib4 這種查詢參數。
  window.addEventListener('hashchange', stripHash);

  function stripHash(){
    if (!location.hash) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* 忽略 */ }
  }

  function toolFromQuery(){
    var m = /[?&]tool=([A-Za-z0-9_-]+)/.exec(location.search);
    return m ? m[1] : '';
  }

  /* ======================================================
     Field helpers
     ====================================================== */
  var EMPTY = null;   // 欄位空白
  var BAD = NaN;      // 超出合理範圍

  function isNum(v){ return typeof v === 'number' && !isNaN(v); }

  function num(id){
    var el = $(id);
    var wrap = el.closest('.field');
    var err = wrap ? wrap.querySelector('.field-err') : null;
    el.classList.remove('invalid');
    if (err) { err.textContent = ''; err.hidden = true; }

    var raw = el.value.trim();
    if (raw === '') return EMPTY;

    var v = parseFloat(raw);
    var min = el.min !== '' ? parseFloat(el.min) : -Infinity;
    var max = el.max !== '' ? parseFloat(el.max) : Infinity;
    if (!isFinite(v) || v < min || v > max) {
      // 還在輸入中（例如身高打到「1」）先不顯示錯誤，免得提示一閃一閃把版面推上推下；離開欄位時再檢查
      if (isFinite(v) && v < min && v >= 0 && CD.activeElement === el) return BAD;
      el.classList.add('invalid');
      if (err) {
        err.textContent = '請輸入 ' + el.min + ' 至 ' + el.max + ' 之間的數值';
        err.hidden = false;
      }
      return BAD;
    }
    return v;
  }

  function fieldError(id, msg){
    var el = $(id);
    var wrap = el.closest('.field');
    var err = wrap ? wrap.querySelector('.field-err') : null;
    if (!err) return;
    if (msg) { el.classList.add('invalid'); err.textContent = msg; err.hidden = false; }
    else { el.classList.remove('invalid'); err.textContent = ''; err.hidden = true; }
  }

  function show(tool, hasResult){
    var hint = $(tool + '-hint');
    var res = $(tool + '-result');
    if (hint) hint.style.display = hasResult ? 'none' : 'block';
    if (res) res.style.display = hasResult ? 'block' : 'none';
    var btn = CD.querySelector('[data-copy="' + tool + '"]');
    if (btn) { btn.disabled = !hasResult; btn.classList.remove('done'); btn.textContent = btn.dataset.label || '複製結果'; }
    if (!hasResult) { COPY[tool] = ''; COPY_MORE[tool] = ''; CARD[tool] = null; }
    imgState(tool);
    renderSummary();
    saveState();
  }

  function markRow(tableId, band){
    var t = $(tableId);
    if (!t) return;
    t.querySelectorAll('tbody tr').forEach(function(tr){
      tr.classList.toggle('hit', tr.dataset.band === band);
    });
  }

  function paint(tool, color, bg){
    var res = $(tool + '-result');
    if (!res) return;
    res.style.background = bg;
    res.style.borderColor = color;
  }

  function bind(ids, fn){
    ids.forEach(function(id){
      var el = $(id);
      if (!el) return;
      if (el.tagName === 'SELECT') { el.addEventListener('change', fn); return; }
      // 數字還沒打完（例如體重改成 72 時先打出「7」）不重算，保留上一個結果，免得結果區一下消失一下出現；
      // 離開欄位時再算一次，真的超出範圍才顯示錯誤
      el.addEventListener('input', function(e){
        if (el.type === 'number' && el.min !== '' && el.value !== '' && parseFloat(el.value) >= 0 && parseFloat(el.value) < parseFloat(el.min)) return;
        fn(e);
      });
      if (el.type === 'number') el.addEventListener('blur', fn);
    });
  }

  /* ======================================================
     Copy result
     ====================================================== */
  // 複製文字貼病歷用，一行摘要加日期（YT 2026-12-09 定案）：單純評估寫評估日期（預設當日、可改），
  // 抽血類寫檢驗日期（截圖辨識帶入、可手改，沒填寫「檢驗日期未填」）。其餘自我評估照舊附當日與建議。
  var COPY_DATE = {
    bmi: ['bmi-date', '評估日期'], tdee: ['tdee-date', '評估日期'], bristol: ['bristol-date', '評估日期'],
    fib4: ['fib-date', '檢驗日期'], rfactor: ['rf-date', '檢驗日期'], childpugh: ['cp-date', '檢驗日期'],
    meld: ['meld-date', '檢驗日期'], gbs: ['gbs-date', '檢驗日期'], lipidrx: ['lx-date', '檢驗日期'], glucoserx: ['gx-date', '檢驗日期'], cvrisk: ['cv-date', '檢驗日期'], mets: ['ms-date', '檢驗日期'], ckd: ['ckd-date', '檢驗日期'], hbvrx: ['hb-date1', '檢驗日期']
  };
  function copyDate(tool){
    var d = COPY_DATE && COPY_DATE[tool], el = d && $(d[0]);   // 評估工具在 COPY_DATE 定義前就會 show()
    if (!d) return '';
    var v = el ? el.value : '';
    if (!v && d[1] === '評估日期') v = today();
    return v ? d[1] + ' ' + v : d[1] + '未填';
  }
  function copyLine(tool){
    if (!COPY[tool]) return '';
    if (COPY_DATE[tool]) return COPY[tool] + '（' + copyDate(tool) + '）';
    return COPY[tool] + '（' + today() + '）' + (COPY_MORE[tool] ? '\n' + COPY_MORE[tool] : '');
  }
  // 評估日期預設當日；重設後也回到當日
  function evalDatesToday(){
    Object.keys(COPY_DATE).forEach(function(t){
      var el = $(COPY_DATE[t][0]);
      if (el && COPY_DATE[t][1] === '評估日期' && !el.value) el.value = today();
    });
  }
  evalDatesToday();

  // 複製圖片（傳 LINE 給病人）：畫圖在 card-image.js。抽血類沒填檢驗日期不能按，旁邊寫「請填檢驗日期」
  function imgOk(tool){   // 'ok'、'need-date'（抽血類沒填檢驗日期）、'none'（沒結果或這個工具沒有圖片）
    if (!COPY[tool] || !CARD[tool]) return 'none';
    var d = COPY_DATE && COPY_DATE[tool], el = d && $(d[0]);   // 評估工具在 COPY_DATE 定義前就會 show()
    return d && d[1] === '檢驗日期' && !(el && el.value) ? 'need-date' : 'ok';
  }
  function imgState(tool){
    var btns = CD.querySelectorAll('[data-copy-img="' + tool + '"], [data-print-img="' + tool + '"]');
    if (!btns.length) return;
    var need = CD.querySelector('[data-img-need="' + tool + '"]'), s = imgOk(tool);
    btns.forEach(function(b){ b.disabled = s !== 'ok'; });
    if (need) need.hidden = s !== 'need-date';
  }
  Object.keys(COPY_DATE).forEach(function(t){
    var el = $(COPY_DATE[t][0]);
    if (!el) return;
    el.addEventListener('input', function(){ imgState(t); });
    el.addEventListener('change', function(){ imgState(t); });
  });
  function cardData(tool){
    var d = COPY_DATE[tool], v = $(d[0]).value || (d[1] === '評估日期' ? today() : '');
    return Object.assign({ date: v, dateLabel: d[1] }, CARD[tool]);
  }
  // 列印：A5 版面印在 A4 上半頁（紙匣放 A5 紙、長邊先進紙）
  CD.querySelectorAll('[data-print-img]').forEach(function(btn){
    btn.addEventListener('click', function(){
      var tool = btn.dataset.printImg;
      if (!CARD[tool] || !window.calcCard || imgOk(tool) !== 'ok') return;
      calcCard.print(tool, cardData(tool));
    });
  });
  CD.querySelectorAll('[data-copy-img]').forEach(function(btn){
    // 手機與平板按下去是分享選單（可存到相簿或傳 LINE）
    if (window.isTouch && isTouch()) btn.textContent = '存圖／分享';
    btn.dataset.label = btn.textContent;
    var say = function(txt){
      btn.textContent = txt;
      setTimeout(function(){ btn.textContent = btn.dataset.label; imgState(btn.dataset.copyImg); }, 1800);
    };
    btn.addEventListener('click', function(){
      var tool = btn.dataset.copyImg;
      if (!CARD[tool] || !window.calcCard) return;
      btn.disabled = true; btn.textContent = '產生中…';
      calcCard.copy(tool, cardData(tool)).then(function(r){
        say(r === 'clip' ? '已複製圖片' : r === 'file' ? '已下載圖片' : r === 'share' ? '已分享' : btn.dataset.label);
      }, function(){ say('無法產生圖片'); });
    });
  });

  CD.querySelectorAll('[data-copy]').forEach(function(btn){
    btn.dataset.label = btn.dataset.label || btn.textContent;
    btn.addEventListener('click', function(){
      var tool = btn.dataset.copy;
      if (!COPY[tool]) return;
      copyText(copyLine(tool), function(){
        btn.classList.add('done');
        btn.textContent = '已複製';
        setTimeout(function(){ btn.classList.remove('done'); btn.textContent = btn.dataset.label || '複製結果'; }, 1800);
      });
    });
  });

  function copyText(text, done){
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function(){ fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done){
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* 忽略 */ }
    document.body.removeChild(ta);
  }

  /* ======================================================
     Reset
     ====================================================== */
  CD.querySelectorAll('[data-reset]').forEach(function(btn){
    btn.addEventListener('click', function(){
      var tool = btn.dataset.reset;
      if (RESETTERS[tool]) { RESETTERS[tool](); return; }
      var panel = $('panel-' + tool);
      panel.querySelectorAll('input').forEach(function(el){
        el.value = '';
        el.classList.remove('invalid');
      });
      panel.querySelectorAll('select').forEach(function(el){
        el.value = '';
        el.classList.remove('invalid');
      });
      panel.querySelectorAll('.field-err').forEach(function(el){
        el.textContent = ''; el.hidden = true;
      });
      panel.querySelectorAll('.bristol-card').forEach(function(c){
        c.setAttribute('aria-pressed', 'false');
      });
      panel.querySelectorAll('tbody tr').forEach(function(tr){ tr.classList.remove('hit'); });
      if (tool === 'bmi') bmiBase = '';
      var tr = $('target-result'), td = $('target-detail');
      if (tr) tr.style.display = 'none';
      if (td) td.style.display = 'none';
      if (tool === 'bmi') { var te = $('target-empty'); if (te) te.style.display = ''; bmiBand(-1); }
      show(tool, false);
      var first = panel.querySelector('input, select');
      if (first) first.focus();
    });
  });
  // 排在上面的重設之後：欄位清空後再把評估日期填回當日
  CD.querySelectorAll('[data-reset]').forEach(function(btn){ btn.addEventListener('click', evalDatesToday); });

  /* ======================================================
     BMI
     ====================================================== */
  var BMI_STATUS = [
    { max:18.5,     label:'體重過輕', color:'#2979A0', bg:'#E6F1F8', note:'建議增加營養攝取，必要時由醫師評估潛在原因。' },
    { max:24,       label:'體重正常', color:'#2E7D4F', bg:'#E9F5EE', note:'維持現有飲食與運動習慣，定期追蹤。' },
    { max:27,       label:'體重過重', color:'#B45A00', bg:'#FFF5E6', note:'建議調整飲食內容並增加活動量。' },
    { max:30,       label:'輕度肥胖', color:'#C0392B', bg:'#FBEBE9', note:'建議就醫評估，擬定減重計畫。' },
    { max:35,       label:'中度肥胖', color:'#C0392B', bg:'#FBEBE9', note:'建議就醫評估代謝疾病風險並積極介入。' },
    { max:Infinity, label:'重度肥胖', color:'#922B21', bg:'#FBEBE9', note:'建議儘早就醫，進行全面健康評估。' }
  ];

  var bmiBase = '', bmiMore = '';

  function calcBMI(){
    var h = num('height'), w = num('weight');
    if (!isNum(h) || !isNum(w)) { bmiBase = ''; show('bmi', false); markRow('bmi-table', null); bmiBand(-1); calcTarget(); return; }

    var hm = h / 100;
    var bmi = w / (hm * hm);
    var s = BMI_STATUS.find(function(x){ return bmi < x.max; });

    $('bmi-val').textContent = bmi.toFixed(1);
    $('bmi-val').style.color = s.color;
    var badge = $('bmi-badge');
    badge.textContent = s.label;
    badge.style.background = s.bg;
    badge.style.color = s.color;
    $('bmi-note').textContent = s.note;
    markRow('bmi-table', String(BMI_STATUS.indexOf(s)));
    bmiBand(BMI_STATUS.indexOf(s));

    var lo = (18.5 * hm * hm).toFixed(1);
    var hi = (24 * hm * hm).toFixed(1);
    $('ideal-range').textContent = lo + ' 至 ' + hi + ' kg';

    var extra;
    if (bmi >= 24) extra = '距標準體重上限（' + hi + ' kg）約需減少 ' + (w - parseFloat(hi)).toFixed(1) + ' kg。';
    else if (bmi < 18.5) extra = '距標準體重下限（' + lo + ' kg）約需增加 ' + (parseFloat(lo) - w).toFixed(1) + ' kg。';
    else extra = '目前體重位於標準範圍內。';
    $('ideal-note').textContent = extra;

    var marker = $('bar-marker');
    marker.style.left = (Math.min(Math.max((bmi - 14) / 26, 0), 1) * 100) + '%';
    marker.setAttribute('aria-valuenow', bmi.toFixed(1));
    marker.setAttribute('aria-valuetext', 'BMI ' + bmi.toFixed(1) + '，體重 ' + w.toFixed(1) + ' 公斤');

    bmiBase = 'BMI ' + bmi.toFixed(1) + '（' + s.label + '）｜身高 ' + h + ' cm、體重 ' + w +
              ' kg｜標準體重範圍 ' + lo + ' 至 ' + hi + ' kg';
    COPY.bmi = bmiBase;
    bmiMore = '評估：' + plain(s.note) + '\n建議：' + extra;
    COPY_MORE.bmi = bmiMore;
    CARD.bmi = { value: bmi.toFixed(1), grade: ['under', 'normal', 'over', 'ob1', 'ob2', 'ob3'][BMI_STATUS.indexOf(s)], x: bmi, cuts: [18.5, 24, 27, 30, 35],
      inputs: [['身高', h + ' cm'], ['體重', w + ' kg'], ['標準體重範圍', lo + ' 至 ' + hi + ' kg']] };
    show('bmi', true);
    calcTarget();
  }

  // 色帶下方六段分級：目前落在哪一段就加粗
  function bmiBand(i){
    CD.querySelectorAll('#bar-bands span').forEach(function(sp){ sp.classList.toggle('on', sp.dataset.band === String(i)); });
  }

  function calcTarget(){
    var w = num('weight'), t = num('target-weight');
    var box = $('target-result'), detail = $('target-detail'), empty = $('target-empty');
    if (empty) empty.style.display = 'none';
    var hide = function(){
      box.style.display = 'none';
      detail.style.display = 'none';
      if (empty) empty.style.display = '';
      if (bmiBase) { COPY.bmi = bmiBase; COPY_MORE.bmi = bmiMore; }
    };

    if (!isNum(w) || !isNum(t)) { hide(); return; }
    if (t >= w) {
      fieldError('target-weight', '目標體重需小於目前體重');
      hide();
      return;
    }

    var pct = ((w - t) / w * 100).toFixed(1);
    var diff = (w - t).toFixed(1);
    var el = $('target-pct');
    el.textContent = '需減重 ' + pct + '%';
    el.style.background = '#FFF5E6';
    el.style.color = '#B45A00';
    box.style.display = 'block';
    detail.textContent = '目前 ' + w + ' kg → 目標 ' + t + ' kg，需減少 ' + diff + ' kg（占目前體重 ' + pct + '%）。' +
                         '以每週減重 0.5 kg 估算，約需 ' + Math.ceil(parseFloat(diff) / 0.5) + ' 週。';
    detail.style.display = 'block';
    if (bmiBase) {
      COPY.bmi = bmiBase + '｜目標 ' + t + ' kg（需減 ' + diff + ' kg，' + pct + '%）';
      COPY_MORE.bmi = bmiMore + '\n減重目標：' + detail.textContent;
    }
  }

  bind(['height','weight'], calcBMI);
  bind(['target-weight'], calcTarget);

  /* ------------------------------------------------------
     BMI 色條：拖曳黑點即時調整體重（身高固定）
     ------------------------------------------------------ */
  (function(){
    var track = $('bar-track');
    var marker = $('bar-marker');
    if (!track || !marker) return;

    var BMI_MIN = 14, BMI_MAX = 40;

    // 依身高把指定 BMI 換算成體重，並套回體重欄位
    function setWeightByBMI(bmi){
      var h = num('height');
      if (!isNum(h)) return;
      var el = $('weight');
      var hm = h / 100;
      var w = bmi * hm * hm;
      var lo = parseFloat(el.min), hi = parseFloat(el.max);
      w = Math.min(Math.max(w, lo), hi);
      el.value = w.toFixed(1);
      calcBMI();
    }

    function bmiFromX(clientX){
      var r = track.getBoundingClientRect();
      var p = Math.min(Math.max((clientX - r.left) / r.width, 0), 1);
      return BMI_MIN + p * (BMI_MAX - BMI_MIN);
    }

    function onMove(e){
      e.preventDefault();
      setWeightByBMI(bmiFromX(e.clientX));
    }

    function onUp(e){
      marker.classList.remove('dragging');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (marker.releasePointerCapture && e.pointerId !== undefined) {
        try { marker.releasePointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      }
    }

    function startDrag(e){
      if (e.button !== undefined && e.button !== 0) return;
      if (!isNum(num('height'))) return;
      e.preventDefault();
      marker.classList.add('dragging');
      marker.focus();
      if (marker.setPointerCapture && e.pointerId !== undefined) {
        try { marker.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      }
      setWeightByBMI(bmiFromX(e.clientX));
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }

    track.addEventListener('pointerdown', startDrag);

    // 鍵盤操作：方向鍵 ±0.5 kg，PageUp／PageDown ±2 kg
    marker.addEventListener('keydown', function(e){
      var step = 0;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') step = 0.5;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') step = -0.5;
      else if (e.key === 'PageUp') step = 2;
      else if (e.key === 'PageDown') step = -2;
      if (!step) return;
      e.preventDefault();
      var el = $('weight');
      var w = parseFloat(el.value);
      if (isNaN(w)) return;
      var lo = parseFloat(el.min), hi = parseFloat(el.max);
      el.value = Math.min(Math.max(w + step, lo), hi).toFixed(1);
      calcBMI();
    });
  })();

  /* ======================================================
     BMR / TDEE
     ====================================================== */
  function calcTDEE(){
    var sex = $('tdee-sex').value;
    var age = num('tdee-age'), ht = num('tdee-height'), wt = num('tdee-weight');
    var act = parseFloat($('tdee-activity').value);

    if (!sex || !isNum(age) || !isNum(ht) || !isNum(wt) || !act) { show('tdee', false); return; }

    var bmr = 10 * wt + 6.25 * ht - 5 * age + (sex === 'male' ? 5 : -161);
    var tdee = bmr * act;
    // 一般減重建議每日少吃 500 kcal，但不低於自行節食的最低熱量
    // （女性 1,200、男性 1,500 kcal），更低須在醫療監督下進行。
    // 個子小、活動量低的人照扣 500 會掉到這條線以下，所以縮小赤字
    var floor = sex === 'male' ? 1500 : 1200;
    var deficit = Math.round(Math.max(0, Math.min(500, tdee - floor)));
    var target = tdee - deficit;

    $('tdee-bmr').textContent = Math.round(bmr);
    $('tdee-val').textContent = Math.round(tdee);
    $('tdee-target').textContent = Math.round(target);
    $('tdee-target-unit').textContent = 'kcal／天（−' + deficit + '）';
    $('tdee-timeline-title').textContent = '減重時程預估（每日減少 ' + deficit + ' kcal）';
    var floorNote = '';
    var floorName = (sex === 'male' ? '男性 1,500' : '女性 1,200') + ' kcal';
    if (deficit === 0) {
      floorNote = '每日總消耗已低於自行節食的最低建議熱量（' + floorName + '），不建議再少吃。建議增加活動量，或到門診討論其他方式。';
    } else if (deficit < 500) {
      floorNote = '減重目標熱量已設在自行節食的最低建議值（' + floorName + '），不再往下扣。' +
        (deficit < 200 ? '光靠少吃效果有限，建議增加活動量，或到門診討論其他方式。' : '想再加快，建議從增加活動量著手。');
    }
    // 熱量組成條：以 TDEE 為全長
    var pB = bmr / tdee * 100, pT = target / tdee * 100, pF = Math.min(100, floor / tdee * 100);
    $('tdee-energy').innerHTML =
      '<div class="energy-bar"><i class="e-bmr" style="width:' + pB.toFixed(2) + '%"></i><i class="e-act" style="flex:1"></i>' +
        (deficit > 0 ? '<span class="energy-mark" style="left:' + pT.toFixed(2) + '%"></span>' : '') +
        '<span class="energy-mark floor" style="left:' + pF.toFixed(2) + '%"></span></div>' +
      '<div class="energy-legend">' +
        '<span><i style="background:#8FAE9A"></i>基礎代謝 <b>' + fmtInt(Math.round(bmr)) + '</b></span>' +
        '<span><i style="background:#C9D8CD"></i>活動消耗 <b>+' + fmtInt(Math.round(tdee - bmr)) + '</b></span>' +
        (deficit > 0 ? '<span><i style="background:var(--gold)"></i>減重目標 <b>' + fmtInt(Math.round(target)) + '</b>（少吃 ' + deficit + '）</span>' : '') +
        '<span><i style="border:1.5px dashed #B9B2A4;background:none"></i>自行節食下限 <b>' + fmtInt(floor) + '</b></span>' +
      '</div>';
    $('tdee-floor').textContent = floorNote;
    $('tdee-floor').hidden = !floorNote;

    var labels = ['1 個月', '2 個月', '3 個月', '6 個月'];
    var weeks = [4, 8, 12, 24];
    var loss = weeks.map(function(w){ return (w * 7 * deficit / 7700).toFixed(1); });
    var html = '';
    for (var i = 0; i < weeks.length; i++) {
      html += '<div class="mini"><div class="mini-label">' + labels[i] + '</div>' +
              '<div class="mini-val">−' + loss[i] + '</div><div class="mini-unit">kg</div></div>';
    }
    $('tdee-timeline').innerHTML = html;

    var waterLo = Math.round(wt * 30 / 50) * 50, waterHi = Math.round(wt * 35 / 50) * 50;
    // 給病人的飲水量以減重衛教圖卡為準；每公斤算法只給醫療人員參考
    $('tdee-water').textContent = '每日飲水 1,500 至 2,000 mL';
    var waterRef = '醫療人員參考：以 30 至 35 mL/kg 估算，飲水約 ' + fmtInt(waterLo) + ' 至 ' + fmtInt(waterHi) + ' mL／天';

    // 營養素與減重報告同一算法（weight/app.js 的 computeCalorie）：脂肪占 25%、蛋白質 1.2 至 1.5 g/kg、其餘為碳水；
    // BMI 40 以上改用調整體重（理想體重＋0.25×超出量）
    var hM = ht / 100, ibw = 22 * hM * hM, adj = wt / (hM * hM) >= 40;
    var refW = adj ? ibw + 0.25 * (wt - ibw) : wt;
    var fatK = target * 0.25, pLo = refW * 1.2, pHi = refW * 1.5;
    var cLo = Math.max(0, (target - fatK - pHi * 4) / 4), cHi = Math.max(0, (target - fatK - pLo * 4) / 4);
    var protein = Math.round(pLo) + ' 至 ' + Math.round(pHi);
    var carbs = Math.round(cLo) + ' 至 ' + Math.round(cHi);
    var fat = Math.round(fatK / 9);
    $('tdee-macro-note').textContent = (adj ? 'BMI ≥ 40，蛋白質以調整體重 ' + refW.toFixed(1) + ' kg 計算。' : '') +
      (cLo < 100 ? '蛋白質吃到上限時，碳水化合物不到 100 g，請於門診確認是否可行。' : '') + waterRef + '。';
    $('tdee-macros').innerHTML =
      '<div class="mini"><div class="mini-label">蛋白質</div><div class="mini-val" style="color:var(--blue)">' + protein + '</div><div class="mini-unit">g／天</div></div>' +
      '<div class="mini"><div class="mini-label">碳水化合物</div><div class="mini-val" style="color:var(--green)">' + carbs + '</div><div class="mini-unit">g／天</div></div>' +
      '<div class="mini"><div class="mini-label">脂肪</div><div class="mini-val" style="color:var(--gold)">' + fat + '</div><div class="mini-unit">g／天</div></div>' +
      '<div class="mini"><div class="mini-label">飲水</div><div class="mini-val water">' + '1.5 至 2.0</div><div class="mini-unit">L／天</div></div>';

    var actSel = $('tdee-activity');
    var actName = actSel.options[actSel.selectedIndex].text.replace(/（.*$/, '');
    var bmi = wt / Math.pow(ht / 100, 2);
    COPY.tdee = (sex === 'male' ? '男' : '女') + ' ' + age + ' 歲，' + ht + ' cm／' + wt + ' kg（BMI ' + bmi.toFixed(1) + '），' +
                actName + ' × ' + act + '｜' +
                'BMR ' + Math.round(bmr) + ' kcal／天｜TDEE ' + Math.round(tdee) +
                ' kcal／天｜減重目標 ' + Math.round(target) + ' kcal／天（−' + deficit + '）｜' +
                '蛋白質 ' + protein + ' g、碳水 ' + carbs + ' g、脂肪 ' + fat + ' g';
    COPY_MORE.tdee =
      '減重時程預估（每日減少 ' + deficit + ' kcal）：' + labels.map(function(l, i){ return l + ' −' + loss[i] + ' kg'; }).join('、') +
      '\n建議：每日攝取 ' + fmtInt(Math.round(target)) + ' kcal（脂肪占 25%、蛋白質每公斤體重 1.2 至 1.5 g、其餘為碳水）；' + $('tdee-water').textContent + '。' +
      (floorNote ? '\n注意：' + floorNote : '');
    CARD.tdee = { value: fmtInt(Math.round(tdee)), pill: actName, say: '您一天大約消耗 ' + fmtInt(Math.round(tdee)) + ' 大卡。',
      parts: [['基礎代謝', bmr, fmtInt(Math.round(bmr))], ['活動消耗', tdee - bmr, '+' + fmtInt(Math.round(tdee - bmr))]],
      inputs: [['性別', sex === 'male' ? '男' : '女'], ['年齡', age + ' 歲'], ['身高', ht + ' cm'], ['體重', wt + ' kg']] };
    show('tdee', true);
  }

  bind(['tdee-sex','tdee-age','tdee-height','tdee-weight','tdee-activity'], calcTDEE);

  // 衛教重點的標題可收合（預設收合）
  CD.querySelectorAll('.edu-head').forEach(function(h){
    h.addEventListener('click', function(){
      h.parentElement.classList.toggle('open');
    });
  });

  function fmtInt(n){ return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  // 判讀色帶：依切點畫出分段色帶與刻度，val 為 null 時只畫色帶不放標記
  function drawScale(id, cuts, labels, val, color){
    var el = $(id);
    if (!el) return;
    var lo = parseFloat(el.dataset.min), hi = parseFloat(el.dataset.max), tones = el.dataset.tones.split(',');
    var pos = function(x){ return Math.max(0, Math.min(100, (x - lo) / (hi - lo) * 100)); };
    var edges = [lo].concat(cuts, [hi]), bar = '', ticks = '';
    for (var i = 0; i < tones.length; i++) bar += '<i class="s-' + tones[i] + '" style="flex:' + (edges[i + 1] - edges[i]).toFixed(3) + '"></i>';
    cuts.forEach(function(c, i){ ticks += '<span style="left:' + pos(c).toFixed(2) + '%">' + labels[i] + '</span>'; });
    el.innerHTML = '<div class="scale-bar">' + bar + '</div>' +
      (val == null ? '' : '<div class="scale-mark" style="left:' + pos(val).toFixed(2) + '%;color:' + color + '"></div>') +
      '<div class="scale-ticks"><span class="scale-end">' + el.dataset.lo + '</span>' + ticks + '<span class="scale-end r">' + el.dataset.hi + '</span></div>';
  }
  function fibScale(v, c, senior){ drawScale('fib-scale', [senior ? 2.0 : 1.30, 2.67], [senior ? '2.0' : '1.30', '2.67'], v, c); }
  function rfScale(v, c){ drawScale('rf-scale', [2, 5], ['2', '5'], v, c); }
  function cpScale(v, c){ drawScale('cp-scale', [6.5, 9.5], ['A｜B', 'B｜C'], v, c); }
  fibScale(null); rfScale(null); cpScale(null);

  /* ======================================================
     FIB-4
     ====================================================== */
  function calcFIB4(){
    var age = num('fib-age'), ast = num('fib-ast'), alt = num('fib-alt'), plt = num('fib-plt');
    if (!isNum(age) || !isNum(ast) || !isNum(alt) || !isNum(plt)) { show('fib4', false); markRow('fib4-table', null); fibScale(null); return; }

    var fib4 = (age * ast) / (plt * Math.sqrt(alt));
    var senior = age >= 65;
    var loCut = senior ? 2.0 : 1.30;
    var hiCut = 2.67;
    var cutNote = senior ? '（年齡 ≥ 65 歲，下限改用 2.0，上限維持 2.67）' : '';

    var status, color, bg, band, interp;
    if (fib4 < loCut) {
      status = '低度纖維化風險'; color = '#2E7D4F'; bg = '#E9F5EE'; band = 'low';
      interp = 'FIB-4 < ' + loCut.toFixed(2) + cutNote + '：可合理排除進階肝纖維化（F0–F1），陰性預測值約 90%。\n建議依病因常規追蹤，並定期複查肝功能與血小板。';
    } else if (fib4 <= hiCut) {
      status = '不確定區間'; color = '#B45A00'; bg = '#FFF5E6'; band = 'mid';
      interp = 'FIB-4 介於 ' + loCut.toFixed(2) + ' 至 ' + hiCut.toFixed(2) + cutNote + '：落於不確定區間，無法排除也無法確認進階纖維化。\n建議搭配肝臟彈性超音波（FibroScan）或其他非侵入性指標進一步評估。';
    } else {
      status = '高度纖維化風險'; color = '#C0392B'; bg = '#FBEBE9'; band = 'high';
      interp = 'FIB-4 > ' + hiCut.toFixed(2) + cutNote + '：高度懷疑進階肝纖維化（F3–F4），陽性預測值約 65%。\n建議安排肝臟彈性超音波，必要時考慮肝臟切片，並評估後續治療與肝癌篩檢策略。';
    }
    if (age < 35) {
      interp += '\n※ 年齡 < 35 歲時 FIB-4 的診斷準確度較低，判讀請保守。';
    }

    paint('fib4', color, bg);
    $('fib-score').textContent = fib4.toFixed(2);
    $('fib-score').style.color = color;
    $('fib-status').textContent = status;
    $('fib-status').style.color = color;
    $('fib-interp').textContent = interp;
    fibScale(fib4, color, senior);
    // ≥65 歲下限改 2.0：只有 1.30 至 2.0 之間與對照表分級不同，那一段不標示
    markRow('fib4-table', senior && fib4 >= 1.30 && fib4 < loCut ? null : band);

    COPY.fib4 = 'FIB-4 = ' + fib4.toFixed(2) + '（' + status + '）｜年齡 ' + age +
                '、AST ' + ast + '、ALT ' + alt + '、PLT ' + plt + ' ×10⁹/L' +
                (senior ? '｜採 ≥65 歲調整下限 2.0' : '');
    COPY_MORE.fib4 = '判讀：' + interp.replace(/\n建議/, '\n建議：').replace(/：：/, '：');
    CARD.fib4 = { value: fib4.toFixed(2), grade: band, x: fib4, cuts: [loCut, hiCut],
      inputs: [['年齡', age + ' 歲'], ['血小板', +(plt / 10).toFixed(1) + ' 萬/μL'], ['AST', ast + ' U/L'], ['ALT', alt + ' U/L']] };
    show('fib4', true);
  }

  bind(['fib-age','fib-ast','fib-alt','fib-plt'], calcFIB4);

  /* ======================================================
     R Factor
     ====================================================== */
  function calcRF(){
    var alt = num('rf-alt'), altULN = num('rf-alt-uln'), alp = num('rf-alp'), alpULN = num('rf-alp-uln');
    if (!isNum(alt) || !isNum(altULN) || !isNum(alp) || !isNum(alpULN)) { show('rfactor', false); markRow('rfactor-table', null); rfScale(null); return; }

    var r = (alt / altULN) / (alp / alpULN);
    var label, color, bg, band, interp, detail;

    if (r >= 5) {
      label = '肝細胞型損傷 Hepatocellular'; color = '#C0392B'; bg = '#FBEBE9'; band = 'hep';
      interp = 'R ≥ 5：以 ALT 顯著升高為主，提示肝細胞直接損傷。';
      detail = '處置建議：停用可疑藥物並密切追蹤肝功能。鑑別診斷可安排病毒性肝炎血清學（HAV／HBV／HCV）、自體免疫抗體（ANA、ASMA、IgG），並評估酒精與草藥使用史。若合併黃疸（Hy’s law），需警覺急性肝衰竭風險。';
    } else if (r <= 2) {
      label = '膽汁鬱積型損傷 Cholestatic'; color = '#2979A0'; bg = '#E6F1F8'; band = 'chol';
      interp = 'R ≤ 2：以 ALP 顯著升高為主，提示膽道排泄或膽汁分泌受損。';
      detail = '處置建議：先以腹部超音波排除膽道阻塞，並檢驗 GGT（確認 ALP 來自肝膽）、直接與間接膽紅素；必要時安排 MRCP。亦須考慮原發性膽汁性膽管炎（AMA）等膽汁鬱積性肝病。';
    } else {
      label = '混合型損傷 Mixed'; color = '#B45A00'; bg = '#FFF5E6'; band = 'mix';
      interp = 'R 介於 2 至 5：肝細胞損傷與膽汁鬱積並存。';
      detail = '處置建議：完整回顧用藥史（含中草藥、保健食品與近三個月新增藥物），同時進行病毒性與自體免疫性肝炎鑑別，並以腹部超音波評估膽道。停藥後追蹤肝功能變化有助於因果判定。';
    }

    paint('rfactor', color, bg);
    $('rf-score').textContent = r.toFixed(2);
    $('rf-score').style.color = color;
    var badge = $('rf-badge');
    badge.textContent = label;
    badge.style.background = bg;
    badge.style.color = color;
    badge.style.border = '1.5px solid ' + color;
    $('rf-interp').textContent = interp;
    $('rf-detail').textContent = detail;
    rfScale(r, color);
    markRow('rfactor-table', band);

    COPY.rfactor = 'R factor = ' + r.toFixed(2) + '（' + label + '）｜ALT ' + alt + '／ULN ' + altULN +
                   '、ALP ' + alp + '／ULN ' + alpULN;
    COPY_MORE.rfactor = '判讀：' + interp + '\n' + detail;
    CARD.rfactor = { value: r.toFixed(2), grade: band, x: r, cuts: [2, 5],
      inputs: [['ALT', alt + ' U/L'], ['ALT 正常上限', altULN + ' U/L'], ['ALP', alp + ' U/L'], ['ALP 正常上限', alpULN + ' U/L']] };
    show('rfactor', true);
  }

  bind(['rf-alt','rf-alt-uln','rf-alp','rf-alp-uln'], calcRF);

  /* ======================================================
     Child-Pugh
     ====================================================== */
  var CP_FIELDS = [
    { id:'cp-ascites', label:'腹水' },
    { id:'cp-enceph',  label:'肝性腦病變' },
    { id:'cp-bili',    label:'總膽紅素' },
    { id:'cp-alb',     label:'白蛋白' },
    { id:'cp-pt',      label:'PT／INR' }
  ];

  function calcCP(){
    var vals = CP_FIELDS.map(function(f){ return $(f.id).value; });
    var filled = vals.filter(function(v){ return v !== ''; }).length;

    if (filled < CP_FIELDS.length) {
      show('childpugh', false);
      markRow('childpugh-table', null);
      cpScale(null);
      return;
    }

    var total = vals.reduce(function(a, v){ return a + parseInt(v, 10); }, 0);
    var grade, color, bg, band, interp;
    if (total <= 6) {
      grade = 'A 級'; color = '#2E7D4F'; bg = '#E9F5EE'; band = 'A';
      interp = '代償良好，肝功能尚可維持。一年存活率約 100%，二年約 85%。建議定期追蹤肝功能與腹部超音波（肝癌篩檢）。';
    } else if (total <= 9) {
      grade = 'B 級'; color = '#B45A00'; bg = '#FFF5E6'; band = 'B';
      interp = '肝功能中度受損。一年存活率約 81%，二年約 57%。建議加強併發症監測，並評估肝臟移植的轉介時機。';
    } else {
      grade = 'C 級'; color = '#C0392B'; bg = '#FBEBE9'; band = 'C';
      interp = '失代償期肝硬化，肝功能嚴重受損。一年存活率約 45%，二年約 35%。建議積極評估肝臟移植並處理併發症。';
    }

    paint('childpugh', color, bg);
    $('cp-score').textContent = total + ' 分';
    $('cp-score').style.color = color;
    $('cp-grade').textContent = 'Child-Pugh ' + grade;
    $('cp-grade').style.color = color;
    $('cp-interp').textContent = interp;
    cpScale(total, color);

    // 由截圖帶入的分數附上原始數值（例如「總膽紅素 2.4 mg/dL」），手動改過就只寫分數
    var parts = CP_FIELDS.map(function(f, i){ var raw = $(f.id).dataset.raw; return (raw ? raw.replace(/^INR/, 'PT／INR') : f.label) + ' ' + vals[i] + ' 分'; });
    $('cp-detail').textContent = '各項得分：' + parts.join('　');
    markRow('childpugh-table', band);

    COPY.childpugh = 'Child-Pugh ' + grade + '（' + total + ' 分）｜' + parts.join('、');
    COPY_MORE.childpugh = '判讀：' + interp;
    CARD.childpugh = { value: String(total), grade: band, x: total, cuts: [6.5, 9.5],
      inputs: CP_FIELDS.map(function(f, i){ return [f.label, vals[i] + ' 分']; }) };
    show('childpugh', true);
  }

  bind(CP_FIELDS.map(function(f){ return f.id; }), calcCP);

  /* ======================================================
     MELD-Na（UNOS／OPTN 2016 規則）
     數值小於 1 以 1 計；肌酸酐上限 4，一週透析 2 次以上直接以 4 計；
     MELD 先四捨五入到整數，大於 11 才做鈉校正；鈉限制在 125 至 137；結果限制在 6 至 40。
     ====================================================== */
  function meldScore(cr, bili, inr, na, dialysis){
    var c = dialysis ? 4 : Math.min(4, Math.max(1, cr));
    var b = Math.max(1, bili), i = Math.max(1, inr);
    var meld = Math.round(10 * (0.957 * Math.log(c) + 0.378 * Math.log(b) + 1.120 * Math.log(i) + 0.643));
    var n = Math.min(137, Math.max(125, na));
    var meldNa = meld > 11 ? Math.round(meld + 1.32 * (137 - n) - 0.033 * meld * (137 - n)) : meld;
    return { meld: Math.min(40, Math.max(6, meld)), meldNa: Math.min(40, Math.max(6, meldNa)) };
  }

  function meldScale(v, c){ drawScale('meld-scale', [10, 20, 30], ['10', '20', '30'], v, c); }

  function calcMELD(){
    var cr = num('meld-cr'), bili = num('meld-bili'), inr = num('meld-inr'), na = num('meld-na');
    var dia = $('meld-dialysis').checked;
    if (!isNum(cr) && !dia || !isNum(bili) || !isNum(inr) || !isNum(na)) { show('meld', false); markRow('meld-table', null); meldScale(null); return; }
    var s = meldScore(isNum(cr) ? cr : 4, bili, inr, na, dia);
    var v = s.meldNa, label, color, bg, band, interp;
    if (v <= 9) { band = 'm9'; label = '短期風險低'; color = '#2E7D4F'; bg = '#E9F5EE'; interp = '90 天死亡率約 1.9%。持續治療肝病本身，定期追蹤肝功能與肝癌篩檢。'; }
    else if (v <= 19) { band = 'm19'; label = '中度風險'; color = v >= 15 ? '#B45A00' : '#2E7D4F'; bg = v >= 15 ? '#FFF5E6' : '#E9F5EE';
      interp = '90 天死亡率約 6%。' + (v >= 15 ? '已達 15 分，建議轉介肝臟移植評估。' : '加強追蹤；達 15 分時建議轉介移植評估。'); }
    else if (v <= 29) { band = 'm29'; label = '高風險'; color = '#B45A00'; bg = '#FFF5E6'; interp = '90 天死亡率約 20%。建議轉介醫學中心肝臟移植團隊。'; }
    else if (v <= 39) { band = 'm39'; label = '極高風險'; color = '#C0392B'; bg = '#FBEBE9'; interp = '90 天死亡率約 50%。需要醫學中心積極處理並評估移植。'; }
    else { band = 'm40'; label = '極高風險'; color = '#C0392B'; bg = '#FBEBE9'; interp = '90 天死亡率約 70%。需要醫學中心積極處理並評估移植。'; }

    paint('meld', color, bg);
    $('meld-score').textContent = v;
    $('meld-score').style.color = color;
    var badge = $('meld-badge');
    badge.textContent = label;
    badge.style.background = bg; badge.style.color = color; badge.style.border = '1.5px solid ' + color;
    $('meld-interp').textContent = interp;
    var detail = 'MELD ' + s.meld + (s.meld > 11 ? '，鈉校正後 ' + v : '（11 以下不做鈉校正）') +
      '｜肌酸酐 ' + (dia ? '以 4 計（透析）' : cr) + '、膽紅素 ' + bili + '、INR ' + inr + '、鈉 ' + na;
    $('meld-detail').textContent = detail;
    meldScale(v, color);
    markRow('meld-table', band);
    COPY.meld = 'MELD-Na ' + v + '（' + label + '）｜' + detail.replace(/^MELD [^｜]*｜/, 'MELD ' + s.meld + '｜');
    COPY_MORE.meld = '判讀：' + interp;
    CARD.meld = { value: String(v), grade: { m9: 'low', m19: 'mid', m29: 'high', m39: 'vhigh', m40: 'vhigh' }[band], x: v, cuts: [9.5, 19.5, 29.5],
      inputs: [['肌酸酐', dia ? '透析' : cr + ' mg/dL'], ['膽紅素', bili + ' mg/dL'], ['INR', String(inr)], ['鈉', na + ' mEq/L']] };
    show('meld', true);
  }
  bind(['meld-cr', 'meld-bili', 'meld-inr', 'meld-na'], calcMELD);
  $('meld-dialysis').addEventListener('change', calcMELD);
  RESETTERS.meld = function(){
    ['meld-cr', 'meld-bili', 'meld-inr', 'meld-na'].forEach(function(id){ fieldError(id, ''); $(id).value = ''; });
    $('meld-dialysis').checked = false;
    calcMELD();
    $('meld-cr').focus();
  };

  /* ======================================================
     Glasgow-Blatchford（Blatchford 2000）
     原始 BUN 切點是尿素 mmol/L 6.5、8、10、25，換算成 BUN mg/dL（× 2.8）為 18.2、22.4、28、70
     ====================================================== */
  function gbsScore(I){
    var p = {};
    p.bun = I.bun >= 70 ? 6 : I.bun >= 28 ? 4 : I.bun >= 22.4 ? 3 : I.bun >= 18.2 ? 2 : 0;
    p.hb = I.male ? (I.hb < 10 ? 6 : I.hb < 12 ? 3 : I.hb < 13 ? 1 : 0) : (I.hb < 10 ? 6 : I.hb < 12 ? 1 : 0);
    p.sbp = I.sbp < 90 ? 3 : I.sbp < 100 ? 2 : I.sbp < 110 ? 1 : 0;
    p.hr = I.hr >= 100 ? 1 : 0;
    p.melena = I.melena ? 1 : 0; p.syncope = I.syncope ? 2 : 0; p.liver = I.liver ? 2 : 0; p.cardiac = I.cardiac ? 2 : 0;
    var total = 0; for (var k in p) total += p[k];
    return { total: total, parts: p };
  }

  function gbsScale(v, c){ drawScale('gbs-scale', [1.5, 7.5], ['1｜2', '7｜8'], v, c); }

  var GBS_FLAGS = ['gbs-melena', 'gbs-syncope', 'gbs-liver', 'gbs-cardiac'];
  function calcGBS(){
    var sex = $('gbs-sex').value, bun = num('gbs-bun'), hb = num('gbs-hb'), sbp = num('gbs-sbp'), hr = num('gbs-hr');
    if (!sex || !isNum(bun) || !isNum(hb) || !isNum(sbp) || !isNum(hr)) { show('gbs', false); gbsScale(null); return; }
    var s = gbsScore({ male: sex === 'M', bun: bun, hb: hb, sbp: sbp, hr: hr,
      melena: $('gbs-melena').checked, syncope: $('gbs-syncope').checked, liver: $('gbs-liver').checked, cardiac: $('gbs-cardiac').checked });
    var v = s.total, label, color, bg, interp;
    if (v <= 1) { label = '極低風險'; color = '#2E7D4F'; bg = '#E9F5EE'; interp = '0 至 1 分：需要介入治療的機會很低，ESGE 2021 指引認為可在門診處理，安排門診胃鏡即可。'; }
    else if (v <= 7) { label = '需要住院評估'; color = '#B45A00'; bg = '#FFF5E6'; interp = '2 分以上：建議住院，24 小時內安排胃鏡；先建立靜脈管路、監測生命徵象與血色素。'; }
    else { label = '高風險'; color = '#C0392B'; bg = '#FBEBE9'; interp = '8 分以上：需要輸血或內視鏡止血的機會高，建議盡快轉送可做緊急內視鏡的醫院。'; }

    paint('gbs', color, bg);
    $('gbs-score').textContent = v + ' 分';
    $('gbs-score').style.color = color;
    var badge = $('gbs-badge');
    badge.textContent = label;
    badge.style.background = bg; badge.style.color = color; badge.style.border = '1.5px solid ' + color;
    $('gbs-interp').textContent = interp;
    var P = s.parts, NAMES = { bun: 'BUN', hb: '血色素', sbp: '收縮壓', hr: '心跳', melena: '黑便', syncope: '暈厥', liver: '肝臟疾病', cardiac: '心臟衰竭' };
    var parts = Object.keys(P).filter(function(k){ return P[k]; }).map(function(k){ return NAMES[k] + ' ' + P[k]; });
    $('gbs-detail').textContent = '計分：' + (parts.length ? parts.join('　') : '各項都是 0 分');
    gbsScale(v, color);
    COPY.gbs = 'Glasgow-Blatchford ' + v + ' 分（' + label + '）｜' + (sex === 'M' ? '男' : '女') + '、BUN ' + bun + '、Hb ' + hb + '、SBP ' + sbp + '、HR ' + hr +
      (parts.length ? '｜計分：' + parts.join('、') : '');
    COPY_MORE.gbs = '判讀：' + interp;
    show('gbs', true);
  }
  bind(['gbs-sex', 'gbs-bun', 'gbs-hb', 'gbs-sbp', 'gbs-hr'], calcGBS);
  GBS_FLAGS.forEach(function(id){ $(id).addEventListener('change', calcGBS); });
  RESETTERS.gbs = function(){
    ['gbs-bun', 'gbs-hb', 'gbs-sbp', 'gbs-hr'].forEach(function(id){ fieldError(id, ''); $(id).value = ''; });
    $('gbs-sex').selectedIndex = 0;
    GBS_FLAGS.forEach(function(id){ $(id).checked = false; });
    calcGBS();
    $('gbs-sex').focus();
  };

  /* ======================================================
     十年心血管風險：PREVENT 與 TwCCCC，算法在 ../lab/lab.js（ckPrevent、ckTwcccc），和健檢報告共用
     ====================================================== */
  var CV_NUMS = ['cv-age', 'cv-height', 'cv-weight', 'cv-sbp', 'cv-tc', 'cv-hdl', 'cv-ldl', 'cv-egfr', 'cv-a1c'];
  var CV_FLAGS = ['cv-dm', 'cv-bptx', 'cv-statin', 'cv-cvd'];
  var CV_CUT = 7.5;   // 2025 ACC/AHA 高血壓指引：PREVENT 10 年總心血管 ≥ 7.5% 為第 1 期高血壓開藥門檻（YT 2026-12-10 定案）
  function cvPct(v){ return (Math.round(v * 1000) / 10).toFixed(1); }
  function cvScale(v, c){ drawScale('cv-scale', [CV_CUT], [CV_CUT + '%'], v, c); }
  var CV_MISS = null;   // PREVENT 還缺的項目，檢驗總覽用來寫「補○○即可判定」
  function calcCV(){
    var v = {}, bad = false;
    CV_NUMS.forEach(function(id){ var x = num(id); if (x !== x) bad = true; v[id] = isNum(x) ? x : null; });
    var sex = $('cv-sex').value, smoke = $('cv-smoke').value, msg = $('cv-msg');
    var h = v['cv-height'], w = v['cv-weight'];
    var I = { sexOk: !!sex, male: sex === 'M', age: v['cv-age'], tc: v['cv-tc'], hdl: v['cv-hdl'], ldl: v['cv-ldl'], sbp: v['cv-sbp'],
      egfr: v['cv-egfr'], a1c: v['cv-a1c'], bmi: h && w ? w / Math.pow(h / 100, 2) : null,
      smoke: smoke === 'Y', smokeSet: !!smoke, dm: $('cv-dm').checked, bptx: $('cv-bptx').checked, statin: $('cv-statin').checked, cvd: $('cv-cvd').checked };
    var pv = bad ? {} : ckPrevent(I);
    CV_MISS = bad ? null : (pv.miss || null);
    var none = function(text){ msg.textContent = text; msg.hidden = !text; show('cvrisk', false); cvScale(null); };
    if (bad) return none('');
    if (pv.na) return none(pv.na + '。');
    if (pv.miss) {
      var started = sex || smoke || CV_NUMS.some(function(id){ return v[id] != null; });
      return none(started ? 'PREVENT 還缺：' + pv.miss.join('、') : '');
    }
    if (pv.range) return none('超出 PREVENT 適用範圍：' + pv.range.join('；'));
    msg.hidden = true; msg.textContent = '';

    var tw = ckTwcccc(I);
    var cvd = +cvPct(pv.cvd10), high = cvd >= CV_CUT;
    var color = high ? '#B45A00' : '#2E7D4F', bg = high ? '#FFF5E6' : '#E9F5EE', label = high ? '7.5% 以上' : '低於 7.5%';
    paint('cvrisk', color, bg);
    $('cv-score').textContent = cvPct(pv.cvd10) + '%';
    $('cv-score').style.color = color;
    var badge = $('cv-badge');
    badge.textContent = label;
    badge.style.background = bg; badge.style.color = color; badge.style.border = '1.5px solid ' + color;
    $('cv-interp').textContent = '10 年 ASCVD（心肌梗塞與中風）' + cvPct(pv.ascvd10) + '%' +
      (pv.hf10 != null ? '；心衰竭 ' + cvPct(pv.hf10) + '%' : '') + '。' +
      (pv.cvd30 != null ? '\n30 年總心血管 ' + cvPct(pv.cvd30) + '%、ASCVD ' + cvPct(pv.ascvd30) + '%。' : '');
    $('cv-detail').textContent = '模型：PREVENT ' + pv.model + '版' + (pv.model === '基本' ? '（填 HbA1c 改用加強版）' : '') + (pv.hfNa ? '；心衰竭未計算：' + pv.hfNa : '');
    var twText, twShort;
    if (tw.na) { twText = 'TwCCCC：' + tw.na.replace('TwCCCC ', '') + '。'; twShort = /35/.test(tw.na) ? 'TwCCCC 不適用（35 歲以上）' : 'TwCCCC 不適用'; }
    else if (tw.miss) { twText = 'TwCCCC 還缺：' + tw.miss.join('、'); twShort = 'TwCCCC 缺 ' + tw.miss.join('、'); }
    else { twShort = 'TwCCCC 10 年冠心病 ' + cvPct(tw.risk) + '%（' + tw.pts + ' 分）'; twText = twShort + '。'; }
    $('cv-tw').textContent = twText;
    cvScale(cvd, color);

    var inputs = [(sex === 'M' ? '男' : '女') + ' ' + I.age, 'TC ' + I.tc, 'HDL ' + I.hdl];
    if (I.ldl != null) inputs.push('LDL ' + I.ldl);
    inputs.push('SBP ' + I.sbp + (I.bptx ? '（服降壓藥）' : ''));
    if (I.dm) inputs.push('DM');
    if (I.statin) inputs.push('服降血脂藥');
    inputs.push(I.smoke ? '吸菸' : '不吸菸', 'eGFR ' + I.egfr);
    if (I.a1c != null) inputs.push('HbA1c ' + I.a1c);
    if (I.bmi != null) inputs.push('BMI ' + I.bmi.toFixed(1));
    COPY.cvrisk = 'PREVENT 10 年總心血管 ' + cvPct(pv.cvd10) + '%、ASCVD ' + cvPct(pv.ascvd10) + '%；' + twShort + '｜' + inputs.join('、');
    COPY_MORE.cvrisk = '';
    CARD.cvrisk = { value: cvPct(pv.cvd10), grade: high ? 'high' : 'low', x: cvd, cuts: [CV_CUT],
      second: '10 年 ASCVD（心肌梗塞與中風）' + cvPct(pv.ascvd10) + '%\n' + twShort,
      inputs: [['性別年齡', (sex === 'M' ? '男' : '女') + ' ' + I.age + ' 歲'], ['收縮壓', I.sbp + ''], ['總膽固醇', I.tc + ''], ['HDL', I.hdl + ''], ['eGFR', I.egfr + '']] };
    show('cvrisk', true);
  }
  bind(['cv-sex', 'cv-smoke'].concat(CV_NUMS), calcCV);
  CV_FLAGS.forEach(function(id){ $(id).addEventListener('change', calcCV); });
  RESETTERS.cvrisk = function(){
    CV_NUMS.forEach(function(id){ fieldError(id, ''); $(id).value = ''; });
    $('cv-sex').selectedIndex = 0; $('cv-smoke').selectedIndex = 0;
    CV_FLAGS.forEach(function(id){ $(id).checked = false; });
    calcCV();
    $('cv-sex').focus();
  };

  /* ======================================================
     代謝症候群（檢驗版）與 MASLD（2026-12-20）
     代謝症候群：國健署代謝症候群防治計畫（115-11-02 修正）五項，三項以上符合。
       第一項是「腰圍或 BMI ≧ 27」合計一項，照計畫書原文（2027-01-02 定案，取代 2026-12-29 的只看腰圍）。
       減重報告（weight/app.js）的第一項仍只看腰圍。
       服藥算該項異常是本院判讀方式（YT 2026-12-20 定案），國健署原文沒有寫用藥條件。
     MASLD：Rinella 2023 多學會共識，脂肪肝加任一項心血管代謝條件；BMI 亞洲切點 23、腰圍亞洲切點 90／80。
       HDL 依共識用「≤」（男 ≦ 40、女 ≦ 50，或服降血脂藥），代謝症候群依國健署用「<」，兩者不同。
     ====================================================== */
  var MS_NUMS = ['ms-waist', 'ms-sbp', 'ms-dbp', 'ms-glu', 'ms-tg', 'ms-hdl', 'ms-a1c', 'ms-height', 'ms-weight'];
  var MS_FLAGS = ['ms-bptx', 'ms-dmtx', 'ms-lipidtx', 'ms-fatty'];
  var MS_STATE = null;   // 給檢驗總覽與測試：{ mets: 'yes'|'no'|'miss', bad, miss, masld: 'yes'|'no'|'miss'|'off', conds, mmiss }
  // 每一項回傳 true（異常）、false（正常）或 null（資料不足）
  function msJudge(I){
    var male = I.sex === 'M', sexOk = !!I.sex;
    var waistBad = I.waist != null && sexOk ? I.waist >= (male ? 90 : 80) : null;
    var bmiBad = I.bmi != null && I.bmi >= 27;
    var M = [
      { k: 'waist', name: '腰圍或 BMI', rule: '腰圍男 ≧ 90、女 ≧ 80 cm，或 BMI ≧ 27',
        tag: waistBad ? '腰圍' : (bmiBad ? 'BMI ' + I.bmi.toFixed(1) : '腰圍'),   // 結果文字寫是哪一個超標
        bad: bmiBad ? true : waistBad,
        need: I.waist == null ? '腰圍' : (!sexOk ? '性別' : ''),
        val: [I.waist != null ? I.waist + ' cm' : '', I.bmi != null ? 'BMI ' + I.bmi.toFixed(1) : ''].filter(Boolean).join('；') },
      { k: 'glu', name: '空腹血糖', rule: '≧ 100 mg/dL，或糖尿病、服降血糖藥',
        bad: I.dmtx ? true : (I.glu != null ? I.glu >= 100 : null), need: '空腹血糖',
        val: (I.glu != null ? I.glu + ' mg/dL' : '') + (I.dmtx ? (I.glu != null ? '；' : '') + '糖尿病或服降血糖藥' : '') },
      { k: 'bp', name: '血壓', rule: '收縮壓 ≧ 130 或舒張壓 ≧ 85 mmHg，或服降血壓藥',
        bad: I.bptx || (I.sbp != null && I.sbp >= 130) || (I.dbp != null && I.dbp >= 85) ? true : (I.sbp != null && I.dbp != null ? false : null),
        need: I.sbp == null && I.dbp == null ? '血壓' : (I.sbp == null ? '收縮壓' : '舒張壓'),
        val: (I.sbp != null || I.dbp != null ? (I.sbp != null ? I.sbp : '—') + '/' + (I.dbp != null ? I.dbp : '—') + ' mmHg' : '') + (I.bptx ? (I.sbp != null || I.dbp != null ? '；' : '') + '服降血壓藥' : '') },
      { k: 'tg', name: '三酸甘油酯', rule: '≧ 150 mg/dL，或服降血脂藥',
        bad: I.lipidtx ? true : (I.tg != null ? I.tg >= 150 : null), need: '三酸甘油酯',
        val: (I.tg != null ? I.tg + ' mg/dL' : '') + (I.lipidtx ? (I.tg != null ? '；' : '') + '服降血脂藥' : '') },
      { k: 'hdl', name: 'HDL', rule: '男 < 40、女 < 50 mg/dL',
        bad: I.hdl != null && sexOk ? I.hdl < (male ? 40 : 50) : null,
        need: I.hdl == null ? 'HDL' : '性別', val: I.hdl != null ? I.hdl + ' mg/dL' : '' }
    ];
    var bad = M.filter(function(m){ return m.bad === true; }), unk = M.filter(function(m){ return m.bad === null; });
    var miss = [];
    unk.forEach(function(m){ if (miss.indexOf(m.need) < 0) miss.push(m.need); });
    var mets = bad.length >= 3 ? 'yes' : (bad.length + unk.length < 3 ? 'no' : 'miss');
    // 腰圍未達、沒填 BMI、只差一項：BMI ≧ 27 就會符合，要提醒補填
    var bmiGap = mets === 'no' && bad.length === 2 && waistBad === false && I.bmi == null;

    // MASLD 五項心血管代謝條件
    var waistA = I.waist != null && sexOk ? I.waist >= (male ? 90 : 80) : null;
    var C = [
      { name: I.bmi != null && I.bmi >= 23 ? 'BMI ' + I.bmi.toFixed(1) : '腰圍 ' + I.waist,
        on: (I.bmi != null && I.bmi >= 23) || waistA ? true : ((I.bmi != null || waistA === false) ? false : null), need: '身高體重或腰圍' },
      { name: I.dmtx ? '糖尿病或服降血糖藥' : (I.glu != null && I.glu >= 100 ? '空腹血糖 ' + I.glu : 'HbA1c ' + I.a1c),
        on: I.dmtx || (I.glu != null && I.glu >= 100) || (I.a1c != null && I.a1c >= 5.7) ? true : (I.glu != null || I.a1c != null ? false : null), need: '空腹血糖或 HbA1c' },
      { name: '血壓', on: M[2].bad, need: '血壓' },
      { name: I.lipidtx ? '服降血脂藥' : 'TG ' + I.tg, on: M[3].bad, need: '三酸甘油酯' },
      { name: I.lipidtx ? '服降血脂藥' : 'HDL ' + I.hdl, on: I.lipidtx || (I.hdl != null && sexOk && I.hdl <= (male ? 40 : 50)) ? true : (I.hdl != null && sexOk ? false : null), need: M[4].need }
    ];
    var conds = C.filter(function(c){ return c.on === true; }).map(function(c){ return c.name; })
      .filter(function(n, i, a){ return a.indexOf(n) === i; });   // 服降血脂藥同時算 TG 與 HDL，只列一次
    var mmiss = [];
    C.forEach(function(c){ if (c.on === null && mmiss.indexOf(c.need) < 0) mmiss.push(c.need); });
    var masld = !I.fatty ? 'off' : (conds.length ? 'yes' : (mmiss.length ? 'miss' : 'no'));
    return { items: M, bad: bad.map(function(m){ return m.tag || m.name; }), miss: miss, mets: mets, bmiGap: bmiGap, masld: masld, conds: conds, mmiss: mmiss };
  }
  function msBadge(id, text, color, bg){
    var b = $(id);
    b.textContent = text; b.style.background = bg; b.style.color = color; b.style.border = '1.5px solid ' + color;
  }
  function calcMets(){
    var v = {}, bad = false;
    MS_NUMS.forEach(function(id){ var x = num(id); if (x !== x) bad = true; v[id] = isNum(x) ? x : null; });
    var h = v['ms-height'], w = v['ms-weight'], bmi = h && w ? w / Math.pow(h / 100, 2) : null;
    $('ms-bmi').textContent = bmi != null ? bmi.toFixed(1) : '—';
    var I = { sex: $('ms-sex').value, waist: v['ms-waist'], sbp: v['ms-sbp'], dbp: v['ms-dbp'], glu: v['ms-glu'], tg: v['ms-tg'], hdl: v['ms-hdl'],
      a1c: v['ms-a1c'], bmi: bmi, bptx: $('ms-bptx').checked, dmtx: $('ms-dmtx').checked, lipidtx: $('ms-lipidtx').checked, fatty: $('ms-fatty').checked };
    var started = MS_NUMS.some(function(id){ return v[id] != null; }) || I.bptx || I.dmtx || I.lipidtx;
    if (bad || !started) { MS_STATE = null; show('mets', false); return; }
    var J = msJudge(I);
    MS_STATE = J;

    var G = { yes: ['#B45A00', '#FFF5E6', '符合代謝症候群'], no: ['#2E7D4F', '#E9F5EE', '未達代謝症候群'], miss: ['#3E6A7C', '#F2F6F7', '尚無法判定'] }[J.mets];
    paint('mets', G[0], G[1]);
    $('ms-score').textContent = J.bad.length + '／5 項';
    $('ms-score').style.color = G[0];
    msBadge('ms-badge', G[2], G[0], G[1]);
    $('ms-interp').textContent = J.mets === 'yes' ? '異常：' + J.bad.join('、') + '。五項有三項以上異常即符合。' :
      J.mets === 'no' ? (J.bad.length ? '異常：' + J.bad.join('、') + '。' : '五項都在標準內。') + '未達三項。' + (J.bmiGap ? '還沒填身高體重，BMI ≧ 27 時第一項也算異常，請補填確認。' : '') :
      (J.bad.length ? '目前異常：' + J.bad.join('、') + '。' : '') + '還缺' + J.miss.join('、') + '，補齊才能判定。';
    $('ms-rows').innerHTML = J.items.map(function(m){
      var cls = m.bad === true ? 'ms-bad' : m.bad === false ? 'ms-ok' : 'ms-miss';
      var txt = m.bad === true ? '異常' : m.bad === false ? '正常' : '缺' + m.need;
      return '<tr' + (m.bad === true ? ' class="hit"' : '') + '><td>' + esc(m.name) + '</td><td>' + esc(m.rule) + '</td><td class="' + cls + '">' +
        esc((m.val ? m.val + '，' : '') + txt) + '</td></tr>';
    }).join('');

    // MASLD 與 FIB-4 分流
    var fib = CARD.fib4, fibText = '', mt = '';
    var MG = { yes: ['#B45A00', '#FFF5E6', 'MASLD'], no: ['#3E6A7C', '#F2F6F7', '非 MASLD'], miss: ['#3E6A7C', '#F2F6F7', '尚無法判定'], off: ['#3E6A7C', '#F2F6F7', '未勾脂肪肝'] }[J.masld];
    msBadge('ms-mbadge', MG[2], MG[0], MG[1]);
    if (J.masld === 'off') mt = '超音波有脂肪肝時勾選，才判定 MASLD。';
    else if (J.masld === 'yes') mt = '脂肪肝合併心血管代謝條件：' + J.conds.join('、') + '。\n需先排除其他肝病（B 肝、C 肝、藥物等）；有明顯飲酒時另考慮 MetALD 或酒精性肝病。';
    else if (J.masld === 'no') mt = '有脂肪肝但五項心血管代謝條件都沒有，不符合 MASLD，請找其他原因。';
    else mt = '還缺' + J.mmiss.join('、') + '，補齊才能判定。';
    $('ms-minterp').textContent = mt;
    if (J.masld === 'yes') {
      if (fib) fibText = '下一步 FIB-4 ' + fib.value + '：' + (fib.grade === 'low' ? '低風險，1 至 3 年重算 FIB-4。' : '安排肝臟彈性超音波（FibroScan）進一步評估。');
      else fibText = '下一步：到 FIB-4 頁計算肝纖維化風險（需年齡、AST、ALT、血小板）。';
    }
    $('ms-fib').textContent = fibText;
    $('ms-fib').hidden = !fibText;
    $('ms-gofib').hidden = J.masld !== 'yes';

    var metsTxt = '代謝症候群' + (J.mets === 'yes' ? '符合' : J.mets === 'no' ? '未達' : '尚無法判定') + '（' + J.bad.length + '／5' +
      (J.bad.length ? '：' + J.bad.join('、') : '') + (J.mets === 'miss' ? '；缺' + J.miss.join('、') : '') + (J.bmiGap ? '；BMI 未填' : '') + '）';
    var masldTxt = J.masld === 'yes' ? 'MASLD（' + J.conds.join('、') + '）' + (fib ? '，FIB-4 ' + fib.value : '') :
      J.masld === 'no' ? '脂肪肝，非 MASLD' : J.masld === 'miss' ? '脂肪肝，MASLD 缺' + J.mmiss.join('、') : '';
    COPY.mets = metsTxt + (masldTxt ? '；' + masldTxt : '');
    COPY_MORE.mets = '';
    show('mets', true);
  }
  bind(['ms-sex'].concat(MS_NUMS), calcMets);
  MS_FLAGS.forEach(function(id){ $(id).addEventListener('change', calcMets); });
  // FIB-4 算完會影響 MASLD 的下一步說明
  bind(['fib-age', 'fib-ast', 'fib-alt', 'fib-plt'], function(){ if (MS_STATE) calcMets(); });
  $('ms-gofib').addEventListener('click', function(){ switchTool('fib4'); });
  RESETTERS.mets = function(){
    MS_NUMS.forEach(function(id){ fieldError(id, ''); $(id).value = ''; });
    $('ms-sex').selectedIndex = 0;
    MS_FLAGS.forEach(function(id){ $(id).checked = false; });
    calcMets();
    $('ms-sex').focus();
  };

  /* ======================================================
     腎功能分期（2026-12-20 定案）
     eGFR 用 CKD-EPI 2021 肌酸酐公式（不分種族；Inker LA et al. N Engl J Med 2021;385:1737），
     G 分期依 eGFR，有 UACR 才做 A 分期與 KDIGO 熱圖。KFRE 不做（已定案）。
     報告上的 eGFR 與計算值並列；沒填肌酸酐時依報告 eGFR 分期。
     ====================================================== */
  var CKD_STATE = null;   // 給檢驗總覽與測試：{ egfr, g, a, risk, egfrRep, src: 'calc'|'report', needUacr }
  var CKD_G = ['G1', 'G2', 'G3a', 'G3b', 'G4', 'G5'], CKD_A = ['A1', 'A2', 'A3'];
  var CKD_GTXT = { G1: '正常或偏高', G2: '輕度下降', G3a: '輕度至中度下降', G3b: '中度至重度下降', G4: '重度下降', G5: '腎衰竭' };
  var CKD_RISK = { low: ['低風險', '#2E7D4F', '#E9F5EE'], mod: ['中度風險', '#8A6400', '#FFF8E1'],
    high: ['高風險', '#B45A00', '#FFF5E6'], vhigh: ['極高風險', '#C0392B', '#FDECEA'] };
  function ckdEgfr(cr, age, sex){
    var f = sex === 'F', k = f ? 0.7 : 0.9, a = f ? -0.241 : -0.302, x = cr / k;
    return 142 * Math.pow(Math.min(x, 1), a) * Math.pow(Math.max(x, 1), -1.2) * Math.pow(0.9938, age) * (f ? 1.012 : 1);
  }
  // 分期用四捨五入後的整數，畫面上的數字與分期一致
  function ckdG(e){
    e = Math.round(e);
    return e >= 90 ? 'G1' : e >= 60 ? 'G2' : e >= 45 ? 'G3a' : e >= 30 ? 'G3b' : e >= 15 ? 'G4' : 'G5';
  }
  function ckdA(u){ return u < 30 ? 'A1' : u <= 300 ? 'A2' : 'A3'; }
  // KDIGO 熱圖：綠（低）、黃（中度）、橘（高）、紅（極高）
  function ckdRisk(g, a){
    var row = { G1: ['low', 'mod', 'high'], G2: ['low', 'mod', 'high'], G3a: ['mod', 'high', 'vhigh'], G3b: ['high', 'vhigh', 'vhigh'],
      G4: ['vhigh', 'vhigh', 'vhigh'], G5: ['vhigh', 'vhigh', 'vhigh'] }[g];
    return row ? row[CKD_A.indexOf(a)] : '';
  }
  function ckdHeat(hit){
    return '<thead><tr><th>G＼A</th><th>A1<br>&lt; 30</th><th>A2<br>30 至 300</th><th>A3<br>&gt; 300</th></tr></thead><tbody>' +
      CKD_G.map(function(g){
        return '<tr><th>' + g + '</th>' + CKD_A.map(function(a){
          var c = g + '-' + a, rk = ckdRisk(g, a);
          return '<td data-cell="' + c + '" class="' + (c === hit ? 'hit ' : '') + 'r-' + rk + '">' + CKD_RISK[rk][0] + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody>';
  }
  function calcCkd(){
    var cr = num('ckd-cr'), age = num('ckd-age'), rep = num('ckd-egfr'), u = num('ckd-uacr'), sex = $('ckd-sex').value;
    CKD_STATE = null;
    if (cr !== cr || age !== age || rep !== rep || u !== u) { show('ckd', false); return; }
    var egfr = null, src = 'calc';
    if (isNum(cr) && isNum(age) && sex) egfr = Math.round(ckdEgfr(cr, age, sex));
    else if (isNum(rep)) { egfr = rep; src = 'report'; }
    if (egfr == null) { show('ckd', false); return; }
    var g = ckdG(egfr), a = isNum(u) ? ckdA(u) : '', risk = a ? ckdRisk(g, a) : '';
    var J = CKD_STATE = { egfr: egfr, g: g, a: a, risk: risk, egfrRep: isNum(rep) ? rep : null, src: src, needUacr: !a && egfr < 60 };

    // 沒有 UACR 時依 G 分期在 A1 那一格的風險上色
    var R = CKD_RISK[risk || ckdRisk(g, 'A1')];
    paint('ckd', R[1], R[2]);
    $('ckd-label').textContent = src === 'calc' ? 'eGFR（CKD-EPI 2021）' : 'eGFR（報告值）';
    $('ckd-score').textContent = egfr;
    $('ckd-score').style.color = R[1];
    msBadge('ckd-badge', g + (a ? ' ' + a + '・' + R[0] : '・' + CKD_GTXT[g]), R[1], R[2]);
    var t = g + '：腎功能' + CKD_GTXT[g] + '。';
    if (a) t += 'UACR ' + u + ' mg/g，' + a + '。';
    if (J.needUacr) t += '\n建議加驗 UACR 才能完成 KDIGO 分期。';
    else if ((g === 'G1' || g === 'G2') && a !== 'A2' && a !== 'A3') t += '\n沒有白蛋白尿等腎臟損傷證據時不算 CKD。';
    else if (a) t += '\nKDIGO 風險：' + R[0] + '。需異常持續超過 3 個月才診斷 CKD。';
    else t += '\n需異常持續超過 3 個月才診斷 CKD。';
    $('ckd-interp').textContent = t;
    var cmp = '';
    if (src === 'calc' && isNum(rep)) {
      var d = Math.abs(egfr - rep);
      cmp = '報告 eGFR ' + rep + '，計算值 ' + egfr + (d >= 3 ? '，相差 ' + d + '：可能是檢驗所使用不同公式（例如 MDRD 或 CKD-EPI 2009），分期依 CKD-EPI 2021 計算值。' : '，兩者相近。');
    } else if (src === 'report') cmp = '沒有肌酸酐、年齡或性別，依報告 eGFR 分期。';
    $('ckd-cmp').textContent = cmp;
    $('ckd-cmp').hidden = !cmp;
    $('ckd-heat').innerHTML = a ? ckdHeat(g + '-' + a) : '';
    $('ckd-heat').hidden = !a;

    COPY.ckd = 'eGFR ' + egfr + (src === 'calc' ? '（CKD-EPI 2021，Cr ' + cr + '）' : '（報告值）') +
      (src === 'calc' && isNum(rep) ? '，報告 ' + rep : '') + '，' + g +
      (a ? '；UACR ' + u + ' mg/g，' + a + '，KDIGO ' + R[0] : J.needUacr ? '；未驗 UACR，建議加驗' : '');
    COPY_MORE.ckd = '';
    show('ckd', true);
  }
  bind(['ckd-sex', 'ckd-age', 'ckd-cr', 'ckd-egfr', 'ckd-uacr'], calcCkd);
  RESETTERS.ckd = function(){
    ['ckd-age', 'ckd-cr', 'ckd-egfr', 'ckd-uacr'].forEach(function(id){ fieldError(id, ''); $(id).value = ''; });
    $('ckd-sex').selectedIndex = 0;
    calcCkd();
    $('ckd-sex').focus();
  };

  /* ======================================================
     用藥給付判定：共用小工具
     ====================================================== */
  function ck(id){ var e = $(id); return !!(e && e.checked); }
  function rxFmt(n){ return isNum(n) ? (Math.round(n * 100) / 100).toLocaleString('en-US') : '－'; }
  // 日期欄位（YYYY-MM-DD）轉成 Date；兩個日期相差幾個月（以日曆月計，不足一月按天折算）
  function rxYmd(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? new Date(+m[1], m[2] - 1, +m[3]) : null;
  }
  function rxDate(id){ return rxYmd($(id).value); }
  function rxMonths(a, b){
    if (!a || !b) return NaN;
    return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + (b.getDate() - a.getDate()) / 30.4375;
  }
  var RX_LABEL = { yes:'符合', no:'未符合', wait:'需先生活型態調整', na:'資料不足', part:'部分品項' };
  function rxBadge(st, label){
    return '<span class="rx-status st-' + st + '">' + esc(label || RX_LABEL[st] || '') + '</span>';
  }
  function rxCard(st, title, bodyHtml, why, lead, label){
    return '<div class="rx-card' + (lead ? ' lead' : '') + '">' +
      '<div class="rx-card-head"><h4>' + esc(title) + '</h4>' + (st ? rxBadge(st, label) : '') + '</div>' +
      '<p>' + bodyHtml + '</p>' +
      (why ? '<div class="rx-why">' + esc(why) + '</div>' : '') +
      '</div>';
  }
  function rxRule(st, title, detail){
    return '<div class="rx-rule">' + rxBadge(st, st === 'part' ? '受限' : undefined) +
      '<div class="rx-rule-body"><b>' + esc(title) + '</b><div class="rx-why">' + esc(detail) + '</div></div></div>';
  }
  function rxDrugChips(list, on){
    return '<div class="drugs">' + list.map(function(d){
      return '<span class="drug ' + (on ? 'ok' : 'off') + '">' + esc(d[0]) + '<small>' + esc(d[1]) + '</small></span>';
    }).join('') + '</div>';
  }

  /* ======================================================
     降血脂／TG 用藥給付
     ====================================================== */
  var LX_NEW = [['Lipitor','10、20、40 mg'],['Crestor','10 mg'],['Tulip "SDZ"','10、20、40 mg'],['Vytorin','10/20 mg 複方'],['Atozet','10/10、10/20 mg 複方'],['Tonvasca','2/10 mg 複方'],['Livalo','2 mg、OD 2 mg']];
  var LX_OLD = [['Crestor','5、20 mg'],['Tulip','10、20、40 mg'],['Mevalotin protect','20、40 mg'],['Lescol XL','80 mg'],['Caduet','5/10、5/20 mg'],['Zyrova','5、10、20 mg']];
  var LX_FLAGS = ['lx-acs','lx-mi1y','lx-mi2','lx-mvd','lx-revasc','lx-cadPlaque','lx-carotid','lx-padPlaque','lx-padSym','lx-stroke',
    'lx-dm','lx-ckd','lx-cac','lx-htn','lx-smoke','lx-fhx','lx-meno','lx-bpHigh','lx-fgHigh','lx-tgMed','lx-life3','lx-intol','lx-event1y','lx-pcskPre'];

  function lipidrxShow(ok){
    var btn = CD.querySelector('[data-copy="lipidrx"]');
    if (btn) { btn.disabled = !ok; btn.classList.remove('done'); btn.textContent = '複製結果'; }
    if (!ok) { COPY.lipidrx = ''; COPY_MORE.lipidrx = ''; }
    renderSummary();
    saveState();
  }

  function calcLipidRx(){
    var s = $('lx-sex').value, age = num('lx-age');
    var ldl = num('lx-ldl'), tc = num('lx-tc'), hdl = num('lx-hdl'), tg = num('lx-tg'), waist = num('lx-waist');
    var h = {};
    LX_FLAGS.forEach(function(id){ h[id.slice(3)] = ck(id); });
    var statin = $('lx-statin').value;

    var nonhdl = (isNum(tc) && isNum(hdl)) ? tc - hdl : NaN;
    var ratio = (isNum(tc) && isNum(hdl) && hdl > 0) ? tc / hdl : NaN;

    // 前次檢驗：間隔 ≥3 個月且兩次都達起始值，視為生活型態調整後仍未達標
    var ldl0 = num('lx-ldl0'), tc0 = num('lx-tc0'), hdl0 = num('lx-hdl0'), tg0 = num('lx-tg0');
    var ratio0 = (isNum(tc0) && isNum(hdl0) && hdl0 > 0) ? tc0 / hdl0 : NaN;
    var hasPrev = isNum(ldl0) || isNum(tc0) || isNum(tg0) || isNum(hdl0);
    var gapM = rxMonths(rxDate('lx-date0'), rxDate('lx-date'));
    var gapOK = isNum(gapM) && gapM >= 3;
    var gapTxt = isNum(gapM) ? '間隔 ' + gapM.toFixed(1) + ' 個月' : '';
    var prevWhy = !hasPrev ? '' : !isNum(gapM) ? '已有前次數值，請填兩次檢驗日期' : gapM < 0 ? '前次日期晚於本次，請核對日期' : !gapOK ? '兩次' + gapTxt + '，未滿 3 個月' : '';
    $('lx-calcLine').textContent = 'non-HDL-C：' + rxFmt(nonhdl) + '　TC/HDL-C：' + rxFmt(ratio) +
      (hasPrev ? '　｜　前次 LDL-C ' + rxFmt(ldl0) + '、TC ' + rxFmt(tc0) + '、TG ' + rxFmt(tg0) + '、HDL-C ' + rxFmt(hdl0) + (gapTxt ? '，' + gapTxt : '') : '');

    var ageRF = isNum(age) && s && (s === 'M' ? age >= 45 : age >= 55);
    var hdlLow = isNum(hdl) && s && (s === 'M' ? hdl < 40 : hdl < 50);
    var metsItems = [isNum(waist) && s && (s === 'M' ? waist >= 90 : waist >= 80), h.bpHigh || h.htn, h.fgHigh || h.dm, (isNum(tg) && tg >= 150) || h.tgMed, hdlLow];
    var metsN = metsItems.filter(Boolean).length, mets = metsN >= 3;
    var rf = [['高血壓', h.htn], ['年齡', ageRF], ['家族史', h.fhx], ['HDL-C 偏低', hdlLow], ['抽菸', h.smoke], ['代謝症候群（' + metsN + '/5）', mets]];
    var rfN = rf.filter(function(r){ return r[1]; }).length;
    $('lx-rfChips').innerHTML = '<span class="rx-hint" style="margin:0">表一計入：</span>' +
      rf.map(function(r){ return '<span class="chip' + (r[1] ? ' on' : '') + '">' + esc(r[0]) + '</span>'; }).join('') +
      '<span class="chip-count">共 ' + rfN + ' 項</span>';

    var cad = h.acs || h.mi1y || h.mi2 || h.mvd || h.revasc || h.cadPlaque;
    var pad = h.padPlaque || h.padSym;
    var why = [], lv;
    if (cad && (h.mi1y || h.mi2 || h.mvd || (h.acs && h.dm) || pad || h.carotid)) {
      lv = 'xh';
      why.push('冠狀動脈疾病合併：' + [h.mi1y && '一年內 MI', h.mi2 && '≥2 次 MI', h.mvd && '多支阻塞', (h.acs && h.dm) && 'ACS 合併糖尿病', pad && '周邊動脈疾病', h.carotid && '頸動脈狹窄'].filter(Boolean).join('、'));
    } else if (pad && (cad || h.carotid)) {
      lv = 'xh'; why.push('周邊動脈疾病合併' + (cad ? '冠狀動脈疾病' : '頸動脈狹窄'));
    } else if (h.acs || h.mi1y || h.mi2 || h.revasc || h.stroke || h.padSym || h.cadPlaque || h.carotid || h.padPlaque || h.mvd) {
      lv = 'vh';
      why.push([(h.acs || h.mi1y || h.mi2) && 'ACS 病史', h.revasc && '血管再通術', h.stroke && '缺血性中風／TIA', h.padSym && '周邊動脈疾病', (h.cadPlaque || h.carotid || h.padPlaque || h.mvd) && '影像 ≥50% 狹窄'].filter(Boolean).join('、'));
    } else if (h.dm || h.ckd || (isNum(ldl) && ldl >= 190) || h.cac) {
      lv = 'h';
      why.push([h.dm && '糖尿病', h.ckd && '慢性腎臟病', (isNum(ldl) && ldl >= 190) && 'LDL-C ≥190', h.cac && 'CAC ≥400'].filter(Boolean).join('、'));
    } else if (rfN >= 2) { lv = 'm'; why.push('心血管風險因子 ' + rfN + ' 項'); }
    else if (rfN === 1) { lv = 'l'; why.push('心血管風險因子 1 項'); }
    else { lv = 'z'; why.push('無心血管風險因子'); }
    var LV = {
      xh: ['極高風險', 55, '< 55（non-HDL-C < 85）', false], vh: ['非常高風險', 70, '< 70（non-HDL-C < 100）', false],
      h: ['高風險', 100, '< 100（non-HDL-C < 130）', false], m: ['中風險', 115, '< 115（non-HDL-C < 145）', true],
      l: ['低風險', 130, '< 130（non-HDL-C < 160）', true], z: ['0 項心血管風險因子', 160, '< 160', true]
    };
    var lvInfo = LV[lv], lvName = lvInfo[0], start = lvInfo[1], goal = lvInfo[2], needLS = lvInfo[3];

    var t1, t1txt;
    if (!isNum(ldl)) { t1 = 'na'; t1txt = '請輸入 LDL-C。'; }
    else if (ldl < start) { t1 = 'no'; t1txt = 'LDL-C ' + rxFmt(ldl) + '，未達起始值 ≥ ' + start + '。'; }
    else if (needLS && !h.life3 && gapOK && isNum(ldl0) && ldl0 >= start) {
      t1 = 'yes'; t1txt = '前次 LDL-C ' + rxFmt(ldl0) + '、本次 ' + rxFmt(ldl) + ' 皆 ≥ ' + start + '（' + gapTxt + '）：生活型態調整後仍未達標，可給予中強度 statin。病歷請記載期間的生活型態調整。';
    }
    else if (needLS && !h.life3) {
      t1 = 'wait'; t1txt = '先生活型態調整 3 至 6 個月並處置風險因子；屆時 LDL-C 仍 ≥ ' + start + '，給予中強度 statin。' +
        (prevWhy ? '（' + prevWhy + '）' : hasPrev && isNum(ldl0) && ldl0 < start ? '（前次 LDL-C ' + rxFmt(ldl0) + ' 未達起始值，不能作為調整前依據）' : '');
    }
    else { t1 = 'yes'; t1txt = needLS ? ('LDL-C ' + rxFmt(ldl) + ' ≥ ' + start + '，可給予中強度 statin。') : ('LDL-C ' + rxFmt(ldl) + ' ≥ ' + start + '，可給予中至高強度 statin。'); }
    var fu1 = needLS ? '生活型態調整 3 至 6 個月後驗血脂；中強度 statin 6 至 8 週後追蹤；達標後每 6 至 12 個月追蹤。' : '起始治療 6 至 8 週驗血脂；達標後每 6 個月追蹤；調整用藥後 1 至 3 個月內再驗。';

    var oCAD = h.acs || h.mi1y || h.mi2 || h.revasc;
    var oCVD = h.cadPlaque || h.mvd || h.stroke || h.carotid;
    var oAge = isNum(age) && s && (s === 'M' ? age >= 45 : (age >= 55 || h.meno));
    var oRF = [h.htn, oAge, h.fhx, isNum(hdl) && hdl < 40, h.smoke].filter(Boolean).length;
    var row;
    if (oCAD) row = { n:'ACS 病史或曾 PCI／CABG', ldl:70, tc:null, ls:false, goal:'LDL-C < 70' };
    else if (oCVD || h.dm) row = { n:'心血管疾病或糖尿病', ldl:100, tc:160, ls:false, goal:'TC < 160 或 LDL-C < 100' };
    else if (oRF >= 2) row = { n:'危險因子 ' + oRF + ' 項', ldl:130, tc:200, ls:true, goal:'TC < 200 或 LDL-C < 130' };
    else if (oRF === 1) row = { n:'危險因子 1 項', ldl:160, tc:240, ls:true, goal:'TC < 240 或 LDL-C < 160' };
    else row = { n:'危險因子 0 項', ldl:190, tc:null, ls:true, goal:'LDL-C < 190' };
    var t2, t2txt;
    var hitL = isNum(ldl) && ldl >= row.ldl, hitT = row.tc !== null && isNum(tc) && tc >= row.tc;
    var t2cond = row.tc !== null ? ('TC ≥ ' + row.tc + ' 或 LDL-C ≥ ' + row.ldl) : ('LDL-C ≥ ' + row.ldl);
    if (!isNum(ldl) && !isNum(tc)) { t2 = 'na'; t2txt = '請輸入 LDL-C 或 TC。'; }
    else if (!(hitL || hitT)) { t2 = 'no'; t2txt = '未達起始值（' + t2cond + '）。'; }
    else if (row.ls && !h.life3) {
      var hit0 = (isNum(ldl0) && ldl0 >= row.ldl) || (row.tc !== null && isNum(tc0) && tc0 >= row.tc);
      if (gapOK && hit0) { t2 = 'yes'; t2txt = '前次與本次皆符合（' + t2cond + '，' + gapTxt + '）：非藥物治療後仍未達標。'; }
      else { t2 = 'wait'; t2txt = '符合數值（' + t2cond + '），但給藥前需 3 至 6 個月非藥物治療。' + (prevWhy ? '（' + prevWhy + '）' : hasPrev && !hit0 ? '（前次數值未達起始值）' : ''); }
    }
    else { t2 = 'yes'; t2txt = '符合（' + t2cond + '）' + (hitT && !hitL ? '，以 TC 達標' : '') + '。'; }

    var ok1 = t1 === 'yes', ok2 = t2 === 'yes';
    var brandNote;
    if (ok1 && ok2) brandNote = '表一、表二品項皆可給付。';
    else if (ok1) brandNote = '只能開<b>表一（新制）</b>品項；表二列表品項不符合。';
    else if (ok2) brandNote = '只能開<b>表二（舊制）</b>品項（以 TC 或舊分級達標）。';
    else brandNote = '目前兩表皆未符合。';

    var curGoal = start, notAtGoal = isNum(ldl) && ldl >= curGoal;
    var eze, ezeTxt;
    if (h.intol) { eze = 'yes'; ezeTxt = 'statin 無法耐受：可用 ezetimibe（限原發性高膽固醇血症、HoFH、植物脂醇血症）。'; }
    else if (statin === 'none') { eze = 'no'; ezeTxt = '需 statin 單一治療 6 至 8 週未達標，才可合併 ezetimibe 或使用 ezetimibe／statin 複方。'; }
    else if (!notAtGoal) { eze = 'no'; ezeTxt = isNum(ldl) ? ('LDL-C 已達目標（' + goal + '），不需加藥。') : '請輸入目前 LDL-C。'; }
    else if (statin === '6w') { eze = 'part'; ezeTxt = 'statin 6 至 8 週未達標：一般 ezetimibe 單方及複方（如 Ezetrol、Vytorin、Atozet、Tonvasca）可用；Ezetity、Ezzicad、Ezta 10、Ezetimibe Sandoz 及 Cretrol、Agitin、Sacure、Ezta-SM、Zoliton 仍需滿 3 個月。'; }
    else { eze = 'yes'; ezeTxt = 'statin ≥3 個月未達標：ezetimibe 單方與複方皆可合併。'; }

    var pc, pcTxt;
    if (!h.event1y) { pc = 'na'; pcTxt = '限一年內重大心血管事件（MI、血管再通術、動脈硬化缺血性中風）。'; }
    else if (!h.pcskPre) { pc = 'no'; pcTxt = '需先高強度（如 rosuvastatin 20 mg、atorvastatin 40 mg 以上）或最大耐受 statin ≥3 個月，再合併 ezetimibe 10 mg ≥3 個月。'; }
    else if (!isNum(ldl)) { pc = 'na'; pcTxt = '請輸入 LDL-C。'; }
    else if (ldl > 100) { pc = 'yes'; pcTxt = 'LDL-C ' + rxFmt(ldl) + ' > 100：可申請 evolocumab、alirocumab，或 inclisiran（115 年 12 月 1 日起），需事前審查，每次核准 12 個月。inclisiran 第 0、3 個月各 1 支，之後每 6 個月 1 支；LDL-C 下降未達 30% 不再給付，不得併用其他 PCSK9 藥物。'; }
    else { pc = 'no'; pcTxt = 'LDL-C ' + rxFmt(ldl) + ' 未高於 100。'; }

    var cvdTG = oCAD || oCVD;
    var tgCond = isNum(tg) && tg >= 200 && ((isNum(ratio) && ratio > 5) || (isNum(hdl) && hdl < 40));
    var tgs, tgTxt, tgGoal = 'TG < 200';
    if (!isNum(tg)) { tgs = 'na'; tgTxt = '請輸入 TG。'; }
    else if (cvdTG || h.dm) {
      if (tgCond) { tgs = 'yes'; tgTxt = '心血管疾病或糖尿病，TG ' + rxFmt(tg) + ' ≥200 且（TC/HDL-C >5 或 HDL-C <40）：可與非藥物治療並行。'; }
      else if (tg >= 500) { tgs = 'part'; tgTxt = 'TG ≥500，但 TG ≥500 條款列於「無心血管疾病」；有心血管疾病或糖尿病者須符合 TC/HDL-C >5 或 HDL-C <40，申報前請確認。'; }
      else { tgs = 'no'; tgTxt = tg >= 200 ? 'TG ≥200，但 TC/HDL-C 未 >5 且 HDL-C 未 <40。' : ('TG ' + rxFmt(tg) + ' 未達 200。'); }
    } else {
      if (tg >= 500) { tgs = 'yes'; tgTxt = 'TG ' + rxFmt(tg) + ' ≥500：可與非藥物治療並行。'; tgGoal = 'TG < 500'; }
      else if (tgCond) {
        var tgCond0 = isNum(tg0) && tg0 >= 200 && ((isNum(ratio0) && ratio0 > 5) || (isNum(hdl0) && hdl0 < 40));
        var tgTwice = !h.life3 && gapOK && tgCond0;
        tgs = h.life3 || tgTwice ? 'yes' : 'wait';
        tgTxt = 'TG ≥200 且（TC/HDL-C >5 或 HDL-C <40）：給藥前需 3 至 6 個月非藥物治療' +
          (h.life3 ? '，已完成' : tgTwice ? '；前次 TG ' + rxFmt(tg0) + ' 也符合（' + gapTxt + '），可視為非藥物治療後仍未達標' : prevWhy ? '（' + prevWhy + '）' : '') + '。';
      }
      else { tgs = 'no'; tgTxt = tg >= 200 ? 'TG ≥200，但 TC/HDL-C 未 >5 且 HDL-C 未 <40。' : ('TG ' + rxFmt(tg) + ' 未達 200。'); }
    }

    var cards = [];
    var sexWarn = (!s || !isNum(age)) ? '請先填性別與年齡，年齡與 HDL-C 風險因子才會計入。' : '';
    cards.push(
      '<div class="rx-card lead"><div class="rx-card-head"><h4>ASCVD 風險等級（表一）</h4></div>' +
      '<div class="score" style="font-size:26px;margin:2px 0 4px">' + esc(lvName) + '</div>' +
      '<div class="rx-why">' + esc(why.join('；')) + (sexWarn ? '<br><span style="color:var(--amber)">' + esc(sexWarn) + '</span>' : '') + '</div>' +
      '<p style="margin-top:8px;font-size:13px;color:var(--muted)">起始 LDL-C ≥ ' + start + ' mg/dL　｜　目標 LDL-C ' + goal + '　｜　' + (needLS ? '給藥前需 3 至 6 個月生活型態改變' : '與藥物治療並行') + '</p></div>'
    );
    cards.push(rxCard(t1, '表一（新制品項）', t1txt, '追蹤：' + fu1));
    cards.push(rxCard(t2, '表二（舊制品項）', '分級：' + esc(row.n) + '。' + esc(t2txt),
      '目標 ' + row.goal + '。第一年每 3 至 6 個月抽血，第二年起至少每 6 至 12 個月。' + (h.smoke ? '因吸菸而符合者，未戒菸要求用藥應自費。' : '')));
    var statinCard = (
      '<div class="rx-card"><div class="rx-card-head"><h4>可開立 statin 品項</h4></div><p>' + brandNote + '</p>' +
      '<p class="rx-why" style="margin-top:8px">表一（新制）</p>' + rxDrugChips(LX_NEW, ok1) +
      '<p class="rx-why" style="margin-top:8px">表二（舊制）</p>' + rxDrugChips(LX_OLD, ok2) +
      '<div class="rx-why">' + (ok1 && !needLS ? '強度參考：高強度 atorvastatin 40 至 80、rosuvastatin 20 至 40 mg；中強度 atorvastatin 10 至 20、rosuvastatin 5 至 10、pitavastatin 2 至 4 mg。' : '中強度參考：atorvastatin 10 至 20、rosuvastatin 5 至 10、pitavastatin 2 至 4、simvastatin 20 至 40 mg。') + '</div></div>'
    );
    cards.push(rxCard(eze, 'Ezetimibe 與複方', ezeTxt, '複方不得與 gemfibrozil 併用。'));
    cards.push(rxCard(pc, 'PCSK9 抑制劑', pcTxt));
    cards.push(statinCard);
    cards.push(rxCard(tgs, '三酸甘油酯藥物', tgTxt,
      '目標 ' + tgGoal + '。藥物如 fenofibrate、gemfibrozil；gemfibrozil 避免與 statin 併用。第一年每 3 至 6 個月抽血，注意肝功能與橫紋肌溶解。'));

    $('lipidrx-result').innerHTML = cards.join('');

    // 檢驗截圖通常沒有性別，舊版要求性別、年齡、LDL-C 三項都有才開放複製，只上傳一張截圖時按鈕就一直是灰的。
    // 改成有 LDL-C 就能複製，缺性別或年齡時在複製內容裡註明。
    var hasResult = isNum(ldl);
    if (hasResult) {
      COPY.lipidrx = '降血脂給付判定：' + lvName + (sexWarn ? '（' + (!s ? '性別' : '') + (!s && !isNum(age) ? '、' : '') + (!isNum(age) ? '年齡' : '') + '未填，年齡與 HDL-C 風險因子未計入）' : '') +
        '｜LDL-C ' + rxFmt(ldl) + '（目標 ' + goal + '）' +
        (isNum(ldl0) ? '｜前次 LDL-C ' + rxFmt(ldl0) + ($('lx-date0').value ? '（' + $('lx-date0').value + '）' : '') + (gapTxt ? '，' + gapTxt : '') : '') +
        '｜表一 ' + RX_LABEL[t1] + '、表二 ' + RX_LABEL[t2] + '、Ezetimibe ' + RX_LABEL[eze] + '、PCSK9 ' + RX_LABEL[pc] + '｜TG 藥物 ' + RX_LABEL[tgs];
      var drugNames = function(list){ return list.map(function(d){ return d[0] + ' ' + d[1]; }).join('；'); };
      COPY_MORE.lipidrx = [
        '起始 LDL-C ≥ ' + start + ' mg/dL，目標 LDL-C ' + goal + '，' + (needLS ? '給藥前需 3 至 6 個月生活型態改變' : '與藥物治療並行') + '。',
        '・表一（新制品項）［' + RX_LABEL[t1] + '］' + plain(t1txt) + '追蹤：' + fu1,
        '・表二（舊制品項）［' + RX_LABEL[t2] + '］分級：' + row.n + '。' + plain(t2txt) + '目標 ' + row.goal + '。',
        '・可開立 statin：' + plain(brandNote) +
          (ok1 ? '表一：' + drugNames(LX_NEW) + '。' : '') + (ok2 ? '表二：' + drugNames(LX_OLD) + '。' : '') +
          (ok1 || ok2 ? (ok1 && !needLS ? '強度參考：高強度 atorvastatin 40 至 80、rosuvastatin 20 至 40 mg；中強度 atorvastatin 10 至 20、rosuvastatin 5 至 10、pitavastatin 2 至 4 mg。' : '中強度參考：atorvastatin 10 至 20、rosuvastatin 5 至 10、pitavastatin 2 至 4、simvastatin 20 至 40 mg。') : ''),
        '・Ezetimibe 與複方［' + RX_LABEL[eze] + '］' + plain(ezeTxt),
        '・PCSK9 抑制劑［' + RX_LABEL[pc] + '］' + plain(pcTxt),
        '・三酸甘油酯藥物［' + RX_LABEL[tgs] + '］' + plain(tgTxt) + '目標 ' + tgGoal + '。'
      ].join('\n');
    }
    lipidrxShow(hasResult);
  }

  bind(['lx-sex','lx-age','lx-ldl','lx-tc','lx-hdl','lx-tg','lx-waist','lx-statin',
    'lx-date','lx-date0','lx-ldl0','lx-tc0','lx-hdl0','lx-tg0'].concat(LX_FLAGS), calcLipidRx);
  calcLipidRx();

  function rxReset(tool, recalc){
    var panel = $('panel-' + tool);
    panel.querySelectorAll('input[type=number], input[type=date]').forEach(function(el){ el.value = ''; el.classList.remove('invalid'); });
    panel.querySelectorAll('input[type=checkbox]').forEach(function(el){ el.checked = false; });
    panel.querySelectorAll('select').forEach(function(el){ el.selectedIndex = 0; });
    panel.querySelectorAll('.field-err').forEach(function(el){ el.textContent = ''; el.hidden = true; });
    recalc();
    var first = panel.querySelector('select, input:not([type=file])');
    if (first) first.focus();
  }
  RESETTERS.lipidrx = function(){ rxReset('lipidrx', calcLipidRx); };

  /* ======================================================
     降血糖用藥給付：GLP-1（5.1.3.2）與 SGLT-2（5.1、2.16）
     條文摘要在 calc/rules.js 的 glucoserx。GLP-1 依開立日期分兩版：115/12/31 前 old、116/1/1 起 new。
     ====================================================== */
  var GX_STATE = null;
  var GX_NEW_FROM = new Date(2027, 0, 1);
  var GX_FLAGS = ['gx-dm','gx-t1','gx-naive','gx-met','gx-unctl','gx-su','gx-sglt2','gx-sglt2-6','gx-dpp4','gx-dpp4-6','gx-ins','gx-ins-6','gx-glp1',
    'gx-mi','gx-pci','gx-revasc','gx-stroke','gx-tia','gx-pad','gx-ckdplan','gx-raas','gx-ckdex','gx-nyha','gx-hfmed','gx-hfdx'];
  var GX_CKD_DRUG = 'dapagliflozin、empagliflozin 10 mg，每日最多 1 粒。';

  function gxR(st, txt, label){ return { st: st, txt: txt, label: label || RX_LABEL[st] }; }
  // 正在使用不得併用的藥：符合條件但要先停
  function gxGlp(d){
    if (d.t1) return gxR('no', 'GLP-1 限第 2 型糖尿病，第 1 型不給付。');
    if (!d.dm) return gxR('na', '請先勾選糖尿病。');
    if (!d.hist) return gxR('na', '請補用藥史：是否用過最大耐受劑量 metformin 或 SU，以及目前併用的藥物。');
    var evt = d.evt || (d.isNew && d.evt2), swap = d.sglt2 || d.dpp4;
    var swapTxt = swap ? '目前使用 ' + (d.sglt2 && d.dpp4 ? 'SGLT-2 與 DPP-4' : d.sglt2 ? 'SGLT-2' : 'DPP-4') + '，不得與 GLP-1 併用，開立時須停用。' : '';
    var ok = function(txt){ return swap ? gxR('part', txt + swapTxt, '符合，需換藥') : gxR('yes', txt); };
    if (d.met && d.unctl && evt)
      return ok('重大心血管事件，且最大耐受劑量 metformin 後仍無法理想控制：可開立 liraglutide、dulaglutide、semaglutide（不含 lixisenatide）。');
    var evt2Txt = !d.isNew && !d.evt && d.evt2 ? 'TIA 與有症狀的周邊動脈疾病，現行條文未明列，116/1/1 起才明列。' : '';
    var ask = d.met && evt && !d.unctl;
    var askTxt = '有重大心血管事件：若最大耐受劑量 metformin 後仍無法理想控制，請勾選「用後血糖仍無法理想控制」，即可走心血管途徑。';
    if ((d.met || d.su) && d.six) {
      if (!isNum(d.a1c)) return ask ? gxR('na', askTxt + '走一般途徑則需補 HbA1c。', '需確認') : gxR('na', '用藥條件已符合，請補 HbA1c。' + evt2Txt);
      if (d.a1c > 8.5) return ok('併用滿 6 個月，HbA1c ' + rxFmt(d.a1c) + '% 高於 8.5%。');
      if (d.isNew && d.a1c > 8) return gxR('part', 'HbA1c ' + rxFmt(d.a1c) + '% 高於 8.0%、未高於 8.5%：只有 Ozempic（semaglutide）符合。' + swapTxt, '限 Ozempic' + (swap ? '，需換藥' : ''));
      if (ask) return gxR('na', askTxt, '需確認');
      return gxR('no', 'HbA1c ' + rxFmt(d.a1c) + '% 未高於 ' + (d.isNew ? '8.0' : '8.5') + '%。' +
        (!d.isNew && d.a1c === 8.5 ? '條文寫「仍高於8.5%以上」，剛好 8.5% 是否算符合有歧義，本頁保守列為未符合。' : '') +
        (!d.isNew && d.a1c > 8 ? '116/1/1 起開立 Ozempic 可符合（高於 8.0%）。' : '') + evt2Txt);
    }
    if (ask) return gxR('na', askTxt, '需確認');
    if (!d.met && !d.su) return gxR('no', (d.naive ? '尚未使用降血糖藥，' : '') + '需先用到最大耐受劑量 metformin 及／或 SU，再併用第二類藥滿 6 個月。');
    return gxR('no', '需再併用 SGLT-2、DPP-4 或胰島素之一滿 6 個月' + (d.any ? '，目前併用未滿 6 個月' : '') + '。' + evt2Txt);
  }
  function gxSglt2(d){
    if (d.t1) return gxR('no', '本條限第 2 型糖尿病，第 1 型不給付。');
    if (!d.dm) return gxR('na', '請先勾選糖尿病。');
    if (!d.hist) return gxR('na', '請補用藥史：是否用過最大耐受劑量 metformin。');
    if (!d.met) return gxR('no', '需先用到最大耐受劑量 metformin 仍無法理想控制。metformin 過敏、禁忌或無法耐受者，這一條沒有寫明例外，請自行判斷並在病歷記錄原因。');
    if (!d.unctl) return gxR('na', '條文沒有訂 HbA1c 數字，由醫師判斷。若用後仍無法理想控制，請勾選「用後血糖仍無法理想控制」。', '需確認');
    var base = '最大耐受劑量 metformin 後仍無法理想控制血糖。';
    if (d.glp1) return gxR('part', base + '目前使用 GLP-1，不得與 SGLT-2 併用，開立時須停用 GLP-1。' + (d.dpp4 ? 'DPP-4 也宜與 SGLT-2 擇一。' : ''), '符合，需換藥');
    if (d.dpp4) return gxR('part', base + '目前使用 DPP-4，SGLT-2 與 DPP-4 宜二種擇一。', '符合，與 DPP-4 擇一');
    return gxR('yes', base);
  }
  function gxCkd(d){
    var bad = [], miss = [], ask = [];
    if (d.t1) bad.push('第 1 型糖尿病屬排除情形');
    if (d.ckdex) bad.push('有排除情形');
    if (!isNum(d.egfr)) miss.push('eGFR'); else if (d.egfr < 25 || d.egfr > 60) bad.push('eGFR ' + rxFmt(d.egfr) + ' 不在 25 至 60');
    if (!isNum(d.uacr)) miss.push('UACR'); else if (d.uacr < 200 || d.uacr > 5000) bad.push('UACR ' + rxFmt(d.uacr) + ' 不在 200 至 5000 mg/g');
    if (bad.length) return gxR('no', bad.join('；') + '。');
    if (miss.length) return gxR('na', '請補 ' + miss.join('、') + '（起始 eGFR 25 至 60，且 UACR 200 至 5000 mg/g）。');
    if (!d.ckdplan) ask.push('已參加 CKD 照護方案');
    if (!d.raas) ask.push('最大耐受 ACEI 或 ARB ≥4 週');
    if (ask.length) return gxR('na', '數值符合，請確認並勾選：' + ask.join('、') + '。', '需確認');
    return gxR('yes', GX_CKD_DRUG + 'eGFR 降到 15 以下應停藥。');
  }
  function gxHf(d){
    if (!isNum(d.lvef)) return gxR('na', '請補一年內的 LVEF。');
    if (d.lvef > 49) return gxR('no', 'LVEF ' + rxFmt(d.lvef) + '% 高於 49%。');
    if (d.lvef > 40 && d.lvef < 41) return gxR('na', '條文只寫 ≤40% 與 41 至 49%，LVEF ' + rxFmt(d.lvef) + '% 落在兩者之間，請以報告整數值判定。');
    var ask = [];
    if (!d.nyha) ask.push('NYHA 第 II 至 IV 級');
    if (!d.hfmed) ask.push('標準用藥 ≥4 週仍有症狀');
    if (d.lvef >= 41 && !d.hfdx) ask.push('曾因心衰竭住院或專科診斷');
    if (ask.length) return gxR('na', 'LVEF 符合，請確認並勾選：' + ask.join('、') + '。', '需確認');
    return gxR('yes', GX_CKD_DRUG + '初次使用需檢附一年內的 LVEF 檢查結果。');
  }

  function calcGlucoseRx(){
    var d = { a1c: num('gx-a1c'), egfr: num('gx-egfr'), uacr: num('gx-uacr'), lvef: num('gx-lvef') };
    GX_FLAGS.forEach(function(id){ d[id.slice(3)] = ck(id); });
    var glu = num('gx-glu');
    d.isNew = (rxDate('gx-rxdate') || new Date()) >= GX_NEW_FROM;
    d.any = d.sglt2 || d.dpp4 || d.ins;
    d.six = (d.sglt2 && d['sglt2-6']) || (d.dpp4 && d['dpp4-6']) || (d.ins && d['ins-6']);
    d.hist = d.naive || d.met || d.su || d.any || d.glp1;
    d.unctl = d.unctl || (isNum(d.a1c) && d.a1c > 8.5);
    d.evt = d.mi || d.pci || d.revasc || d.stroke;
    d.evt2 = d.tia || d.pad;
    var glp = gxGlp(d), sg = gxSglt2(d), kd = gxCkd(d), hf = gxHf(d), miss = [];
    if (!d.dm && !d.t1) miss.push('糖尿病病史');
    if (!isNum(d.a1c)) miss.push('HbA1c');
    if (!d.hist) miss.push('用藥史');
    GX_STATE = { ver: d.isNew ? 'new' : 'old', glp: glp, sglt2: sg, ckd: kd, hf: hf, miss: miss, a1c: d.a1c, dm: d.dm || d.t1 };
    var verTxt = d.isNew ? '116/1/1 起新版條文' : '現行條文（至 115/12/31）';
    $('glucoserx-result').innerHTML =
      rxCard(glp.st, 'GLP-1（糖尿病）', esc(glp.txt), '採用 ' + verTxt + '，依' + (rxDate('gx-rxdate') ? '開立日期' : '今天日期') + '判定。', true, glp.label) +
      rxCard(sg.st, 'SGLT-2（糖尿病）', esc(sg.txt), '', false, sg.label) +
      rxCard(kd.st, 'SGLT-2（慢性腎臟病）', esc(kd.txt), '不論有無糖尿病，條件全部符合即可。', false, kd.label) +
      rxCard(hf.st, 'SGLT-2（心衰竭）', esc(hf.txt), '不論有無糖尿病，條件全部符合即可。', false, hf.label);

    // 糖尿病與用藥史已知，且 HbA1c 有值或不需要 HbA1c 就能判定；或腎臟病、心衰竭途徑已符合，才開放複製
    var dmOk = GX_STATE.dm && (d.t1 || d.hist) && (isNum(d.a1c) || glp.st !== 'na');
    var ok = dmOk || kd.st === 'yes' || hf.st === 'yes';
    if (ok) {
      var vals = [];
      if (isNum(d.a1c)) vals.push('HbA1c ' + rxFmt(d.a1c) + '%');
      if (isNum(glu)) vals.push('空腹血糖 ' + rxFmt(glu));
      if (isNum(d.egfr)) vals.push('eGFR ' + rxFmt(d.egfr));
      if (isNum(d.uacr)) vals.push('UACR ' + rxFmt(d.uacr));
      if (isNum(d.lvef)) vals.push('LVEF ' + rxFmt(d.lvef) + '%');
      var out = [];
      if (dmOk) out.push('GLP-1 ' + glp.label + '（' + (d.isNew ? '116/1/1 起條文' : '115/12/31 前條文') + '）', 'SGLT-2 ' + sg.label);
      if (kd.st !== 'na' || kd.label === '需確認') out.push('SGLT-2 慢性腎臟病 ' + kd.label);
      if (hf.st !== 'na' || hf.label === '需確認') out.push('SGLT-2 心衰竭 ' + hf.label);
      COPY.glucoserx = '降血糖給付判定' + (vals.length ? '｜' + vals.join('、') : '') + '｜' + out.join('｜');
    }
    glucoserxShow(ok);
  }
  function glucoserxShow(ok){
    var btn = CD.querySelector('[data-copy="glucoserx"]');
    if (btn) { btn.disabled = !ok; btn.classList.remove('done'); btn.textContent = '複製結果'; }
    if (!ok) COPY.glucoserx = '';
    renderSummary();
    saveState();
  }
  bind(['gx-date','gx-rxdate','gx-a1c','gx-glu','gx-egfr','gx-uacr','gx-lvef'].concat(GX_FLAGS), calcGlucoseRx);
  // 勾「已滿 6 個月」就代表目前正在用；取消用藥時一併取消
  ['gx-sglt2','gx-dpp4','gx-ins'].forEach(function(id){
    $(id + '-6').addEventListener('change', function(){ if (ck(id + '-6') && !ck(id)) { $(id).checked = true; calcGlucoseRx(); } });
    $(id).addEventListener('change', function(){ if (!ck(id) && ck(id + '-6')) { $(id + '-6').checked = false; calcGlucoseRx(); } });
  });
  calcGlucoseRx();
  RESETTERS.glucoserx = function(){ rxReset('glucoserx', calcGlucoseRx); };

  /* ======================================================
     B 型肝炎用藥給付
     ====================================================== */
  var HB_RESTRICT = 'Fofnir、Hepwin、Sebivo、Ricovir、Hepuri、Virclean、Teno B、Tenof、Viread、Livepro、Lamidine、Hepar-Pro、Hepato-Ease、Barazer、Becavir';

  function hbvrxShow(ok){
    var btn = CD.querySelector('[data-copy="hbvrx"]');
    if (btn) { btn.disabled = !ok; btn.classList.remove('done'); btn.textContent = '複製結果'; }
    if (!ok) { COPY.hbvrx = ''; COPY_MORE.hbvrx = ''; }
    renderSummary();
    saveState();
  }

  function calcHbvRx(){
    var age = num('hb-age'), uln = num('hb-uln'), a1 = num('hb-alt1'), a2 = num('hb-alt2'), ast = num('hb-ast'), plt = num('hb-plt'), bil = num('hb-bil'), pt = num('hb-pt');
    var dnaRaw = num('hb-dna');
    var und = ck('hb-dnaUnd');
    var dna = und ? 0 : dnaRaw;
    var dnaDet = !und && isNum(dnaRaw) && dnaRaw > 0;
    var bx = Number($('hb-bx').value || 0);
    var x1 = (isNum(a1) && isNum(uln) && uln > 0) ? a1 / uln : NaN;
    var x2 = (isNum(a2) && isNum(uln) && uln > 0) ? a2 / uln : NaN;
    var gapM = rxMonths(rxDate('hb-date2'), rxDate('hb-date1'));
    $('hb-altLine').textContent = 'ALT 倍數：最近 ' + (isNum(x1) ? x1.toFixed(2) + ' X' : '－') + '　另一次 ' + (isNum(x2) ? x2.toFixed(2) + ' X' : '－') +
      (isNum(gapM) ? '　｜　兩次間隔 ' + gapM.toFixed(1) + ' 個月' + (gapM < 0 ? '（前次日期晚於最近，請核對）' : gapM >= 3 && gapM <= 6 ? '（符合 3 至 6 個月）' : '（不在 3 至 6 個月內）') : '');

    var fs = num('hb-fs'), arfi = num('hb-arfi');
    var fib4 = (isNum(age) && isNum(ast) && isNum(plt) && isNum(a1) && plt > 0 && a1 > 0) ? (age * ast) / (plt * Math.sqrt(a1)) : NaN;
    var F4 = bx >= 4 || (isNum(fs) && fs >= 12) || (isNum(arfi) && arfi >= 1.98);
    var F3 = F4 || bx >= 3 || (isNum(fs) && fs >= 9.5) || (isNum(arfi) && arfi >= 1.81) || (isNum(fib4) && fib4 >= 3.25);
    var F2 = F3 || bx >= 2 || (isNum(fs) && fs >= 8) || (isNum(arfi) && arfi >= 1.5) || (isNum(fib4) && fib4 >= 2.1);
    var fLabel = F4 ? '≥F4（肝硬化等級）' : F3 ? '≥F3' : F2 ? '≥F2' : '未達 F2';
    $('hb-fibLine').textContent = 'FIB-4：' + (isNum(fib4) ? fib4.toFixed(2) : '－（需年齡、AST、ALT、血小板）') + '　判定纖維化 ' + fLabel;

    var hbsag = ck('hb-hbsag'), six = ck('hb-hbsag6'), e = $('hb-eag').value;
    var items = [];
    function add(st, title, detail){ items.push({ st:st, title:title, detail:detail }); }

    var decomp = (isNum(bil) && bil >= 2) || (isNum(pt) && pt >= 3);
    if (hbsag && decomp) add('yes', '代償不全（第 1 項）',
      [isNum(bil) && bil >= 2 && '總膽紅素 ≥2.0', isNum(pt) && pt >= 3 && 'PT 延長 ≥3 秒'].filter(Boolean).join('、') +
      '。藥物：lamivudine 100 mg、entecavir 1.0 mg、telbivudine、TDF、TAF。療程：' +
      (e === 'P' ? '治療至 e 抗原轉陰再 12 個月' : e === 'N' ? '至少 2 年，DNA 連續 3 次（間隔 6 個月）測不到停藥，每次最多 36 個月' : '依 HBeAg 決定') + '。');

    var lcDx = F4 || (ck('hb-usLc') && (ck('hb-usVar') || ck('hb-usSpl') || (isNum(plt) && plt < 120))) || ck('hb-ctLc');
    if (hbsag && lcDx && dnaDet) add('yes', '肝硬化，可長期使用（第 2(5) 項）', 'HBsAg（＋）、可測到 HBV DNA，且符合肝硬化診斷（切片 F4、超音波條件、肝硬度 Fibroscan ≥12 或 ARFI ≥1.98，或 CT／MRI）。');
    else if (hbsag && lcDx && !dnaDet) add('no', '肝硬化長期使用（第 2(5) 項）', '肝硬化成立，但需可檢驗到血清 HBV DNA。');
    else if (hbsag && ck('hb-usLc') && !lcDx) add('no', '肝硬化長期使用（第 2(5) 項）', '超音波肝硬化需合併靜脈曲張、脾腫大或血小板 <120,000/µL。');

    if (hbsag && e === 'P') {
      if (!six) add('na', 'HBeAg 陽性（第 3 項）', '需 HBsAg（＋）超過 6 個月（或 IgM anti-HBc 陰性）。');
      else if (isNum(x1) && x1 >= 5) add('yes', 'HBeAg 陽性：ALT ≥5X（第 3(1) 項）', '療程：治療至 e 抗原轉陰，再給付最多 12 個月。');
      else if (isNum(x1) && x1 >= 2 && dna >= 20000) add('yes', 'HBeAg 陽性：2X ≤ALT <5X，DNA ≥20,000（第 3(2) 項）', '療程：治療至 e 抗原轉陰，再給付最多 12 個月。');
      else if (F3 && x1 > 1 && x2 > 1 && ck('hb-gap3') && dna >= 20000) add('yes', 'HBeAg 陽性：纖維化 ≥F3（第 3(3) 項）', '半年內兩次 ALT >ULN（間隔滿 3 個月）、DNA ≥20,000。療程：至 e 抗原轉陰再 12 個月。');
      else add('no', 'HBeAg 陽性（第 3 項）', (function(){
        var r = [];
        if (!isNum(x1)) r.push('缺 ALT');
        else if (x1 < 2) r.push('ALT ' + x1.toFixed(2) + 'X <2X');
        else if (dna < 20000 || !isNum(dna)) r.push('DNA 未達 20,000');
        if (isNum(x1) && x1 > 1 && dna >= 20000 && !F3) r.push('纖維化未達 F3');
        if (F3 && !(x2 > 1 && ck('hb-gap3'))) r.push('F3 條款需半年內兩次 ALT >ULN 且間隔滿 3 個月');
        return r.join('；') + '。';
      })());
    }

    var restricted = false;
    if (hbsag && e === 'N') {
      var dur = '療程至少 2 年，DNA 連續 3 次（間隔 6 個月）測不到停藥，每次最多給付 36 個月。';
      var twice2 = isNum(x2) && x2 >= 2 && ck('hb-gap3');
      if (!six) add('na', 'HBeAg 陰性（第 4 項）', '需 HBsAg（＋）超過 6 個月（或 IgM anti-HBc 陰性）。');
      else if (isNum(x1) && x1 >= 2 && dna >= 2000) {
        if (twice2) add('yes', 'HBeAg 陰性：ALT ≥2X，DNA ≥2,000（第 4(1) 項）', '半年內兩次 ALT ≥2X，所有品項皆可。' + dur);
        else { restricted = true; add('part', 'HBeAg 陰性：ALT ≥2X 一次，DNA ≥2,000（第 4(1) 項）', '只有一次 ALT ≥2X：' + HB_RESTRICT + ' 不可用（需半年內兩次、間隔 3 個月）。可用 Baraclude 等未列名 entecavir、Vemlidy（TAF）。' + dur); }
      } else if (F2 && x1 > 1 && x2 > 1 && ck('hb-gap3') && dna >= 20000) {
        if (F3) add('yes', 'HBeAg 陰性：纖維化 ≥F3（第 4(2) 項）', '半年內兩次 ALT >ULN、DNA ≥20,000，所有品項皆可。' + dur);
        else { restricted = true; add('part', 'HBeAg 陰性：纖維化 F2（第 4(2) 項）', '纖維化 ≥F2 未達 F3：' + HB_RESTRICT + ' 不可用（需 ≥F3）。可用 Baraclude 等未列名 entecavir、Vemlidy（TAF）。' + dur); }
      } else add('no', 'HBeAg 陰性（第 4 項）', (function(){
        var r = [];
        if (!isNum(x1)) r.push('缺 ALT');
        else if (x1 < 2 && !(F2 && x1 > 1)) r.push('ALT ' + x1.toFixed(2) + 'X');
        if (isNum(x1) && x1 >= 2 && !(dna >= 2000)) r.push('DNA 未達 2,000');
        if (isNum(x1) && x1 > 1 && x1 < 2) {
          if (!F2) r.push('纖維化未達 F2');
          if (!(x2 > 1 && ck('hb-gap3'))) r.push('需半年內兩次 ALT >ULN 且間隔滿 3 個月');
          if (!(dna >= 20000)) r.push('DNA 未達 20,000');
        }
        return (r.join('；') || '未符合') + '。';
      })());
    }

    if (hbsag && ck('hb-preg')) {
      if (dna >= 200000) add('yes', '懷孕（第 2(7) 項）', 'DNA ≥2×10⁵ IU/mL，懷孕滿 27 週起可用 telbivudine、TDF 或 TAF，至產後 4 週。');
      else add('no', '懷孕（第 2(7) 項）', '需 HBV DNA ≥2×10⁵ IU/mL。');
    }
    if (hbsag && ck('hb-hcc')) add(dnaDet ? 'yes' : 'no', '肝癌根除性治療後（第 2(8) 項）', dnaDet ? '可檢驗到 HBV DNA，可長期使用至肝癌復發且無法再根除。' : '需可檢驗到血清 HBV DNA。');
    if (ck('hb-immuno')) add('part', '化療或免疫抑制（第 2(9) 項）', '預防性用藥依藥物種類與 HBsAg／anti-HBc 狀態判定，請對照 10.7.3 第 2(9) 項條文。');

    var head, headSt;
    var yes = items.filter(function(i){ return i.st === 'yes'; }), part = items.filter(function(i){ return i.st === 'part'; });
    if (!hbsag) { headSt = 'na'; head = '請勾選 HBsAg（＋）'; }
    else if (items.some(function(i){ return i.title.indexOf('肝硬化，可長期') !== -1 || i.title.indexOf('代償不全') !== -1; })) { headSt = 'yes'; head = '符合，可長期或優先給付'; }
    else if (yes.length) { headSt = 'yes'; head = '符合健保給付'; }
    else if (part.length) { headSt = 'part'; head = restricted ? '符合，但品項受限' : '需確認'; }
    else if (!e && !items.length) { headSt = 'na'; head = '請選擇 HBeAg'; }
    else { headSt = 'no'; head = '目前未符合'; }

    var drugsHtml = restricted ?
      '<div class="drugs"><span class="drug ok">Entecavir 0.5 mg<small>未列名品項，如 Baraclude</small></span><span class="drug ok">TAF 25 mg<small>Vemlidy</small></span><span class="drug off">TDF 300 mg<small>Viread 等列名品項</small></span></div>' :
      '<div class="drugs"><span class="drug ' + (headSt === 'yes' ? 'ok' : '') + '">Entecavir 0.5 mg<small>代償不全 1.0 mg</small></span><span class="drug ' + (headSt === 'yes' ? 'ok' : '') + '">TDF 300 mg<small>Viread 等</small></span><span class="drug ' + (headSt === 'yes' ? 'ok' : '') + '">TAF 25 mg<small>Vemlidy</small></span></div>';

    var cards = [];
    cards.push(
      '<div class="rx-card lead">' +
      '<div class="score rx-verdict st-' + headSt + '" style="font-size:24px;margin:0 0 6px;color:var(--teal-dark)">' + esc(head) + '</div>' +
      '<p style="font-size:13px;color:var(--muted)">HBeAg ' + (e === 'P' ? '陽性' : e === 'N' ? '陰性' : '未選') +
      '　｜　ALT ' + (isNum(x1) ? x1.toFixed(2) + ' X ULN' : '－') + (isNum(x2) ? '／' + x2.toFixed(2) + ' X' : '') +
      '　｜　HBV DNA ' + (und ? '測不到' : (isNum(dnaRaw) ? rxFmt(dnaRaw) + ' IU/mL' : '－')) +
      '　｜　纖維化 ' + fLabel + (isNum(fib4) ? '（FIB-4 ' + fib4.toFixed(2) + '）' : '') + '</p></div>'
    );
    cards.push(
      '<div class="rx-card"><div class="rx-card-head"><h4>逐條比對</h4></div>' +
      (items.length ? items.map(function(i){ return rxRule(i.st, i.title, i.detail); }).join('') : '') + '</div>'
    );
    cards.push(
      '<div class="rx-card"><div class="rx-card-head"><h4>可用藥物</h4></div>' + drugsHtml +
      '<div class="rx-why">纖維化門檻：F2＝Fibroscan ≥8 kPa、ARFI ≥1.5、FIB-4 ≥2.1；F3＝≥9.5、≥1.81、≥3.25；F4＝≥12、≥1.98。</div></div>'
    );

    $('hbvrx-result').innerHTML = cards.join('');

    if (hbsag) {
      COPY.hbvrx = 'B 肝用藥給付判定：' + head + '｜HBeAg ' + (e === 'P' ? '陽性' : e === 'N' ? '陰性' : '未選') +
        (isNum(a1) ? '｜ALT ' + rxFmt(a1) +
          (isNum(a2) ? '、前次 ' + rxFmt(a2) + ($('hb-date2').value ? '（' + $('hb-date2').value + '）' : '') : '') +
          (isNum(gapM) ? '，間隔 ' + gapM.toFixed(1) + ' 個月' : '') : '') +
        '｜HBV DNA ' + (und ? '測不到' : (isNum(dnaRaw) ? rxFmt(dnaRaw) + ' IU/mL' : '－')) + '｜纖維化 ' + fLabel +
        '｜符合條件：' + (items.filter(function(i){ return i.st === 'yes' || i.st === 'part'; })
          .map(function(i){ return i.title + (i.st === 'part' ? '（品項受限）' : ''); }).join('、') || '無');
      COPY_MORE.hbvrx =
        (items.length ? '逐條比對：\n' + items.map(function(i){
          return '・［' + (i.st === 'part' ? '受限' : RX_LABEL[i.st]) + '］' + i.title + '：' + plain(i.detail);
        }).join('\n') : '逐條比對：' + head + '。') +
        '\n可用藥物：' + (restricted ? 'Entecavir 0.5 mg（未列名品項，如 Baraclude）、TAF 25 mg（Vemlidy）；TDF 300 mg 等列名品項不可用。' :
          headSt === 'yes' ? 'Entecavir 0.5 mg（代償不全 1.0 mg）、TDF 300 mg（Viread 等）、TAF 25 mg（Vemlidy）。' : '目前未符合給付。');
    }
    hbvrxShow(!!hbsag);
  }

  var HB_FIELDS = ['hb-age','hb-uln','hb-alt1','hb-alt2','hb-ast','hb-plt','hb-dna','hb-fs','hb-arfi','hb-bx','hb-bil','hb-pt','hb-eag',
    'hb-hbsag','hb-hbsag6','hb-gap3','hb-dnaUnd','hb-usLc','hb-usVar','hb-usSpl','hb-ctLc','hb-preg','hb-hcc','hb-immuno'];
  // 兩次檢驗日期都填了，就依間隔自動勾選「間隔滿 3 個月（半年內）」；之後仍可手動改勾
  ['hb-date1', 'hb-date2'].forEach(function(id){
    $(id).addEventListener('input', function(){
      var g = rxMonths(rxDate('hb-date2'), rxDate('hb-date1'));
      if (isNum(g)) $('hb-gap3').checked = g >= 3 && g <= 6;
      calcHbvRx();
    });
  });
  bind(HB_FIELDS, calcHbvRx);
  calcHbvRx();

  RESETTERS.hbvrx = function(){
    var panel = $('panel-hbvrx');
    panel.querySelectorAll('input[type=number]').forEach(function(el){ el.value = ''; el.classList.remove('invalid'); });
    panel.querySelectorAll('input[type=text], input[type=date]').forEach(function(el){ el.value = ''; el.classList.remove('invalid'); });
    panel.querySelectorAll('input[type=checkbox]').forEach(function(el){ el.checked = false; });
    panel.querySelectorAll('select').forEach(function(el){ el.selectedIndex = 0; });
    panel.querySelectorAll('.field-err').forEach(function(el){ el.textContent = ''; el.hidden = true; });
    $('hb-uln').value = '40';
    calcHbvRx();
    var first = panel.querySelector('select, input');
    if (first) first.focus();
  };

  /* ======================================================
     用藥給付判定：檢驗截圖自動帶入
     以 Tesseract.js 在本機瀏覽器辨識文字，影像不會送出；
     辨識元件第一次使用時從 CDN 下載（約 5 MB），之後由瀏覽器快取。
     ====================================================== */
  var OCR_LIB = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  var ocrWorker = null, ocrBusy = false;

  function ocrLoadLib(){
    if (window.Tesseract) return Promise.resolve();
    return new Promise(function(ok, fail){
      var s = document.createElement('script');
      s.src = OCR_LIB; s.onload = ok; s.onerror = function(){ fail(new Error('lib')); };
      document.head.appendChild(s);
    });
  }
  function ocrGetWorker(){
    if (ocrWorker) return ocrWorker;
    ocrWorker = ocrLoadLib().then(function(){
      return Tesseract.createWorker(['eng', 'chi_tra'], 1, {
        logger: function(m){ if (ocrProgress) ocrProgress(m); }
      });
    }).catch(function(err){ ocrWorker = null; throw err; });
    return ocrWorker;
  }
  var ocrProgress = null;

  // 截圖字小時先放大並轉灰階。中文小字在不同放大倍率下時好時壞，所以準備兩種倍率各辨識一次再合併
  // 擦掉長的水平線：檢驗結果下方的底線會讓小數點被吃掉（0.90 認成 09、4.3 認成 43），
  // 表格框線也會干擾。每一列找連續的深色像素，長度超過約 3 個字寬的視為線條，塗成白色
  function ocrUnline(g, w, h, k){
    var d = g.getImageData(0, 0, w, h), p = d.data, min = Math.round(45 * k);
    for (var y = 0; y < h; y++) {
      var run = 0, row = y * w * 4;
      for (var x = 0; x <= w; x++) {
        var dark = x < w && p[row + x * 4] < 170;
        if (dark) { run++; continue; }
        if (run >= min) for (var j = x - run; j < x; j++) { var o = row + j * 4; p[o] = p[o + 1] = p[o + 2] = 255; }
        run = 0;
      }
    }
    g.putImageData(d, 0, 0);
  }
  function ocrPrepare(file){
    return new Promise(function(ok, fail){
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function(){
        var base = img.naturalWidth;
        var ks = [Math.max(1, Math.min(3, 2000 / base)), Math.max(1.3, Math.min(4, 2800 / base))];
        URL.revokeObjectURL(url);
        ok(ks.map(function(k){
          var c = document.createElement('canvas');
          c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
          var g = c.getContext('2d');
          g.imageSmoothingQuality = 'high';
          g.filter = 'grayscale(1)';
          g.drawImage(img, 0, 0, c.width, c.height);
          ocrUnline(g, c.width, c.height, k);
          return c;
        }));
      };
      img.onerror = function(){ URL.revokeObjectURL(url); fail(new Error('img')); };
      img.src = url;
    });
  }

  // 辨識文字的解析（數值、年齡、性別、日期）在 calc/ocr-parse.js
  var OCRP = calcOcrParse();
  var ocrNormalize = OCRP.ocrNormalize, ocrTable = OCRP.ocrTable, ocrDate = OCRP.ocrDate, OCR_READ = OCRP.OCR_READ;

  // 已手動改過的欄位不覆蓋，回傳是否有帶入
  function ocrSet(id, v){
    var el = $(id);
    if (!el || el.dataset.manual) return false;
    if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v);
    el.classList.add('ocr-filled');
    var flag = el.closest('.flag'); if (flag) flag.classList.add('ocr-filled');
    el.dispatchEvent(new Event(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', { bubbles: true }));
    return true;
  }
  function ocrClearMarks(panel){
    panel.querySelectorAll('.ocr-filled').forEach(function(el){ el.classList.remove('ocr-filled'); });
  }

  function ocrClean(v){
    Object.keys(v).forEach(function(k){
      if (v[k] === '' || v[k] === null || v[k] === undefined || (typeof v[k] === 'number' && isNaN(v[k]))) delete v[k];
    });
    return v;
  }
  // 同一天的截圖合併成一次檢驗，沒辨識到日期的併入最近一次；由新到舊排列
  function ocrMerge(list){
    var out = {};
    list.forEach(function(r){ Object.keys(r.v).forEach(function(k){ if (!(k in out)) out[k] = r.v[k]; }); });
    return out;
  }
  function ocrGroup(recs){
    var by = {}, undated = [];
    recs.forEach(function(r){ if (r.date) (by[r.date] = by[r.date] || []).push(r); else undated.push(r); });
    var dates = Object.keys(by).sort().reverse();
    if (!dates.length) return undated.length ? [{ date: '', v: ocrMerge(undated) }] : [];
    by[dates[0]] = by[dates[0]].concat(undated);
    return dates.map(function(d){ return { date: d, v: ocrMerge(by[d]) }; });
  }
  // 從最近一次往前找第一個有這項數值的檢驗
  function ocrFirst(groups, k){
    for (var i = 0; i < groups.length; i++) if (k in groups[i].v) return { val: groups[i].v[k], date: groups[i].date, i: i };
    return null;
  }
  function ocrResult(){
    var r = { got: [], kept: [], miss: [] };
    r.put = function(id, v, label){ (ocrSet(id, v) ? r.got : r.kept).push(label); };
    return r;
  }
  function ocrRound(v){ return Math.round(v * 10) / 10; }

  var LX_OCR = [['tc', 'lx-tc', 'Cholesterol'], ['tg', 'lx-tg', 'TG'], ['hdl', 'lx-hdl', 'HDL'], ['ldl', 'lx-ldl', 'LDL']];
  var OCR_APPLY = {
    lipidrx: function(groups){
      var r = ocrResult(), cur = groups[0], prev = null;
      // 前次：與最近一次相隔 ≥3 個月中最接近的一次；都不到 3 個月就取第二近的，讓畫面提示間隔不足
      for (var i = 1; i < groups.length && !prev; i++)
        if (rxMonths(rxYmd(groups[i].date), rxYmd(cur.date)) >= 3) prev = groups[i];
      if (!prev && groups.length > 1) prev = groups[1];
      if (cur.date) r.put('lx-date', cur.date, '本次日期 ' + cur.date);
      var sex = ocrFirst(groups, 'sex'), age = ocrFirst(groups, 'age');
      if (sex) r.put('lx-sex', sex.val, '性別 ' + (sex.val === 'M' ? '男' : '女'));
      if (age) r.put('lx-age', age.val, '年齡 ' + age.val); else r.miss.push('年齡');
      LX_OCR.forEach(function(f){
        if (f[0] in cur.v) r.put(f[1], cur.v[f[0]], f[2] + ' ' + cur.v[f[0]]); else r.miss.push(f[2]);
      });
      var waist = ocrFirst(groups, 'waist');
      if (waist) r.put('lx-waist', waist.val, '腰圍 ' + waist.val);
      if (prev) {
        if (prev.date) r.put('lx-date0', prev.date, '前次日期 ' + prev.date);
        LX_OCR.forEach(function(f){
          // 兩次辨識對不上時會刻意不帶入，前次缺的也要列出來，免得沒注意到空格
          if (f[0] in prev.v) r.put(f[1] + '0', prev.v[f[0]], '前次 ' + f[2] + ' ' + prev.v[f[0]]); else r.miss.push('前次 ' + f[2]);
        });
      }
      return r;
    },
    hbvrx: function(groups){
      var r = ocrResult(), cur = groups[0], prev = null;
      // 前次 ALT：優先取與最近一次相隔 3–6 個月的一次（「半年內兩次、間隔 3 個月以上」）
      var cands = groups.slice(1).filter(function(g){ return 'alt' in g.v; });
      cands.forEach(function(g){
        var m = rxMonths(rxYmd(g.date), rxYmd(cur.date));
        if (!prev && m >= 3 && m <= 6) prev = g;
      });
      if (!prev) prev = cands[0] || null;
      function from(x){ return x.date && x.date !== cur.date ? '（取自 ' + x.date + '）' : ''; }
      var age = ocrFirst(groups, 'age');
      if (age) r.put('hb-age', age.val, '年齡 ' + age.val); else r.miss.push('年齡');
      // HBsAg 任一次陽性就勾選；最早與最近一次陽性相隔 ≥6 個月，同時勾「持續超過 6 個月」
      var pos = groups.filter(function(g){ return g.v.sag === 'P'; });
      if (pos.length) {
        r.put('hb-hbsag', true, 'HBsAg（＋）');
        var span = rxMonths(rxYmd(pos[pos.length - 1].date), rxYmd(pos[0].date));
        if (span >= 6) r.put('hb-hbsag6', true, 'HBsAg 陽性相隔 ' + span.toFixed(1) + ' 個月');
      } else if (ocrFirst(groups, 'sag')) r.put('hb-hbsag', false, 'HBsAg（－）');
      var eag = ocrFirst(groups, 'eag');
      if (eag) r.put('hb-eag', eag.val, 'HBeAg ' + (eag.val === 'P' ? '陽性' : '陰性') + from(eag)); else r.miss.push('HBeAg');
      if (cur.date) r.put('hb-date1', cur.date, '最近日期 ' + cur.date);
      if ('alt' in cur.v) r.put('hb-alt1', ocrRound(cur.v.alt), 'ALT ' + ocrRound(cur.v.alt)); else r.miss.push('ALT');
      if (prev) {
        if (prev.date) r.put('hb-date2', prev.date, '前次日期 ' + prev.date);
        r.put('hb-alt2', ocrRound(prev.v.alt), '前次 ALT ' + ocrRound(prev.v.alt));
      }
      [['ast', 'hb-ast', 'AST'], ['plt', 'hb-plt', '血小板']].forEach(function(f){
        var x = ocrFirst(groups, f[0]);
        if (x) r.put(f[1], ocrRound(x.val), f[2] + ' ' + ocrRound(x.val) + from(x)); else r.miss.push(f[2]);
      });
      var dna = ocrFirst(groups, 'dna');
      if (dna && dna.val.und) {
        if (!$('hb-dna').dataset.manual) $('hb-dna').value = '';
        r.put('hb-dnaUnd', true, 'HBV DNA ' + dna.val.note + from(dna));
      } else if (dna) {
        ocrSet('hb-dnaUnd', false);
        r.put('hb-dna', dna.val.v, 'HBV DNA ' + rxFmt(dna.val.v) + (dna.val.note ? '（' + dna.val.note + '）' : '') + from(dna));
      } else r.miss.push('HBV DNA');
      var bil = ocrFirst(groups, 'bil');
      if (bil) r.put('hb-bil', bil.val, '總膽紅素 ' + bil.val + from(bil));
      var fs = ocrFirst(groups, 'fs');
      if (fs) r.put('hb-fs', fs.val, 'Fibroscan ' + fs.val + from(fs));
      return r;
    },
    cvrisk: function(groups){
      var r = ocrResult();
      if (groups[0].date) r.put('cv-date', groups[0].date, '檢驗日期 ' + groups[0].date);
      var sex = ocrFirst(groups, 'sex'), age = ocrFirst(groups, 'age');
      if (sex) r.put('cv-sex', sex.val, '性別 ' + (sex.val === 'M' ? '男' : '女'));
      if (age) r.put('cv-age', age.val, '年齡 ' + age.val);
      [['tc', 'cv-tc', '總膽固醇', 0], ['hdl', 'cv-hdl', 'HDL', 0], ['ldl', 'cv-ldl', 'LDL', 0], ['egfr', 'cv-egfr', 'eGFR', 0], ['a1c', 'cv-a1c', 'HbA1c', 1]].forEach(function(f){
        var x = ocrFirst(groups, f[0]);
        if (!x) { if (f[0] !== 'a1c') r.miss.push(f[2]); return; }
        var val = f[3] ? Math.round(x.val * 10) / 10 : Math.round(x.val);
        r.put(f[1], val, f[2] + ' ' + val + ocrFrom(x, groups));
      });
      return r;
    },
    glucoserx: function(groups){
      var r = ocrResult();
      if (groups[0].date) r.put('gx-date', groups[0].date, '檢驗日期 ' + groups[0].date);
      [['a1c', 'gx-a1c', 'HbA1c', 10], ['glu', 'gx-glu', '空腹血糖', 1], ['egfr', 'gx-egfr', 'eGFR', 1], ['uacr', 'gx-uacr', 'UACR', 10]].forEach(function(f){
        var x = ocrFirst(groups, f[0]);
        if (!x) { if (f[0] === 'a1c') r.miss.push(f[2]); return; }
        var val = Math.round(x.val * f[3]) / f[3];
        r.put(f[1], val, f[2] + ' ' + val + ocrFrom(x, groups));
      });
      return r;
    },
    ckd: function(groups){
      var r = ocrResult();
      if (groups[0].date) r.put('ckd-date', groups[0].date, '檢驗日期 ' + groups[0].date);
      var sex = ocrFirst(groups, 'sex'), age = ocrFirst(groups, 'age');
      if (sex) r.put('ckd-sex', sex.val, '性別 ' + (sex.val === 'M' ? '男' : '女'));
      if (age) r.put('ckd-age', age.val, '年齡 ' + age.val);
      [['cr', 'ckd-cr', '肌酸酐', 100], ['egfr', 'ckd-egfr', 'eGFR', 1], ['uacr', 'ckd-uacr', 'UACR', 10]].forEach(function(f){
        var x = ocrFirst(groups, f[0]);
        if (!x) { if (f[0] === 'cr') r.miss.push(f[2]); return; }
        var val = Math.round(x.val * f[3]) / f[3];
        r.put(f[1], val, f[2] + ' ' + val + ocrFrom(x, groups));
      });
      return r;
    },
    mets: function(groups){
      var r = ocrResult();
      if (groups[0].date) r.put('ms-date', groups[0].date, '檢驗日期 ' + groups[0].date);
      var sex = ocrFirst(groups, 'sex');
      if (sex) r.put('ms-sex', sex.val, '性別 ' + (sex.val === 'M' ? '男' : '女'));
      [['glu', 'ms-glu', '空腹血糖', 0], ['tg', 'ms-tg', 'TG', 0], ['hdl', 'ms-hdl', 'HDL', 0], ['waist', 'ms-waist', '腰圍', 1], ['a1c', 'ms-a1c', 'HbA1c', 1]].forEach(function(f){
        var x = ocrFirst(groups, f[0]);
        if (!x) { if (f[0] !== 'a1c' && f[0] !== 'waist') r.miss.push(f[2]); return; }
        var val = f[3] ? Math.round(x.val * 10) / 10 : Math.round(x.val);
        r.put(f[1], val, f[2] + ' ' + val + ocrFrom(x, groups));
      });
      return r;
    },
    // 單次計算的工具：各項取最近一次有的數值，不是同一天的會標出日期
    fib4: function(groups){
      var r = ocrResult();
      if (groups[0].date) r.put('fib-date', groups[0].date, '檢驗日期 ' + groups[0].date);
      [['age', 'fib-age', '年齡'], ['ast', 'fib-ast', 'AST'], ['alt', 'fib-alt', 'ALT'], ['plt', 'fib-plt', '血小板']].forEach(function(f){
        var x = ocrFirst(groups, f[0]);
        if (x) r.put(f[1], Math.round(x.val), f[2] + ' ' + Math.round(x.val) + ocrFrom(x, groups));
        else r.miss.push(f[2]);
      });
      return r;
    },
    rfactor: function(groups){
      var r = ocrResult();
      if (groups[0].date) r.put('rf-date', groups[0].date, '檢驗日期 ' + groups[0].date);
      [['alt', 'rf-alt', 'ALT'], ['alp', 'rf-alp', 'ALP'], ['altU', 'rf-alt-uln', 'ALT 正常上限'], ['alpU', 'rf-alp-uln', 'ALP 正常上限']].forEach(function(f){
        var x = ocrFirst(groups, f[0]);
        if (x) r.put(f[1], Math.round(x.val), f[2] + ' ' + Math.round(x.val) + ocrFrom(x, groups));
        else r.miss.push(f[2] + (/U$/.test(f[0]) ? '（報告上沒有參考值，請依檢驗所填寫）' : ''));
      });
      return r;
    },
    childpugh: function(groups){
      var r = ocrResult();
      if (groups[0].date) r.put('cp-date', groups[0].date, '檢驗日期 ' + groups[0].date);
      [['bil', 'cp-bili', '總膽紅素', 'mg/dL', function(v){ return v < 2 ? 1 : v <= 3 ? 2 : 3; }],
       ['alb', 'cp-alb', '白蛋白', 'g/dL', function(v){ return v > 3.5 ? 1 : v >= 2.8 ? 2 : 3; }],
       ['inr', 'cp-pt', 'INR', '', function(v){ return v < 1.7 ? 1 : v <= 2.3 ? 2 : 3; }]].forEach(function(f){
        var x = ocrFirst(groups, f[0]);
        if (!x) { r.miss.push(f[2]); return; }
        var v = Math.round(x.val * 100) / 100, pts = f[4](v), el = $(f[1]);
        var raw = f[2] + ' ' + v + (f[3] ? ' ' + f[3] : '');
        if (!el.dataset.manual) el.dataset.raw = raw;
        r.put(f[1], String(pts), raw + ' → ' + pts + ' 分' + ocrFrom(x, groups));
      });
      var todo = [['cp-ascites', '腹水'], ['cp-enceph', '肝性腦病變']].filter(function(f){ return !$(f[0]).value; }).map(function(f){ return f[1]; });
      if (todo.length) r.note = '請再選擇' + todo.join('與') + '，才會算出總分。';
      return r;
    },
    meld: function(groups){
      var r = ocrResult();
      if (groups[0].date) r.put('meld-date', groups[0].date, '檢驗日期 ' + groups[0].date);
      [['cr', 'meld-cr', '肌酸酐', 2], ['bil', 'meld-bili', '總膽紅素', 1], ['inr', 'meld-inr', 'INR', 2], ['na', 'meld-na', '鈉', 0]].forEach(function(f){
        var x = ocrFirst(groups, f[0]);
        if (!x) { r.miss.push(f[2]); return; }
        var p = Math.pow(10, f[3]), v = Math.round(x.val * p) / p;
        r.put(f[1], v, f[2] + ' ' + v + ocrFrom(x, groups));
      });
      return r;
    }
  };
  function ocrFrom(x, groups){ return x.date && groups.length > 1 && x.i > 0 ? '（取自 ' + x.date + '）' : ''; }

  // 已辨識的截圖依工具累加，直到按「重設」；gen 用來丟掉重設前還在辨識的結果
  var ocrRecs = {}, ocrGen = {}, ocrQueue = [];
  Object.keys(OCR_READ).forEach(function(t){ ocrRecs[t] = []; ocrGen[t] = 0; });
  function ocrSay(tool, cls, html){
    var box = CD.querySelector('.rx-ocr[data-ocr="' + tool + '"]');
    box.className = 'rx-ocr ' + cls;
    box.querySelector('.rx-ocr-msg').innerHTML = html;
  }

  function ocrShow(tool, info){
    if (info.lib) return ocrSay(tool, 'fail', '辨識元件載入失敗：需要連上網路下載（第一次約 5 MB），請確認網路後再試。');
    var recs = ocrRecs[tool], groups = ocrGroup(recs);
    var bad = info.bad ? '有 ' + info.bad + ' 張圖片讀取或辨識失敗，請換一張截圖再試。' : '';
    if (!groups.length) { if (bad) ocrSay(tool, 'fail', bad); return; }
    ocrClearMarks($('panel-' + tool));
    var r = OCR_APPLY[tool](groups);
    if (!r.got.length && !r.kept.length)
      return ocrSay(tool, 'fail', bad + '沒有辨識到可帶入的數值。請確認截圖清楚、包含項目名稱，或直接手動輸入。');
    var head = '已讀取 ' + recs.length + ' 張截圖' +
      (groups.length > 1 ? '，共 ' + groups.length + ' 次檢驗（' + groups.map(function(g){ return g.date || '日期未辨識'; }).join('、') + '）' :
        groups[0].date ? '（' + groups[0].date + '）' : '') + '。';
    ocrSay(tool, 'done', esc(head) + esc(bad) +
      (r.got.length ? '已帶入（黃底欄位）：<b>' + esc(r.got.join('、')) + '</b>。' : '') +
      (r.kept.length ? '保留手動修改的欄位（辨識值未帶入）：' + esc(r.kept.join('、')) + '。' : '') +
      (r.miss.length ? '未辨識：' + esc(r.miss.join('、')) + '。' : '') +
      (r.note ? '<b>' + esc(r.note) + '</b>' : '') +
      (recs.some(function(x){ return !x.date; }) && $('panel-' + tool).querySelector('input[type=date]') ? '有截圖沒辨識到檢驗日期，已併入最近一次，請核對日期欄位。' : '') +
      '');
  }

  // 多張截圖依序辨識（同一個 worker 不能並行）；辨識中再貼上或拖進來的排進佇列
  function ocrRun(tool, files){
    files = [].filter.call(files || [], function(f){ return f && /^image\//.test(f.type); });
    if (!files.length) return;
    files.forEach(function(f){ ocrQueue.push({ tool: tool, file: f, gen: ocrGen[tool] }); });
    if (ocrBusy) return;
    ocrBusy = true;
    var info = {};
    function next(){
      var job = ocrQueue.shift();
      if (!job) return Promise.resolve();
      var t = job.tool, k = ocrRecs[t].length + 1, pass = 0;
      var left = ocrQueue.filter(function(q){ return q.tool === t; }).length;
      var tail = left ? '（後面還有 ' + left + ' 張）' : '';
      info[t] = info[t] || { bad: 0, lib: false };
      ocrSay(t, 'busy', window.Tesseract ? '辨識第 ' + k + ' 張截圖…' + tail : '準備辨識元件中…（第一次使用需下載約 5 MB）');
      ocrProgress = function(m){
        if (m.status === 'recognizing text') ocrSay(t, 'busy', '辨識第 ' + k + ' 張截圖… ' + Math.round((pass + m.progress) / 2 * 100) + '%' + tail);
      };
      return Promise.all([ocrGetWorker(), ocrPrepare(job.file)]).then(function(r){
        var worker = r[0], texts = [];
        return r[1].reduce(function(p, c){
          return p.then(function(){ pass = texts.length; return worker.recognize(c); }).then(function(res){ texts.push(ocrTable(res.data) || res.data.text || ''); });
        }, Promise.resolve()).then(function(){
          if (job.gen !== ocrGen[t]) return;
          var text = ocrNormalize(texts.join('\n'));          var lines = text.split(/\n+/).map(function(l){ return l.trim(); }).filter(Boolean);
          // 檢驗總覽：同一份報告交給各工具讀取，再各自帶入
          if (t === 'overview') { ovRead(text, lines); ocrRecs.overview.push({}); return; }
          ocrRecs[t].push({ date: ocrDate(lines), v: ocrClean(OCR_READ[t](text, lines)) });
        });
      }).catch(function(err){
        if (err && err.message === 'lib') {
          info[t].lib = true;
          ocrQueue = ocrQueue.filter(function(q){ return q.tool !== t; });
        } else info[t].bad++;
      }).then(next);
    }
    next().then(function(){
      ocrBusy = false; ocrProgress = null;
      Object.keys(info).forEach(function(t){ if (t === 'overview') ovFinish(info[t]); else ocrShow(t, info[t]); });
    });
  }

  CD.querySelectorAll('.rx-ocr').forEach(function(box){
    var tool = box.dataset.ocr, panel = $('panel-' + tool);
    var input = panel.querySelector('input[type=file]');
    panel.querySelector('[data-ocr-pick]').addEventListener('click', function(){ input.click(); });
    input.addEventListener('change', function(){
      var files = [].slice.call(input.files || []);
      input.value = '';   // 清掉，免得 saveState 存到檔名
      ocrRun(tool, files);
    });
    // 整個面板都可以拖放圖檔
    panel.addEventListener('dragover', function(e){
      if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') !== -1) { e.preventDefault(); panel.classList.add('drag'); }
    });
    panel.addEventListener('dragleave', function(e){ if (!panel.contains(e.relatedTarget)) panel.classList.remove('drag'); });
    panel.addEventListener('drop', function(e){
      var files = e.dataTransfer && e.dataTransfer.files;
      panel.classList.remove('drag');
      if (!files || !files.length) return;
      e.preventDefault();
      ocrRun(tool, files);
    });
    // 手動修改後就不再標示為自動帶入，之後再上傳也不覆蓋
    function manual(e){
      if (!e.isTrusted || !e.target.classList || e.target.type === 'file') return;
      e.target.classList.remove('ocr-filled');
      if (e.target.id) { e.target.dataset.manual = '1'; delete e.target.dataset.raw; }
      var flag = e.target.closest('.flag'); if (flag) flag.classList.remove('ocr-filled');
    }
    panel.addEventListener('input', manual);
    panel.addEventListener('change', manual);
    var reset = panel.querySelector('[data-reset]');
    var msg = box.querySelector('.rx-ocr-msg'), msg0 = msg.innerHTML;
    if (reset) reset.addEventListener('click', function(){
      ocrRecs[tool] = []; ocrGen[tool]++;
      ocrQueue = ocrQueue.filter(function(q){ return q.tool !== tool; });
      panel.querySelectorAll('[data-manual]').forEach(function(el){ delete el.dataset.manual; });
      panel.querySelectorAll('[data-raw]').forEach(function(el){ delete el.dataset.raw; });
      ocrClearMarks(panel); box.className = 'rx-ocr'; msg.innerHTML = msg0;
    });
  });

  /* ======================================================
     檢驗總覽（2026-12-20）
     一份抽血報告交給各工具既有的讀取（OCR_READ）與帶入（OCR_APPLY）函式，公式一律不重寫；
     共用欄位與病史推到各工具的欄位（手動改過的不覆蓋）。結果分三段：
     已判讀（工具已算出結果）、還差一點（有抽血數值、缺 1 至 2 項）、其他（收合）。
     ====================================================== */
  var OV_TOOLS = ['fib4', 'rfactor', 'childpugh', 'meld', 'ckd', 'cvrisk', 'mets', 'lipidrx', 'glucoserx', 'gbs'];
  var OV_TITLE = { fib4: 'FIB-4 肝纖維化', rfactor: 'R Factor 肝損傷型態', childpugh: 'Child-Pugh 肝硬化分級',
    meld: 'MELD-Na 肝硬化短期預後', ckd: '腎功能分期（eGFR／KDIGO）', cvrisk: '心血管風險', mets: '代謝症候群與 MASLD', lipidrx: '降血脂給付', glucoserx: '降血糖給付', gbs: 'Glasgow-Blatchford 上消化道出血', hbvrx: 'B 肝判定' };
  var OV_REQ = {
    fib4: [['fib-age', '年齡'], ['fib-ast', 'AST'], ['fib-alt', 'ALT'], ['fib-plt', '血小板']],
    rfactor: [['rf-alt', 'ALT'], ['rf-alp', 'ALP'], ['rf-alt-uln', 'ALT 正常上限'], ['rf-alp-uln', 'ALP 正常上限']],
    childpugh: [['cp-bili', '總膽紅素'], ['cp-alb', '白蛋白'], ['cp-pt', 'INR'], ['cp-ascites', '腹水'], ['cp-enceph', '肝性腦病變']],
    meld: [['meld-cr', '肌酸酐'], ['meld-bili', '總膽紅素'], ['meld-inr', 'INR'], ['meld-na', '鈉']],
    ckd: [['ckd-cr', '肌酸酐'], ['ckd-age', '年齡'], ['ckd-sex', '性別']],
    lipidrx: [['lx-ldl', 'LDL']]
  };
  // 至少有一項抽血數值才算「還差一點」，只填了年齡、性別的不算
  var OV_LAB = { fib4: ['fib-ast', 'fib-alt', 'fib-plt'], rfactor: ['rf-alt', 'rf-alp'], childpugh: ['cp-bili', 'cp-alb', 'cp-pt'],
    meld: ['meld-cr', 'meld-bili', 'meld-inr', 'meld-na'], ckd: ['ckd-cr', 'ckd-egfr', 'ckd-uacr'], cvrisk: ['cv-tc', 'cv-hdl', 'cv-egfr'], mets: ['ms-glu', 'ms-tg', 'ms-hdl'], lipidrx: ['lx-tc', 'lx-tg', 'lx-hdl'], glucoserx: ['gx-a1c', 'gx-glu'] };
  var OV_CVD_HINT = '已勾心血管疾病：請到降血脂給付頁補心血管細項（一年內心肌梗塞、多支血管阻塞等），起始值與目標才會正確；降血糖給付頁也要勾心血管事件細項，才能判定 GLP-1 的心血管途徑。';
  var ovHbv = false, ovTouched = {}, ovMode = 'staff';
  ocrRecs.overview = []; ocrGen.overview = 0;

  // 報告文字交給每個工具的讀取函式；有讀到檢驗數值的工具，記錄併入該工具的截圖紀錄
  function ovRead(text, lines){
    var date = ocrDate(lines), who = {};
    Object.keys(OCR_READ).forEach(function(t){
      var v = ocrClean(OCR_READ[t](text, lines));
      ['age', 'sex', 'waist'].forEach(function(k){ if (k in v && !(k in who)) who[k] = v[k]; });
      if (t === 'hbvrx') { if (!('sag' in v) && !('dna' in v)) return; ovHbv = true; }
      else if (!Object.keys(v).some(function(k){ return k !== 'age' && k !== 'sex' && k !== 'waist'; })) return;
      ocrRecs[t].push({ date: date, v: v });
      ovTouched[t] = 1;
    });
    [['age', 'ov-age'], ['sex', 'ov-sex'], ['waist', 'ov-waist']].forEach(function(f){
      if (f[0] in who && !$(f[1]).value) ocrSet(f[1], who[f[0]]);
    });
  }
  function ovIngest(raw){
    var text = ocrNormalize(String(raw || ''));
    var lines = text.split(/\n+/).map(function(l){ return l.trim(); }).filter(Boolean);
    if (!lines.length) return;
    ovRead(text, lines);
    ocrRecs.overview.push({});
    ovFinish({});
  }
  function ovFinish(info){
    if (info.lib) return ocrSay('overview', 'fail', '辨識元件載入失敗：需要連上網路下載（第一次約 5 MB），請確認網路後再試。');
    var touched = Object.keys(ovTouched);
    ovTouched = {};
    touched.forEach(function(t){ ocrShow(t, {}); });
    ovPush();
    ovRender();
    var s = ovState(), bad = info.bad ? '有 ' + info.bad + ' 張圖片讀取或辨識失敗，請換一張截圖再試。' : '';
    var names = function(list){ return list.map(function(t){ return OV_TITLE[t.tool || t]; }).join('、'); };
    if (!touched.length) return ocrSay('overview', 'fail', esc(bad) + '沒有辨識到可判讀的檢驗數值。請確認截圖清楚、包含項目名稱，或到各工具手動輸入。');
    ocrSay('overview', 'done', esc('已讀取 ' + ocrRecs.overview.length + ' 份報告。') + esc(bad) +
      (s.done.length ? '已判讀：<b>' + esc(names(s.done)) + '</b>。' : '') +
      (s.near.length ? '還差一點：' + esc(names(s.near)) + '。' : ''));
  }

  // 共用欄位推到各工具；手動改過的欄位（data-manual）不覆蓋，值相同不重算
  function ovSet(id, v){
    var el = $(id);
    if (!el || el.dataset.manual) return;
    if (el.type === 'checkbox') { if (el.checked === !!v) return; el.checked = !!v; }
    else { v = String(v); if (el.value === v) return; el.value = v; }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  // 由腎功能分期帶入：只填空白的，或之前就是由這裡帶入、還沒被改過的
  function ovAuto(id, v){
    var el = $(id);
    if (el.value !== '' && el.value !== el.dataset.ovAuto) return;
    el.dataset.ovAuto = String(v);
    ovSet(id, v);
  }
  function ovPush(){
    var val = function(id){ return $(id).value; }, on = function(id){ return $(id).checked; };
    var age = val('ov-age'), sex = val('ov-sex'), sbp = val('ov-sbp'), dbp = val('ov-dbp');
    if (age) ['fib-age', 'lx-age', 'cv-age', 'hb-age', 'ckd-age'].forEach(function(id){ ovSet(id, age); });
    if (sex) ['cv-sex', 'lx-sex', 'gbs-sex', 'ckd-sex'].forEach(function(id){ ovSet(id, sex); });
    if (sex) ovSet('ms-sex', sex);
    if (val('ov-waist')) { ovSet('lx-waist', val('ov-waist')); ovSet('ms-waist', val('ov-waist')); }
    if (sbp) { ovSet('cv-sbp', sbp); ovSet('ms-sbp', sbp); }
    if (dbp) ovSet('ms-dbp', dbp);
    if (val('ov-height')) { ovSet('cv-height', val('ov-height')); ovSet('ms-height', val('ov-height')); }
    if (val('ov-weight')) { ovSet('cv-weight', val('ov-weight')); ovSet('ms-weight', val('ov-weight')); }
    ovSet('cv-dm', on('ov-dm')); ovSet('lx-dm', on('ov-dm')); ovSet('ms-dmtx', on('ov-dm')); ovSet('gx-dm', on('ov-dm'));
    if (CKD_STATE) ovAuto('gx-egfr', CKD_STATE.egfr);
    if (val('ckd-uacr')) ovAuto('gx-uacr', val('ckd-uacr'));
    ovSet('cv-bptx', on('ov-htn')); ovSet('lx-htn', on('ov-htn')); ovSet('ms-bptx', on('ov-htn'));
    ovSet('cv-statin', on('ov-lipidtx')); ovSet('ms-lipidtx', on('ov-lipidtx'));
    ovSet('ms-fatty', on('ov-fatty'));
    // 病史沒勾視為不吸菸，心血管風險才不會一直缺「吸菸狀態」
    ovSet('cv-smoke', on('ov-smoke') ? 'Y' : 'N'); ovSet('lx-smoke', on('ov-smoke'));
    ovSet('cv-cvd', on('ov-cvd'));
    ovSet('lx-ckd', on('ov-ckd'));
    // 代謝症候群的血壓指標依國健署 130/85
    ovSet('lx-bpHigh', on('ov-htn') || (sbp !== '' && +sbp >= 130) || (dbp !== '' && +dbp >= 85));
    var h = parseFloat(val('ov-height')), w = parseFloat(val('ov-weight'));
    $('ov-bmi').textContent = h > 0 && w > 0 ? (w / Math.pow(h / 100, 2)).toFixed(1) : '—';
    $('ov-cvd-hint').textContent = on('ov-cvd') ? OV_CVD_HINT : '';
    $('ov-cvd-hint').hidden = !on('ov-cvd');
  }

  // 缺項說明：「補○○、○○即可判定」，中英文之間留半形空格
  function ovNeed(miss){
    var t = miss.join('、');
    return '補' + (/^[A-Za-z0-9]/.test(t) ? ' ' : '') + t + (/[A-Za-z0-9]$/.test(t) ? ' ' : '') + '即可判定';
  }
  function ovState(){
    var s = { done: [], near: [], other: [], hbv: ovHbv, cvdHint: $('ov-cvd').checked ? OV_CVD_HINT : '',
      // eGFR < 60：慢性腎臟病只提示建議勾選，不自動勾（需異常持續超過 3 個月才算 CKD）
      ckdHint: CKD_STATE && CKD_STATE.egfr < 60 && !$('ov-ckd').checked ?
        '腎功能 eGFR ' + CKD_STATE.egfr + '（低於 60）：慢性腎臟病建議勾選；需異常持續超過 3 個月才算，確認後請手動勾選。' : '' };
    OV_TOOLS.forEach(function(t){
      // 代謝症候群還缺項目時不算已判讀（MASLD 已判定的除外）
      var msOpen = t === 'mets' && MS_STATE && MS_STATE.mets === 'miss' && MS_STATE.masld !== 'yes' && MS_STATE.masld !== 'no';
      if (COPY[t] && !msOpen) { s.done.push(t); return; }
      if (t === 'gbs') { s.other.push(t); return; }
      var miss = t === 'cvrisk' ? (CV_MISS || []) : t === 'mets' ? (MS_STATE ? MS_STATE.miss : []) :
        t === 'glucoserx' ? (GX_STATE ? GX_STATE.miss : []) :
        OV_REQ[t].filter(function(f){ return $(f[0]).value === ''; }).map(function(f){ return f[1]; });
      var lab = OV_LAB[t].some(function(id){ return $(id).value !== ''; });
      // 血糖正常又沒有糖尿病的人，不必提醒補降血糖給付
      if (t === 'glucoserx' && GX_STATE && !GX_STATE.dm && !(GX_STATE.a1c >= 6.5)) lab = false;
      if (lab && miss.length && miss.length <= 2) s.near.push({ tool: t, text: ovNeed(miss) });
      else s.other.push(t);
    });
    return s;
  }

  // 病人版：白話一句，不放公式與各項數值
  function ovPlain(t){
    var c = CARD[t] || {}, g = c.grade;
    if (t === 'fib4') return '肝臟纖維化指數（FIB-4）' + c.value + '：' +
      ({ low: '纖維化風險低。', mid: '纖維化程度無法確定，建議再做肝臟彈性超音波。', high: '纖維化風險偏高，需要進一步檢查。' }[g] || '');
    if (t === 'rfactor') return '肝指數升高的型態：' +
      ({ hep: '以肝細胞受損為主。', chol: '以膽汁淤積為主。', mix: '肝細胞受損與膽汁淤積都有。' }[g] || '');
    if (t === 'childpugh') return '肝硬化嚴重度 ' + g + ' 級：' +
      ({ A: '肝功能還維持得不錯。', B: '肝功能中度受損，需要密切追蹤。', C: '肝功能明顯受損，需要積極治療。' }[g] || '');
    if (t === 'meld') return '肝硬化短期風險分數（MELD-Na）' + c.value + ' 分：' +
      ({ low: '短期風險低。', mid: '短期風險中等，需要定期追蹤。', high: '短期風險高，建議轉介醫學中心。', vhigh: '短期風險很高，需要醫學中心積極處理。' }[g] || '');
    if (t === 'ckd' && CKD_STATE) {
      var K = CKD_STATE, gi = CKD_G.indexOf(K.g);
      return '腎功能（eGFR）' + K.egfr + '：' + (gi <= 1 ? '腎功能正常或輕度下降' : gi <= 3 ? '腎功能中度下降' : '腎功能明顯下降') +
        (K.a === 'A2' || K.a === 'A3' ? '，尿液有白蛋白流失' : '') +
        (gi >= 2 || K.a === 'A2' || K.a === 'A3' ? '，需要定期追蹤腎功能，用藥前先告知醫師。' : '。') +
        (K.needUacr ? '建議加驗尿液白蛋白。' : '');
    }
    if (t === 'cvrisk') return '未來 10 年心血管疾病風險約 ' + c.value + '%：' +
      (g === 'high' ? '屬於較高風險，血壓、血脂、血糖都要好好控制。' : '目前風險不高，維持規律運動與均衡飲食。');
    if (t === 'mets' && MS_STATE) {
      var J = MS_STATE;
      return (J.mets === 'yes' ? '代謝症候群五項指標有 ' + J.bad.length + ' 項超標，符合代謝症候群，飲食、運動與體重都要一起調整。' :
        J.mets === 'no' ? '代謝症候群五項指標有 ' + J.bad.length + ' 項超標，未達代謝症候群。' : '代謝症候群還缺資料，暫時無法判定。') +
        (J.masld === 'yes' ? '脂肪肝合併代謝問題（MASLD），需要評估肝臟纖維化程度。' : '');
    }
    if (t === 'lipidrx') {
      // 目標可能帶括號（non-HDL-C），病人版只留 LDL 目標，「< 130」寫成「低於 130」
      var m = /LDL-C ([^（｜]+)（目標 (.+?)）(?:｜|$)/.exec(COPY.lipidrx || '');
      if (!m) return '';
      var goal = m[2].replace(/（.*/, '').trim().replace(/^<\s*/, '低於 ');
      return '壞膽固醇（LDL）' + m[1] + ' mg/dL，建議控制在' + (/^\d/.test(goal) ? ' ' : '') + goal + ' mg/dL。';
    }
    if (t === 'glucoserx' && GX_STATE) {
      var X = GX_STATE, ok = function(r){ return r.st === 'yes' || r.st === 'part'; };
      var say = function(r){ return ok(r) ? '符合健保給付條件' : r.st === 'na' ? '還要由醫師確認' : '目前不符合健保給付條件'; };
      var sg = ok(X.ckd) || ok(X.hf) ? { st: 'yes' } : X.sglt2;
      return (isNum(X.a1c) ? '糖化血色素 ' + rxFmt(X.a1c) + '%：' : '降血糖藥物給付：') +
        '腸泌素類藥物（GLP-1）' + say(X.glp) + '，排糖藥（SGLT-2）' + say(sg) + '，是否用藥由醫師評估。';
    }
    return OV_TITLE[t] + '：已完成評估，請和醫師討論結果。';
  }
  function ovCopy(mode){
    return ovState().done.map(function(t){ return mode === 'patient' ? ovPlain(t) : copyLine(t); }).filter(Boolean).join('\n');
  }

  function ovCard(t, body, cls){
    return '<button type="button" class="ov-card ' + cls + '" data-ov-go="' + t + '">' +
      '<span class="ov-name">' + esc(OV_TITLE[t]) + '</span>' + (body ? '<span class="ov-text">' + esc(body) + '</span>' : '') + '</button>';
  }
  function ovRender(){
    var s = ovState();
    var any = s.done.length || s.near.length || s.hbv;
    $('overview-hint').style.display = any ? 'none' : 'block';
    $('overview-result').style.display = any ? 'block' : 'none';
    $('ov-done').innerHTML = s.done.length ?
      s.done.map(function(t){ return ovCard(t, ovMode === 'patient' ? ovPlain(t) : COPY[t], 'done'); }).join('') :
      '<p class="ov-empty">還沒有工具算出結果</p>';
    $('ov-near-h').hidden = $('ov-near').hidden = !s.near.length;
    $('ov-near').innerHTML = s.near.map(function(x){ return ovCard(x.tool, x.text, 'near'); }).join('');
    $('ov-other').innerHTML = s.other.map(function(t){ return ovCard(t, '', 'other'); }).join('');
    $('ov-ckd-hint').textContent = s.ckdHint;
    $('ov-ckd-hint').hidden = !s.ckdHint;
    $('ov-hbv').hidden = !s.hbv;
    $('ov-hbv').innerHTML = s.hbv ? ovCard('hbvrx', '報告有 HBsAg 或 HBV DNA，數值已帶入，點此前往 B 肝判定', 'hbv') : '';
    var btn = CD.querySelector('[data-ov-copy]');
    if (btn) btn.disabled = !s.done.length;
  }

  ['ov-age', 'ov-sex', 'ov-waist', 'ov-sbp', 'ov-dbp', 'ov-height', 'ov-weight', 'ov-dm', 'ov-htn', 'ov-smoke', 'ov-cvd', 'ov-ckd', 'ov-lipidtx', 'ov-fatty'].forEach(function(id){
    var el = $(id);
    var run = function(){ ovPush(); ovRender(); };
    el.addEventListener('change', run);
    if (el.tagName !== 'SELECT' && el.type !== 'checkbox') el.addEventListener('input', run);
  });
  $('ov-read').addEventListener('click', function(){ ovIngest($('ov-text').value); });
  $('overview-result').addEventListener('click', function(e){
    var b = e.target && e.target.closest && e.target.closest('[data-ov-go]');
    if (b) switchTool(b.dataset.ovGo);
  });
  CD.querySelectorAll('[data-ov-mode]').forEach(function(b){
    b.addEventListener('click', function(){
      ovMode = b.dataset.ovMode;
      CD.querySelectorAll('[data-ov-mode]').forEach(function(x){ x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      var c = CD.querySelector('[data-ov-copy]');
      if (c) c.textContent = ovMode === 'patient' ? '複製病人版文字' : '複製病歷文字';
      ovRender();
    });
  });
  (function(){
    var btn = CD.querySelector('[data-ov-copy]');
    if (!btn) return;
    btn.addEventListener('click', function(){
      copyText(ovCopy(ovMode), function(){
        var label = btn.textContent;
        btn.classList.add('done'); btn.textContent = '已複製';
        setTimeout(function(){ btn.classList.remove('done'); btn.textContent = label; }, 1800);
      });
    });
  })();
  // 重設只清總覽自己的欄位與紀錄，各工具已帶入的數值保留（到各工具按重設才清）
  RESETTERS.overview = function(){
    ['ov-age', 'ov-sex', 'ov-waist', 'ov-sbp', 'ov-dbp', 'ov-height', 'ov-weight', 'ov-text'].forEach(function(id){
      var el = $(id); el.value = ''; delete el.dataset.manual; el.classList.remove('ocr-filled');
    });
    ['ov-dm', 'ov-htn', 'ov-smoke', 'ov-cvd', 'ov-ckd', 'ov-lipidtx', 'ov-fatty'].forEach(function(id){ $(id).checked = false; });
    ovHbv = false; ovTouched = {};
    $('ov-bmi').textContent = '—';
    $('ov-cvd-hint').hidden = true;
    $('ov-ckd-hint').hidden = true;
    ovRender();
    saveState();
  };

  // Ctrl+V 貼上截圖：只在有截圖面板的工具開啟時接手，可一次貼多張
  CD.addEventListener('paste', function(e){
    var items = (e.clipboardData && e.clipboardData.items) || [], files = [];
    for (var i = 0; i < items.length; i++) if (items[i].kind === 'file' && /^image\//.test(items[i].type)) files.push(items[i].getAsFile());
    if (!files.length) return;
    var panel = CD.querySelector('.tool-panel.active');
    if (!panel || !panel.querySelector('.rx-ocr')) return;
    e.preventDefault();
    ocrRun(panel.querySelector('.rx-ocr').dataset.ocr, files);
  });

  /* ======================================================
     給付規定視窗：內容在 rules.js（RX_RULES），含規定生效日與最後查核日
     ====================================================== */
  (function(){
    var overlay = $('rule-overlay'), closeBtn = $('rule-close'), opener = null;
    if (!overlay) return;
    function open(tool, btn){
      var r = typeof RX_RULES !== 'undefined' && RX_RULES[tool];
      if (!r) return;
      opener = btn;
      $('rule-meta').hidden = false;
      $('rule-title').textContent = r.title + '（' + r.code + '）';
      var ago = typeof rxCheckedAgo === 'function' ? rxCheckedAgo(r) : 0;
      $('rule-meta').innerHTML =
        '<b>規定生效日：</b>' + esc(r.effective) + '　｜　<b>最後查核：</b>' + esc(r.checked) +
        '（查核當天健保署未見更新的修訂）' +
        (ago > RX_STALE_DAYS ? '<br><b class="rule-stale">最後查核已經 ' + (ago === Infinity ? '很久' : ago + ' 天') + '，申報前請先到健保署確認有沒有新的修訂。</b>' : '') +
        (r.change ? '<br><b>這一版改了什麼：</b>' + esc(r.change) : '') +
        (r.source ? '<br><b>出處：</b><a href="' + esc(r.source.url) + '" target="_blank" rel="noopener">' + esc(r.source.label) + '</a>' :
          '<br><b>出處：</b>健保署' + esc(r.code));
      $('rule-body').innerHTML = r.sections.map(function(s){ return '<h4>' + esc(s.h) + '</h4>' + s.html; }).join('') +
        '<p class="rule-foot">以上是本工具判定時採用的條文重點，不是條文全文；申報前請以健保署公告與個案審查為準。</p>';
      overlay.hidden = false;
      $('rule-body').scrollTop = 0;
      closeBtn.focus();
    }
    function close(){ overlay.hidden = true; if (opener) opener.focus(); }
    /* 公式與 ※ 附註（2026-11-19）：不再以灰色小字放在畫面上，收進標題旁的「公式與文獻」按鈕，
       點開沿用給付規定視窗。結果區裡的附註不動。 */
    CD.querySelectorAll('.tool-panel').forEach(function(p){
      var items = [].filter.call(p.querySelectorAll('.formula, .notes'), function(el){
        if (el.closest('[id$="-result"]')) return false;
        return el.classList.contains('formula') || /^\s*※/.test(el.textContent);
      });
      var acts = p.querySelector('.panel-actions');
      if (!items.length || !acts) return;
      var box = document.createElement('div');
      box.className = 'panel-info'; box.hidden = true;
      items.forEach(function(el){ box.appendChild(el); });
      p.appendChild(box);
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'act'; btn.textContent = '公式與文獻';
      acts.insertBefore(btn, acts.firstChild);
      btn.addEventListener('click', function(){
        opener = btn;
        var t = p.querySelector('.panel-title');
        $('rule-title').textContent = t ? t.childNodes[0].textContent.trim() : '';
        $('rule-meta').hidden = true;
        $('rule-body').innerHTML = box.innerHTML;
        overlay.hidden = false;
        $('rule-body').scrollTop = 0;
        closeBtn.focus();
      });
    });
    CD.querySelectorAll('[data-rule]').forEach(function(btn){
      btn.addEventListener('click', function(){ open(btn.dataset.rule, btn); });
    });
    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function(e){ if (e.target === overlay) close(); });
    CD.addEventListener('keydown', function(e){ if (e.key === 'Escape' && !overlay.hidden) { e.stopPropagation(); close(); } });
  })();

  /* ======================================================
     糞便示意圖（Bristol 七型與糞便顏色共用）
     形狀依 Lewis SJ & Heaton KW（Scand J Gastroenterol 1997）的原始描述繪製；
     用固定亂數種子產生，每次畫出來都一樣。顏色取自然的褐色系，加上明暗、表面紋理與落地陰影。
     寫成函式宣告（會提升），自我評估模組在檔案前段建立時就能呼叫。
     ====================================================== */
  function stoolArt(kind, opt){
    opt = opt || {};
    stoolArt.n = (stoolArt.n || 0) + 1;
    var id = 'st' + stoolArt.n, seed = 7;
    function rnd(){ seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; }
    function f(p){ return p[0].toFixed(1) + ',' + p[1].toFixed(1); }
    function mix(hex, to, k){
      var a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16), o = '#';
      [16, 8, 0].forEach(function(s){
        var x = Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
        o += (x < 16 ? '0' : '') + x.toString(16);
      });
      return o;
    }
    // 封閉平滑曲線（Catmull-Rom 轉貝茲）
    function smooth(P){
      var n = P.length, d = 'M' + f(P[0]);
      for (var i = 0; i < n; i++){
        var a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n], e = P[(i + 2) % n];
        d += 'C' + f([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6]) + ' ' +
             f([c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6]) + ' ' + f(c);
      }
      return d + 'Z';
    }
    // 不規則團塊
    function blob(cx, cy, rx, ry, n, jit, rot){
      var P = [], ca = Math.cos(rot || 0), sa = Math.sin(rot || 0);
      for (var i = 0; i < n; i++){
        var t = i / n * Math.PI * 2, k = 1 + (rnd() - .5) * 2 * jit;
        var x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k;
        P.push([cx + x * ca - y * sa, cy + x * sa + y * ca]);
      }
      return smooth(P);
    }
    // 長條：沿中心線往兩側外推，兩端圓頭；N 指向畫面上方
    function logPts(C, w, jit){
      var m = C.length - 1, N = [], W = [], top = [], bot = [], i;
      for (i = 0; i <= m; i++){
        var a = C[Math.max(0, i - 1)], b = C[Math.min(m, i + 1)];
        var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
        N.push([dy / L, -dx / L]);
        W.push(w * (0.8 + 0.2 * Math.sin(Math.PI * i / m)));
      }
      for (i = 0; i <= m; i++){
        var k1 = 1 + (rnd() - .5) * jit, k2 = 1 + (rnd() - .5) * jit;
        top.push([C[i][0] + N[i][0] * W[i] * k1, C[i][1] + N[i][1] * W[i] * k1]);
        bot.push([C[i][0] - N[i][0] * W[i] * k2, C[i][1] - N[i][1] * W[i] * k2]);
      }
      function cap(c, n, ww, s){
        var T = [-n[1], n[0]], out = [];
        for (var k = 1; k < 4; k++){
          var th = k / 4 * Math.PI, cs = Math.cos(th), sn = Math.sin(th);
          out.push([c[0] + s * (n[0] * cs + T[0] * sn) * ww, c[1] + s * (n[1] * cs + T[1] * sn) * ww]);
        }
        return out;
      }
      var P = top.concat(cap(C[m], N[m], W[m], 1), bot.reverse(), cap(C[0], N[0], W[0], -1));
      return { d: smooth(P), N: N, W: W };
    }
    function curve(x0, x1, y, amp, waves, n){
      var C = [];
      for (var i = 0; i <= n; i++){
        var t = i / n;
        C.push([x0 + (x1 - x0) * t, y + amp * Math.sin(t * Math.PI * 2 * waves)]);
      }
      return C;
    }
    function line(P){ return 'M' + P.map(f).join('L'); }

    var base = opt.color || '#6B4423';
    var pal = { light: mix(base, '#FFFFFF', .22), base: base, dark: mix(base, '#000000', .38), edge: mix(base, '#000000', .55) };
    var defs =
      '<linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + pal.light + '"/><stop offset=".5" stop-color="' + pal.base + '"/>' +
        '<stop offset="1" stop-color="' + pal.dark + '"/></linearGradient>' +
      '<filter id="' + id + 't" x="0" y="0" width="100%" height="100%">' +
        '<feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="' + (opt.seed || 3) + '"/>' +
        '<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.4 -1.05"/>' +
        '<feComposite in2="SourceAlpha" operator="in"/></filter>' +
      '<filter id="' + id + 'b" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>' +
      '<filter id="' + id + 'h" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter>';
    // 邊緣起伏：用雜訊位移整組形狀，輪廓才不會是電腦畫的完美曲線
    var DISP = { 1:2.6, 2:3.2, 3:1.8, 4:1.2, 5:1.4, 6:7, 7:2.4 }[kind] || 1.2;
    defs += '<filter id="' + id + 'd" x="-5%" y="-15%" width="110%" height="130%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="' + (kind === 6 ? '.11' : '.07') + '" numOctaves="2" seed="' + ((opt.seed || 3) + 11) + '" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="' + DISP + '" xChannelSelector="R" yChannelSelector="G"/></filter>';
    var under = '', body = '';
    function shadow(cx, cy, rx, ry){
      under += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="#3A2A1C" opacity=".15" filter="url(#' + id + 'b)"/>';
    }
    function piece(d, tex, edgeOp){
      body += '<path d="' + d + '" fill="url(#' + id + 'g)" stroke="' + pal.edge + '" stroke-width=".9" stroke-opacity="' + (edgeOp == null ? .45 : edgeOp) + '"/>';
      if (tex) body += '<path d="' + d + '" fill="#1A0F06" opacity="' + tex + '" filter="url(#' + id + 't)"/>';
    }
    // 霧面反光：寬、淡、模糊，避免塑膠感
    function shine(d, w, op){
      body += '<path d="' + d + '" fill="none" stroke="' + mix(base, '#FFFFFF', .55) + '" stroke-width="' + w + '" stroke-linecap="round" opacity="' + op + '" filter="url(#' + id + 'h)"/>';
    }
    function lump(cx, cy, rx, ry, jit, tex){
      piece(blob(cx, cy, rx, ry, 11, jit, (rnd() - .5) * .8), tex);
      body += '<ellipse cx="' + (cx - rx * .28).toFixed(1) + '" cy="' + (cy - ry * .4).toFixed(1) + '" rx="' + (rx * .42).toFixed(1) +
              '" ry="' + (ry * .22).toFixed(1) + '" fill="' + pal.light + '" opacity=".35" filter="url(#' + id + 'h)"/>';
    }
    function smoothLog(C, w, jit, tex, gloss){
      var L = logPts(C, w, jit);
      shadow(110, 72, 92, 7);
      piece(L.d, tex);
      shine(line(C.slice(2, -2).map(function(c, i){ var j = i + 2; return [c[0] + L.N[j][0] * L.W[j] * .42, c[1] + L.N[j][1] * L.W[j] * .42]; })),
            w * .42, gloss);
      return L;
    }

    switch (kind){
      case 1: // 分開的硬塊，像堅果
        [[24, 50, 13, 12], [56, 45, 14, 13], [89, 53, 12, 11], [121, 46, 15, 13], [156, 53, 13, 12], [190, 47, 12, 11]].forEach(function(b){
          shadow(b[0], 66, b[2] + 2, 3.5);
          lump(b[0], b[1], b[2], b[3], .16, .4);
        });
        break;
      case 2: // 香腸狀，由硬塊黏成、表面凹凸
        shadow(110, 70, 94, 7);
        curve(26, 194, 46, 5, .5, 8).forEach(function(c){
          lump(c[0] + (rnd() - .5) * 4, c[1] + (rnd() - .5) * 5, 15 + rnd() * 4, 14 + rnd() * 3, .14, .36);
        });
        break;
      case 3: { // 香腸狀，表面有裂痕
        var C3 = curve(18, 202, 46, 4, .5, 22), L3 = smoothLog(C3, 17, .08, .3, .3);
        // 裂痕：位置、角度、長短都不規則，從上緣往下裂；另有細小的分岔
        [2.6, 5.2, 7.4, 10.3, 12.6, 15.5, 18.4].forEach(function(jf){
          var j = Math.round(jf), c = C3[j], n = L3.N[j], w = L3.W[j];
          // 鋸齒狀裂縫：上寬下窄，深度 0.6 至 1.5 倍半徑，往左右歪斜
          var depth = .6 + rnd() * .9, steps = 4, P = [], lean = (rnd() - .5) * 10;
          for (var q = 0; q <= steps; q++){
            var t = q / steps, k = 1.02 - depth * t;
            P.push([c[0] + n[0] * w * k + lean * t + (q && q < steps ? (rnd() - .5) * 5 : 0), c[1] + n[1] * w * k]);
          }
          var dark = mix(base, '#000000', .72);
          body += '<path d="M' + f(P[0]) + 'L' + f(P[1]) + 'L' + f(P[2]) + '" fill="none" stroke="' + dark + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity=".72"/>';
          body += '<path d="M' + P.slice(2).map(f).join('L') + '" fill="none" stroke="' + dark + '" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" opacity=".6"/>';
          body += '<path d="M' + f([P[0][0] + 1.6, P[0][1] + .6]) + 'L' + f([P[1][0] + 1.6, P[1][1] + .6]) + '" fill="none" stroke="' + pal.light + '" stroke-width=".8" opacity=".55"/>';
          if (rnd() > .45) body += '<path d="M' + f(P[2]) + 'l' + (lean > 0 ? -5 : 5) + ',' + (1.5 + rnd() * 3).toFixed(1) + '" fill="none" stroke="' + dark + '" stroke-width=".8" stroke-linecap="round" opacity=".55"/>';
        });
        break;
      }
      case 4: // 香腸或蛇形，光滑柔軟
        smoothLog(curve(16, 204, 44, 9, .9, 16), 14.5, .03, .16, .32);
        break;
      case 5: // 邊緣清楚的軟塊
        [[34, 49, 22, 14, -.15], [84, 45, 21, 13, .1], [133, 50, 20, 13, -.05], [182, 46, 19, 13, .18]].forEach(function(b){
          shadow(b[0], 64, b[2] + 1, 3.5);
          piece(blob(b[0], b[1], b[2], b[3], 12, .06, b[4]), .16);
          body += '<ellipse cx="' + (b[0] - 5) + '" cy="' + (b[1] - 6) + '" rx="' + (b[2] * .5).toFixed(1) + '" ry="3.4" fill="' + pal.light + '" opacity=".5" filter="url(#' + id + 'h)"/>';
        });
        break;
      case 6: { // 蓬鬆糊狀、邊緣破碎：幾團軟糊疊在一起，外圍有濕痕
        under += '<path d="' + blob(110, 57, 96, 21, 26, .1) + '" fill="' + pal.base + '" opacity=".2" filter="url(#' + id + 'b)"/>';
        shadow(108, 66, 82, 6);
        [[60, 52, 30, 14], [98, 47, 34, 16], [140, 52, 30, 14], [176, 55, 20, 10], [34, 56, 18, 9], [118, 58, 26, 9]].forEach(function(b){
          piece(blob(b[0], b[1], b[2], b[3], 18, .14, (rnd() - .5) * .3), .32, .25);
        });
        [[200, 46, 6, 4], [16, 46, 5, 3.5], [150, 33, 6, 4], [70, 35, 5, 3.4]].forEach(function(b){
          piece(blob(b[0], b[1], b[2], b[3], 10, .2), .3, .25);
        });
        shine('M70,42 Q104,35 140,42', 6, .3);
        break;
      }
      case 7: { // 水狀，沒有固體
        var gid = id + 'w';
        defs += '<radialGradient id="' + gid + '" cx=".45" cy=".4" r=".7">' +
          '<stop offset="0" stop-color="' + pal.base + '" stop-opacity=".85"/><stop offset=".7" stop-color="' + pal.base + '" stop-opacity=".62"/>' +
          '<stop offset="1" stop-color="' + pal.light + '" stop-opacity=".35"/></radialGradient>';
        body += '<path d="' + blob(110, 54, 94, 22, 30, .13) + '" fill="url(#' + gid + ')" stroke="' + pal.dark + '" stroke-opacity=".35" stroke-width="1"/>';
        shine('M58,47 Q92,41 128,45', 3.5, .35);
        shine('M140,58 Q160,55 176,58', 2.5, .28);
        [[22, 36, 4], [198, 40, 3.5], [184, 72, 3], [40, 74, 2.6]].forEach(function(b){
          body += '<path d="' + blob(b[0], b[1], b[2], b[2] * .8, 8, .1) + '" fill="url(#' + gid + ')" stroke="' + pal.dark + '" stroke-opacity=".35"/>';
        });
        break;
      }
      case 'blood': { // 成形糞便表面附著鮮血，旁邊有血滴
        var CBL = curve(22, 198, 46, 6, .7, 14), LB = smoothLog(CBL, 15, .05, .2, .24);
        var streak = CBL.slice(3, 11).map(function(c, i){ var j = i + 3; return [c[0] + LB.N[j][0] * LB.W[j] * .5, c[1] + LB.N[j][1] * LB.W[j] * .5 + (i % 2 ? 2 : -1)]; });
        body += '<path d="' + line(streak) + '" fill="none" stroke="#9E1620" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".88"/>';
        body += '<path d="' + line(streak) + '" fill="none" stroke="#D2454B" stroke-width="1.4" stroke-linecap="round" opacity=".55"/>';
        [[132, 76, 4.5], [148, 80, 3.2], [92, 78, 3.6]].forEach(function(b){
          under += '<path d="' + blob(b[0], b[1], b[2], b[2] * .7, 9, .1) + '" fill="#9E1620" opacity=".9"/>' +
                   '<ellipse cx="' + (b[0] - 1.2) + '" cy="' + (b[1] - 1) + '" rx="1.2" ry=".8" fill="#fff" opacity=".45"/>';
        });
        break;
      }
      default: // 糞便顏色：同一個成形長條，只換顏色
        smoothLog(curve(18, 202, 45, 7, .8, 16), 15, .04, opt.tex == null ? .2 : opt.tex, opt.gloss || .24);
    }
    return '<svg viewBox="0 0 220 90" class="' + (opt.cls || 'stool-svg') + '" aria-hidden="true" focusable="false"><defs>' + defs + '</defs>' +
      under + '<g filter="url(#' + id + 'd)">' + body + '</g></svg>';
  }

  /* ======================================================
     Bristol Stool Scale
     ====================================================== */
  var BRISTOL = {
    1:{ label:'便秘', color:'#9B3A2A', bg:'#FBEDE9',
        interp:'Type 1：一顆顆分開的硬塊，像堅果，排出困難。',
        detail:'糞便在大腸停留太久，水分被過度吸收，是 Bristol 量表中通過時間最長的一型。\n建議：每日飲水約 1500 至 2000 mL（心臟或腎臟疾病需限水者依醫師指示）、增加蔬果與全穀纖維、規律運動。持續超過兩週，或合併腹痛、血便、體重減輕，請就醫評估。' },
    2:{ label:'便秘', color:'#B4562E', bg:'#FCF1EA',
        interp:'Type 2：成條的香腸狀，但表面由硬塊黏成、凹凸不平。',
        detail:'腸道傳輸偏慢，糞便偏乾硬，排便常需用力。\n建議：增加纖維與水分，建立固定的如廁時間；必要時可短期使用滲透性軟便劑（如氧化鎂），用藥前先與醫師討論。' },
    3:{ label:'正常', color:'#3E7A52', bg:'#EAF4EC',
        interp:'Type 3：香腸狀，表面有裂痕。',
        detail:'屬正常範圍，僅稍微偏乾。\n建議：維持足夠水分與纖維攝取即可。' },
    4:{ label:'理想', color:'#2D6A43', bg:'#E2F0E6',
        interp:'Type 4：香腸或蛇形，表面光滑、柔軟。',
        detail:'腸道傳輸速度正常，含水量適中，是最理想的型態。\n維持目前的飲食與生活習慣即可。' },
    5:{ label:'偏軟', color:'#A86A12', bg:'#FCF4E4',
        interp:'Type 5：柔軟的小團塊，邊緣清楚，容易排出。',
        detail:'腸道傳輸稍快，常與飲食內容（纖維不足、油膩）或壓力有關。\n建議：觀察近期飲食；若合併腹痛、排便次數明顯增加或體重下降，請就醫評估。' },
    6:{ label:'腹瀉', color:'#B4562E', bg:'#FCF1EA',
        interp:'Type 6：蓬鬆的糊狀碎塊，邊緣破碎、不成形。',
        detail:'腸道傳輸過快，或腸道受到刺激（感染、飲食、藥物、腸躁症）。\n建議：補充水分與電解質，暫時避免油膩與刺激性食物。超過 48 小時，或合併發燒、血便，請盡快就醫。' },
    7:{ label:'腹瀉', color:'#9B3A2A', bg:'#FBEDE9',
        interp:'Type 7：水狀，沒有固體成分，完全是液體。',
        detail:'嚴重腹瀉，脫水風險高。常見原因為急性腸胃炎、食物中毒，也可能是發炎性腸病或腸躁症發作。\n建議：積極補充口服電解質液；合併發燒、血便、尿量減少或頭暈，或持續超過 24 小時，請立即就醫。' }
  };
  // 左側七列：型態、示意圖、原始描述的中文版、分類
  var BRISTOL_ROW = {
    1:['分開的硬塊', '一顆顆像堅果，排出困難', 'c'],
    2:['凹凸的香腸狀', '成條，但由硬塊黏成', 'c'],
    3:['有裂痕的香腸狀', '成條，表面有裂紋', 'n'],
    4:['光滑的香腸或蛇形', '柔軟，表面光滑', 'n'],
    5:['邊緣清楚的軟塊', '柔軟小團塊，容易排出', 's'],
    6:['邊緣破碎的糊狀', '蓬鬆糊狀，不成形', 'd'],
    7:['水狀', '完全液體，沒有固體', 'd']
  };
  var BRISTOL_TAG = { c:'便秘', n:'正常', s:'偏軟', d:'腹瀉' };
  (function(){
    var grid = $('bristol-grid');
    if (!grid) return;
    grid.innerHTML = [1, 2, 3, 4, 5, 6, 7].map(function(t){
      var r = BRISTOL_ROW[t];
      // 乾硬的顏色較深，糊狀與水狀較淺
      var color = t <= 2 ? '#553319' : (t >= 6 ? '#80562F' : '#6B4423');
      return '<button type="button" class="bristol-card" data-type="' + t + '" aria-pressed="false">' +
        '<span class="bristol-num">Type ' + t + '</span>' +
        '<span class="bristol-art">' + stoolArt(t, { cls:'bristol-svg', color:color, seed:t + 2 }) + '</span>' +
        '<span class="bristol-txt"><span class="bristol-label">' + r[0] + '<span class="bristol-tag tag-' + r[2] + '">' + BRISTOL_TAG[r[2]] + '</span></span>' +
        '<span class="bristol-desc">' + r[1] + '</span></span></button>';
    }).join('');
  })();

  CD.querySelectorAll('.bristol-card').forEach(function(card){
    card.addEventListener('click', function(){
      var type = card.dataset.type;
      CD.querySelectorAll('.bristol-card').forEach(function(c){
        c.setAttribute('aria-pressed', c === card ? 'true' : 'false');
      });

      var d = BRISTOL[type];
      paint('bristol', d.color, d.bg);
      $('bristol-type').textContent = 'Type ' + type;
      $('bristol-type').style.color = d.color;

      var badge = $('bristol-badge');
      badge.textContent = d.label;
      badge.style.background = '#fff';
      badge.style.color = d.color;
      badge.style.border = '1.5px solid ' + d.color;

      $('bristol-interp').textContent = d.interp;
      $('bristol-detail').textContent = d.detail;
      var mk = $('bristol-mark');
      if (mk) { mk.hidden = false; mk.style.left = ((type - .5) / 7 * 100) + '%'; mk.style.color = d.color; }

      COPY.bristol = 'Bristol Type ' + type + '（' + d.label + '）：' + d.interp;
      COPY_MORE.bristol = d.detail ? '說明：' + plain(d.detail) : '';
      var row = BRISTOL_ROW[type];
      CARD.bristol = { value: String(type), grade: row[2], x: +type, cuts: [2.5, 4.5, 5.5],
        art: stoolArt(+type, { cls: 'card-stool', color: +type <= 2 ? '#553319' : (+type >= 6 ? '#80562F' : '#6B4423'), seed: +type + 2 })
          .replace('<svg ', '<svg style="height:52px;width:127px;display:block;" '),
        inputs: [['型態', row[0]], ['特徵', row[1]]] };
      show('bristol', true);
    });
  });

  /* ======================================================
     自我評估模組：介面產生與互動
     ====================================================== */
  function esc(s){
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  function buildAssessments(){
    ASSESS.forEach(function(spec){
      // 分頁按鈕
      var row = CD.getElementById('tabs-' + spec.group);
      var tab = document.createElement('button');
      tab.className = 'tab';
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.id = 'tab-' + spec.id;
      tab.setAttribute('aria-controls', 'panel-' + spec.id);
      tab.setAttribute('aria-selected', 'false');
      tab.tabIndex = -1;
      tab.dataset.tool = spec.id;
      tab.innerHTML = esc(spec.tab) + '<span class="tab-en' + (/^[A-Za-z]/.test(spec.tab) ? '' : ' kw') + '">' + esc(spec.tabEn) + '</span>';
      row.appendChild(tab);

      // 面板
      var panel = document.createElement('section');
      panel.className = 'tool-panel';
      panel.id = 'panel-' + spec.id;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', 'tab-' + spec.id);
      panel.tabIndex = 0;
      panel.hidden = true;
      panel.dataset.summary = '1';
      if (spec.kind === 'quiz' || spec.kind === 'check') panel.classList.add('as-split');
      panel.innerHTML =
        '<div class="panel-head">' +
          '<div class="panel-title">' + esc(spec.title) + '<small>' + esc(spec.sub) + '</small></div>' +
          '<div class="panel-actions">' +
            '<button class="act" type="button" data-reset="' + spec.id + '">重設</button>' +
            '<button class="act" type="button" data-copy="' + spec.id + '" disabled>複製結果</button>' +
          '</div>' +
        '</div>' +
        '<div class="quiz-intro">' + esc(spec.intro) + '</div>' +
        '<div id="' + spec.id + '-body"></div>' +
        '<div class="assess-result" id="' + spec.id + '-result" aria-live="polite"></div>';
      // 面板要排在彙整區之前，彙整區永遠留在最後
      var main = CD.querySelector('main.body');
      main.insertBefore(panel, $('summary-zone'));

      RESETTERS[spec.id] = function(){ startModule(spec); };
      // 點右側作答紀錄的某一題，左邊跳回那一題修改
      if (spec.kind === 'quiz') {
        panel.querySelector('.assess-result').addEventListener('click', function(e){
          var row = e.target.closest('[data-q]');
          if (!row) return;
          QSTATE[spec.id].idx = parseInt(row.dataset.q, 10);
          renderQuiz(spec); liveQuiz(spec);
        });
      }
      startModule(spec);
    });
    // 寫在 HTML 的靜態分頁（Bristol）依 data-after 移到指定評估的後面
    CD.querySelectorAll('.tab[data-after]').forEach(function(t){
      var ref = CD.getElementById('tab-' + t.dataset.after);
      if (ref) ref.parentNode.insertBefore(t, ref.nextSibling);
    });
  }

  function startModule(spec){
    var res = $(spec.id + '-result');
    if (res) res.innerHTML = '';
    show(spec.id, false);
    var body = $(spec.id + '-body');
    body.hidden = false;
    if (spec.kind === 'quiz')   { QSTATE[spec.id] = { idx:0, scores:[], picked:[] }; renderQuiz(spec); }
    if (spec.kind === 'check')  { QSTATE[spec.id] = { chosen:[] }; renderCheck(spec); }
    if (spec.kind === 'picker') { QSTATE[spec.id] = {}; renderPicker(spec); }
    if (spec.kind === 'waist')  { renderWaist(spec); }
  }

  // more（工作台才有）：label 換掉分數標題、sub 是徽章旁的一行說明、gauge 色帶、after 接在色帶下、sheet 作答紀錄
  function resultCard(spec, scoreHtml, level, tone, advice, extra, more){
    var t = TONE[tone];
    more = more || {};
    return '<div class="result-card tone-' + tone + '" style="background:' + t.bg + ';border-color:' + t.color + ';">' +
      '<div class="rc-top"><div class="rc-score">' +
        '<div class="score-label">' + esc(more.label || spec.scoreLabel || '評估結果') + '</div>' +
        '<div class="result-score" style="color:' + t.color + '">' + scoreHtml + '</div></div>' +
        '<div class="rc-level" style="margin-top:10px"><span class="badge" style="background:#fff;color:' + t.color +
          ';border:1.5px solid ' + t.color + '">' + esc(level) + '</span>' +
          (more.sub ? '<div class="rc-sub">' + more.sub + '</div>' : '') + '</div>' +
      '</div>' +
      (more.gauge || '') + (more.after || '') +
      '<div class="result-advice">' + advice + '</div>' +
      (extra ? '<div class="rc-extra">' + extra + '</div>' : '') +
      (more.sheet || '') +
      '<div class="notes" style="margin-top:14px;">' + esc(spec.note) + '</div>' +
      '</div>';
  }

  // 色帶：bands 是 [{ to:上限（不含）, tone, name }]，依序排列；val 為 null 時不畫指標
  function gaugeHtml(min, max, val, bands, ticks){
    var span = max - min, from = min;
    var segs = bands.map(function(b){
      var w = (Math.min(b.to, max) - from) / span * 100; from = Math.min(b.to, max);
      return { w: w, tone: b.tone, name: b.name };
    });
    var pos = val === null ? null : Math.max(0, Math.min(100, (val - min) / span * 100));
    return '<div class="rc-gauge">' +
      '<div class="rc-track">' + segs.map(function(s){
        return '<i style="width:' + s.w + '%;background:' + TONE[s.tone].color + '"></i>'; }).join('') + '</div>' +
      (pos === null ? '' : '<b class="rc-mark" style="left:' + pos + '%"></b>') +
      '<div class="rc-bands">' + segs.map(function(s){
        return '<span style="width:' + s.w + '%">' + esc(s.name) + '</span>'; }).join('') + '</div>' +
      (ticks ? '<div class="rc-ticks">' + ticks.map(function(v){
        return '<span style="left:' + ((v - min) / span * 100) + '%">' + v + '</span>'; }).join('') + '</div>' : '') +
      '</div>';
  }

  // 量表的分級帶：不計紅旗題（全 0 分只看總分），把同一等級的連續分數併成一段；每個分數佔一格
  function quizBands(spec){
    var zero = spec.qs.map(function(){ return 0; }), out = [];
    for (var t = 0; t <= spec.max; t++) {
      var g = spec.grade(t, zero), last = out[out.length - 1];
      if (last && last.name === g.level) last.to = t + 1;
      else out.push({ to: t + 1, tone: g.tone, name: g.level, from: t });
    }
    return out;
  }

  // 工作台：題目式即時結果。全部答完顯示等級與建議；還沒答完顯示目前得分與作答紀錄
  function liveQuiz(spec){
    var st = QSTATE[spec.id], res = $(spec.id + '-result');
    var n = spec.qs.length, done = 0, total = 0;
    spec.qs.forEach(function(q, i){ if (st.picked[i] !== undefined) { done++; total += st.scores[i]; } });
    if (!done) { res.innerHTML = ''; show(spec.id, false); return; }
    var bands = quizBands(spec);
    var ticks = bands.map(function(b){ return b.from; }).concat([spec.max]);
    var sheet = '<ol class="rc-sheet">' + spec.qs.map(function(q, i){
      var p = st.picked[i], s = st.scores[i];
      var flag = p !== undefined && q.tagCls === 'tag-red' && s >= 3;
      return '<li data-q="' + i + '" class="' + (i === st.idx ? 'cur ' : '') + (p === undefined ? 'todo' : '') + (flag ? ' flag' : '') + '">' +
        '<span class="n">' + (i + 1) + '</span><span class="q">' + esc(q.q) + '</span>' +
        '<span class="a">' + (p === undefined ? '未作答' : esc(q.opts[p])) + '</span>' +
        '<b>' + (p === undefined ? '' : '+' + s) + '</b></li>';
    }).join('') + '</ol>';
    var score = total + ' <span class="of">/ ' + spec.max + '</span>';
    if (done < n) {
      res.innerHTML = resultCard(spec, score, '尚未完成', 'none',
        '還有 ' + (n - done) + ' 題未作答。', '',
        { label: '目前得分（已答 ' + done + ' / ' + n + ' 題）', gauge: gaugeHtml(0, spec.max + 1, total + .5, bands, ticks), sheet: sheet });
      show(spec.id, false);
      return;
    }
    var g = spec.grade(total, st.scores);
    res.innerHTML = resultCard(spec, score, g.level, g.tone, esc(g.advice), g.extra,
      { gauge: gaugeHtml(0, spec.max + 1, total + .5, bands, ticks), sheet: sheet });
    COPY[spec.id] = spec.title + '：' + total + ' / ' + spec.max + '（' + g.level + '）';
    COPY_MORE[spec.id] = g.advice ? '建議：' + plain(g.advice) : '';
    show(spec.id, true);
  }

  /* ---------- 題目式 ---------- */
  function renderQuiz(spec){
    var st = QSTATE[spec.id];
    var q = spec.qs[st.idx];
    var last = st.idx === spec.qs.length - 1;
    var body = $(spec.id + '-body');
    body.innerHTML =
      '<div class="progress-track"><div class="progress-fill" style="width:' +
        st.picked.filter(function(v){ return v !== undefined; }).length / spec.qs.length * 100 + '%"></div></div>' +
      '<div class="quiz-step">問題 ' + (st.idx + 1) + ' / ' + spec.qs.length + '</div>' +
      (q.tag ? '<div class="quiz-tag ' + (q.tagCls || '') + '">' + esc(q.tag) + '</div>' : '') +
      '<div class="quiz-q">' + esc(q.q) + '</div>' +
      '<div class="opt-list">' + q.opts.map(function(o, i){
        return '<button type="button" class="opt" data-i="' + i + '" aria-pressed="' +
               (st.picked[st.idx] === i ? 'true' : 'false') + '"><span class="opt-t">' + esc(o) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="quiz-nav">' +
        (st.idx > 0 ? '<button type="button" class="btn-ghost" data-prev>上一題</button>' : '') +
        (last ? '' : '<button type="button" class="btn-main" data-next' +
          (st.picked[st.idx] === undefined ? ' disabled' : '') + '>' +
          (last ? '查看評估結果' : '下一題') + '</button>') +
      '</div>';

    body.querySelectorAll('.opt').forEach(function(btn){
      btn.addEventListener('click', function(){
        var i = parseInt(btn.dataset.i, 10);
        body.querySelectorAll('.opt').forEach(function(b){ b.setAttribute('aria-pressed', 'false'); });
        btn.setAttribute('aria-pressed', 'true');
        st.picked[st.idx] = i;
        st.scores[st.idx] = spec.qs[st.idx].scores[i];
        var nx = body.querySelector('[data-next]');
        if (nx) nx.disabled = false;
        saveState();
        // 右邊結果即時更新，選完自動跳下一題
        liveQuiz(spec);
        if (!last) setTimeout(function(){ if (st.idx === parseInt(body.dataset.idx, 10)) { st.idx++; renderQuiz(spec); liveQuiz(spec); saveState(); } }, 200);
      });
    });
    body.dataset.idx = st.idx;
    var prev = body.querySelector('[data-prev]');
    if (prev) prev.addEventListener('click', function(){ st.idx--; renderQuiz(spec); liveQuiz(spec); });
    var next = body.querySelector('[data-next]');
    if (next) next.addEventListener('click', function(){
      if (st.picked[st.idx] === undefined) return;
      if (st.idx < spec.qs.length - 1) { st.idx++; renderQuiz(spec); liveQuiz(spec); saveState(); }
    });
  }

  /* ---------- 勾選式 ---------- */
  function renderCheck(spec){
    var st = QSTATE[spec.id];
    var body = $(spec.id + '-body');
    body.innerHTML =
      '<div class="check-list">' + spec.items.map(function(it, i){
        return '<button type="button" class="check-item" data-i="' + i + '" aria-pressed="false">' +
          '<span class="check-box"><span>✓</span></span>' +
          '<span class="check-body">' +
            '<span class="check-tag">' + esc(it.tag) + '</span>' +
            '<span class="check-label">' + esc(it.label) + '</span>' +
            '<span class="check-desc">' + esc(it.desc) + '</span>' +
          '</span></button>';
      }).join('') + '</div>' +
      '<div class="quiz-nav"><button type="button" class="btn-main" data-submit' +
        (spec.requireOne ? ' disabled' : '') + '>' + esc(spec.submitText) + '</button></div>';

    var submit = body.querySelector('[data-submit]');
    body.querySelectorAll('.check-item').forEach(function(btn){
      btn.addEventListener('click', function(){
        var i = parseInt(btn.dataset.i, 10);
        var at = st.chosen.indexOf(i);
        if (at >= 0) st.chosen.splice(at, 1); else st.chosen.push(i);
        btn.setAttribute('aria-pressed', at >= 0 ? 'false' : 'true');
        if (spec.requireOne) submit.disabled = st.chosen.length === 0;
        saveState();
        // 勾選後右邊即時更新（內視鏡疑慮全部取消時清空）
        if (spec.id === 'scope') { if (st.chosen.length) finishScope(spec); else { $(spec.id + '-result').innerHTML = ''; show(spec.id, false); } }
        else finishMetsyn(spec);
      });
    });
    submit.addEventListener('click', function(){
      if (spec.requireOne && st.chosen.length === 0) return;
      if (spec.id === 'scope') finishScope(spec); else finishMetsyn(spec);
    });
  }

  function finishScope(spec){
    var st = QSTATE[spec.id];
    var picked = st.chosen.slice().sort(function(a, b){ return a - b; }).map(function(i){ return spec.items[i]; });
    $(spec.id + '-result').innerHTML =
      '<div class="result-card" style="background:' + TONE.green.bg + ';border-color:' + TONE.green.color + ';">' +
        '<div class="score-label">針對您勾選的 ' + picked.length + ' 個項目</div>' +
        '<div style="margin-top:12px;">' + picked.map(function(g){
          return '<div class="solution-card">' +
            '<div class="solution-gate">' + esc(g.tag) + '</div>' +
            '<div class="solution-title">' + esc(g.label) + '</div>' +
            '<div class="solution-body">' + esc(g.solution) + '</div></div>';
        }).join('') + '</div>' +
        '<div class="notes" style="margin-top:8px;">' + esc(spec.note) + '</div>' +
      '</div>';

    COPY[spec.id] = '內視鏡檢查疑慮：' + picked.map(function(g){ return g.tag + ' ' + g.label; }).join('、');
    COPY_MORE[spec.id] = '建議：\n' + picked.map(function(g){ return '・' + g.label + '：' + plain(g.solution); }).join('\n');

    show(spec.id, true);
  }

  function finishMetsyn(spec){
    var st = QSTATE[spec.id];
    var count = st.chosen.length;
    var names = st.chosen.slice().sort(function(a, b){ return a - b; })
      .map(function(i){ return spec.items[i].label; }).join('、');
    var level, tone, advice, extra;

    if (count === 0) {
      level = '各項指標均正常'; tone = 'green';
      advice = '目前五項代謝指標皆未超標，請繼續維持健康生活習慣，並定期接受健康檢查。';
      extra = '<div class="info-box tone-green"><div class="info-title">代謝症候群說明</div>' +
        '<div class="info-body">代謝症候群是指五大代謝指標中有三項以上異常。您目前各項均正常，請繼續保持良好的飲食習慣、規律運動與充足睡眠，每年定期健檢持續追蹤。</div></div>';
    } else if (count === 1) {
      level = '1 項指標異常'; tone = 'amber';
      advice = '您有 1 項指標偏高（' + names + '），尚未達到代謝症候群標準，但已是警訊。建議積極調整飲食與運動習慣，並於下次健檢時追蹤相關數值。';
      extra = metsynInfo(false);
    } else if (count === 2) {
      level = '2 項指標異常'; tone = 'amber';
      advice = '您有 2 項指標異常（' + names + '），距代謝症候群僅一步之遙。建議告知醫師，進行完整血液及身體評估，並展開生活型態改善計畫。';
      extra = metsynInfo(false);
    } else {
      level = '符合代謝症候群'; tone = 'red';
      advice = '您符合代謝症候群的判定標準（' + count + ' 項指標異常：' + names + '）。請告知醫師，進行進一步檢查與風險評估，並討論是否需要藥物介入。';
      extra = metsynInfo(true);
    }
    if (count >= 1) {
      extra += '<div class="info-box tone-teal"><div class="info-title">改善建議</div><div class="info-body">' +
        '<strong>飲食：</strong>減少精緻澱粉與含糖飲料，增加蔬菜、全穀、魚類與堅果<br>' +
        '<strong>運動：</strong>每週至少 150 分鐘中強度有氧運動（快走、游泳、騎車）<br>' +
        '<strong>體重：</strong>體重減少 5 至 10% 可顯著改善多項代謝指標<br>' +
        '<strong>戒菸限酒：</strong>吸菸與過量飲酒會加重代謝異常<br>' +
        '<strong>定期追蹤：</strong>每年抽血檢查血糖、血脂並量測腰圍</div></div>';
    }

    var on = {};
    st.chosen.forEach(function(i){ on[i] = 1; });
    var more = {
      label: '符合的異常指標',
      gauge: gaugeHtml(0, 6, count + .5, [{ to:1, tone:'green', name:'正常' }, { to:3, tone:'amber', name:'1 至 2 項：警訊' }, { to:6, tone:'red', name:'3 項以上：代謝症候群' }], [0, 1, 3, 5]),
      after: '<div class="rc-chips">' + spec.items.map(function(it, i){
        return '<span class="' + (on[i] ? 'on' : '') + '" title="' + esc(it.label) + '">' + ['腰圍', '血壓', '空腹血糖', '三酸甘油酯', 'HDL'][i] + '</span>'; }).join('') + '</div>'
    };
    $(spec.id + '-result').innerHTML = resultCard(
      spec, count + ' <span class="of">/ 5 項</span>', level, tone, esc(advice), extra, more
    );

    COPY[spec.id] = '代謝症候群評估：' + count + ' / 5 項異常（' + level + '）' + (names ? '｜' + names : '');
    COPY_MORE[spec.id] = (advice ? '建議：' + plain(advice) : '') + (count >= 1 ?
      '\n改善建議：飲食減少精緻澱粉與含糖飲料，增加蔬菜、全穀、魚類與堅果；每週至少 150 分鐘中強度有氧運動；' +
      '體重減少 5 至 10% 可顯著改善多項代謝指標；戒菸限酒；每年抽血檢查血糖、血脂並量測腰圍。' : '');

    show(spec.id, true);
  }

  function metsynInfo(hasMets){
    if (hasMets) {
      return '<div class="info-box tone-red"><div class="info-title">代謝症候群的健康風險</div><div class="info-body">' +
        '代謝症候群不是單一疾病，而是多種代謝異常同時存在，會提高以下風險：<br>' +
        '<strong>心血管疾病</strong>（冠心病、心肌梗塞）風險約提高 <strong>2 至 3 倍</strong><br>' +
        '<strong>腦中風</strong>風險約提高 <strong>2 倍</strong><br>' +
        '<strong>第 2 型糖尿病</strong>風險約提高 <strong>5 倍</strong><br>' +
        '<strong>非酒精性脂肪肝</strong>與<strong>慢性腎病</strong>的風險也會上升<br><br>' +
        '研究顯示，生活型態介入（飲食控制加上每週 150 分鐘中度有氧運動）可有效改善代謝症候群。</div></div>';
    }
    return '<div class="info-box tone-amber"><div class="info-title">關於代謝症候群</div><div class="info-body">' +
      '代謝症候群是指腹部肥胖、血壓、血糖、三酸甘油酯、HDL 膽固醇五項指標中，有三項以上異常的狀態，是心血管疾病與糖尿病的重要前驅訊號。您目前尚未達標，但已出現部分警訊，積極介入可有效預防。</div></div>';
  }

  /* ---------- 顏色挑選 ---------- */
  function renderPicker(spec){
    var body = $(spec.id + '-body');
    function art(it, cls){ return stoolArt(it.art || 'color', { color:it.color, gloss:it.gloss, tex:it.tex, cls:cls, seed:5 }); }
    body.innerHTML = '<div class="swatch-list">' + spec.items.map(function(it, i){
      return '<button type="button" class="swatch-item tone-' + it.tone + '" data-i="' + i + '" aria-pressed="false">' +
        '<span class="swatch-art">' + art(it, 'swatch-svg') + '</span>' +
        '<span class="swatch-txt"><span class="swatch-name">' + esc(it.label) + '</span>' +
        '<span class="swatch-hint">' + esc(it.hint || '') + '</span></span></button>';
    }).join('') + '</div>';

    body.querySelectorAll('.swatch-item').forEach(function(btn){
      btn.addEventListener('click', function(){
        var it = spec.items[parseInt(btn.dataset.i, 10)];
        body.querySelectorAll('.swatch-item').forEach(function(b){ b.setAttribute('aria-pressed', 'false'); });
        btn.setAttribute('aria-pressed', 'true');
        var t = TONE[it.tone];
        $(spec.id + '-result').innerHTML =
          '<div class="result-card swatch-result" style="background:' + t.bg + ';border-color:' + t.color + ';">' +
            '<div class="swatch-result-art">' + art(it, 'swatch-big') + '</div>' +
            '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
              '<div style="font-size:22px;font-weight:700;color:' + t.color + '">' + esc(it.label) + '</div>' +
              '<span class="badge" style="background:#fff;color:' + t.color + ';border:1.5px solid ' + t.color + '">' + esc(it.status) + '</span>' +
            '</div>' +
            '<div class="result-advice">' + esc(it.detail) + '</div>' +
            '<div class="notes" style="margin-top:14px;">' + esc(spec.note) + (spec.ref ? '<br>' + esc(spec.ref) : '') + '</div>' +
          '</div>';

        COPY[spec.id] = '糞便顏色：' + it.label + '（' + it.status + '）';
        COPY_MORE[spec.id] = it.detail ? '說明：' + plain(it.detail) : '';

        show(spec.id, true);
      });
    });
  }

  /* ---------- 腰圍 ---------- */
  function renderWaist(spec){
    var body = $(spec.id + '-body');
    body.innerHTML =
      '<div class="grid-2">' +
        '<div class="field">' +
          '<div class="field-head"><label for="waist-sex">生理性別</label></div>' +
          '<select id="waist-sex"><option value="">未選擇</option>' +
          '<option value="male">男性</option><option value="female">女性</option></select>' +
        '</div>' +
        '<div class="field">' +
          '<div class="field-head"><label for="waist-val">腰圍</label><span class="field-unit">cm</span></div>' +
          '<input type="number" id="waist-val" min="40" max="200" step="0.1" inputmode="decimal" autocomplete="off">' +
          '<p class="field-err" hidden></p>' +
        '</div>' +
      '</div>' +
      '<details class="side-info waist-how"><summary class="si-title">怎麼量腰圍（國民健康署）</summary><ol class="si-list">' +
        '<li>脫掉腰部衣物，自然站立，雙腳與肩同寬，雙手自然下垂</li>' +
        '<li>皮尺繞過腰部，高度在左右兩側<b>腸骨上緣與肋骨下緣的中間點</b></li>' +
        '<li>皮尺與地面保持水平，緊貼皮膚但不擠壓</li>' +
        '<li>維持正常呼吸，在<b>吐氣結束時</b>讀取數值</li>' +
      '</ol></details>';
    // 代謝症候群五項判定標準，放在結果旁邊（寬螢幕在右欄）
    var ref = document.createElement('div');
    ref.className = 'side-info waist-ref';
    ref.innerHTML = '<div class="si-title">代謝症候群判定（國民健康署）：下列五項有三項以上</div><div class="si-grid">' +
      '<b>腹部肥胖</b><span>腰圍男性 ≥ 90 cm、女性 ≥ 80 cm</span>' +
      '<b>血壓偏高</b><span>收縮壓 ≥ 130 或舒張壓 ≥ 85 mmHg，或正在服用降血壓藥</span>' +
      '<b>空腹血糖偏高</b><span>≥ 100 mg/dL，或正在服用降血糖藥</span>' +
      '<b>三酸甘油酯偏高</b><span>≥ 150 mg/dL，或正在服用降三酸甘油酯藥</span>' +
      '<b>HDL 膽固醇偏低</b><span>男性 &lt; 40、女性 &lt; 50 mg/dL</span>' +
      '</div>';
    var wr = $(spec.id + '-result');
    if (!$('waist-ref')) { ref.id = 'waist-ref'; wr.parentNode.insertBefore(ref, wr.nextSibling); }

    var calc = function(){
      var sex = $('waist-sex').value;
      var val = num('waist-val');
      var grid = $('waist-ref').querySelector('.si-grid');
      if (!sex || !isNum(val)) { $(spec.id + '-result').innerHTML = ''; grid.classList.remove('hit'); show(spec.id, false); return; }
      var limit = sex === 'male' ? 90 : 80;
      var over = val >= limit;
      grid.classList.toggle('hit', over);
      var gap = Math.abs(val - limit).toFixed(1).replace(/.0$/, '');
      var tone = over ? 'red' : 'green';
      var advice = over
        ? '您的腰圍超過台灣國民健康署的建議標準（男性 &lt; 90 cm，女性 &lt; 80 cm），屬於代謝症候群的腰圍指標異常。建議搭配血壓、血糖、血脂共同評估，並積極調整飲食與增加有氧運動。'
        : '您的腰圍在正常範圍內（男性 &lt; 90 cm，女性 &lt; 80 cm），代謝症候群的腰圍指標目前正常。請持續維持均衡飲食與規律運動。';
      $(spec.id + '-result').innerHTML = resultCard(
        spec, val + ' <span class="of">cm</span>',
        over ? '超標' : '正常範圍', tone, advice, '',
        {
          sub: (sex === 'male' ? '男性' : '女性') + '標準 &lt; ' + limit + ' cm，' + (over ? '超過 ' + gap + ' cm' : '還有 ' + gap + ' cm 的空間'),
          gauge: gaugeHtml(50, 130, val, [{ to:limit, tone:'green', name:'正常' }, { to:130, tone:'red', name:'腹部肥胖' }], [50, limit, 130])
        }
      );
      COPY[spec.id] = '腰圍 ' + val + ' cm（' + (over ? '超標' : '正常範圍') +
                      '，' + (sex === 'male' ? '男性標準 < 90' : '女性標準 < 80') + ' cm）';
      COPY_MORE[spec.id] = '建議：' + plain(advice);
      show(spec.id, true);
    };
    bind(['waist-sex', 'waist-val'], calc);
  }

  /* ======================================================
     彙整結果：把所有已完成的評估收成一份可複製、可列印的清單
     ====================================================== */
  function toolTitle(tool){
    var tab = $('tab-' + tool);
    if (!tab) return tool;
    var en = tab.querySelector('.tab-en');
    return tab.firstChild.textContent.trim() + (en ? '（' + en.textContent + '）' : '');
  }

  function completedTools(){
    // 彙整摘要只收自我評估（有 data-summary 的面板），臨床計算與臨床判讀工具不列入
    return (TOOLS || []).filter(function(t){
      return COPY[t] && isSummaryTool(t);
    });
  }

  function today(){
    var d = new Date();
    var p = function(n){ return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function summaryText(){
    var done = completedTools();
    if (!done.length) return '';
    return '木子澄安診所　自我評估摘要（' + today() + '）\n' +
      done.map(function(t){ return '・' + COPY[t]; }).join('\n') +
      '\n\n※ 以上為自我評估結果，僅供就診時參考，不等同診斷。';
  }

  function renderSummary(){
    // 建立面板的階段會先呼叫 show()，此時 TOOLS 等變數尚未指派，直接略過
    if (!ready) return;
    var list = $('summary-list');
    if (!list) return;
    var done = completedTools();
    var copyBtn = $('summary-copy'), printBtn = $('summary-print');

    if (!done.length) {
      list.innerHTML = '';
      $('summary-count').textContent = '尚未完成任何評估';
      copyBtn.disabled = true;
      printBtn.disabled = true;
      return;
    }
    list.innerHTML = done.map(function(t){
      var group = TOOL_GROUP[t];
      var dot = group === 'calc' ? 'var(--gold)' : 'var(--teal)';
      return '<div class="summary-item"><span class="summary-dot" style="background:' + dot + '"></span>' +
             '<span>' + esc(COPY[t]) + '</span></div>';
    }).join('');
    $('summary-count').textContent = '共 ' + done.length + ' 項，記錄日期 ' + today();
    copyBtn.disabled = false;
    printBtn.disabled = false;
  }

  $('summary-copy').addEventListener('click', function(){
    var btn = this;
    copyText(summaryText(), function(){
      btn.classList.add('done');
      btn.textContent = '已複製';
      setTimeout(function(){ btn.classList.remove('done'); btn.textContent = '複製全部'; }, 1800);
    });
  });
  // 由工作台負責列印（只印臨床計算這一區）；沒有 CALC_PRINT 時（測試載入）才直接列印
  $('summary-print').addEventListener('click', function(){ (window.CALC_PRINT || window.print)(); });

  /* ======================================================
     暫存作答：只存在本機分頁，關閉分頁即消失，逾時自動作廢
     ====================================================== */
  var STORE_KEY = 'muzi-calc-state';
  var STORE_TTL = 30 * 60 * 1000;   // 30 分鐘，避免診間共用裝置留下上一位的作答
  var ready = false;

  function saveState(){
    if (!ready) return;
    try {
      var fields = {};
      CD.querySelectorAll('main.body input, main.body select').forEach(function(el){
        if (el.id && el.value !== '') fields[el.id] = el.value;
      });
      sessionStorage.setItem(STORE_KEY, JSON.stringify({
        at: Date.now(), fields: fields, quiz: QSTATE, copy: COPY
      }));
    } catch (e) { /* 隱私瀏覽模式可能不允許寫入，忽略即可 */ }
  }

  function clearState(){
    try { sessionStorage.removeItem(STORE_KEY); } catch (e) { /* 忽略 */ }
  }

  function restoreState(){
    var raw;
    try { raw = sessionStorage.getItem(STORE_KEY); } catch (e) { return; }
    if (!raw) return;
    var data;
    try { data = JSON.parse(raw); } catch (e) { clearState(); return; }
    if (!data || !data.at || Date.now() - data.at > STORE_TTL) { clearState(); return; }

    Object.keys(data.fields || {}).forEach(function(id){
      var el = $(id);
      if (el) el.value = data.fields[id];
    });
    // 重新觸發各工具的計算，讓畫面與還原的數值一致
    CD.querySelectorAll('main.body input, main.body select').forEach(function(el){
      if (el.value !== '') {
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles:true }));
      }
    });
    // 還原量表進度
    ASSESS.forEach(function(spec){
      var st = (data.quiz || {})[spec.id];
      if (!st) return;
      // 只有真的作答過才換掉狀態，而且換掉就一定重畫：按鈕的事件綁的是畫面當下的狀態物件，
      // 換了狀態卻沒重畫，之後的勾選會記到舊物件上（例如重新整理後勾三項，結果卻算 0 項）
      if (spec.kind === 'quiz' && st.picked && st.picked.length) {
        QSTATE[spec.id] = st;
        if (st.idx >= spec.qs.length) { st.idx = spec.qs.length - 1; }
        renderQuiz(spec);
        liveQuiz(spec);
      }
      if (spec.kind === 'check' && st.chosen && st.chosen.length) {
        QSTATE[spec.id] = st;
        renderCheck(spec);
        var body = $(spec.id + '-body');
        st.chosen.forEach(function(i){
          var el = body.querySelector('.check-item[data-i="' + i + '"]');
          if (el) el.setAttribute('aria-pressed', 'true');
        });
        var submit = body.querySelector('[data-submit]');
        if (submit) submit.disabled = false;
        if (spec.id === 'scope') finishScope(spec); else finishMetsyn(spec);
      }
    });
    renderSummary();
  }

  /* ======================================================
     Init
     ====================================================== */
  // 一律停在 BMI，除非網址明確指定 ?tool=xxx（醫師自己加的書籤才會有）
  switchTool(toolFromQuery() || firstToolOf(DEFAULT_GROUP), { scrollTab:false });

  stripHash();
  restoreState();
  ready = true;
  renderSummary();

  // 作答過程隨時暫存，重新整理不會白填
  CD.addEventListener('input', saveState);
  CD.addEventListener('change', saveState);

  /* 詞語不跨行（kit/keep-words.js）：「減重計｜畫」「12.6｜kg」不會被拆開。
     開頭處理整個畫面一次，之後結果區每次改寫（textContent、innerHTML）都由 MutationObserver 補處理新加的文字。
     工作台的 keep-words.js 是和 calc 平行載入，可能晚一點到，所以先等它出現。 */
  (function keepCalcWords(){
    var tries = 0, pending = [], queued = false, mo;
    function flush(){
      queued = false;
      var list = pending; pending = [];
      mo.disconnect();   // keepWords 自己改 DOM，不要再觸發一次
      list.forEach(function(el){ if (el.isConnected) keepWords(el); });
      mo.observe(CD, { childList: true, subtree: true, characterData: true });
    }
    function start(){
      if (typeof keepWords !== 'function') { if (++tries < 50) setTimeout(start, 200); return; }
      mo = new MutationObserver(function(recs){
        recs.forEach(function(r){
          var el = r.type === 'characterData' ? r.target.parentElement : r.target;
          if (el && el.nodeType === 1 && el.tagName !== 'K-W' && pending.indexOf(el) < 0) pending.push(el);
        });
        if (!queued && pending.length) { queued = true; requestAnimationFrame(flush); }
      });
      pending.push(CB || CD);
      queued = true; requestAnimationFrame(flush);
    }
    start();
  })();

  /* 測試用的入口（tests/calc.test.js）。只有外面先準備好 CALC_TEST 物件時才掛上，一般頁面不會有這個變數，行為不受影響。
     ocrRead：把檢驗單的文字（等同 Tesseract 辨識出來的內容）解析成數值；ocrApply：把數值帶進欄位並換算分數。 */
  if (typeof CALC_TEST === 'object' && CALC_TEST) {
    CALC_TEST.ocrRead = function(tool, rawText){
      var text = ocrNormalize(rawText);
      var lines = text.split(/\n+/).map(function(l){ return l.trim(); }).filter(Boolean);
      return ocrClean(OCR_READ[tool](text, lines));
    };
    CALC_TEST.ocrApply = function(tool, v, date){ return OCR_APPLY[tool]([{ date: date || '', v: v }]); };
    CALC_TEST.copyLine = copyLine;
    CALC_TEST.imgOk = imgOk;
    CALC_TEST.card = function(tool){ return CARD[tool] || null; };
    CALC_TEST.copy = function(tool){ return COPY[tool] || ''; };
    CALC_TEST.copyMore = function(tool){ return COPY_MORE[tool] || ''; };
    CALC_TEST.meldScore = meldScore;
    CALC_TEST.gbsScore = gbsScore;
    CALC_TEST.overview = function(rawText){ ovIngest(rawText); return ovState(); };
    CALC_TEST.overviewState = ovState;
    CALC_TEST.overviewCopy = ovCopy;
    CALC_TEST.mets = function(){ return MS_STATE; };
    CALC_TEST.ckd = function(){ return CKD_STATE; };
    CALC_TEST.glucoserx = function(){ return GX_STATE; };
    CALC_TEST.ckdEgfr = ckdEgfr;
    CALC_TEST.ckdG = ckdG;
    CALC_TEST.ckdA = ckdA;
    CALC_TEST.ckdRisk = ckdRisk;
  }
})();
