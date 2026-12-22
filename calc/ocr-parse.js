/* 臨床計算「檢驗截圖自動帶入」的文字解析：把辨識出的文字整理成數值（膽固醇、肝指數、血小板、年齡、性別、B 肝抗原、檢驗日期等）。
   從 calc/app.js 拆出來（2026-11-19）：這一段只處理文字，不碰畫面，改辨識規則只改這一份；測試在 tests/calc.test.js。
   app.js 用 calcOcrParse() 取得解析函式，所以這份要在 app.js 之前載入（index.html、hub.js、sw.js、tests/load.js）。 */
function calcOcrParse(){
  "use strict";
  // 等寬字型的報告（例如優品）小數點後面有空隙，「0.90」會被認成「0.」「90」兩個字，
  // 只取到 0，INR 因此超出合理範圍被丟掉。小數點後面接空白再接數字時，接回同一個數
  function ocrJoinDot(s){ return s.replace(/(\d)\s*\.\s+(?=\d)/g, '$1.'); }

  // 全形轉半形、數字中的千分位去掉、常見複合名稱先合併，避免 HDL Cholesterol 被當成總膽固醇
  function ocrNormalize(text){
    return ocrJoinDot(text
      .replace(/[！-～]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }))
      .replace(/　/g, ' ')
      .replace(/([一-鿿])\s+(?=[一-鿿])/g, '$1')   // 中文辨識常在字與字之間插空白
      .replace(/(\d),(\d{3})(?!\d)/g, '$1$2')
      // 血小板單位「x10^3/uL」的 ^ 常被認成「"」「'」「*」或「7」（x10" 3/uL、x1073/uL），
      // 單位沒認出來時，裡面的「10」會被當成結果（2026-11-17 優品報告的血小板 211 讀成 10）。統一改回 x10^3/uL
      .replace(/[x×X*]\s*10\s*(?:[\^"'`‘’“”*°]\s*|7\s*)?([39])\s*\/\s*([uµ]?L)\b/g, ' x10^$1/$2')
      .replace(/(?<![\d.xX×*])10\s*["'`‘’“”*°]\s*([39])\s*\/\s*([uµ]?L)\b/g, 'x10^$1/$2')
      // 尿液白蛋白／肌酸酐比值、尿蛋白／肌酸酐比值、肌酸酐廓清率都含「Cre」，先換成別名，不可當成血清肌酸酐（MELD）
      .replace(/\b(?:U[-\s]?)?(?:Micro\s*)?Alb(?:umin)?\s*\/\s*Cr\w*(?:\s*ratio)?|\bU?ACR\b/ig, ' UACR ')
      .replace(/\bU?P(?:ro(?:tein)?)?\s*\/\s*Cr\w*(?:\s*ratio)?|\bUPCR\b/ig, ' UPCR ')
      // 中文寫法：「(尿液)(微量)白蛋白/肌酸酐(比值)」是 UACR，「(尿)蛋白/肌酸酐」是 UPCR；白蛋白含「蛋白」，要先換
      .replace(/(?:尿液?)?(?:微量)?白蛋白\s*\/\s*肌酸酐(?:比值?)?/g, ' UACR ')
      .replace(/(?:尿液?)?蛋白\s*\/\s*肌酸酐(?:比值?)?/g, ' UPCR ')
      .replace(/\bCreat?(?:inine)?\s*clearance|\bCCr\b|\bCrCl\b|肌酸酐\s*廓\s*清\s*率/ig, ' CRCL ')
      .replace(/non[-\s]?HDL[-\s]?(?:C(?:holesterol)?)?/ig, ' NONHDL ')
      // 「非高密度膽固醇」（non-HDL）含「高密度」三個字，2026-12-17 被當成 HDL，把 HDL 61 讀成 177
      .replace(/非\s*高\s*密\s*度\S*/g, ' NONHDL ')
      // 優品寫「Cho/HDL」（少一個 l），沒合併時 HDL 會讀到比值
      .replace(/(?:T[-.\s]?CHO\w*|Cho\w*|TC)\s*\/\s*HDL\w*/ig, ' RATIO ')
      .replace(/LDL\s*\/\s*HDL\w*/ig, ' RATIO ')
      .replace(/\b(HDL|LDL)[-\s]*C(?:hol(?:esterol)?)?\b/ig, ' $1 ')
      .replace(/\bALT\s*[\/(]\s*S?GPT\s*\)?|\bS?GPT\s*[\/(]\s*ALT\s*\)?/ig, ' ALT ')
      .replace(/\bAST\s*[\/(]\s*S?GOT\s*\)?|\bS?GOT\s*[\/(]\s*AST\s*\)?/ig, ' AST ')
      .replace(/Alb(?:umin)?\s*\/\s*Glob\w*(?:\s*ratio)?|\bA\s*\/\s*G(?:\s*ratio)?\b/ig, ' AGRATIO ')   // A/G 比值不能當成白蛋白
      // 「PT/INR 11.5 / 1.02」「PT (INR) 11.5 sec 1.02」這種把兩項寫在同一個名稱下的列：
      // 名稱後第一個數字是 PT 秒數，不是 INR，直接取會把正常的人判成 INR > 2.3（3 分）。
      // 做法：扣掉參考範圍（9.4-12.5）後，有兩個數字就取較小的那個當 INR（PT 秒數一定比 INR 大）；
      // 只有一個數字時，6 以下才當成 INR，否則不帶入，讓使用者自己選（寧可不帶，不可帶錯）。
      .replace(/\bP\.?T\.?\s*(?:\/\s*INR\b|\(\s*INR\s*\))([^\n]*)/ig, function(all, rest){
        var nums = [];
        rest.replace(/(\d+(?:\.\d+)?)(\s*[-–~～]\s*\d+(?:\.\d+)?)?/g, function(m, a, range){ if (!range) nums.push(parseFloat(a)); return m; });
        var v = nums.length >= 2 ? Math.min(nums[0], nums[1]) : nums.length === 1 && nums[0] <= 6 ? nums[0] : null;
        return v === null ? ' PT_INR_UNREAD ' : ' INR ' + v + ' ';
      });
  }

  var OCR_NUM = /(\d+(?:\.\d+)?)/;
  // 小數點被吃掉時常剩「09」「048」這種 0 開頭的整數，補回成 0.9、0.48
  function ocrVal(t){ return /^0\d+$/.test(t) ? parseFloat('0.' + t.slice(1)) : parseFloat(t); }

  // 依報告表頭欄位判讀：找到含「結果」與「參考／單位」的表頭列，用各欄標題的左右位置切出欄界，
  // 表頭下方每一列的文字依水平位置歸到對應欄，再重組成「項目 結果 參考值 單位」交給後面的判讀。
  // 這樣不論各檢驗所欄位順序怎麼排、中文名稱被認成什麼亂碼，都以表頭對照為準。
  // 找不到表頭（截圖沒截到、表頭辨識失敗）就回傳空字串，改用原本依「結果、參考值、單位」順序的判讀
  var OCR_COLS = [
    ['item', /項目|^項$|Item|Test/i],
    ['name', /中文|名稱|^稱$|Name/i],
    ['res',  /結果|^結$|^果$|Result|Value/i],
    ['ref',  /參考|^參$|^考$|區間|範圍|Ref|Range|Normal/i],
    ['unit', /單位|^單$|^位$|Unit/i]
  ];
  function ocrTable(data){
    var lines = (data && data.lines) || [];
    function words(l){ return (l.words || []).filter(function(w){ return w.bbox && /[^\s|｜│_\-—.,]/.test(w.text); }); }
    for (var h = 0; h < lines.length; h++) {
      var ws = words(lines[h]), col = {}, kw = [];
      ws.forEach(function(w){
        for (var i = 0; i < OCR_COLS.length; i++) if (OCR_COLS[i][1].test(w.text)) { kw.push({ w: w, k: OCR_COLS[i][0] }); return; }
      });
      kw.forEach(function(x){ col[x.k] = 1; });
      if (!col.res || !(col.ref || col.unit)) continue;
      // 沒有關鍵字的表頭字（例如「檢驗」「判讀」）歸到距離最近的關鍵字那一欄
      var span = {};
      ws.forEach(function(w){
        var best = null, gap = Infinity;
        kw.forEach(function(x){
          var g = x.w === w ? -1 : Math.max(0, Math.max(x.w.bbox.x0, w.bbox.x0) - Math.min(x.w.bbox.x1, w.bbox.x1));
          if (g < gap) { gap = g; best = x.k; }
        });
        var s = span[best] || (span[best] = { k: best, x0: Infinity, x1: -Infinity });
        s.x0 = Math.min(s.x0, w.bbox.x0); s.x1 = Math.max(s.x1, w.bbox.x1);
      });
      var cols = Object.keys(span).map(function(k){ return span[k]; }).sort(function(a, b){ return a.x0 - b.x0; });
      for (var c = 0; c < cols.length; c++) cols[c].cut = c + 1 < cols.length ? (cols[c].x1 + cols[c + 1].x0) / 2 : Infinity;
      var top = lines[h].bbox ? lines[h].bbox.y1 : -Infinity;
      var out = lines.map(function(l, li){
        if (li <= h || (l.bbox && l.bbox.y0 < top)) return l.text.trim();
        var cell = { left: [], res: [], ref: [], unit: [], other: [] };
        words(l).forEach(function(w){
          var cx = (w.bbox.x0 + w.bbox.x1) / 2, c = 0;
          while (cx > cols[c].cut) c++;
          var k = cols[c].k === 'item' || cols[c].k === 'name' ? 'left' : cols[c].k;
          if (k === 'left' && /^[\d.,:;]+$/.test(w.text)) return;   // 名稱欄裡單獨的數字是中文名稱辨識成的亂碼
          (cell[k] || cell.other).push(w.text);
        });
        var res = ocrJoinDot(cell.res.join(' ')).match(OCR_NUM);
        if (!res || !cell.left.length) return l.text.trim();
        var refTxt = ocrJoinDot(cell.ref.join(' ')), ref = '';
        var r = refTxt.match(/(\d+(?:\.\d+)?)\s*[-–~～]\s*(\d+(?:\.\d+)?)/);
        if (r) ref = r[1] + '-' + r[2];
        else if ((r = refTxt.match(OCR_NUM))) ref = (/[>≧≥]/.test(refTxt) ? '>' : '≦') + r[1];
        return [cell.left.join(' '), res[1], ref, cell.unit.join(' ')].join(' ').replace(/\s+/g, ' ').trim();
      });
      return out.join('\n');
    }
    return '';
  }
  // 每個檢驗項目：名稱的寫法、合理範圍；同一行出現多項時，各取名稱後面到下一個名稱之前的第一個數字
  var OCR_KEYS = {
    tc:  { re: /\bTC\b|T[-.\s]?CHO(?:L)?\b|Total\s*Chol\w*|\bCholesterol\b|\bCHOL\b|總膽固醇/ig, lo: 50, hi: 800 },
    tg:  { re: /\bT\.?G\b|Triglycerides?|三酸甘油酯?/ig, lo: 10, hi: 5000 },
    hdl: { re: /\bHDL\b|(?<!非)高密度/ig, lo: 5, hi: 200 },
    nonhdl: { re: /\bNONHDL\b/g, lo: 10, hi: 700 },   // 只拿來核對總膽固醇與 HDL，不帶入欄位
    ratio: { re: /\bRATIO\b/g, lo: 1, hi: 20 },
    ldl: { re: /\bLDL\b|低密度/ig, lo: 5, hi: 500 },
    waist: { re: /腰\s*圍|Waist/ig, lo: 40, hi: 200 },
    alt: { re: /\bALT\b|\bS?GPT\b/ig, lo: 1, hi: 5000 },
    ast: { re: /\bAST\b|\bS?GOT\b/ig, lo: 1, hi: 5000 },
    plt: { re: /\bPLT\b|Platelets?|血小板/ig, lo: 1, hi: 1500, plt: true },
    bil: { re: /T[-.\s]?BIL\w*|Total\s*Bil\w*|Bilirubin\s*[,(]?\s*total|總膽紅素/ig, lo: 0.1, hi: 40 },
    alp: { re: /\bALP\b|\bAlk(?:aline)?[-.\s]*P(?:hos\w*)?\b|鹼性磷酸\S*/ig, lo: 5, hi: 5000 },
    alb: { re: /\bAlb(?:umin)?\b|白蛋白/ig, lo: 1, hi: 70, alb: true },
    inr: { re: /\bINR\b/ig, lo: 0.5, hi: 15 },
    egfr: { re: /\be?GFR\b|估計?腎絲球\S*/ig, lo: 1, hi: 200 },
    cr:  { re: /\bCreat?(?:inine)?\b|\bCREA\b|\bS[-.]?Cr\b|\bCr\b|肌酸酐/ig, lo: 0.1, hi: 20 },
    uacr: { re: /\bUACR\b/g, lo: 0.1, hi: 30000 },   // mg/g；mg/mmol 在 OCR_READ.ckd 換算
    na:  { re: /\bNa\b|\bSodium\b|鈉/ig, lo: 100, hi: 180 },
    a1c: { re: /\bHb\s*A1c\b|\bA1c\b|糖化血色素/ig, lo: 3, hi: 20 },
    // 空腹血糖只認明寫空腹的寫法；單寫 Glucose 可能是飯後或尿糖，不帶
    glu: { re: /(?:Glucose|\bGLU|Sugar)\s*[-(（]?\s*A\.?C\b\.?[)）]?|\bA\.?C\.?\s*(?:Sugar|Glucose|GLU)\b|飯前血糖|空腹血糖|\bFBS\b|\bFPG\b/ig, lo: 20, hi: 1000 }
  };

  // 同一行裡每個項目名稱後面那一段文字（到下一個項目名稱為止）
  function ocrSegs(line, keys){
    var hits = [];
    keys.forEach(function(k){
      var re = OCR_KEYS[k].re; re.lastIndex = 0;
      var m;
      while ((m = re.exec(line))) hits.push({ k: k, s: m.index, e: m.index + m[0].length });
    });
    hits.sort(function(a, b){ return a.s - b.s; });
    return hits.map(function(h, i){ return { k: h.k, seg: line.slice(h.e, i + 1 < hits.length ? hits[i + 1].s : undefined) }; });
  }
  // 報告上的參考值上限：數值後面的「0-40」「5～35」「<40」「≦40」「≤40」
  // 依報告欄位順序「結果 →（↑↓ 旗標）→ 參考區間 → 單位」拆一列：單位前最後一個數字（或範圍）是參考值，
  // 再往前一個是結果。中文名稱常被認成夾帶數字的亂碼（例如「44.70 SE 48」），從單位往回找就不受影響。
  // ↑ 常被認成「1」，夾在結果與參考值中間的單獨「1」當成旗標略過
  var OCR_UNIT = /I?U\s*\/\s*L\b|\bI?UL\b|\bIU\b|m?g\s*\/\s*[dm]?L\b|mmol\s*\/\s*L\b|10\s*\^?\s*[39]\s*\/\s*[uµ]?L|\/\s*[uµ]L\b/i;
  function ocrRow(seg){
    // 參考值後面的括號說明（「<200 (DM;CVD<160)」「(見報告說明)」）裡的數字不是參考值。
    // 2026-12-17 優品的總膽固醇 258 因此讀成 200（160 被當成參考值，200 被當成結果）。
    // 只拿掉含文字的括號，「(<200)」這種只有數字的參考值括號保留
    seg = seg.replace(/\([^()]*[A-Za-z一-鿿][^()]*\)/g, ' ');
    var u = seg.search(OCR_UNIT);
    if (u < 0) return null;
    var toks = seg.slice(0, u).match(/\d+(?:\.\d+)?(?:\s*[-–~～]\s*\d+(?:\.\d+)?)?/g);
    if (!toks || toks.length < 2) return null;
    var ref = toks.pop(), r = ref.match(/(\d+(?:\.\d+)?)(?:\s*[-–~～]\s*(\d+(?:\.\d+)?))?/);
    var hi = r[2] ? parseFloat(r[2]) : parseFloat(r[1]);
    if (r[2] && parseFloat(r[1]) >= hi) hi = NaN;
    if (toks.length >= 2 && toks[toks.length - 1] === '1') toks.pop();
    var last = toks[toks.length - 1];
    if (/[-–~～]/.test(last)) return null;
    return { v: ocrVal(last), hi: hi };
  }
  function ocrRef(lines, k, keys){
    for (var i = 0; i < lines.length; i++) {
      var segs = ocrSegs(lines[i], keys);
      for (var j = 0; j < segs.length; j++) {
        if (segs[j].k !== k) continue;
        var row = ocrRow(segs[j].seg);
        if (row && row.hi >= 5 && row.hi <= 1000) return row.hi;
        var seg = segs[j].seg, v = seg.match(OCR_NUM);
        if (!v) continue;
        var rest = seg.slice(v.index + v[0].length);
        var m = rest.match(/(\d+(?:\.\d+)?)\s*[-–~～]\s*(\d+(?:\.\d+)?)/);
        var hi = m ? parseFloat(m[2]) : NaN;
        if (m && parseFloat(m[1]) >= hi) hi = NaN;
        // 「≦」「≤」實際辨識常變成 £、€、=、«、<I、<l 等，一併接受
        if (!m) { m = rest.match(/(?:[<≦≤≲⩽£€=«‹]|\bS(?=\d))\s*[=_Il|!]?\s*(\d+(?:\.\d+)?)/); if (m) hi = parseFloat(m[1]); }
        // 符號整個漏掉：數值後面只有單位，再接一個數字（例如「52 U/L 35」）
        if (!m) { m = rest.match(/^\s*[HLhl*↑↓]?\s*(?:I?U\s*\/?\s*L|IU|mg\/dL)\s+(\d+(?:\.\d+)?)\s*$/i); if (m) hi = parseFloat(m[1]); }
        if (hi >= 5 && hi <= 1000) return hi;
      }
    }
    return NaN;
  }

  // a 是不是 b 少認幾位數的結果（17 之於 171、9 之於 95）：a 的數字依序都在 b 裡，且位數較少
  function ocrDropped(a, b){
    var x = String(a).replace('.', ''), y = String(b).replace('.', ''), j = 0;
    if (x.length >= y.length) return false;
    for (var i = 0; i < y.length && j < x.length; i++) if (y[i] === x[j]) j++;
    return j === x.length;
  }
  // 同一項讀到不同數字時怎麼選：同一張截圖辨識兩次，數字常不一樣。
  // 1. 有「結果、參考值、單位」排完整的列就只看這些列，否則看全部
  // 2. 少認一位數的（17、9）換成同一項讀到的完整數字（171、95）；辨識常漏字，很少多出字
  // 3. 剩一個數字就用；多個取出現最多次的；平手就不帶（寧可不帶，不可帶錯，2026-12-17 LDL 171 帶成 17）
  function ocrVote(sure, loose){
    var all = sure.concat(loose), pool = sure.length ? sure : loose;
    if (!pool.length) return undefined;
    pool = pool.map(function(v){
      var longer = all.filter(function(w){ return ocrDropped(v, w); });
      var top = longer.filter(function(w){ return !longer.some(function(z){ return ocrDropped(w, z); }); });
      return top.length && top.every(function(w){ return w === top[0]; }) ? top[0] : v;
    });
    var n = {}, best = null, tie = false;
    pool.forEach(function(v){ n[v] = (n[v] || 0) + 1; });
    Object.keys(n).forEach(function(k){
      if (best === null || n[k] > n[best]) { best = k; tie = false; }
      else if (n[k] === n[best]) tie = true;
    });
    return tie ? undefined : parseFloat(best);
  }
  // 總膽固醇與 HDL 用報告上的 non-HDL（＝TC－HDL）或 TC/HDL 比值核對。
  // 核對得上就用核對得上的那一組；報告有這兩項卻怎麼配都對不上，表示其中有讀錯的，兩項都不帶
  function ocrLipidCheck(out, cand){
    var nc = cand.nonhdl || [], rc = cand.ratio || [], tcs = cand.tc || [], hdls = cand.hdl || [];
    if (!nc.length && !rc.length) return;
    function ok(tc, hdl){
      return nc.some(function(n){ return Math.abs(tc - hdl - n) <= 1; }) ||
             rc.some(function(r){ return Math.abs(tc / hdl - r) <= 0.011; });
    }
    if ('tc' in out && 'hdl' in out && ok(out.tc, out.hdl)) return;
    var good = [];
    tcs.forEach(function(tc){ hdls.forEach(function(h){ if (ok(tc, h)) good.push([tc, h]); }); });
    function only(i){ var u = good.map(function(p){ return p[i]; }); return u.every(function(x){ return x === u[0]; }) ? u[0] : undefined; }
    if (good.length && only(0) !== undefined && only(1) !== undefined) { out.tc = only(0); out.hdl = only(1); return; }
    if ('tc' in out && 'hdl' in out) { delete out.tc; delete out.hdl; }
  }

  function ocrPick(lines, keys){
    var check = keys.indexOf('tc') >= 0 && keys.indexOf('hdl') >= 0;
    if (check) keys = keys.concat(['nonhdl', 'ratio']);
    var out = {}, sure = {}, loose = {};
    function fix(k, v){
      var spec = OCR_KEYS[k];
      if (spec.plt && v > 2000) v = v / 1000;   // 以 /µL 表示的血小板換算成 ×10³/µL
      if (spec.alb && v > 7) v = v / 10;        // 以 g/L 表示的白蛋白換算成 g/dL
      if (spec.alb && (v < 1 || v > 7)) return NaN;
      return v >= spec.lo && v <= spec.hi ? v : NaN;
    }
    function add(map, k, v){ v = fix(k, v); if (!isNaN(v)) (map[k] = map[k] || []).push(v); }
    // 「結果、參考值、單位」排得完整的列
    lines.forEach(function(line){
      ocrSegs(line, keys).forEach(function(s){ var row = ocrRow(s.seg); if (row) add(sure, s.k, row.v); });
    });
    // 每個項目名稱後面的第一個數字
    lines.forEach(function(line, li){
      var hits = [];
      keys.forEach(function(k){
        var re = OCR_KEYS[k].re; re.lastIndex = 0;
        var m;
        while ((m = re.exec(line))) hits.push({ k: k, s: m.index, e: m.index + m[0].length });
      });
      if (!hits.length) return;
      hits.sort(function(a, b){ return a.s - b.s; });
      var got = 0;
      hits.forEach(function(h, i){
        var seg = line.slice(h.e, i + 1 < hits.length ? hits[i + 1].s : undefined);
        var m = seg.match(OCR_NUM);
        if (m) { add(loose, h.k, ocrVal(m[1])); got++; }
      });
      // 表格把名稱排成一列、數值在下一列：依順序對應
      if (!got && hits.length >= 2) {
        var next = (lines[li + 1] || '').match(/\d+(?:\.\d+)?/g) || [];
        if (next.length >= hits.length) hits.forEach(function(h, i){ add(loose, h.k, parseFloat(next[i])); });
      }
    });
    var cand = {};
    keys.forEach(function(k){
      var v = ocrVote(sure[k] || [], loose[k] || []);
      cand[k] = (sure[k] || []).concat(loose[k] || []).filter(function(x, i, a){ return a.indexOf(x) === i; });
      if (v !== undefined) out[k] = v;
    });
    if (check) { ocrLipidCheck(out, cand); delete out.nonhdl; delete out.ratio; }
    return out;
  }

  function ocrAge(text){
    var m = text.match(/(?:年\s*齡|Age)\s*[:：]?\s*(\d{1,3})/i) || text.match(/(\d{1,3})\s*(?:歲|y\/o\b|yo\b|yrs?\b)/i);
    if (m && +m[1] > 0 && +m[1] <= 120) return +m[1];
    // 「歲」常被認成「%」：只在有姓名、性別的那幾行採用，避免抓到檢驗的百分比
    m = text.match(/^.*(?:姓名|性別|病歷|男|女).*$/mg);
    m = m && m.join(' ').match(/(?:^|[^\d.])(\d{1,3})\s*%/);
    if (m && +m[1] > 0 && +m[1] <= 120) return +m[1];
    m = text.match(/(?:出生日期|出生|生日|DOB|Birth\w*)\D{0,8}(\d{2,4})\s*[\/.\-年]\s*(\d{1,2})\s*[\/.\-月]\s*(\d{1,2})/i);
    if (!m) return NaN;
    var y = +m[1]; if (y < 1000) y += 1911;   // 民國年
    var now = new Date(), age = now.getFullYear() - y;
    if (now.getMonth() + 1 < +m[2] || (now.getMonth() + 1 === +m[2] && now.getDate() < +m[3])) age--;
    return age > 0 && age <= 120 ? age : NaN;
  }
  function ocrSex(text){
    var m = text.match(/(?:性\s*別|Sex|Gender)\s*[:：]?\s*(男|女|M(?:ale)?\b|F(?:emale)?\b)/i) || text.match(/\b(Male|Female)\b/i);
    if (!m) return '';
    return /^(男|M)/i.test(m[1]) ? 'M' : 'F';
  }
  // HBsAg／HBeAg：文字判讀優先，沒有文字時以 COI ≥1 判定陽性
  function ocrAntigen(lines, re){
    for (var i = 0; i < lines.length; i++) {
      var m = lines[i].match(re);
      if (!m) continue;
      var seg = lines[i].slice(m.index + m[0].length);
      if (/non[-\s]?reactive|negative|陰性|\(\s*-\s*\)/i.test(seg)) return 'N';
      if (/reactive|positive|陽性|\(\s*\+\s*\)/i.test(seg)) return 'P';
      var n = seg.match(/([<>]?)\s*(\d+(?:\.\d+)?)/);
      if (n) { var v = parseFloat(n[2]); if (n[1] !== '<' && v >= 1) return 'P'; if (v < 1) return 'N'; }
    }
    return '';
  }
  // HBV DNA：可能寫成 2.3E+05、2.3x10^5、<20 或 Not detected；copies/mL 依 5.82 換算 IU/mL
  function ocrDna(lines){
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i], m = line.match(/HBV[-\s]*DNA|DNA\s*(?:viral\s*load|定量)/i);
      if (!m) continue;
      var seg = line.slice(m.index + m[0].length) + ' ' + (lines[i + 1] || '');
      if (/not\s*detect|undetect|\bTND\b|未檢出|測不到/i.test(seg)) return { und: true, note: '測不到' };
      var n = seg.match(/(<)?\s*(\d+(?:\.\d+)?)\s*(?:(?:[xX×*]\s*10\s*\^?\s*\(?\s*([+-]?\d+)\s*\)?)|[eE]\s*\+?\s*(\d+))?/);
      if (!n) continue;
      if (n[1]) return { und: true, note: '<' + n[2] + '，視為低於偵測下限' };
      var v = parseFloat(n[2]) * Math.pow(10, +(n[3] || n[4] || 0));
      if (/copies/i.test(seg)) return { v: Math.round(v / 5.82), note: '由 copies/mL 換算' };
      return { v: v };
    }
    return null;
  }
  function ocrFibroscan(text){
    var m = text.match(/(\d+(?:\.\d+)?)\s*kPa/i);
    return m && +m[1] >= 2 && +m[1] <= 75 ? +m[1] : NaN;
  }

  // 檢驗日期：先找採檢、檢驗、抽血、收件那幾行，再找報告日期，最後才找任何日期；出生日期那行跳過
  function ocrDate(lines){
    var DATE = /(\d{2,4})\s*[\/.\-年]\s*(\d{1,2})\s*[\/.\-月]\s*(\d{1,2})|\b((?:19|20)\d{2})(\d{2})(\d{2})\b/g;
    var tiers = [/採\s*檢|檢\s*驗|抽\s*血|採\s*血|收\s*件|Collect|Sampl/i, /報\s*告|日\s*期|Date/i, /./];
    var today = new Date();
    for (var t = 0; t < tiers.length; t++) {
      for (var i = 0; i < lines.length; i++) {
        if (/出生|生日|DOB|Birth/i.test(lines[i]) || !tiers[t].test(lines[i])) continue;
        var m; DATE.lastIndex = 0;
        while ((m = DATE.exec(lines[i]))) {
          var y = +(m[1] || m[4]), mo = +(m[2] || m[5]), d = +(m[3] || m[6]);
          if (y < 1000) y += 1911;   // 民國年
          var dt = new Date(y, mo - 1, d);
          if (y >= 1990 && mo >= 1 && mo <= 12 && dt.getDate() === d && dt <= today)
            return y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d;
        }
      }
    }
    return '';
  }

  // UACR 以 mg/mmol 表示時乘 8.84 換成 mg/g
  function ocrUacrUnit(v, lines){
    if ('uacr' in v && lines.some(function(l){ return /\bUACR\b/.test(l) && /mg\s*\/\s*mmol/i.test(l); }))
      v.uacr = Math.round(v.uacr * 8.84 * 10) / 10;
    return v;
  }
  // 每張截圖先各自讀出數值，等全部辨識完再依日期整理後一起帶入
  var OCR_READ = {
    lipidrx: function(text, lines){
      var v = ocrPick(lines, ['tc', 'tg', 'hdl', 'ldl', 'waist']);
      v.sex = ocrSex(text); v.age = ocrAge(text);
      return v;
    },
    hbvrx: function(text, lines){
      var v = ocrPick(lines, ['alt', 'ast', 'plt', 'bil']);
      v.age = ocrAge(text);
      v.sag = ocrAntigen(lines, /HBs\s*Ag/i); v.eag = ocrAntigen(lines, /HBe\s*Ag/i);
      v.dna = ocrDna(lines); v.fs = ocrFibroscan(text);
      return v;
    },
    fib4: function(text, lines){
      var v = ocrPick(lines, ['alt', 'ast', 'plt']);
      v.age = ocrAge(text);
      return v;
    },
    rfactor: function(text, lines){
      var keys = ['alt', 'ast', 'alp', 'bil'];
      var v = ocrPick(lines, ['alt', 'alp']);
      v.altU = ocrRef(lines, 'alt', keys); v.alpU = ocrRef(lines, 'alp', keys);
      return v;
    },
    childpugh: function(text, lines){
      return ocrPick(lines, ['bil', 'alb', 'inr']);
    },
    meld: function(text, lines){
      return ocrPick(lines, ['cr', 'bil', 'inr', 'na']);
    },
    // 代謝症候群與 MASLD：空腹血糖、TG、HDL、腰圍、HbA1c
    mets: function(text, lines){
      var v = ocrPick(lines, ['glu', 'tg', 'hdl', 'waist', 'a1c']);
      v.sex = ocrSex(text); v.age = ocrAge(text);
      return v;
    },
    // 腎功能分期：肌酸酐、報告 eGFR、UACR
    ckd: function(text, lines){
      var v = ocrUacrUnit(ocrPick(lines, ['cr', 'egfr', 'uacr']), lines);
      v.sex = ocrSex(text); v.age = ocrAge(text);
      return v;
    },
    // 降血糖給付：HbA1c、空腹血糖、eGFR、UACR
    glucoserx: function(text, lines){
      return ocrUacrUnit(ocrPick(lines, ['a1c', 'glu', 'egfr', 'uacr']), lines);
    },
    cvrisk: function(text, lines){
      var v = ocrPick(lines, ['tc', 'hdl', 'ldl', 'egfr', 'a1c']);
      v.sex = ocrSex(text); v.age = ocrAge(text);
      return v;
    }
  };

  return { ocrNormalize: ocrNormalize, ocrTable: ocrTable, ocrDate: ocrDate, OCR_READ: OCR_READ };
}
