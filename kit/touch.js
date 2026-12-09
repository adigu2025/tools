/* 手機與平板（觸控螢幕）共用：
   1. isTouch()：手指操作的裝置。用 pointer:coarse 判斷，iPad 接滑鼠或觸控板時仍算觸控（主要操作還是手指）。
   2. saveImages()：存圖。觸控裝置叫出系統分享選單，選「儲存影像」就進相簿，也可以直接選 LINE；
      電腦或不支援分享的瀏覽器照舊下載檔案。
   3. 直放時提示橫放：工作台的版面以橫放設計，打開時若是直放，上方出現一條提示，轉成橫放就自動消失。
   列印按鈕在觸控裝置上隱藏（診所的手機與平板沒有接印表機），寫在各工具的 CSS：@media (pointer:coarse)。 */
(function(){
  function isTouch(){ return !!(window.matchMedia && matchMedia('(pointer:coarse)').matches); }
  window.isTouch = isTouch;

  function download(file){
    var a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
  }

  /* list：[{blob, name}]，或回傳這個陣列的 Promise（產圖要時間時，先叫用再等圖）。
     回傳 'share'（已叫出分享選單）、'cancel'（使用者關掉選單）、'file'（改成下載）。 */
  window.saveImages = function(list){
    return Promise.resolve(list).then(function(items){
      var files = items.map(function(it){ return new File([it.blob], it.name, {type: it.blob.type || 'image/png'}); });
      if(isTouch() && navigator.share && navigator.canShare && navigator.canShare({files: files})){
        return navigator.share({files: files}).then(function(){ return 'share'; }, function(e){
          if(e && e.name === 'AbortError') return 'cancel';
          files.forEach(download); return 'file';
        });
      }
      files.forEach(download); return 'file';
    });
  };

  /* 圖片網址 → {blob, name}；副檔名沿用原檔 */
  window.imageFromUrl = function(url, name){
    return fetch(url).then(function(r){ return r.blob(); }).then(function(b){
      var ext = (url.split('?')[0].split('.').pop() || 'jpg').toLowerCase();
      return {blob: b, name: /\.\w+$/.test(name) ? name : name + '.' + ext};
    });
  };

  /* 直放提示 */
  var KEY = 'hub-rotate-hint-off';
  function portrait(){ return matchMedia('(orientation: portrait)').matches; }
  function hint(){
    if(!isTouch()) return;
    try{ if(sessionStorage.getItem(KEY)) return; }catch(e){}
    var bar = document.createElement('div');
    bar.id = 'rotate-hint'; bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;display:none;align-items:center;gap:12px;' +
      'padding:10px 14px;padding-top:max(10px, env(safe-area-inset-top));background:#152831;color:#fff;font-size:15px;line-height:1.5;box-shadow:0 2px 10px rgba(0,0,0,.25);';
    bar.innerHTML = '<span style="flex:1">建議把螢幕橫放使用，畫面比較完整。</span>' +
      '<button type="button" style="flex:none;min-height:40px;padding:0 16px;border:1px solid rgba(255,255,255,.6);border-radius:8px;background:transparent;color:#fff;font-size:15px">知道了</button>';
    bar.querySelector('button').onclick = function(){
      bar.remove();
      try{ sessionStorage.setItem(KEY, '1'); }catch(e){}
    };
    document.body.appendChild(bar);
    function sync(){ bar.style.display = portrait() ? 'flex' : 'none'; }
    sync();
    var mq = matchMedia('(orientation: portrait)');
    if(mq.addEventListener) mq.addEventListener('change', sync); else if(mq.addListener) mq.addListener(sync);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hint); else hint();
})();
