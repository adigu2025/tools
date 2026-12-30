/* 工作台畫面穩定檢查：點頂端分頁、點臨床計算每個項目時，其他元素不可以移位，字級不可以跳動。
   用法（在 tools 資料夾）：node tests/stable.test.js
   為什麼：YT 要求「所有工具共用同一個字級，切換時字級不可跳動」，頁首分頁也不可以因為切換而變寬或位移。
   改頁首（Esc 封面、深色模式、目錄樣式）之前先用這一份鎖住現況，改完再跑一次。

   作法：在本機開一個小網頁伺服器（view.html 要用 fetch 讀，file:// 讀不到），
   用本機 Chrome 無頭模式開 1920x1080、1440x900、1366x768 三種畫面（1440 是 2026-11-24 頂端列截字的寬度）：
   1. 四個頂端分頁各點一次，量 QR code、診所名稱、四個分頁按鈕的位置與大小。
   2. 臨床計算：展開醫療人員工具後，逐一點每個分組與每個計算項目，等倍率重算（0.4 秒）後量
      分組按鈕、項目按鈕、頁首的位置，以及共用倍率（.card 的 zoom）。
      降血脂與 B 肝用藥另外縮小的是自己的面板（rxZoom），不影響共用倍率，所以不算跳動。
      同時量每個工具畫面上實際看到的字級（字級乘上倍率）：低於 12px 就算太小。
      2026-12-22 之前目錄太高，把倍率壓到 0.8，1366x768 的說明字實際只有 9.6px。
   3. Esc 叫出與收起封面時頁首不移位，封面上的常用項目捷徑要開到對應的工具或分類。
   4. 四個分頁各切換一次深色模式，頁首與工具畫面都不可以移位（深色只換顏色）。
   5. 用藥查詢：切換每個大類、點小類時，大類按鈕、搜尋框、清單、詳細區不可以上下跳（小類列固定佔位）。
   6. 外傷（嵌入別人的網頁）：打開分頁前不載入、開過不重新載入、連不上時顯示說明。測試時換成本機檔案，不靠外部網路。
   7. 平板寬度（865 至 1300）：頂端列不可以超出右邊（2026-12-27 加第 7 個分頁後，1180 寬超出 44px）。
   差超過 1px 或倍率不同就列出來。全部沒問題時最後一行是「全部通過」。
   自我測試：node tests/stable.test.js --self-test，故意讓切到臨床計算時分頁變寬、某個計算項目改變倍率，要抓得到才算過；
   也檢查瀏覽器結束後會不會空等它另外開的程式、有沒有連到食藥署、畫面大小對不對。 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { startChrome } = require('../kit/chrome-tmp.js');

const ROOT = path.resolve(__dirname, '..');
const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find(p => fs.existsSync(p));
if (!CHROME) { console.log('找不到 Chrome 或 Edge，無法執行'); process.exit(1); }

const PROBE = `
<script>
(function(){
function tick(ms){return new Promise(function(r){setTimeout(r,ms||0);});}
function vis(e){if(!e.isConnected)return false;var r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden';}
function snap(list){return list.map(function(e){var r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height];});}
function label(e){return (e.textContent||e.id||e.className).replace(/\\s+/g,' ').trim().slice(0,16);}
function moved(list,a,skip){
  var out=[];
  list.forEach(function(e,i){
    if(e===skip||!vis(e))return;
    var r=e.getBoundingClientRect(),b=a[i];
    var d=Math.max(Math.abs(r.left-b[0]),Math.abs(r.top-b[1]),Math.abs(r.width-b[2]),Math.abs(r.height-b[3]));
    if(d>1)out.push(label(e)+'('+Math.round(d)+'px)');
  });
  return out;
}
function head(){return [].slice.call(document.querySelectorAll('.qr-btn, .hub-brand, .hub-tab, .drlin-btn')).filter(vis);}
function calcNav(){return [].slice.call(CD.querySelectorAll('.group-btn, .tabs .tab')).filter(vis);}
function zoom(){var c=CD.querySelector('.card');return c?String(c.style.zoom||getComputedStyle(c).zoom):'?';}
async function ready(){
  for(var i=0;i<200;i++){
    if(calcReady&&!document.querySelector('#quote-host.loading, #calc-host.loading, #weight-host.loading, #drlin-host.loading'))return true;
    await tick(100);
  }
  return false;
}
async function run(){
  var res=[];window.__n=0;
  // 外傷：打開分頁前不可以載入對方網頁；確認網址後換成本機檔案，測試才不受外部網路影響
  var TR='https://drleetalktalk.github.io/tw-trauma-icd10-nhi/',tf=document.getElementById('trauma-frame');
  if(!tf)return ['沒有外傷分頁（#trauma-frame）'];
  if(tf.getAttribute('src'))res.push('外傷還沒打開就先載入了對方網頁');
  if(tf.dataset.src!==TR)res.push('外傷的網址不對（'+tf.dataset.src+'）');
  if(!/clipboard-write/.test(tf.getAttribute('allow')||''))res.push('外傷沒有 allow="clipboard-write"，複製病歷摘要會失敗');
  tf.dataset.src='img/line-qr.svg?trauma';
  if(!(await ready()))return ['工具沒有在 20 秒內載入完成'];
  // 0. 開啟起點（2026-11-19）：新分頁（sessionStorage 空）先看到封面；製作報告有未完成草稿就進該報告，沒有就進報告入口
  if(document.getElementById('hub-cover').hidden)res.push('新開分頁沒有先顯示封面');
  if(document.querySelector('.cv-head'))res.push('封面還有「目錄 Contents」標題');
  if(typeof startRep!=='function')res.push('沒有 startRep()，無法依草稿決定製作報告的起點');
  else{
    var KW='obesity_draft_v1',KC='checkup_draft_v1',bw=localStorage.getItem(KW),bc=localStorage.getItem(KC);
    localStorage.removeItem(KW);localStorage.removeItem(KC);
    if(startRep()!=='home')res.push('沒有草稿時製作報告沒有進報告入口（'+startRep()+'）');
    localStorage.setItem(KW,JSON.stringify({savedAt:'2026-11-18T08:00:00Z',state:{}}));
    if(startRep()!=='weight')res.push('有減重草稿時沒有進減重報告（'+startRep()+'）');
    localStorage.setItem(KC,JSON.stringify({savedAt:'2026-11-19T08:00:00Z',info:{name:'測'}}));
    if(startRep()!=='checkup')res.push('健檢草稿較新時沒有進健檢報告（'+startRep()+'）');
    localStorage.removeItem(KW);localStorage.removeItem(KC);
    if(bw!==null)localStorage.setItem(KW,bw);if(bc!==null)localStorage.setItem(KC,bc);
  }
  // 封面開著時不亮任何分頁（2026-11-24：目錄時「報價系統」已亮起，像已經在報價分頁）
  var tb=[].slice.call(document.querySelectorAll('.hub-tab')),sel=tb.filter(function(b){return b.getAttribute('aria-selected')==='true';})[0],uns=tb.filter(function(b){return b!==sel;})[0];
  if(sel&&uns&&getComputedStyle(sel).visibility!=='hidden'&&getComputedStyle(sel).backgroundColor!==getComputedStyle(uns).backgroundColor)res.push('封面開著時「'+label(sel)+'」分頁仍然亮著');
  // 換下一位病人時臨床計算的 BMI 標籤要收起來，BMI 重新算出不同數值才再出現
  var bres=CD.getElementById('bmi-result'),bval=CD.getElementById('bmi-val'),cc=document.getElementById('chip-calc');
  if(typeof hubPatientReset!=='function')res.push('沒有 hubPatientReset()，換病人時 BMI 標籤不會收起來');
  else if(bres&&bval){
    var bd=bres.style.display,bv=bval.textContent;
    bres.style.display='';bval.textContent='28.4';updateChips();
    if(cc.hidden)res.push('臨床計算有 BMI 時頂端沒有顯示標籤');
    hubPatientReset();
    if(!cc.hidden)res.push('按下一位病人後 BMI 標籤還掛在頂端');
    bval.textContent='22.1';updateChips();
    if(cc.hidden)res.push('BMI 重新算出新數值後標籤沒有再出現');
    bres.style.display=bd;bval.textContent=bv;updateChips();
  }
  // 1. 頂端分頁。兩個摘要標籤都放最長的內容，頂端列最擠時分頁也不可以被壓縮或截字（2026-11-24 在 1440 寬截到「製作報告 Alt+4」）
  var VIEWS=['quote','calc','edu','weight','icd','trauma','drlin','path'],cw=document.getElementById('chip-weight'),fill=window.updateChips;
  window.updateChips=function(){};
  [cc,cw].forEach(function(c){c.hidden=false;c.innerHTML='<span class="k">臨床計算</span>BMI <b>28.4</b>　輕度肥胖　王○○明　BMI <b>31.2</b><span class="save">未儲存</span>';});
  setView('quote');await tick(400);
  var h=head(),h0=snap(h);
  for(var i=0;i<VIEWS.length;i++){
    setView(VIEWS[i]);
    // 舊分頁要立刻看不到（2026-11-24：transition:all 的按鈕切走後還浮在新分頁上約半秒）
    var still=[].slice.call(document.querySelectorAll('.pane')).filter(function(p){return p.id!=='pane-'+VIEWS[i]&&getComputedStyle(p).opacity!=='0'&&!(main.dataset.split==='1'&&p.id==='pane-calc');});
    if(still.length)res.push('切到「'+VIEWS[i]+'」：舊分頁 '+still.map(function(p){return p.id;}).join('、')+' 沒有立刻隱藏');
    await tick(400);
    var m=moved(h,h0,null);
    if(m.length)res.push('切到「'+VIEWS[i]+'」：頁首移位 '+m.join('、'));
    tb.forEach(function(b){if(b.scrollWidth>b.clientWidth+1)res.push('切到「'+VIEWS[i]+'」：分頁「'+label(b)+'」文字被截');});
    var bar=document.querySelector('.hub-bar'),br=bar.getBoundingClientRect().right;
    [].slice.call(bar.querySelectorAll('.hub-actions > *')).filter(vis).forEach(function(b){if(b.getBoundingClientRect().right>br+1)res.push('切到「'+VIEWS[i]+'」：「'+label(b)+'」超出頂端列');});
  }
  // 製作報告點進一種報告時會出現「‹ 製作報告」，左邊的摘要標籤不可以被推開；換分頁時也一樣（2026-12-30）
  var ch=[cc,cw].filter(vis),c0;
  setView('quote');await tick(300);c0=snap(ch);
  for(var vj=0;vj<VIEWS.length;vj++){setView(VIEWS[vj]);await tick(300);var mj=moved(ch,c0,null);if(mj.length)res.push('切到「'+VIEWS[vj]+'」：摘要標籤移位 '+mj.join('、'));}
  setView('weight');setRep('weight');await tick(300);var mk=moved(ch,c0,null);if(mk.length)res.push('打開減重報告：摘要標籤移位 '+mk.join('、'));
  setRep('home');
  window.updateChips=fill;updateChips();
  // 衛教分頁（有「並排計算」，頂端列最擠）時 BMI 標籤的數字不可以被截成「BMI 2…」
  if(bres&&bval){
    setView('edu');await tick(400);
    var bd2=bres.style.display,bv2=bval.textContent;
    bres.style.display='';bval.textContent='28.4';updateChips();
    var cr=cc.getBoundingClientRect(),pr=cc.parentNode.getBoundingClientRect();
    if(cc.hidden||cc.scrollWidth>cc.clientWidth+1||cr.left<pr.left-1||cr.right>pr.right+1)res.push('衛教分頁的 BMI 標籤被截（'+cc.textContent+'）');
    bres.style.display=bd2;bval.textContent=bv2;updateChips();
  }
  // 2. 臨床計算每個項目
  // 實際看到的字級：computed font-size 是縮放前的值，要乘上 currentCSSZoom
  function small(){var w=document.createTreeWalker(CD.querySelector('.card'),NodeFilter.SHOW_TEXT),n,got={};while(n=w.nextNode()){if(!n.textContent.trim())continue;var e=n.parentElement;if(!vis(e)||e.closest('svg,option,sup,sub'))continue;var px=parseFloat(getComputedStyle(e).fontSize)*(e.currentCSSZoom||1);if(px<11.95){var key=px.toFixed(1);if(!got[key])got[key]=n.textContent.trim().slice(0,10);}}return Object.keys(got).sort().slice(0,3).map(function(k){return k+'px「'+got[k]+'」';});}
  setView('calc');await tick(400);
  var groups=[].slice.call(CD.querySelectorAll('.group-btn')).filter(vis);
  var z0=null;
  for(var g=0;g<groups.length;g++){
    groups[g].click();await tick(400);
    var tabs=[].slice.call(CD.querySelectorAll('.tabs .tab')).filter(vis);
    for(var k=0;k<tabs.length;k++){
      var el=tabs[k];
      var list=calcNav().concat(head()),before=snap(list);
      el.click();await tick(400);
      window.__n++;
      if(window.__BREAK&&window.__n===3)CD.querySelector('.card').style.zoom='0.5';
      var name=label(el),z=zoom();
      if(z0===null)z0=z;
      else if(z!==z0)res.push('點「'+name+'」：共用倍率 '+z0+' → '+z);
      var mv=moved(list,before,el);
      if(mv.length)res.push('點「'+name+'」：'+mv.length+' 個移位 '+mv.slice(0,4).join('、'));
      var sm=small();
      if(sm.length)res.push('「'+name+'」字太小（倍率 '+z+'）：'+sm.join('、'));
    }
  }
  if(z0===null)res.push('臨床計算沒有找到任何項目');
  // 4. 切換深色模式：每個分頁的頁首與工具畫面都不可以動（深色只換顏色）
  var ROOTS={drlin:function(){return RD;},path:function(){return PATH_ROOT;},quote:function(){return QD;},calc:function(){return CD;},edu:function(){return document.getElementById('pane-edu');},weight:function(){return document.getElementById('pane-weight');},icd:function(){return ID;},trauma:function(){return document.getElementById('pane-trauma');}};
  for(var vi=0;vi<VIEWS.length;vi++){
    setView(VIEWS[vi]);await tick(400);
    var rt=ROOTS[VIEWS[vi]]();
    var els=head().concat([].slice.call(rt.querySelectorAll('*')).filter(vis).slice(0,400)),b=snap(els);
    toggleTheme();await tick(100);
    var md=moved(els,b,null);
    toggleTheme();await tick(100);
    if(md.length)res.push('切換深色模式（'+VIEWS[vi]+'）：'+md.length+' 個移位 '+md.slice(0,4).join('、'));
  }
  // 3. Esc 封面：叫出與收起時頁首不移位；常用項目捷徑要真的開到對應的地方
  setView('quote');await tick(400);
  function esc(){document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));}
  var cv=document.getElementById('hub-cover'),hb=head(),hb0=snap(hb);
  esc();await tick(100);
  if(cv.hidden)res.push('按 Esc 沒有叫出封面');
  // 主畫面只有一份目錄：封面開著時頂端分頁看不到（位置保留），目錄列不放小字，切換一律 Alt＋數字（2026-12-31 YT）
  if([].slice.call(document.querySelectorAll('.hub-tab')).some(function(t){return t.checkVisibility({visibilityProperty:true});}))res.push('封面開著時頂端分頁還看得到，和目錄重複');
  if(cv.querySelector('.cv-secs, .cv-sec'))res.push('封面目錄列還有小字');
  [].slice.call(cv.querySelectorAll('.cv-row')).forEach(function(w,i){if(w.textContent.indexOf('Alt＋'+(i+1))<0)res.push('目錄第 '+(i+1)+' 列沒有標 Alt＋'+(i+1));});
  ['2','a','p'].forEach(function(k){document.body.dispatchEvent(new KeyboardEvent('keydown',{key:k,code:k==='2'?'Digit2':'Key'+k.toUpperCase(),bubbles:true,cancelable:true}));if(cv.hidden){res.push('封面單按 '+k+' 不該有作用');esc();}});
  var mc=moved(hb,hb0,null);if(mc.length)res.push('叫出封面：頁首移位 '+mc.join('、'));
  // 目錄是最上層：再按 Esc 停在目錄，不可以跳回原分頁（2026-12-30 YT 指定）
  esc();await tick(100);
  if(cv.hidden)res.push('目錄上再按 Esc 跳回了分頁');
  setView('quote');await tick(100);
  // 從每個分頁叫出封面，封面上不可以透出工具的元素（2026-11-19：臨床計算左側目錄 z-index 與封面相同，蓋在封面上）
  for(var ci=0;ci<VIEWS.length;ci++){
    setView(VIEWS[ci]);await tick(400);esc();await tick(100);
    var r0=cv.getBoundingClientRect(),leak=[];
    for(var px=r0.left+10;px<r0.right;px+=50)for(var py=r0.top+10;py<r0.bottom;py+=50){var at=document.elementFromPoint(px,py);if(at&&at!==cv&&!cv.contains(at))leak.push(Math.round(px)+','+Math.round(py));}
    if(leak.length)res.push('從「'+VIEWS[ci]+'」叫出封面：'+leak.length+' 點透出工具畫面，例如 '+leak.slice(0,3).join('、'));
    setView(VIEWS[ci]);await tick(100);
  }
  // 快速前往：臨床計算按 /，打 fib 按 Enter 要開到 FIB-4；打同意書要開到衛教分類；製作報告單按 2 不作用，用上下鍵與 Enter 選
  setView('calc');await tick(400);
  document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'/',bubbles:true,cancelable:true}));
  var jq=document.getElementById('jump-q');
  if(document.getElementById('jump-modal').hidden)res.push('臨床計算按 / 沒有叫出快速前往');
  else{jq.value='fib';jq.dispatchEvent(new Event('input'));jq.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));await tick(400);
    var jp=CD.querySelector('.tool-panel.active');if(!jp||jp.id!=='panel-fib4')res.push('快速前往「fib」沒有開到 FIB-4（'+(jp&&jp.id)+'）');}
  setView('weight');setRep('home');await tick(200);
  document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'2',bubbles:true,cancelable:true}));await tick(200);
  if(main.dataset.rep!=='home')res.push('製作報告單按 2 不該有作用');
  setRep('home');
  document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
  document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
  if(!document.activeElement||document.activeElement.dataset.rep!=='checkup')res.push('製作報告按下鍵沒有選到健檢報告');
  document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'/',bubbles:true,cancelable:true}));
  jq.value='同意書';jq.dispatchEvent(new Event('input'));jq.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));await tick(200);
  if(main.dataset.view!=='edu'||eduGroup!=='consent')res.push('快速前往「同意書」沒有開到同意書分類');
  setRep('home');
  setView('quote');await tick(400);
  function sec(act){esc();var a=act.split(':');COVER_ACT[a[0]](a[1]);}
  sec('c:lipidrx');await tick(400);
  var ap=CD.querySelector('.tool-panel.active');
  if(main.dataset.view!=='calc'||!ap||ap.id!=='panel-lipidrx')res.push('捷徑「降血脂給付」沒有開到該工具（'+main.dataset.view+'、'+(ap&&ap.id)+'）');
  sec('r:checkup');await tick(200);
  if(main.dataset.view!=='weight'||main.dataset.rep!=='checkup')res.push('捷徑「健檢報告」沒有開到健檢報告');
  setRep('home');
  sec('e:consent');await tick(200);
  if(main.dataset.view!=='edu'||eduGroup!=='consent')res.push('捷徑「同意書」沒有開到同意書分類');
  sec('q:lab');await tick(400);
  var lab=QD.querySelector('#itemsGrid');
  if(main.dataset.view!=='quote'||!lab||!vis(lab))res.push('捷徑「檢驗」沒有開到報價的檢驗分類');
  // 外傷：Alt+7 要打開，封面上也一樣；開過就留著，不可以重新載入（傷口會不見）；連不上時要有說明，不可以留白
  function key(k,alt){document.body.dispatchEvent(new KeyboardEvent('keydown',{key:k,altKey:!!alt,bubbles:true,cancelable:true}));}
  key('7',true);if(main.dataset.view!=='trauma')res.push('按 Alt+7 沒有打開外傷');
  if(tf.getAttribute('src')!=='img/line-qr.svg?trauma')res.push('打開外傷後沒有載入網頁');
  setView('quote');esc();key('7',true);if(main.dataset.view!=='trauma')res.push('封面按 Alt+7 沒有打開外傷');
  var tm=document.getElementById('trauma-off'),th=document.getElementById('pane-trauma').getBoundingClientRect(),tz=tf.getBoundingClientRect();
  if(vis(tm))res.push('外傷連得上時不該出現連線說明');
  if(Math.abs(th.width-tz.width)>1||Math.abs(th.height-tz.height)>1)res.push('外傷網頁沒有填滿分頁');
  await tick(200);var tl=0;tf.addEventListener('load',function(){tl++;});setView('quote');setView('trauma');await tick(200);if(tl)res.push('切回外傷時網頁重新載入，傷口會不見');
  var fe=window.fetch;tf.removeAttribute('src');window.fetch=function(){return Promise.reject(new Error('offline'));};
  setView('quote');setView('trauma');await tick(200);
  if(!vis(tm)||vis(tf))res.push('外傷連不上時沒有顯示說明');
  window.fetch=function(){return Promise.resolve({});};document.getElementById('trauma-retry').click();await tick(200);window.fetch=fe;
  if(vis(tm)||!vis(tf))res.push('外傷按重新連線後沒有回到網頁');
  // 5. 用藥查詢：切換大類、小類時，大類按鈕、清單與詳細區不可以上下跳（2026-12-06 YT：小類列跳出來整個畫面往下推）
  setView('meds');
  for(var mi=0;mi<100&&!(window.MD&&window.MEDS_GO);mi++)await tick(100);
  if(!window.MEDS_GO)res.push('用藥查詢沒有載入');
  else{
    MEDS_GO('all');await tick(200);
    var mels=function(){return [].slice.call(MD.querySelectorAll('.m-kind, #m-list, #m-detail, #m-q')).filter(vis);};
    var ml=mels(),m0=snap(ml);
    var KS=['消化系統','心血管','代謝與內分泌','其他口服','外用','inj','goods','all'];
    for(var ki=0;ki<KS.length;ki++){
      MEDS_GO(KS[ki]);await tick(200);
      var mm=moved(ml,m0,null);
      if(mm.length)res.push('用藥查詢切到「'+KS[ki]+'」：'+mm.length+' 個移位 '+mm.slice(0,3).join('、'));
    }
    MEDS_GO('心血管');await tick(200);
    var sb=MD.querySelectorAll('.m-subk')[1];
    if(sb){sb.click();await tick(200);var ms=moved(ml,m0,null);if(ms.length)res.push('用藥查詢點小類：'+ms.length+' 個移位 '+ms.slice(0,3).join('、'));}
    MEDS_GO('all');
  }
  // 6. ICD-10：選按鈕、搜尋、清除時，搜尋、圖與回上一層不可以跳；換分類時分類按鈕與清單不可以跳
  setView('icd');
  for(var ii=0;ii<100&&!window.ICD_GO;ii++)await tick(100);
  if(!window.ICD_GO)res.push('ICD-10 沒有載入');
  else{
    await tick(200);
    var ie=[].slice.call(ID.querySelectorAll('#i-q, #i-map, .i-fig, .i-crumb, #i-back')).filter(vis),i0=snap(ie);
    // 圖完整放在左欄裡，器官不比院長定案的大小（1290 × 930 畫布放滿時的 76%）再大；名稱要看得清楚，點名稱等於點那一塊
    var imr=ID.getElementById('i-map').getBoundingClientRect(),ifr=ID.querySelector('.i-fig').getBoundingClientRect(),ifit=ifr.width/ICD_FIG.w*1290/Math.min(imr.width,imr.height*1290/930);   // 1290 × 930 是縮小前的畫布
    if(ifr.left<imr.left-1||ifr.right>imr.right+1||ifr.top<imr.top-1||ifr.bottom>imr.bottom+1)res.push('ICD-10 圖超出左欄');
    if(ifit>.8)res.push('ICD-10 器官圖是可用範圍的 '+Math.round(ifit*100)+'%，不可超過 80%');
    [].slice.call(ID.querySelectorAll('.i-lab')).forEach(function(t){
      var n=t.dataset.fig,r=t.getBoundingClientRect(),h=ID.elementFromPoint(r.left+r.width/2,r.top+r.height/2),px=parseFloat(getComputedStyle(t).fontSize)*ifr.width/ICD_FIG.w;
      if(px<12)res.push('ICD-10 器官名稱「'+n+'」只有 '+px.toFixed(1)+'px');
      if(!h||h.dataset.fig!==n){res.push('ICD-10 點名稱「'+n+'」點到的是「'+(h&&h.dataset.fig||'空白')+'」');return;}
      ['click','click'].forEach(function(e,i){h.dispatchEvent(new MouseEvent(e,{bubbles:true}));var on=ID.querySelector('.i-shape[data-fig='+n+']').getAttribute('aria-pressed')==='true';if(on!==(i===0))res.push('ICD-10 點名稱「'+n+'」第 '+(i+1)+' 下沒有反應');});
    });
    // 九張圖（含名稱）彼此要有間隔，不可擠在一起；輸尿管的名稱放在兩條中間，不可壓到線
    var ig={'胃':['食道','胃','十二指腸'],'大腸':['小腸','大腸','闌尾','直腸與肛門'],'泌尿':['腎臟','輸尿管','膀胱','攝護腺'],'肝臟':['肝臟'],'膽胰':['膽囊','膽管','胰臟'],'心肺':['心臟','肺臟'],'甲狀腺':['甲狀腺'],'人體正面':['頭頸','胸','腹','泌尿生殖','上肢','下肢'],'人體背面':['頭頸','背脊','上肢','下肢']},ib={};
    Object.keys(ig).forEach(function(k){var b=ib[k]=[1e9,1e9,0,0];ig[k].forEach(function(n){[].slice.call(ID.querySelectorAll('.i-shape[data-fig='+n+'], .i-lab[data-fig='+n+']')).forEach(function(e){
      // 十二指腸、肝門的膽管、膽囊同時畫在兩張圖上，逐塊算
      var d=e.getAttribute('d'),q=d?d.split('Z').filter(Boolean).map(function(c){var v=c.match(/-?[0-9.]+ -?[0-9.]+/g).map(function(t){return t.split(' ').map(Number);}),x=v.map(function(a){return a[0];}),y=v.map(function(a){return a[1];});return [Math.min.apply(0,x),Math.min.apply(0,y),Math.max.apply(0,x),Math.max.apply(0,y)];}):[(function(r){return [r.x,r.y,r.x+r.width,r.y+r.height];})(e.getBBox())];
      q.forEach(function(r){if(n==='十二指腸'&&r[0]>500||/^(膽囊|膽管)$/.test(n)&&r[2]<300||k==='人體正面'&&r[0]>500||k==='人體背面'&&r[0]<500)return;b[0]=Math.min(b[0],r[0]);b[1]=Math.min(b[1],r[1]);b[2]=Math.max(b[2],r[2]);b[3]=Math.max(b[3],r[3]);});});});});
    Object.keys(ib).forEach(function(a,i,all){all.slice(i+1).forEach(function(c){var g=Math.max(ib[c][0]-ib[a][2],ib[a][0]-ib[c][2],ib[c][1]-ib[a][3],ib[a][1]-ib[c][3])/ICD_FIG.w*100;if(g<6)res.push('ICD-10「'+a+'」與「'+c+'」兩張圖只隔 '+g.toFixed(1)+'%，至少要 6%');});});
    // 搜尋列：在右欄最上面、和右欄同寬，與結果清單同一欄；「清除條件」疊在搜尋列右端，出現時搜尋列不變窄
    var isr=ID.querySelector('.i-search'),inv=ID.getElementById('i-nav'),icr=ID.getElementById('i-crumb');
    if(innerWidth>900){
      var isb=isr.getBoundingClientRect(),inb=inv.getBoundingClientRect();
      if(!inv.contains(isr)||isb.bottom>icr.getBoundingClientRect().top)res.push('ICD-10 搜尋列沒有放在右欄最上面');
      if(Math.abs(isb.left-inb.left-18)>1||Math.abs(inb.right-isb.right-18)>1)res.push('ICD-10 搜尋列沒有和右欄同寬');
      ICD_GO('organ=胃');await tick(100);var isc=ID.getElementById('i-clear').getBoundingClientRect(),isq=ID.getElementById('i-q'),isp=isq.getBoundingClientRect();isb=isr.getBoundingClientRect();
      if(isc.left<isb.left||isc.right>isb.right||isc.top<isb.top||isc.bottom>isb.bottom)res.push('ICD-10「清除條件」沒有放在搜尋列裡');
      if(isp.right>isc.left)res.push('ICD-10「清除條件」蓋到輸入的文字');
      ICD_GO('x=');await tick(100);
    }
    // 首頁分類：院長指定的 5 個放第二列
    var itop=function(v){return Math.round(ID.querySelector('#i-mech .i-chip[data-v='+v+']').getBoundingClientRect().top);},i2=['外傷','退化硬化','先天','症狀與檢查異常','健檢與病史'].map(itop);
    if(innerWidth>=1280&&(i2.some(function(y){return y!==i2[0];})||itop('發炎')!==itop('代謝內分泌')||itop('代謝內分泌')>=i2[0]))res.push('ICD-10 首頁分類沒有排成指定的兩列');
    // 電腦的部位一律從圖點選，右欄不放部位按鈕；換任何部位分類都不可上下跑，上下不留多餘空位
    var ipl=ID.getElementById('i-places'),imc=ID.getElementById('i-mech'),ipt={};
    if(innerWidth>900&&vis(ipl))res.push('ICD-10 右欄還有部位按鈕');
    var ino=ICD_ORGANS.concat(ICD_PARTS).map(function(x){return x[0];}).filter(function(n){return !ID.querySelector('.i-shape[data-fig='+n+']');});if(ino.length)res.push('ICD-10 圖上點不到：'+ino.join('、'));
    var ipk=['x='].concat(ICD_ORGANS.map(function(x){return 'organ='+x[0];}),ICD_PARTS.map(function(x){return 'part='+x[0];}));
    for(var iu=0;iu<ipk.length;iu++){ICD_GO(ipk[iu]);await tick(30);var iut=Math.round(imc.getBoundingClientRect().top);(ipt[iut]=ipt[iut]||[]).push(ipk[iu]);
      var icb=[].slice.call(imc.querySelectorAll('.i-chip')).map(function(b){return b.getBoundingClientRect();}),igt=Math.min.apply(0,icb.map(function(b){return b.top;}))-icr.parentNode.getBoundingClientRect().bottom,igb=imc.parentNode.getBoundingClientRect().bottom-Math.max.apply(0,icb.map(function(b){return b.bottom;}));
      if(igt>12||igb>12)res.push('ICD-10 '+ipk[iu]+' 分類上下留了多餘空位：上 '+Math.round(igt)+'、下 '+Math.round(igb));}
    if(Object.keys(ipt).length>1)res.push('ICD-10 分類那一列會上下跑：'+JSON.stringify(ipt).slice(0,160));
    ICD_GO('x=');await tick(100);
    var IS=['organ=胃','organ=大腸','part=腹','mech=外傷','side=右側','visit=初期照護','x='];
    for(var ik=0;ik<IS.length;ik++){ICD_GO(IS[ik]);await tick(300);var im=moved(ie,i0,null);if(im.length)res.push('ICD-10 切到「'+IS[ik]+'」：'+im.length+' 個移位 '+im.slice(0,3).join('、'));}
    var IP=['organ=胃','organ=大腸','organ=肝臟','organ=腎臟','part=上肢'];
    for(var io=0;io<IP.length;io++){
      ICD_GO(IP[io]);await tick(300);var im0=[].slice.call(ID.querySelectorAll('#i-mech .i-chip, #i-list')),is0=snap(im0),imb=im0.filter(function(b){return b.dataset.v;});
      if(imb.length<5)res.push('ICD-10「'+IP[io]+'」的專屬分類只有 '+imb.length+' 個');
      for(var ix=0;ix<imb.length;ix+=Math.max(1,Math.floor((imb.length-1)/2))){imb[ix].click();await tick(30);var iy=moved(im0,is0,null);if(iy.length){res.push('ICD-10「'+IP[io]+'」選「'+imb[ix].dataset.v+'」：'+iy.length+' 個移位 '+iy.slice(0,2).join('、'));}}
    }
    // 用方向鍵移到清單後，完整碼載入完會重畫清單，游標要留在同一筆；點一下複製的是不加小數點的代碼
    ICD_GO('part=腹');await tick(300);var iq=ID.getElementById('i-q');iq.focus();iq.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
    var if0=ID.activeElement&&ID.activeElement.dataset.copy;iq.dispatchEvent(new Event('input',{bubbles:true}));await tick(400);
    if(!if0||!ID.activeElement||ID.activeElement.dataset.copy!==if0)res.push('ICD-10 清單重畫後游標不見（原本在 '+if0+'）');
    var icp='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:function(v){icp=v;return Promise.resolve();}}});
    ID.querySelector('.i-shape[data-fig=食道]').dispatchEvent(new MouseEvent('click',{bubbles:true}));await tick(100);ID.querySelector('[data-copy=K2100]').click();await tick(50);var inn=ID.querySelector('.i-notice');delete navigator.clipboard;
    // 選器官：小標題照院長指定的順序，診所攻略、相同開頭、其他各一組
    ICD_GO('organ=大腸');await tick(400);var ih=[].slice.call(ID.querySelectorAll('#i-list section')).map(function(s){return [].slice.call(s.querySelectorAll('h3')).map(function(h){return h.textContent.replace(/ .*/,'');}).join();});
    if(ih[0]!=='瘜肉,發炎與感染,其他常見疾病,功能性問題,良性腫瘤,惡性腫瘤,病史與篩檢'||ih.length!==3||ih[1].indexOf('疾病,功能性問題,良性腫瘤與瘜肉,惡性腫瘤')!==0||ih[2].indexOf('其他疾病,良性腫瘤與瘜肉,惡性腫瘤')!==0)res.push('ICD-10「大腸」小標題順序不對：'+ih.join(' ｜ '));
    // 回上一層：按鈕與 Esc 一次退一層，退到首頁後 Esc 才叫出目錄；焦點不在ICD-10 裡也要有效
    var iback=function(){return ID.querySelector('.i-back:not(.off)');},istate=function(){return ['#i-places','#i-mech','#i-more'].reduce(function(r,q){return r.concat([].slice.call(ID.querySelectorAll(q+' .i-chip[aria-pressed=true]')).map(function(b){return b.dataset.v;}));},[]).concat(iq.value||[]).join('+');};
    var iwant=function(n,s){if(istate()!==s||!!iback()!==(s!==''))res.push('ICD-10 回上一層，'+n+'：應該是「'+s+'」，實際「'+istate()+'」，按鈕'+(iback()?'有':'沒有')+'出現');if(!cv.hidden){res.push('ICD-10 回上一層，'+n+'：跑出目錄');setView('icd');}};
    var ichip=function(v){ID.querySelector('.i-chip[data-v='+v+']').click();},itype=function(v){iq.value=v;iq.dispatchEvent(new Event('input',{bubbles:true}));},il=ID.getElementById('i-list');
    var igone=function(){if(ID.activeElement)ID.activeElement.blur();};
    ICD_GO('x=');await tick(100);il.scrollTop=60;var it0=il.scrollTop;
    ID.querySelector('.i-all[data-q=高血壓]').click();await tick(100);iwant('點高血壓的全部','高血壓');
    var inav=ID.getElementById('i-nav');if(Math.abs(inav.getBoundingClientRect().bottom-il.getBoundingClientRect().top)>1)res.push('ICD-10 分類列沒有貼齊清單頂端');
    igone();esc();await tick(100);iwant('高血壓按 Esc','');
    if(il.scrollTop!==it0)res.push('ICD-10 回首頁沒有回到原本捲動的位置（'+it0+' → '+il.scrollTop+'）');
    ID.querySelector('.i-all[data-q=高血壓]').click();await tick(100);if(iback())iback().click();await tick(100);iwant('高血壓按回上一層','');
    ichip('胃');ichip('發炎');itype('幽');itype('幽門');await tick(200);iwant('三層','胃+發炎+幽門');
    igone();esc();await tick(100);iwant('退第 1 層','胃+發炎');
    if(iback())iback().click();await tick(100);iwant('退第 2 層','胃');
    igone();esc();await tick(100);iwant('退第 3 層','');
    ichip('胃');ichip('胃');await tick(100);iwant('再點一次取消','');
    ichip('胃');ichip('發炎');ID.getElementById('i-clear').click();await tick(100);iwant('清除條件直接回首頁','');
    ICD_GO('organ=胃');await tick(100);igone();esc();await tick(100);iwant('從目錄捷徑進來按 Esc','');
    // Esc 照階層退，不照點過的順序：換過器官，不可以退回前一個器官
    ichip('膀胱');ID.querySelectorAll('#i-mech .i-chip')[0].click();ichip('大腸');ID.querySelectorAll('#i-mech .i-chip')[1].click();await tick(100);
    igone();esc();await tick(100);iwant('換器官後退第 1 層','大腸');igone();esc();await tick(100);iwant('換器官後退第 2 層','');
    // 滑過器官名稱：底線不用 text-decoration（會被字的描邊啃成碎片），另外畫一條，離描邊有距離；移開後全部消失
    [].slice.call(ID.querySelectorAll('.i-hit')).forEach(function(h){
      var n=h.dataset.fig,t=ID.querySelector('.i-lab[data-fig='+n+']'),shown=function(){return [].slice.call(ID.querySelectorAll('.i-under')).filter(function(u){return getComputedStyle(u).display!=='none';});};
      h.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));
      var u=shown(),c=getComputedStyle(t);
      if(c.textDecorationLine!=='none')res.push('ICD-10 名稱「'+n+'」的底線會被描邊蓋掉');
      if(u.length!==1||u[0].dataset.fig!==n)res.push('ICD-10 滑過「'+n+'」底線有 '+u.length+' 條');
      else{var ub=u[0].getBBox(),tb=t.getBBox();if(Math.abs(ub.x-tb.x)>1||Math.abs(ub.width-tb.width)>1||ub.y<+t.getAttribute('y')+parseFloat(c.fontSize)*.12+parseFloat(c.strokeWidth)/2)res.push('ICD-10「'+n+'」底線位置不對');}
      ID.getElementById('i-map').dispatchEvent(new PointerEvent('pointerleave'));
      if(shown().length||ID.querySelector('.over'))res.push('ICD-10 移開「'+n+'」後還有標亮');
    });
    igone();esc();await tick(100);if(cv.hidden)res.push('ICD-10 首頁按 Esc 沒有叫出目錄');else setView('icd');
    if(icp!=='K2100'||!inn||inn.textContent!=='已複製 K2100')res.push('ICD-10 點一下沒有複製 K2100（'+icp+'）');
  }
  // 7. 平板寬度：把工作台放進各種寬度的內框，每個分頁的頂端列都不可以超出右邊
  var nf=document.createElement('iframe');nf.style.cssText='position:fixed;left:0;top:0;height:820px;border:0;visibility:hidden';
  nf.style.width='1180px';nf.src='index.html?narrow';document.body.appendChild(nf);
  await new Promise(function(ok){nf.onload=ok;});
  var NW=[1841,1700,1600,1501,1440,1300,1241,1180,1101,1024,900,865],nw=nf.contentWindow,nb=nw.document.querySelector('.hub-bar'),nn=0;
  // 斷網：完整碼載入失敗要看得到說明，不可以一直重試；使用者再操作一次才重試
  var ff=nw.fetch,fc=0;nw.fetch=function(u){if(String(u.url||u).indexOf('full.bin')>=0){fc++;return fc>20?new Promise(function(){}):Promise.reject(new Error('測試斷網'));}return ff.apply(nw,arguments);};
  nw.setView('icd');for(var fi=0;fi<100&&!nw.ICD_GO;fi++)await tick(100);
  nw.ICD_GO('organ=胃');await tick(500);var fs=nw.document.getElementById('icd-host').shadowRoot.getElementById('i-status').textContent;
  if(fc!==1||fs.indexOf('載入失敗')<0)res.push('ICD-10 斷網：重試了 '+fc+' 次，說明是「'+fs+'」');
  fc=0;nw.document.getElementById('icd-host').shadowRoot.querySelector('#i-mech .i-chip').click();await tick(300);if(fc!==1)res.push('ICD-10 斷網後再操作：重試了 '+fc+' 次，應該是 1 次');
  nw.fetch=ff;
  for(var ni=0;ni<NW.length;ni++){
    nf.style.width=NW[ni]+'px';
    for(var nv=0;nv<VIEWS.length;nv++){
      nw.setView(VIEWS[nv]);await tick(50);nn++;
      if(nw.innerWidth!==NW[ni])res.push('內框寬度不對：'+nw.innerWidth);
      if(nb.scrollWidth>NW[ni]+1)res.push('寬 '+NW[ni]+' 切到「'+VIEWS[nv]+'」：頂端列超出右邊 '+(nb.scrollWidth-NW[ni])+'px');
    }
  }
  nf.remove();
  return res;
}
if(window===window.top)window.addEventListener('load',function(){setTimeout(async function(){
  var r;try{r=await run();}catch(e){r=['頁面錯誤：'+e.message];}
  var pre=document.createElement('pre');pre.id='__probe__';pre.textContent=JSON.stringify({r:r,n:window.__n});document.body.appendChild(pre);
},300);});
})();
</script>`;

const SELF_TEST = process.argv.includes('--self-test');
// 自我測試用的破壞：切到臨床計算時頂端分頁變寬（第 3 個計算項目的倍率在 PROBE 裡改）
const BREAK = '<style>body[data-view="calc"] .hub-tab{padding-right:40px}</style><script>window.__BREAK=1</script>';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

// 量測試環境用的小網頁：回報實際畫面高度，以及連不連得到食藥署（被拒絕也算連到，no-cors 只有連不上才會失敗）
const ENV_PAGE = `<!doctype html><html><body><script>
fetch('https://mcp.fda.gov.tw/',{mode:'no-cors'}).then(function(){return true;},function(){return false;}).then(function(f){document.body.textContent='[env '+innerWidth+' '+innerHeight+' '+f+']';});</script></body></html>`;

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/' || p === '/index.html') {
      // 不註冊離線快取（sw.js），每次都讀本機最新檔案
      const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
        .replace("'serviceWorker' in navigator", 'false')
        .replace('</body>', (SELF_TEST ? BREAK : '') + PROBE + '</body>');
      res.writeHead(200, { 'Content-Type': TYPES['.html'] }); res.end(html); return;
    }
    if (p === '/__env') { res.writeHead(200, { 'Content-Type': TYPES['.html'] }); res.end(ENV_PAGE); return; }
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok(server)));
}

// 收下 ch（已經啟動的程式）印在標準輸出的網頁；超過 limit 毫秒就停掉。
// 程式結束、網頁也收到結尾就收工，不等 close：Mac 的 Chrome 會另外啟動 Google 更新程式，
// 它握著同一條輸出約 5 分鐘，close 要等它放開才會來（2026-12-23 量到 24 秒跑完卻等了 6 分鐘）。
function runDump(ch, limit) {
  return new Promise((ok, bad) => {
    let out = '', exited = false;
    const timer = setTimeout(() => ch.kill(), limit);
    const done = () => { clearTimeout(timer); ch.stdout.destroy(); ch.stderr.destroy(); ok(out); };
    const check = () => { if (exited && /<\/html>\s*$/.test(out)) done(); };
    ch.stdout.on('data', d => { out += d; check(); });
    ch.on('error', bad);
    ch.on('exit', () => { exited = true; check(); setTimeout(done, 3000); });   // 沒有收到結尾（當掉或逾時）最多再等 3 秒
    ch.on('close', done);
  });
}

// 無頭 Chrome 會把視窗外框也算進 --window-size，畫面比指定的小（Mac 少 87px 高；Windows 的 Chrome 159
// 少 16px 寬、151px 高），1366x768 的字級因此被縮到 11px 左右。開跑前量一次差多少，之後補回去，標準不變
let pad = { w: 0, h: 0 };

// 用全新的無頭瀏覽器開 url，收下跑完之後的網頁。
// 不連食藥署：它拒絕無頭瀏覽器，一次要很多張外觀照時還會卡住，整支測試超過 3 分鐘跑不完（2026-12-27）
async function dump(url, w, h, limit) {
  const { proc, clean } = startChrome(CHROME, ['--disable-gpu',
    '--virtual-time-budget=120000', `--window-size=${w + pad.w},${h + pad.h}`, '--host-resolver-rules=MAP mcp.fda.gov.tw ~NOTFOUND', '--dump-dom', url]);
  try { return await runDump(proc, limit); } finally { await clean(); }
}

async function probe(port, w, h) {
  const out = await dump(`http://127.0.0.1:${port}/`, w, h, 300000);
  const m = out.match(/<pre id="__probe__">([\s\S]*?)<\/pre>/);
  if (!m) throw new Error('頁面沒有回傳結果');
  return JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
}

