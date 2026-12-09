/* 臨床計算的結果圖（傳 LINE 給病人看）。版型與決定寫在阿福卡片「計算複製圖文」：
   1080 × 1350 直式；由上而下是工具名色帶、主結果與分級膠囊、分級刻度條、一句白話說明、計算用到的數值、日期、頁尾 logo 與 LINE QR code。
   圖上不放處置建議（YT 門診自己講）、不放病人姓名或任何身分資料。字級下限 28px，金色只當圖形不當小字。

   每個工具的分級標籤、顏色與白話句集中在下面的 CARD_SPEC，YT 要改說法只改這裡。
   app.js 算完結果後呼叫 calcCard.copy(tool, data)；data 欄位：
     value 主數值文字、unit 單位、grade CARD_SPEC 裡的分級 key、x 病人在刻度條上的位置（數值）、
     cuts 刻度切點（依序，可依年齡調整）、inputs [[項目, 數值文字], …]、date、dateLabel（評估日期／檢驗日期） */
(function(){
  var SRC = (document.currentScript && document.currentScript.src) || location.href;
  var QR = new URL('qr.png', SRC).href, LOGO = new URL('../img/logo-mark.png', SRC).href;
  var H2C = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
  var FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif';
  var TEAL = '#3E6A7C', NAVY = '#152831';
  // 柔和底色（刻度條）與深色字（膠囊、切點）；綠＝好、黃＝中間、紅＝要注意
  var TONE = {
    g: { soft: '#CFE6D8', ink: '#2E6B47' },
    a: { soft: '#F4DFBC', ink: '#8F4A00' },
    r: { soft: '#F2CFCA', ink: '#A93226' }
  };

  var CARD_SPEC = {
    fib4: {
      title: '肝纖維化指數', en: 'FIB-4', min: 0, max: 4, tones: ['g', 'a', 'r'],
      grades: {
        low:  { label: '低風險', tone: 'g', say: '目前肝臟纖維化的機會低。' },
        mid:  { label: '不確定', tone: 'a', say: '目前還無法確定肝臟有沒有纖維化。' },
        high: { label: '高風險', tone: 'r', say: '肝臟纖維化的機會較高。' }
      }
    }
  };

  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmtCut(v){ return String(v); }

  function scaleHtml(spec, d){
    var span = spec.max - spec.min, edges = [spec.min].concat(d.cuts, [spec.max]);
    var pos = function(v){ return Math.min(Math.max((v - spec.min) / span, 0), 1) * 100; };
    var segs = '', labels = '';
    var keys = Object.keys(spec.grades);
    for (var i = 0; i < edges.length - 1; i++) {
      var t = TONE[spec.tones[i]], here = keys[i] === d.grade;
      // 每一段寫上分級名，病人所在那段加粗
      segs += '<div style="position:absolute;top:0;bottom:0;left:' + pos(edges[i]) + '%;width:' + (pos(edges[i + 1]) - pos(edges[i])) + '%;background:' + t.soft + ';' +
        (i ? 'border-left:4px solid #fff;' : '') + 'display:flex;align-items:center;justify-content:center;font-size:30px;color:' + t.ink + ';font-weight:' + (here ? 800 : 500) + ';">' +
        esc(spec.grades[keys[i]].label) + '</div>';
    }
    d.cuts.forEach(function(c){
      labels += '<div style="position:absolute;top:0;left:' + pos(c) + '%;transform:translateX(-50%);font-size:32px;color:' + NAVY + ';">' + esc(fmtCut(c)) + '</div>';
    });
    var x = pos(d.x), ink = TONE[spec.grades[d.grade].tone].ink;
    return '<div style="position:relative;height:44px;margin:0 0 6px;">' +
        '<div style="position:absolute;bottom:0;left:' + x + '%;margin-left:-22px;width:0;height:0;border-left:22px solid transparent;border-right:22px solid transparent;border-top:32px solid ' + ink + ';"></div></div>' +
      '<div style="position:relative;height:84px;border-radius:42px;overflow:hidden;">' + segs + '</div>' +
      '<div style="position:relative;height:44px;margin-top:10px;">' + labels + '</div>';
  }

  function build(tool, d){
    var spec = CARD_SPEC[tool], g = spec.grades[d.grade], t = TONE[g.tone];
    var el = document.createElement('div');
    el.setAttribute('data-calc-card', '');
    el.style.cssText = 'position:fixed;left:-20000px;top:0;width:1080px;height:1350px;box-sizing:border-box;background:#fff;color:' + NAVY +
      ';font-family:' + FONT + ';display:flex;flex-direction:column;line-height:1.4;';
    var rows = (d.inputs || []).map(function(r){
      return '<div style="display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:2px solid #E3EAED;">' +
        '<span>' + esc(r[0]) + '</span><b style="font-weight:700;">' + esc(r[1]) + '</b></div>';
    }).join('');
    el.innerHTML =
      '<div style="background:' + TEAL + ';color:#fff;padding:44px 72px;display:flex;align-items:baseline;gap:24px;">' +
        '<span style="font-size:56px;font-weight:700;">' + esc(spec.title) + '</span>' +
        '<span style="font-size:40px;opacity:.9;">' + esc(spec.en) + '</span></div>' +
      '<div style="flex:1;padding:44px 72px 0;display:flex;flex-direction:column;">' +
        '<div style="display:flex;align-items:center;gap:36px;">' +
          '<span style="font-size:180px;font-weight:800;line-height:1;letter-spacing:-2px;">' + esc(d.value) + '</span>' +
          (d.unit ? '<span style="font-size:40px;">' + esc(d.unit) + '</span>' : '') +
          '<span style="font-size:48px;font-weight:700;padding:12px 36px;border-radius:999px;background:' + t.soft + ';color:' + t.ink + ';">' + esc(g.label) + '</span>' +
        '</div>' +
        '<div style="margin-top:56px;">' + scaleHtml(spec, d) + '</div>' +
        '<p style="margin:40px 0 0;padding:32px 40px;border-radius:24px;background:' + t.soft + ';border-left:12px solid ' + t.ink + ';font-size:40px;font-weight:600;">' + esc(g.say) + '</p>' +
        '<div style="margin-top:48px;font-size:32px;display:grid;grid-template-columns:1fr 1fr;column-gap:64px;">' + rows + '</div>' +
        '<div style="margin-top:auto;padding:28px 0;font-size:36px;font-weight:600;">' + esc(d.dateLabel) + '　' + esc(d.date) + '</div>' +
      '</div>' +
      '<div style="border-top:3px solid #E3EAED;padding:28px 72px;display:flex;align-items:center;justify-content:space-between;">' +
        '<div style="display:flex;align-items:center;gap:20px;">' +
          '<img src="' + LOGO + '" alt="" style="height:96px;width:auto;">' +
          '<span style="font-size:40px;font-weight:700;color:' + TEAL + ';">木子澄安診所</span></div>' +
        '<div style="display:flex;align-items:center;gap:20px;">' +
          '<span style="font-size:28px;text-align:right;">LINE<br>官方帳號</span>' +
          '<img src="' + QR + '" alt="" style="width:168px;height:168px;"></div>' +
      '</div>';
    return el;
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
  function imgsReady(el){
    return Promise.all([].map.call(el.querySelectorAll('img'), function(im){
      return im.complete ? 0 : new Promise(function(ok){ im.onload = im.onerror = ok; });
    }));
  }

  function render(tool, d){
    var el = build(tool, d);
    document.body.appendChild(el);
    if (window.keepWords) keepWords(el);
    return loadH2C().then(function(){ return imgsReady(el); }).then(function(){
      // 卡片放在畫面外免得閃一下；html2canvas 複製頁面後再把它移回左上角才畫得到
      return html2canvas(el, { scale: 1, width: 1080, height: 1350, x: 0, y: 0, scrollX: 0, scrollY: 0, backgroundColor: '#ffffff', useCORS: true, logging: false,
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
     回傳 Promise，結果是 'share'、'clip'、'file' 其中一個。 */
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

  window.calcCard = { SPEC: CARD_SPEC, build: build, render: render, copy: copy };
})();
