/* 臨床計算的結果單（傳 LINE 給病人，或印出來）。決定寫在阿福卡片「計算複製圖文」。
   版面是 A5 橫式 210 × 148.5 mm（794 × 561 px），和 A5 衛教單（edu-src/a5.html）同一套：
   安全邊界上、左、右 10 mm，下 13 mm；頁尾地址電話，右下角官方 LINE QR code。
   圖片：同一份版面放大 2 倍輸出 1588 × 1122 PNG。列印：A4 直式，版面放在上半頁，紙匣放 A5 紙、長邊先進紙就是一張 A5。
   圖上不放處置建議（YT 門診自己講）、不放病人姓名或任何身分資料。字級下限 12px。

   每個工具的分級名、顏色與白話句集中在 CARD_SPEC，YT 要改說法只改這裡。
   app.js 算完結果後呼叫 calcCard.copy(tool, data) 或 calcCard.print(tool, data)；data 欄位：
     value 主數值文字、unit 單位、grade CARD_SPEC 裡的分級 key、x 病人在刻度條上的位置（數值）、
     cuts 刻度切點（依序，可依年齡調整）、inputs [[項目, 數值文字], …]、date、dateLabel（評估日期／檢驗日期） */
(function(){
  var SRC = (document.currentScript && document.currentScript.src) || location.href;
  var QR = new URL('qr.png', SRC).href;
  var H2C = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
  var FONTS = 'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@700;900&display=swap';
  var SANS = "'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif";   // 單引號：會塞進 style="…" 屬性裡
  var SERIF = "'Noto Serif TC','Source Han Serif TC',serif";
  var INK = '#1F2A2E', BODY = '#2B2E30', SUB = '#5E6366', LINE = '#E6E2DA', PAPER = '#F7F4EC';
  // 分級色：淡色當刻度底色，深色當字、指標與病人所在那段；綠＝好、琥珀＝中間、紅＝要注意（彩度壓低，印黑白也分得出深淺）
  // b 藍、p 紫、n 灰是不分好壞的類型（R factor 的損傷型態、TDEE 的熱量組成）；k 是比 r 更深的紅
  var TONE = {
    g: { soft: '#DCEBDF', ink: '#2F6B4A' },
    a: { soft: '#F5E3C4', ink: '#8F5410' },
    r: { soft: '#F3D6CE', ink: '#A13A26' },
    k: { soft: '#EBC6BC', ink: '#7A2617' },
    b: { soft: '#DCE6EF', ink: '#2F5F84' },
    p: { soft: '#E6DDEA', ink: '#634A78' },
    n: { soft: '#E4E8EA', ink: '#3B4E56' }
  };

  /* 每個工具一筆。grades 的順序就是刻度條由左到右的順序：
     label 膠囊文字、seg 刻度條上的短名（沒寫就用 label）、tone 顏色、say 一句白話（不寫建議）。
     min／max 刻度條兩端；equal 為 true 時每段一樣寬（切點距離差很多的量表用）；
     ticks 刻度條下方的字 [[數值, 文字]]，沒寫就標切點數字。 */
  var CARD_SPEC = {
    bmi: {
      title: '身體質量指數', en: 'BMI', kind: '評估結果說明', min: 15, max: 40, unit: 'kg/m²',
      what: '用身高與體重計算，判斷體重是否在標準範圍。',
      grades: {
        under: { label: '體重過輕', seg: '過輕', tone: 'b', say: '體重比標準範圍輕。' },
        normal: { label: '體重正常', seg: '正常', tone: 'g', say: '體重在標準範圍內。' },
        over: { label: '體重過重', seg: '過重', tone: 'a', say: '體重比標準範圍重一些。' },
        ob1: { label: '輕度肥胖', seg: '輕度', tone: 'r', say: '已達肥胖標準（輕度肥胖）。' },
        ob2: { label: '中度肥胖', seg: '中度', tone: 'r', say: '已達肥胖標準（中度肥胖）。' },
        ob3: { label: '重度肥胖', seg: '重度', tone: 'k', say: '已達肥胖標準（重度肥胖）。' }
      }
    },
    tdee: {
      title: '每日總消耗熱量', en: 'TDEE', kind: '評估結果說明', unit: 'kcal／天', bar: true,
      what: '依性別、年齡、身高、體重與活動量估算一天消耗的熱量。'
    },
    bristol: {
      title: '大便型態', en: 'Bristol Stool Scale', kind: '評估結果說明', min: 0.5, max: 7.5, kicker: '您的大便型態', unit: '型',
      what: '依大便的形狀與軟硬分成 1 至 7 型，可看出腸道蠕動的快慢。',
      ticks: [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7']],
      grades: {
        c: { label: '便秘', tone: 'a', say: '大便偏乾硬，屬於便秘的型態。' },
        n: { label: '正常', tone: 'g', say: '大便型態正常。' },
        s: { label: '偏軟', tone: 'a', say: '大便偏軟，接近正常。' },
        d: { label: '腹瀉', tone: 'r', say: '大便呈糊狀或水狀，屬於腹瀉的型態。' }
      }
    },
    fib4: {
      title: '肝纖維化指數', en: 'FIB-4', kind: '檢驗結果說明', min: 0, max: 4,
      what: '用年齡、AST、ALT 與血小板推算肝臟纖維化的機會。',
      grades: {
        low:  { label: '低風險', tone: 'g', say: '目前肝臟纖維化的機會低。' },
        mid:  { label: '不確定', tone: 'a', say: '目前還無法確定肝臟有沒有纖維化。' },
        high: { label: '高風險', tone: 'r', say: '肝臟纖維化的機會較高。' }
      }
    },
    rfactor: {
      title: '肝損傷型態', en: 'R factor', kind: '檢驗結果說明', min: 0, max: 8,
      what: '比較 ALT 與 ALP 各自超過正常上限的倍數，分辨肝指數異常的型態。',
      grades: {
        chol: { label: '膽汁鬱積型', tone: 'b', say: '肝指數異常以膽汁排出受阻的型態為主。' },
        mix:  { label: '混合型', tone: 'p', say: '肝細胞受損與膽汁排出受阻兩種型態都有。' },
        hep:  { label: '肝細胞型', tone: 'a', say: '肝指數異常以肝細胞受損的型態為主。' }
      }
    },
    childpugh: {
      title: '肝功能分級', en: 'Child-Pugh', kind: '檢驗結果說明', min: 4.5, max: 15.5, equal: true, unit: '分',
      what: '用膽紅素、白蛋白、凝血時間、腹水與肝性腦病變五項評估肝硬化的肝臟功能。',
      ticks: [[5.5, '5 至 6 分'], [8, '7 至 9 分'], [12.5, '10 至 15 分']],
      grades: {
        A: { label: 'A 級', tone: 'g', say: '肝臟功能代償良好。' },
        B: { label: 'B 級', tone: 'a', say: '肝臟功能中度受損。' },
        C: { label: 'C 級', tone: 'r', say: '肝臟功能明顯受損。' }
      }
    },
    cvrisk: {
      title: '十年心血管風險', en: 'PREVENT', kind: '檢驗結果說明', min: 0, max: 30, unit: '%',
      kicker: '10 年總心血管風險',
      what: '用年齡、膽固醇、血壓、血糖、腎功能、吸菸與用藥，估計未來 10 年發生心肌梗塞、中風或心衰竭的機會。',
      ticks: [[7.5, '7.5%']],
      grades: {
        low:  { label: '低於 7.5%', tone: 'g', say: '心血管疾病機會低於 7.5%。' },
        high: { label: '7.5% 以上', tone: 'a', say: '心血管疾病機會在 7.5% 以上。' }
      }
    },
    meld: {
      title: '末期肝病指數', en: 'MELD-Na', kind: '檢驗結果說明', min: 6, max: 40, equal: true, unit: '分',
      what: '用肌酸酐、膽紅素、INR 與鈉推算肝病的嚴重程度。',
      ticks: [[9.5, '10'], [19.5, '20'], [29.5, '30']],
      grades: {
        low:  { label: '低風險', tone: 'g', say: '目前肝病的嚴重程度屬於低風險。' },
        mid:  { label: '中度風險', tone: 'a', say: '目前肝病的嚴重程度屬於中度風險。' },
        high: { label: '高風險', tone: 'r', say: '目前肝病的嚴重程度屬於高風險。' },
        vhigh: { label: '極高風險', tone: 'k', say: '目前肝病的嚴重程度屬於極高風險。' }
      }
    }
  };

  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // 刻度條：分段底色寫分級名，病人那段用深色；上方指標寫「您在這裡」，下方標切點或刻度
  function scaleHtml(spec, d){
    var edges = [spec.min].concat(d.cuts, [spec.max]), keys = Object.keys(spec.grades), n = edges.length - 1;
    var pos = function(v){
      v = Math.min(Math.max(v, spec.min), spec.max);
      if (!spec.equal) return (v - spec.min) / (spec.max - spec.min) * 100;
      for (var i = 0; i < n; i++) if (v <= edges[i + 1] || i === n - 1) return (i + (v - edges[i]) / (edges[i + 1] - edges[i])) / n * 100;
    };
    var segs = '', under = '';
    for (var i = 0; i < n; i++) {
      var gr = spec.grades[keys[i]], t = TONE[gr.tone], here = keys[i] === d.grade;
      segs += '<div style="position:absolute;top:0;bottom:0;left:' + pos(edges[i]) + '%;width:' + (pos(edges[i + 1]) - pos(edges[i])) + '%;' +
        'background:' + (here ? t.ink : t.soft) + ';color:' + (here ? '#fff' : t.ink) + ';' + (i ? 'border-left:2px solid #fff;' : '') +
        'display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:' + (here ? 700 : 500) + ';letter-spacing:.06em;white-space:nowrap;">' +
        esc(gr.seg || gr.label) + '</div>';
    }
    (spec.ticks || d.cuts.map(function(c){ return [c, c]; })).forEach(function(k){
      under += '<div style="position:absolute;top:0;left:' + pos(k[0]) + '%;transform:translateX(-50%);font-size:13px;color:' + SUB + ';white-space:nowrap;">' + esc(k[1]) + '</div>';
    });
    var x = pos(d.x), ink = TONE[spec.grades[d.grade].tone].ink;
    return '<div style="position:relative;height:30px;">' +
        '<div style="position:absolute;bottom:8px;left:' + x + '%;transform:translateX(-50%);font-size:14px;font-weight:700;color:' + ink + ';white-space:nowrap;">您在這裡</div>' +
        '<div style="position:absolute;bottom:0;left:' + x + '%;margin-left:-6px;width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid ' + ink + ';"></div></div>' +
      '<div style="position:relative;height:38px;border-radius:19px;overflow:hidden;margin-top:3px;">' + segs + '</div>' +
      '<div style="position:relative;height:18px;margin-top:5px;">' + under + '</div>';
  }

  // 組成條（TDEE）：各段寬度依數值比例，段內寫數值，下方寫名稱
  function barHtml(parts){
    var sum = parts.reduce(function(a, p){ return a + p[1]; }, 0), tones = ['n', 'b', 'g'], segs = '', names = '', left = 0;
    parts.forEach(function(p, i){
      var w = p[1] / sum * 100, t = TONE[tones[i % tones.length]];
      segs += '<div style="position:absolute;top:0;bottom:0;left:' + left + '%;width:' + w + '%;background:' + (i ? t.soft : t.ink) + ';color:' + (i ? t.ink : '#fff') + ';' +
        (i ? 'border-left:2px solid #fff;' : '') + 'display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700;white-space:nowrap;">' + esc(p[2]) + '</div>';
      names += '<div style="position:absolute;top:0;left:' + (left + w / 2) + '%;transform:translateX(-50%);font-size:13px;color:' + SUB + ';white-space:nowrap;">' + esc(p[0]) + '</div>';
      left += w;
    });
    return '<div style="position:relative;height:38px;border-radius:19px;overflow:hidden;">' + segs + '</div>' +
      '<div style="position:relative;height:18px;margin-top:5px;">' + names + '</div>';
  }

  function build(tool, d){
    var spec = CARD_SPEC[tool], g = spec.grades ? spec.grades[d.grade] : null, t = TONE[g ? g.tone : 'n'];
    var el = document.createElement('div');
    el.setAttribute('data-calc-card', '');
    el.style.cssText = 'position:fixed;left:-20000px;top:0;width:794px;height:561px;box-sizing:border-box;padding:38px 38px 49px;background:#fff;color:' + BODY +
      ';font-family:' + SANS + ';display:flex;flex-direction:column;line-height:1.5;';
    var stats = (d.inputs || []).map(function(r){
      return '<div style="flex:' + (r[1].length > 9 ? 2 : 1) + ' 1 0;min-width:0;padding:8px 0 0;border-top:1.2px solid ' + INK + ';">' +
        '<div style="font-size:13px;color:' + SUB + ';letter-spacing:.06em;white-space:nowrap;">' + esc(r[0]) + '</div>' +
        '<div style="font-size:' + (r[1].length > 9 ? 16 : 19) + 'px;font-weight:700;color:' + INK + ';line-height:1.4;">' + esc(r[1]) + '</div></div>';
    }).join('');
    var unit = d.unit || spec.unit;
    el.innerHTML =
      // 頁首：小字欄目，右邊日期
      '<div style="display:flex;justify-content:space-between;align-items:baseline;font-size:12px;letter-spacing:.14em;color:' + SUB + ';">' +
        '<span>木子澄安診所　' + esc(spec.kind) + '</span>' +
        '<span style="letter-spacing:.04em;font-size:14px;color:' + INK + ';font-weight:700;">' + esc(d.dateLabel) + '　' + esc(d.date) + '</span></div>' +
      '<div style="display:flex;align-items:baseline;gap:12px;margin-top:4px;">' +
        '<span style="font-family:' + SERIF + ';font-weight:900;font-size:28px;color:' + INK + ';line-height:1.3;">' + esc(spec.title) + '</span>' +
        '<span style="font-size:15px;color:' + SUB + ';letter-spacing:.06em;">' + esc(spec.en) + '</span></div>' +
      '<div style="border-top:1.2px solid ' + INK + ';margin-top:6px;"></div>' +
      // 主體：左邊大數字與分級，右邊白話句、刻度條、數值
      '<div style="flex:1;display:flex;gap:34px;margin:22px 0 20px;">' +
        '<div data-box style="width:228px;flex:none;box-sizing:border-box;background:' + PAPER + ';padding:20px 24px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;">' +
          '<span style="font-size:13px;color:' + SUB + ';letter-spacing:.12em;">' + esc(spec.kicker || '您的數值') + '</span>' +
          '<span data-big style="font-family:' + SERIF + ';font-weight:900;font-size:100px;line-height:1;color:' + INK + ';letter-spacing:-1px;margin-top:14px;white-space:nowrap;">' + esc(d.value) + '</span>' +
          (unit ? '<span style="font-size:15px;color:' + SUB + ';margin-top:6px;">' + esc(unit) + '</span>' : '') +
          (d.art ? '<div style="height:52px;margin-top:10px;">' + d.art + '</div>' : '') +
          '<span style="margin-top:' + (d.art ? 12 : 22) + 'px;font-size:19px;font-weight:700;letter-spacing:.1em;padding:3px 16px;border-radius:999px;background:' + t.ink + ';color:#fff;white-space:nowrap;">' + esc(d.pill || g.label) + '</span>' +
        '</div>' +
        '<div style="flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between;">' +
          '<div><p style="margin:0;font-family:' + SERIF + ';font-weight:900;font-size:25px;line-height:1.4;color:' + INK + ';">' + esc(d.say || g.say) + '</p>' +
          '<p style="margin:8px 0 0;font-size:15px;color:' + SUB + ';">' + esc(spec.what) + '</p>' +
          (d.second ? '<p style="margin:10px 0 0;font-size:17px;font-weight:700;line-height:1.6;color:' + INK + ';">' + d.second.split('\n').map(esc).join('<br>') + '</p>' : '') + '</div>' +
          '<div>' + (spec.bar ? barHtml(d.parts) : scaleHtml(spec, d)) + '</div>' +
          '<div style="display:flex;gap:16px;">' + stats + '</div>' +
        '</div>' +
      '</div>' +
      // 頁尾：左邊診所與地址電話，右邊官方 LINE QR code，自成一列不疊到內容
      '<div style="border-top:1px solid ' + LINE + ';padding-top:8px;display:flex;justify-content:space-between;align-items:flex-end;">' +
        '<div style="font-size:12px;color:' + SUB + ';line-height:1.7;">' +
          '<div style="font-size:13px;font-weight:700;color:' + INK + ';letter-spacing:.08em;">木子澄安診所</div>' +
          '<div>高雄市仁武區仁孝路 282 號<span style="margin-left:12px;">07-3739496</span></div></div>' +
        '<div style="display:flex;align-items:flex-end;gap:10px;">' +
          '<div style="font-size:12px;color:' + SUB + ';text-align:right;line-height:1.6;">官方 LINE<br>@muzichengan</div>' +
          '<img src="' + QR + '" alt="" style="width:64px;height:64px;display:block;"></div>' +
      '</div>';
    return el;
  }

  // 大數字放不下左邊方塊（例如 TDEE 四位數）就縮小，等字型載入後才量得準
  function fitBig(el){
    var big = el.querySelector('[data-big]'), box = el.querySelector('[data-box]');
    if (!big || !box) return;
    var room = box.clientWidth - 48, size = 100;
    while (big.offsetWidth > room && size > 48) { size -= 4; big.style.fontSize = size + 'px'; }
  }

  var h2cLoading = null;
  function loadH2C(){
    if (window.html2canvas) return Promise.resolve();
    return h2cLoading || (h2cLoading = new Promise(function(ok, fail){
      var s = document.createElement('script');
      s.src = H2C; s.onload = ok; s.onerror = function(){ h2cLoading = null; fail(new Error('html2canvas')); };
      document.head.appendChild(s);
    }));
  }
  // 字型掛在主頁面 head（shadow root 裡的 @font-face 不一定有作用）；4 秒載不到就用系統字，不擋產圖
  function loadFonts(text){
    if (!document.querySelector('link[data-calc-card-font]')) {
      var l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = FONTS; l.setAttribute('data-calc-card-font', '');
      document.head.appendChild(l);
    }
    var want = ['900 28px "Noto Serif TC"', '700 17px "Noto Sans TC"', '500 15px "Noto Sans TC"', '400 14px "Noto Sans TC"'];
    return !document.fonts ? Promise.resolve() : Promise.race([
      Promise.all(want.map(function(f){ return document.fonts.load(f, text); })),
      new Promise(function(ok){ setTimeout(ok, 4000); })
    ]).catch(function(){});
  }
  function imgsReady(el){
    return Promise.all([].map.call(el.querySelectorAll('img'), function(im){
      return im.complete ? 0 : new Promise(function(ok){ im.onload = im.onerror = ok; });
    }));
  }

  function render(tool, d){
    var el = build(tool, d);
    document.body.appendChild(el);
    if (window.keepWords) keepWords(el);
    return Promise.all([loadH2C(), loadFonts(el.textContent)]).then(function(){ return imgsReady(el); }).then(function(){
      fitBig(el);
      // 卡片放在畫面外免得閃一下；html2canvas 複製頁面後再把它移回左上角才畫得到
      return html2canvas(el, { scale: 2, width: 794, height: 561, x: 0, y: 0, scrollX: 0, scrollY: 0, backgroundColor: '#ffffff', useCORS: true, logging: false,
        onclone: function(doc){ var c = doc.querySelector('[data-calc-card]'); if (c) c.style.left = '0'; } });
    }).then(function(c){
      el.remove();
      return new Promise(function(ok){ c.toBlob(ok, 'image/png'); });
    }, function(err){ el.remove(); throw err; });
  }

  function fileName(tool, d){ return CARD_SPEC[tool].en.replace(/[^\w-]/g, '') + '-' + (d.date || '') + '.png'; }
  function download(blob, name){
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
  }

  /* 手機：分享成檔案（直接選 LINE）；電腦：放進剪貼簿，LINE 電腦版直接貼上；都不行就下載 PNG。
     剪貼簿要在點擊當下建立 ClipboardItem（Safari 規定），所以把產圖的 Promise 直接交給它。
     回傳 Promise，結果是 'share'、'clip'、'file'、'cancel' 其中一個。 */
  function copy(tool, d){
    var blobP = render(tool, d), name = fileName(tool, d);
    var touch = window.matchMedia && matchMedia('(pointer:coarse)').matches;
    if (touch && navigator.canShare) {
      return blobP.then(function(b){
        var f = new File([b], name, { type: 'image/png' });
        if (!navigator.canShare({ files: [f] })) { download(b, name); return 'file'; }
        return navigator.share({ files: [f] }).then(function(){ return 'share'; }, function(e){
          if (e && e.name === 'AbortError') return 'cancel';
          download(b, name); return 'file';
        });
      });
    }
    if (navigator.clipboard && navigator.clipboard.write && window.ClipboardItem) {
      return navigator.clipboard.write([new ClipboardItem({ 'image/png': blobP })]).then(function(){ return 'clip'; }, function(){
        return blobP.then(function(b){ download(b, name); return 'file'; });
      });
    }
    return blobP.then(function(b){ download(b, name); return 'file'; });
  }

  /* 列印：隱藏 iframe 裡放 A4 直式一頁，版面在上半頁（210 × 148.5 mm）。
     @page 邊界 0，瀏覽器不會加上網址與日期的頁首頁尾。同一份 build()，794 px 寬剛好等於 210 mm。 */
  function print(tool, d){
    var el = build(tool, d);
    el.style.position = 'static'; el.style.left = '';
    var old = document.getElementById('calc-card-print');
    if (old) old.remove();
    var f = document.createElement('iframe');
    f.id = 'calc-card-print';
    f.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:1200px;border:0;';
    document.body.appendChild(f);
    var doc = f.contentWindow.document;
    doc.open();
    doc.write('<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="UTF-8"><title>' + esc(CARD_SPEC[tool].title) + '</title>' +
      '<link rel="stylesheet" href="' + FONTS + '"><style>@page{size:A4 portrait;margin:0;}*{box-sizing:border-box;}' +
      'html,body{margin:0;padding:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact;}' +
      '.pg{width:210mm;height:296mm;overflow:hidden;}.pg>div{width:210mm!important;height:148.5mm!important;}</style></head>' +
      '<body><div class="pg"></div></body></html>');
    doc.close();
    var card = doc.importNode(el, true);
    doc.querySelector('.pg').appendChild(card);
    if (window.keepWords) keepWords(card);
    var wait = [imgsReady(doc.body)];
    if (doc.fonts) wait.push(Promise.race([doc.fonts.ready, new Promise(function(ok){ setTimeout(ok, 4000); })]));
    return Promise.all(wait).then(function(){
      fitBig(card);
      return new Promise(function(ok){
        setTimeout(function(){
          f.contentWindow.focus();
          f.contentWindow.print();
          setTimeout(function(){ if (f.parentNode) f.remove(); }, 60000);
          ok('print');
        }, 80);
      });
    });
  }

  window.calcCard = { SPEC: CARD_SPEC, build: build, render: render, copy: copy, print: print };
})();