// 自我測試：主程式印完就結束，但它開的另一支程式還握著同一條輸出 8 秒。要在 5 秒內收尾，內容也要完整
async function pipeTest() {
  const LEN = 300000;
  const code = `require('child_process').spawn(process.execPath, ['-e', 'setTimeout(()=>{},8000)'], { detached: true, windowsHide: true, stdio: ['ignore', 'inherit', 'inherit'] }).unref();
    process.stdout.write('x'.repeat(${LEN}) + '</html>');`;
  const t = Date.now();
  const out = await runDump(spawn(process.execPath, ['-e', code]), 60000);
  const sec = (Date.now() - t) / 1000;
  if (out.length !== LEN + 7) return `輸出不完整：收到 ${out.length} 個字，應該是 ${LEN + 7}`;
  if (sec > 5) return `主程式結束後還空等，共 ${sec.toFixed(1)} 秒`;
  return '';
}

async function readEnv(port) {
  const m = (await dump(`http://127.0.0.1:${port}/__env`, 1366, 768, 30000)).match(/\[env (\d+) (\d+) (true|false)\]/);
  if (!m) throw new Error('量不到測試用瀏覽器的畫面高度');
  return { width: +m[1], height: +m[2], fda: m[3] === 'true' };
}

// 自我測試：測試不可以連到食藥署，畫面大小要和指定的一樣
async function envTest(port) {
  const e = await readEnv(port), bad = [];
  if (e.fda) bad.push('測試時連到食藥署，會被拒絕或卡住');
  if (e.width !== 1366 || e.height !== 768) bad.push(`指定 1366x768，實際是 ${e.width}x${e.height}`);
  return bad.join('；');
}

