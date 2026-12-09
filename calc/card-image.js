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
  var TONE = {
    g: { soft: '#DCEBDF', ink: '#2F6B4A' },
    a: { soft: '#F5E3C4', ink: '#8F5410' },
    r: { soft: '#F3D6CE', ink: '#A13A26' }
  };

  var CARD_SPEC = {
    fib4: {
      title: '肝纖維化指數', en: 'FIB-4', kind: '檢驗結果說明', min: 0, max: 4, tones: ['g', 'a', 'r'],
      what: '用年齡、AST、ALT 與血小板推算肝臟纖維化的機會。',
      grades: {
        low:  { label: '低風險', tone: 'g', say: '目前肝臟纖維化的機會低。' },
        mid:  { label: '不確定', tone: 'a', say: '目前還無法確定肝臟有沒有纖維化。' },
        high: { label: '高風險', tone: 'r', say: '肝臟纖維化的機會較高。' }
      }
    }
  };

  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // 刻度條：分段底色寫分級名，病人那段用深色；上方指標寫「您在這裡」，下方標切點
  function scaleHtml(spec, d){
    var span = spec.max - spec.min, edges = [spec.min].concat(d.cuts, [spec.max]), keys = Object.keys(spec.grades);
    var pos = function(v){ return Math.min(Math.max((v - spec.min) / span, 0), 1) * 100; };
    var segs = '', cuts = '';
    for (var i = 0; i < edges.length - 1; i++) {
      var t = TONE[spec.tones[i]], here = keys[i] === d.grade;
      segs += '<div style="position:absolute;top:0;bottom:0;left:' + pos(edges[i]) + '%;width:' + (pos(edges[i + 1]) - pos(edges[i])) + '%;' +
        'background:' + (here ? t.ink : t.soft) + ';color:' + (here ? '#fff' : t.ink) + ';' + (i ? 'border-left:2px solid #fff;' : '') +
        'display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:' + (here ? 700 : 500) + ';letter-spacing:.08em;">' +
        esc(spec.grades[keys[i]].label) + '</div>';
    }
    d.cuts.forEach(function(c){
      cuts += '<div style="position:absolute;top:0;left:' + pos(c) + '%;transform:translateX(-50%);font-size:13px;color:' + SUB + ';">' + esc(c) + '</div>';
    });
    var x = pos(d.x), ink = TONE[spec.grades[d.grade].tone].ink;
    return '<div style="position:relative;height:30px;">' +
        '<div style="position:absolute;bottom:8px;left:' + x + '%;transform:translateX(-50%);font-size:14px;font-weight:700;color:' + ink + ';white-space:nowrap;">您在這裡</div>' +
        '<div style="position:absolute;bottom:0;left:' + x + '%;margin-left:-6px;width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid ' + ink + ';"></div></div>' +
      '<div style="position:relative;height:38px;border-radius:19px;overflow:hidden;margin-top:3px;">' + segs + '</div>' +
      '<div style="position:relative;height:18px;margin-top:5px;">' + cuts + '</div>';
  }

  function build(tool, d){
    var spec = CARD_SPEC[tool], g = spec.grades[d.grade], t = TONE[g.tone];
    var el = document.createElement('div');
    el.setAttribute('data-calc-card', '');
    el.style.cssText = 'position:fixed;left:-20000px;top:0;width:794px;height:561px;box-sizing:border-box;padding:38px 38px 49px;background:#fff;color:' + BODY +
      ';font-family:' + SANS + ';display:flex;flex-direction:column;line-height:1.5;';
    var stats = (d.inputs || []).map(function(r){
      return '<div style="flex:1;padding:8px 0 0;border-top:1.2px solid ' + INK + ';">' +
        '<div style="font-size:13px;color:' + SUB + ';letter-spacing:.06em;">' + esc(r[0]) + '</div>' +
        '<div style="font-size:19px;font-weight:700;color:' + INK + ';white-space:nowrap;">' + esc(r[1]) + '</div></div>';
    }).join('');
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
        '<div style="width:228px;flex:none;background:' + PAPER + ';padding:20px 24px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;">' +
          '<span style="font-size:13px;color:' + SUB + ';letter-spacing:.12em;">您的數值</span>' +
          '<span style="font-family:' + SERIF + ';font-weight:900;font-size:100px;line-height:1;color:' + INK + ';letter-spacing:-1px;margin-top:14px;">' + esc(d.value) + '</span>' +
          (d.unit ? '<span style="font-size:15px;color:' + SUB + ';">' + esc(d.unit) + '</span>' : '') +
          '<span style="margin-top:22px;font-size:19px;font-weight:700;letter-spacing:.1em;padding:3px 16px;border-radius:999px;background:' + t.ink + ';color:#fff;">' + esc(g.label) + '</span>' +
        '</div>' +
        '<div style="flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between;">' +
          '<div><p style="margin:0;font-family:' + SERIF + ';font-weight:900;font-size:25px;line-height:1.4;color:' + INK + ';">' + esc(g.say) + '</p>' +
          '<p style="margin:8px 0 0;font-size:15px;color:' + SUB + ';">' + esc(spec.what) + '</p></div>' +
          '<div>' + scaleHtml(spec, d) + '</div>' +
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

  var h2cLoading = null, fontsLoading = null;
  function loadH2C(){
    if (window.html2canvas) return Promise.resolve();
    return h2cLoading || (h2cLoading = new Promise(function(ok, fail){
      var s = document.createElement('script');
      s.src = H2C; s.onload = ok; s.onerror = function(){ h2cLoading = null; fail(new Error('html2canvas')); };
      document.head.appendChild(s);
    }));
  }
  // 字型掛在主頁面 head（shadow root 裡的 @font-face 不一定有作用）；4 秒載不到就用系統字，不擋產圖
  function loadFonts(){
    if (fontsLoading) return fontsLoading;
    if (!document.querySelector('link[data-calc-card-font]')) {
      var l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = FONTS; l.setAttribute('data-calc-card-font', '');
      document.head.appendChild(l);
    }
    var want = ['900 28px "Noto Serif TC"', '700 17px "Noto Sans TC"', '400 14px "Noto Sans TC"'];
    fontsLoading = !document.fonts ? Promise.resolve() : Promise.race([
      Promise.all(want.map(function(f){ return document.fonts.load(f, '肝纖維化指數您的數值0123456789'); })),
      new Promise(function(ok){ setTimeout(ok, 4000); })
    ]).catch(function(){});
    return fontsLoading;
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
    return Promise.all([loadH2C(), loadFonts()]).then(function(){ return imgsReady(el); }).then(function(){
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
