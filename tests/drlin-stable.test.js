/* 畫面穩定檢查：點片語、點分頁、展開段落時，其他元素不可以移位（浮在上層的細項面板不算）。
   用法（在 tools 資料夾）：node tests/drlin-stable.test.js [--light|--dark|--big]
   作法：本機 Chrome 無頭模式，1920x1080、1536x730、1366x768、1180x820、390x800 五種畫面，淺色、深色、特大字級各跑一次。
   每個工具從空白開始，逐一點每個片語（點完再點一次復原），量點擊前後「沒被點的片語、段落標題、
   頂端分頁、報告欄」的位置，差超過 1px 就列出來。點擊造成的移位只算一次：同一個片語點下去讓
   10 個片語移位，列一行。全部沒移位時最後一行是「全部通過」。
   2026-12-30 YT 要求「不要任何左右、上下跳」後再加：1180x820（平板，段落標題是手風琴所以不點）、
   七個報告之間共同的框架要在同一個位置（框架）、切換後不可以再重排（延遲）、
   報告上的提醒列與復原列不可以推動報告文字（提醒）、一次點完所有片語再清空也不可以移位（連點）。 */
const { run } = require('./drlin-page.js');

const PROBE = `
var TOOLS=['abd','thy','car','egd','cfs','opd','cert'];
function page(t){return document.getElementById('page-'+t);}
function vis(e){if(!e.offsetParent&&getComputedStyle(e).position!=='fixed')return false;if(e.closest('.pop-panel'))return false;var r=e.getBoundingClientRect();return r.width>0&&r.height>0;}
function watch(t){
  return [].slice.call(document.querySelectorAll('.tt, .nav-brand, #page-'+t+' .ftag, #page-'+t+' .ind-tag, #page-'+t+' .cert-phrase, #page-'+t+' .sec-head, #page-'+t+' .report-out, #page-'+t+' .pt-bar')).filter(vis);
}
function snap(list){return list.map(function(e){var r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height];});}
function label(e){return (e.textContent||e.className).replace(/\\s+/g,' ').trim().slice(0,30);}
function moved(list,a,skip){
  var out=[];
  list.forEach(function(e,i){
    if(e===skip||!e.isConnected||!vis(e))return;
    var r=e.getBoundingClientRect(),b=a[i];
    var d=Math.max(Math.abs(r.left-b[0]),Math.abs(r.top-b[1]),Math.abs(r.width-b[2]),Math.abs(r.height-b[3]));
    if(d>1)out.push(label(e)+'('+Math.round(d)+'px)');
  });
  return out;
}
function closePops(){document.querySelectorAll('.pop-panel:not(.pop-min)').forEach(function(p){if(window.popMin)popMin(p);});}
var fontsAtStart={};['400 13px "IBM Plex Mono"','500 13px "IBM Plex Mono"'].forEach(function(x){fontsAtStart[x]=document.real.fonts.check(x,'A');});
function tick(){return new Promise(function(r){setTimeout(r,0);});}
async function run(){
  var res=[];
  // 頂端分頁：切換工具時分頁本身不可以變寬
  for(var pair of [['abd','thy'],['thy','car'],['egd','cfs'],['cfs','cert']]){
    showTool(pair[0]);await tick();
    var tabs=[].slice.call(document.querySelectorAll('.tt,.nav-brand,.nav-home,.fs-switch')).filter(function(e){return e.checkVisibility();}),a=snap(tabs);
    if(tabs.length<4)res.push('分頁列抓不到 '+pair[0]);
    showTool(pair[1]);await tick();
    var m=tabs.map(function(e,i){var r=e.getBoundingClientRect();return Math.abs(r.left-a[i][0])+Math.abs(r.width-a[i][2])>1?label(e):null;}).filter(Boolean);
    if(m.length)res.push('切換工具 '+pair.join('→')+'：頂端分頁移位 '+m.join('、'));
  }
  // 切換深色模式：版面不可以動
  var all=watch('egd'),b0=snap(all);toggleTheme();await tick();var mt=moved(all,b0,null);toggleTheme();await tick();
  if(mt.length)res.push('切換深色模式：'+mt.length+' 個移位');
  // 報告用的字型要一開就載好；用到才下載的話，點片語後字寬字高會再變一次
  ['400 13px "IBM Plex Mono"','500 13px "IBM Plex Mono"'].forEach(function(x){if(!fontsAtStart[x])res.push('字型沒有先載好：'+x);});
  // 詢問要不要接回草稿的提示列：出現與消失都不可以推動版面
  all=watch('egd');b0=snap(all);var pk=window.draftPeek;window.draftPeek=function(){return {ts:Date.now(),tool:'egd'};};draftOffer();await tick();
  if(!vis(document.getElementById('restore-bar')))res.push('草稿提示列沒有出現');
  mt=moved(all,b0,null);window.draftPeek=pk;draftPending=null;draftHideBar();
  if(mt.length)res.push('草稿提示列出現：'+mt.length+' 個移位 '+mt.slice(0,3).join('、'));
  // 框架：七個報告共同的東西要在同一個位置。診斷書的欄位內容在兩張卡片裡，沒有右側報告欄，只比工具列與內容起點
  function pos(e,dims){if(!e||!vis(e))return null;var r=e.getBoundingClientRect(),o={left:r.left,top:r.top,right:r.right,bottom:r.bottom};return dims.map(function(k){return Math.round(o[k]);});}
  function W(ms){return new Promise(function(r){setTimeout(r,ms);});}
  var wide=innerWidth>=1280,FR={'標題':['.sb-title',['left','top']],'段落按鈕':['.nav-item',['left','top']],'重新產生':['.btn-gen',['left','top','right']],'常用組合':['.btn-combo',['left','top','right']],
    '下一位病人':['.btn-clr',['left','top','right']],'內容起點':['.main-content',['left','top']]};
  if(wide){FR['第一段']=['.sec-cols>*',['left','top']];FR['報告欄']=['.main-content>.report-out',['left','top','right']];FR['複製']=['.main-content>.report-out .btn-copy',['left','top','right']];}
  var ref={};
  for(var f=0;f<TOOLS.length;f++){var ft=TOOLS[f];showTool(ft);
    var l0=watch(ft),s0=snap(l0);await W(300);var ml=moved(l0,s0,null);
    if(ml.length)res.push('延遲：打開 '+ft+' 後又有 '+ml.length+' 個移位 '+ml.slice(0,2).join('、'));
    Object.keys(FR).forEach(function(n){var q=pos(page(ft).querySelector(FR[n][0]),FR[n][1]);if(!q)return;
      if(!ref[n]){ref[n]=q;return;}
      if(q.some(function(v,i){return Math.abs(v-ref[n][i])>1;}))res.push('框架：'+ft+' 的「'+n+'」在 '+q+'，其他報告在 '+ref[n]);});
    var nl=page(ft).querySelector('.nav-list');if(wide&&nl.scrollWidth>nl.clientWidth+1)res.push('框架：'+ft+' 的段落按鈕超出 '+(nl.scrollWidth-nl.clientWidth)+'px');
  }
  // 連點與提醒
  for(var u=0;u<TOOLS.length;u++){var ut=TOOLS[u];showTool(ut);window[ut+'Clear']();await W(50);
    var ul=watch(ut),us=snap(ul);
    [].slice.call(page(ut).querySelectorAll('.ftag, .cert-phrase')).filter(vis).forEach(function(e){if(vis(e)){e.click();closePops();}});
    await W(200);var um=moved(ul,us,null);if(um.length)res.push('連點：'+ut+' 有 '+um.length+' 個移位 '+um.slice(0,3).join('、'));
    window[ut+'Clear']();await W(100);um=moved(ul,us,null);if(um.length)res.push('連點：'+ut+' 清空後有 '+um.length+' 個移位 '+um.slice(0,3).join('、'));
    if(wide){var ta=[].slice.call(page(ut).querySelectorAll('.rep-content')).filter(vis),frame=ul.concat(ta),ts=snap(frame);
      ta.forEach(function(x){if(x.readOnly)return;x.value+='測';x.dispatchEvent(new Event('input',{bubbles:true}));});await W(200);
      var tm=moved(frame,ts,null);if(tm.length)res.push('提醒：'+ut+' 手動修改報告後 '+tm.slice(0,3).join('、'));
      window[ut+'Clear']();await W(200);tm=moved(frame,ts,null);if(tm.length)res.push('提醒：'+ut+' 按下一位病人後 '+tm.slice(0,3).join('、'));}
  }
  for(var ti=0;ti<TOOLS.length;ti++){var t=TOOLS[ti];
    showTool(t);
    if(typeof window[t+'Clear']==='function')window[t+'Clear']();
    if(window.fitColumns)fitColumns();await tick();
    var tags=[].slice.call(page(t).querySelectorAll('.ftag, .ind-tag, .cert-phrase'+(innerWidth>=1280?', .sec-head':''))).filter(vis);
    for(var k=0;k<tags.length;k++){var el=tags[k];
      if(!el.isConnected||!vis(el))continue;
      var list=watch(t),before=snap(list);
      var deep=[].slice.call(page(t).querySelectorAll('.main-content *')),dh=deep.map(function(e){return e.offsetHeight;});
      try{el.click();}catch(e){res.push(t+'：'+label(el)+' 點擊錯誤 '+e.message);continue;}
      await tick();
      var mv=moved(list,before,el);
      if(mv.length){
        // 找出長高或變矮的最內層元素，當成移位原因
        var why=deep.filter(function(e,i){return Math.abs(e.offsetHeight-dh[i])>1&&!e.closest('.pop-panel')&&![].some.call(e.children,function(c){var j=deep.indexOf(c);return j>-1&&Math.abs(c.offsetHeight-dh[j])>1;});})
          .map(function(e,i){return (e.id||e.className||e.tagName).toString().slice(0,30)+(e.offsetHeight-dh[deep.indexOf(e)]>0?'+':'')+(e.offsetHeight-dh[deep.indexOf(e)]);}).slice(0,3);
        res.push(t+'：點「'+label(el)+'」→ '+mv.length+' 個移位，原因 '+(why.join('、')||'欄位重排'));
      }
      closePops();
      if(typeof window[t+'Clear']==='function')window[t+'Clear']();
      if(window.fitColumns)fitColumns();
      await tick();
    }
  }
  return res;
}

return run();
`;

const themes = ['light', 'dark', 'big'].filter(t => process.argv.includes('--' + t));
if (!themes.length) themes.push('light', 'dark', 'big');
const NAME = { light: '淺色', dark: '深色', big: '特大字級' };
const SIZES = [[1920, 1080], [1536, 730], [1366, 768], [1180, 820], [390, 800]];
(async () => {
  let bad = 0;
  for (const theme of themes) {   // 依序跑：一次開 15 個頁面會讓電腦跑不動，頁面載不完
    const got = await run(PROBE, SIZES, `<script>try{localStorage.setItem('hub-theme','"${theme === 'dark' ? 'dark' : 'light'}"');localStorage.setItem('ytlin-report-fs','${theme === 'big' ? 1.25 : 1}')}catch(e){}</script>`);
    got.forEach((r, i) => { bad += r.length; r.forEach(s => console.log(`✗ ${SIZES[i].join('x')} ${NAME[theme]} ${s}`)); });
  }
  console.log(bad ? bad + ' 處移位' : '全部通過');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); process.exit(1); });