(async () => {
  const server = await serve();
  const port = server.address().port;
  const env = await readEnv(port);
  pad = { w: 1366 - env.width, h: 768 - env.height };
  if (SELF_TEST) {
    const err = [await envTest(port), await pipeTest()].filter(Boolean).join('；');
    if (err) { console.log('自我測試失敗：' + err); process.exit(1); }
  }
  let bad = 0;
  try {
    // 三種畫面各開一個瀏覽器同時跑，彼此不影響
    const SIZES = [[1920, 1080], [1440, 900], [1366, 768]];
    const got = await Promise.all(SIZES.map(([w, h]) => probe(port, w, h)));
    for (const [i, [w, h]] of SIZES.entries()) {
      const { r, n } = got[i];
      r.forEach(s => console.log(`✗ ${w}x${h} ${s}`));
      if (n < 10) { console.log(`✗ ${w}x${h} 只點到 ${n} 個計算項目，檢查沒有真的跑`); bad++; }
      bad += r.length;
    }
  } catch (e) { console.log(e.message); bad = bad || 1; }
  server.close();
  if (SELF_TEST) {
    console.log(bad >= 4 ? '自我測試通過：抓到故意造成的移位與倍率改變，瀏覽器結束後沒有空等' : '自我測試失敗：故意造成的問題沒有被抓到');
    process.exit(bad >= 4 ? 0 : 1);
  }
  console.log(bad ? `${bad} 處移位` : '全部通過');
  process.exit(bad ? 1 : 0);
})();
