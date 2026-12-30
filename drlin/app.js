/* Dr. Lin 區：診間報告，分兩組：超音波（腹超、甲狀腺、頸動脈，入口在工作台封面左下）與 Dr. Lin（胃鏡、大腸鏡、門診病歷、診斷書，入口在右上角）。
   由工作台的 mountDrlin() 載入：RD 是 shadow root，RB 是 #r-body（取代原本的 document 與 body）。
   程式刻意維持全域：畫面上的 onclick 與草稿、組合都用名稱找函式與變數。
   新增全域名稱前先確認沒有和其他工具撞名（tests/drlin-logic.test.js 會檢查）。 */
function ptBarToggle(prefix){
  const chk=RD.getElementById(prefix+'-ptchk');
  const bar=RD.getElementById(prefix+'-ptbar');
  if(chk.checked){bar.classList.remove('unchecked')}else{bar.classList.add('unchecked')}
    if(prefix==='abd') abdAutoPreview();
  else if(prefix==='thy') thyAutoPreview();
  else if(prefix==='car') carAutoPreview();
  else if(prefix==='egd') egdAutoPreview();
  else if(prefix==='cfs') cfsAutoPreview();
}
/* 換病人時一律清掉病人欄位。七個工具共用同一個實作，避免行為不一致。 */
function clearPatientBar(prefix){
  ['-n','-id'].forEach(function(sfx){
    var el=RD.getElementById(prefix+sfx); if(el) el.value='';
  });
  var d=RD.getElementById(prefix+'-d');
  if(d) d.value=localToday();
  var doc=RD.getElementById(prefix+'-doc');
  if(doc) doc.value='林彥廷';
  var chk=RD.getElementById(prefix+'-ptchk');
  if(chk && chk.checked){chk.checked=false; ptBarToggle(prefix);}
}
var currentTool='cover';
/* 兩組報告：超音波的上一層是工作台封面，Dr. Lin 的上一層是報告首頁 */
var US_TOOLS=['abd','thy','car'], LIN_TOOLS=['egd','cfs','opd','cert'], RD_TOOLS=US_TOOLS.concat(LIN_TOOLS,'cover');
var lastLin='cover';   // Dr. Lin 按鈕與 Alt＋8 回到這一頁
function showPage(id){
  var cp=RD.getElementById('combo-pop'); if(cp&&!cp.hidden){ cp.hidden=true; RD.querySelectorAll('.btn-combo').forEach(function(b){ b.setAttribute('aria-expanded','false'); }); }
  RD.querySelectorAll('.page').forEach(p=>p.classList.remove('visible','with-banner'));
  RD.getElementById('page-'+id).classList.add('visible');
  RD.querySelectorAll('.tt').forEach(function(t){var on=t.dataset.tool===id;t.classList.toggle('on',on);if(on)t.setAttribute('aria-current','page');else t.removeAttribute('aria-current');});
  var changed=currentTool!==id;
  currentTool=id;
  if(US_TOOLS.indexOf(id)<0) lastLin=id;
  syncRd(id);
  RB.scrollTop=0;
  if(typeof fitColumns==='function') fitColumns();   // 同一個畫面就排好，不可以先出現單欄再重排
  if(changed && !navFromHistory){ try{ history.pushState({tool:id},''); }catch(e){} }
}
var navFromHistory=false;
function showCover(){showPage('cover')}
// 左上角名稱與右上角「首頁」：和 Esc 一樣一層一層退，在超音波或報告首頁就叫出工作台封面
function rdHome(){ if(currentTool==='cover' || US_TOOLS.indexOf(currentTool)>-1) openCover(); else showCover(); }
function showTool(id){showPage(id)}
function tSec(id){RD.getElementById(id).classList.toggle('open')}

function phPage(el){ return el.closest('.page'); }

function ensureDot(s){s=(s||'').trim();return s&&!/[.!?]$/.test(s)?s+'.':s;}
/* 片語以分號串接時，前面各段結尾的句點拿掉，避免出現「insufflation.; stomach」 */
function joinSemi(parts){return parts.map(function(x,i){return i<parts.length-1?String(x).replace(/\.\s*$/,''):x;}).join('; ');}

/* 自由輸入的換行改成分號。報告是依行首標籤拆段的，留著換行會讓第二行以後消失或跑到別段。 */
function oneLine(s){return joinSemi(String(s||'').split(/\r?\n/).map(function(x){return x.trim().replace(/;+$/,'');}).filter(Boolean));}
/* 自由輸入寫的是正常描述（normal…、no…、unremarkable…），不列進 IMPRESSION */
function isNormalText(s){return /^\s*(no\b|normal|unremarkable|intact|grossly normal|within normal|z-line (regular|at normal)|(terminal ileum|z-line|cardia|mucosa)?\s*(is |was |are )?(normal|unremarkable|intact)\b)/i.test(s)&&!/\b(but|except|however|with)\b/i.test(s);}
/* 建議欄：每一行各自成句 */
function recoText(s){return String(s||'').split(/\r?\n/).map(ensureDot).filter(Boolean).join(' ');}
function escHtml(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
/* 當地日期 yyyy-mm-dd。toISOString() 是 UTC，台灣早上 8 點以前會變成前一天。 */
function localToday(d){d=d||new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}

function rdInitTools(){
  const today=localToday();
  ['abd-d','thy-d','car-d','egd-d','cfs-d'].forEach(id=>{const el=RD.getElementById(id);if(el)el.value=today});
  abdInit(); thyInit(); carInit();
  certInitDate(); certRenderOrder();
  egdInit();
  cfsInit();
}

function _doCopy(text, onOk, onFail) {
  // Method 1: modern clipboard API
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(onOk).catch(function() {
      _execCopy(text, onOk, onFail);
    });
    return;
  }
  _execCopy(text, onOk, onFail);
}

function _execCopy(text, onOk, onFail) {
  // Method 2: create off-screen textarea + execCommand
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, ta.value.length);
  var ok = false;
  try { ok = document.execCommand('copy'); } catch(e) {}
  document.body.removeChild(ta);
  if (ok) { onOk(); } else { onFail(); }
}

function copyRpt(id) {
  var el = RD.getElementById(id);
  if (!el) return;
  var text = (el.tagName === 'TEXTAREA') ? el.value : el.innerText || el.textContent;
  if (!text.trim()) { rdToast('報告沒有內容，沒有複製','warn'); return; }
  if ((id==='cfs-rtxt' && cfsHold()) || (id==='egd-rtxt' && egdHold()) || (id==='abd-rtxt' && abdHold()) || (id==='thy-rtxt' && thyUS.hold()) || (id==='car-rtxt' && carUS.hold())) return;   // 還有必填沒填
  var btn = el.closest('.report-out') ? el.closest('.report-out').querySelector('.btn-copy') : null;
  var ok   = function() { if(btn){btn.textContent='✓ 已複製'; setTimeout(function(){btn.textContent='複製';},1500);} };
  var fail = function() { if(btn){btn.textContent='✗ 失敗'; setTimeout(function(){btn.textContent='複製';},1500);} };
  _doCopy(text, ok, fail);
}

function certCopyField(fieldId, btnEl) {
  var ta = RD.getElementById(fieldId);
  var text = ta ? ta.value : '';
  var orig = '複製';
  if (!text.trim()) { rdToast('這一欄沒有內容，沒有複製','warn'); return; }
  var ok   = function() { if(btnEl){btnEl.textContent='✓ 已複製'; setTimeout(function(){btnEl.textContent=orig;},1500);} };
  var fail = function() { if(btnEl){btnEl.textContent='✗ 失敗'; setTimeout(function(){btnEl.textContent=orig;},1500);} };
  _doCopy(text, ok, fail);
}

// 只剩 S:／O:／P: 標題與分隔線就算空白
function opdHasText(s) { return !!String(s||'').replace(/^[SOP]:|^---$/gm,'').trim(); }

function opdCopyNote() {
  var el = RD.getElementById('opd-note-out');
  var text = el ? el.value : '';
  if (!opdHasText(text)) { rdToast('病歷沒有內容，沒有複製','warn'); return; }
  var btn = RD.getElementById('opd-copy-btn');
  var ok   = function() { if(btn){btn.textContent='✓ 已複製'; setTimeout(function(){btn.textContent='複製';},1400);} };
  var fail = function() { if(btn){btn.textContent='✗ 失敗'; setTimeout(function(){btn.textContent='複製';},1400);} };
  _doCopy(text, ok, fail);
}

function opdScroll(id) {
  RD.getElementById('opd-sec-' + id)?.scrollIntoView({ behavior:'smooth', block:'start' });
}

function opdClear() {
  ['s','o','p'].forEach(g => {
    opdSel[g] = [];
    RD.querySelectorAll(`#page-opd .ftag[data-grp="${g}"]`).forEach(el =>
      el.classList.remove('sel-ok','sel-warn','sel-danger'));
    opdUpdStatus(g);
  });
  ['opd-s-free','opd-o-free','opd-p-free','opd-note-out'].forEach(id => {
    const el = RD.getElementById(id); if(el) el.value = '';
  });
  const temp = RD.getElementById('opd-temp'); if(temp) temp.value = '';
  const hint = RD.getElementById('opd-temp-hint'); if(hint) hint.textContent = '';
  draftClear();
}

// TOOL 05 — CERT
var certDxSel = [];
var certOrderSel = [];

function certInitDate(now) {
  now = now || new Date();
  var roc = now.getFullYear() - 1911;
  var m = now.getMonth() + 1;
  var d = now.getDate();
  // HTML uses cert-yr / cert-mo / cert-day
  var ry = RD.getElementById('cert-yr');
  var rm = RD.getElementById('cert-mo');
  var rd = RD.getElementById('cert-day');
  if(ry) ry.value = roc;
  if(rm) rm.value = m;
  if(rd) rd.value = d;
}

function certRenderDx() {
  var ta = RD.getElementById('cert-dx-text');
  if(!ta) return;
  // items joined with 、, no separator between label and first item
  // (diagnosis field has no fixed prefix, just the selected items)
  ta.value = certDxSel.length ? certDxSel.join('、') + '（以下空白）' : '';
  repWarn('cert');
}

// 醫囑全文；list 是選到的醫囑，空陣列就是還沒選時的內容
function certOrderText(list) {
  var yr  = (RD.getElementById('cert-yr')  || {value:''}).value || '___';
  var mo  = (RD.getElementById('cert-mo')  || {value:''}).value || '__';
  var day = (RD.getElementById('cert-day') || {value:''}).value || '__';
  // Fixed prefix — no 、between prefix and first selected item
  var prefix = '因上述原因於' + yr + '年' + mo + '月' + day + '日就醫';
  return prefix + list.join('、') + '（以下空白）';
}

function certRenderOrder() {
  var ta = RD.getElementById('cert-order-text');
  if(ta) ta.value = certOrderText(certOrderSel);
  repWarn('cert');
}

function certDateChanged() { certRenderOrder(); }

function certToggleDx(el) {
  var val = el.dataset.val;
  var idx = certDxSel.indexOf(val);
  if(idx >= 0) {
    certDxSel.splice(idx,1);
    el.classList.remove('sel');
  } else {
    certDxSel.push(val);
    el.classList.add('sel');
  }
  certRenderDx();
}

function certToggleOrder(el) {
  var val = el.dataset.val;
  var idx = certOrderSel.indexOf(val);
  if(idx >= 0) {
    certOrderSel.splice(idx,1);
    el.classList.remove('sel');
  } else {
    certOrderSel.push(val);
    el.classList.add('sel');
  }
  certRenderOrder();
}

function certClear() {
  certDxSel = [];
  certOrderSel = [];
  RD.querySelectorAll('#page-cert .cert-phrase').forEach(function(el){ el.classList.remove('sel'); });
  var ta1 = RD.getElementById('cert-dx-text');
  var ta2 = RD.getElementById('cert-order-text');
  if(ta1) ta1.value = '';
  if(ta2) ta2.value = '';
  certInitDate();
  outForget('cert');
  certRenderDx();
  certRenderOrder();
  draftClear();
}

// TOOL 04 — OPD NOTE
var opdSel = {s:[], o:[], p:[]};

function opdTag(el, grp) {
  var val = el.dataset.val;
  var arr = opdSel[grp];
  var idx = arr.indexOf(val);
  if(idx >= 0) {
    arr.splice(idx,1);
    el.classList.remove('sel-ok','sel-warn','sel-danger');
  } else {
    arr.push(val);
    var cls = grp==='s' ? 'sel-warn' : grp==='o' ? 'sel-ok' : 'sel-danger';
    el.classList.add(cls);
  }
  opdUpdStatus(grp);
  opdAutoPreview();
}

function opdUpdStatus(grp) {
  var nd = RD.getElementById('opd-nd-' + grp);
  var st = RD.getElementById('opd-st-' + grp);
  var free = (RD.getElementById('opd-' + grp + '-free') || {value:''}).value.trim();
  var temp = grp === 'o' ? ((RD.getElementById('opd-temp') || {value:''}).value) : '';
  var hasData = opdSel[grp].length > 0 || free.length > 0 || (grp==='o' && temp.length > 0);
  if(!nd) return;
  if(grp==='o'){
    var hint = RD.getElementById('opd-temp-hint'), t = parseFloat(temp);
    if(hint) hint.textContent = isNaN(t) ? '' : t >= 38 ? 'Fever' : t >= 37.5 ? 'Low-grade' : 'Afebrile';
  }
  if(!hasData) {
    nd.className = 'ndot';
    if(st){ st.textContent=''; st.className='sec-status'; }
    return;
  }
  var lv = {s:'warn', o:'ok', p:'danger'}[grp];
  nd.className = 'ndot ' + lv;
  if(st) {
    st.textContent = 'FILLED';
    st.className = 'sec-status ' + (lv==='ok'?'normal': lv==='warn'?'partial':'abnormal');
  }
}

function opdBuildNote() {
  var sections = [
    {key:'s', label:'S', freeId:'opd-s-free', extra:null},
    {key:'o', label:'O', freeId:'opd-o-free', extra: function(){
      var t = (RD.getElementById('opd-temp')||{value:''}).value;
      return t ? 'body temperature ' + t + '\u2103' : '';
    }},
    {key:'p', label:'P', freeId:'opd-p-free', extra:null}
  ];
  function addPeriod(s){ s=s.trim(); return s && !/[.!?]$/.test(s) ? s+'.' : s; }
  var out = [];
  sections.forEach(function(sec, idx) {
    out.push(sec.label + ':');
    var parts = opdSel[sec.key].slice();
    if(sec.extra) { var ex = sec.extra(); if(ex) parts.push(ex); }
    var free = (RD.getElementById(sec.freeId)||{value:''}).value.trim();
    if(free) parts.push(free);
    if(parts.length) out.push(parts.map(addPeriod).join(' '));
    if(idx < sections.length - 1) out.push('---');
  });
  return out.join('\n');
}

function opdAutoPreview() {
  var out = RD.getElementById('opd-note-out');
  if(out) out.value = opdBuildNote();
}

function opdGenNote() {
  var note = opdBuildNote();
  var out = RD.getElementById('opd-note-out');
  if(out) {
    out.value = note;
    var sec = RD.getElementById('opd-sec-out');
    repReveal(sec);
  }
  var icon = RD.getElementById('opd-gen-icon');
  var txt  = RD.getElementById('opd-gen-txt');
  if(icon) icon.textContent = '\u2713';
  if(txt)  txt.textContent  = '已更新';
  setTimeout(function(){
    if(icon) icon.textContent = '\u21bb';
    if(txt)  txt.textContent  = '重新產生病歷';
  }, 1200);
}

// Generic helpers
function gEl(id){return RD.getElementById(id);}
function gVal(id){return (gEl(id)||{value:''}).value.trim()||'__';}
/* 細項面板開關：切換面板顯示，回傳 true＝剛打開、false＝剛關上、null＝找不到面板 */
function panelFlip(id){ var p=gEl(id); if(!p) return null; var o=p.style.display==='none'; p.style.display=o?'block':'none'; return o; }
/* 不能點的片語閃一下紅框 */
function clrCls(el){if(el)el.classList.remove('sel-ok','sel-warn','sel-danger');}
function setCls(el,lv){if(el){clrCls(el);el.classList.add('sel-'+lv);}}

/* ════════════════════════════════════════════════════════════════
   改版日期 · 草稿自動存檔 · 鍵盤操作 · 離線快取
   ════════════════════════════════════════════════════════════════ */

/* ── 草稿的版本戳記 ────────────────────────────────────────────
   改了工具頁的元素或狀態變數就換成當天日期：版本一變，舊草稿一律不還原。
   改版日期與說明由工作台左下角負責（tools/revision.js）。 */
var RD_DRAFT_REV='2026-12-30e';

/* ── 草稿自動存檔 ──────────────────────────────────────────────
   只寫進這台電腦的 localStorage，不會上傳。
   重新整理或分頁被關掉後，開啟時「詢問」是否還原，絕不自動帶入，
   避免把上一位病人的內容接到下一位身上。 */
var RD_DRAFT_KEY='ytlin-clinical-draft-v1';
var DRAFT_TTL=12*60*60*1000;   // 超過 12 小時的草稿直接捨棄

var TOOL_NAMES={abd:'腹部超音波',thy:'甲狀腺超音波',car:'頸動脈超音波',
  egd:'上消化道內視鏡',cfs:'大腸鏡',opd:'門診病歷',cert:'診斷書',cover:'首頁'};

/* 會變動的狀態變數。設定表（tiF…）不需要存，
   它們含有函式，也無法 JSON 序列化。 */
var DRAFT_OBJ=['certDxSel','certOrderSel','opdSel','abdS','thyS','carS','egdS','cfsS','outText'];
var DRAFT_PRIM=['currentTool'];

function draftGet(n){ try{ return eval(n); }catch(e){ return undefined; } }
function draftPut(n,v){
  try{ window.__draftTmp=v; eval(n+'=window.__draftTmp'); }catch(e){}
  window.__draftTmp=null;
}
/* const 宣告的物件不能重新指派，改成原地替換內容 */
function draftPutObj(n,v){
  var cur=draftGet(n);
  if(Array.isArray(cur)&&Array.isArray(v)){
    cur.length=0; for(var i=0;i<v.length;i++) cur.push(v[i]); return;
  }
  if(cur&&typeof cur==='object'&&v&&typeof v==='object'){
    Object.keys(cur).forEach(function(k){ delete cur[k]; });
    Object.assign(cur,v); return;
  }
  draftPut(n,v);
}

/* 把使用者當下輸入的值寫回 HTML 屬性，這樣 outerHTML 才留得住 */
function draftSyncAttrs(){
  RD.querySelectorAll('.page input,.page textarea,.page select').forEach(function(el){
    if(el.type==='checkbox'||el.type==='radio'){
      if(el.checked) el.setAttribute('checked',''); else el.removeAttribute('checked');
    }else if(el.tagName==='SELECT'){
      Array.prototype.forEach.call(el.options,function(o){
        if(o.selected) o.setAttribute('selected',''); else o.removeAttribute('selected');
      });
    }else if(el.tagName==='TEXTAREA'){
      el.textContent=el.value;
    }else{
      el.setAttribute('value', el.value==null?'':el.value);
    }
  });
}
function draftPagesHTML(){
  return Array.prototype.map.call(RD.querySelectorAll('.page'),
    function(p){ return p.outerHTML; }).join('').replace(/<div class="undo-bar"[\s\S]*?<\/div>/g,'');
}
function draftMake(){
  draftSyncAttrs();
  var st={};
  DRAFT_OBJ.concat(DRAFT_PRIM).forEach(function(n){
    var v=draftGet(n);
    if(v!==undefined) st[n]=v;
  });
  return {rev:RD_DRAFT_REV, ts:Date.now(), tool:currentTool, html:draftPagesHTML(), state:st};
}

var rdDraftTimer=null, draftDirty=false, draftPending=null, draftPaused=false;

function draftSave(){
  if(draftPaused) return;
  try{
    localStorage.setItem(RD_DRAFT_KEY, JSON.stringify(draftMake()));
  }catch(e){ /* 容量不足或無痕模式：放棄存檔，不影響操作 */ }
}
function draftTouch(){
  if(draftPaused) return;
  draftDirty=true;
  if(rdDraftTimer) return;
  rdDraftTimer=setTimeout(function(){
    rdDraftTimer=null;
    if(draftDirty){ draftDirty=false; draftSave(); }
  },1200);
}
function draftClear(){
  draftDirty=false;
  if(rdDraftTimer){ clearTimeout(rdDraftTimer); rdDraftTimer=null; }
  try{ localStorage.removeItem(RD_DRAFT_KEY); }catch(e){}
}
function draftHideBar(){
  var bar=RD.getElementById('restore-bar');
  if(bar) bar.classList.remove('on');
}
function draftDiscard(){
  draftPending=null;
  draftHideBar();
  draftClear();
}
function draftPeek(){
  try{
    var raw=localStorage.getItem(RD_DRAFT_KEY);
    if(!raw) return null;
    var d=JSON.parse(raw);
    if(!d || d.rev!==RD_DRAFT_REV) return null;     // 改版後舊草稿不還原
    if(Date.now()-d.ts>DRAFT_TTL) return null;      // 太舊的草稿不還原
    if(!d.html || d.tool==='cover') return null;    // 停在首頁沒填東西
    return d;
  }catch(e){ return null; }
}
function draftOffer(){
  draftPending=draftPeek();
  if(!draftPending){ draftClear(); return; }
  var t=new Date(draftPending.ts), p=function(x){ return x<10?'0'+x:''+x; };
  var when=p(t.getMonth()+1)+'／'+p(t.getDate())+' '+p(t.getHours())+'：'+p(t.getMinutes());
  var msg=RD.getElementById('rb-msg');
  if(msg) msg.textContent='偵測到未完成的報告：'+(TOOL_NAMES[draftPending.tool]||draftPending.tool)
    +'，'+when+' 存檔。請先確認是同一位病人，再按「繼續編輯」。';
  var bar=RD.getElementById('restore-bar');
  if(bar) bar.classList.add('on');
}
function draftRestore(){
  if(!draftPending) return;
  var d=draftPending;
  draftPaused=true;
  try{
    var pages=RD.querySelectorAll('.page');
    var anchor=pages[pages.length-1];
    var holder=document.createElement('div');
    holder.innerHTML=d.html;
    var frag=document.createDocumentFragment();
    while(holder.firstChild) frag.appendChild(holder.firstChild);
    anchor.parentNode.insertBefore(frag, anchor.nextSibling);
    Array.prototype.forEach.call(pages,function(p){ p.parentNode.removeChild(p); });

    DRAFT_OBJ.forEach(function(n){ if(n in d.state) draftPutObj(n,d.state[n]); });
    DRAFT_PRIM.forEach(function(n){ if(n in d.state) draftPut(n,d.state[n]); });

    stampKeyboard(RD);
    layoutSections();
    repFootAll();
    buildCoverShortcuts();
    comboButtons(); cfsGen=null; cfsBuild(); cfsDraw(); egdGen=null; egdBuild(); egdDraw(); abdGen=null; abdBuild(); abdDraw(); [thyUS,carUS].forEach(function(u){ u.gen=null; u.build(); u.draw(); });
    repInitPreviews();
    draftPending=null;
    draftHideBar();
    showPage(d.tool);
  }catch(e){
    draftPending=null;
    draftHideBar();
    draftClear();
    location.reload();
    return;
  }
  draftPaused=false;
  Object.keys(OUT_IDS).forEach(repWarn);
}

/* ── 常用組合 ──────────────────────────────────────────────────
   把目前選好的片語存成組合，下一位病人一鍵套用。只存「和剛開啟時的空白頁不同的地方」
   （片語選取、細項面板、欄位內容）加上該工具自己的狀態變數；病人欄位、日期與報告本文不存。
   存在這台電腦的 localStorage，不上傳。每筆差異記下元素特徵，改版後對不上的就跳過，
   不會套到別的片語上。 */
var COMBO_KEY='ytlin-report-combos-v1';
var COMBO_VARS={
  abd:['abdS'],
  thy:['thyS'],
  car:['carS'],
  egd:['egdS'],
  cfs:['cfsS'],
  opd:['opdSel'],
  cert:['certDxSel','certOrderSel']
};
var COMBO_PREVIEW={abd:'abdAutoPreview',thy:'thyAutoPreview',car:'carAutoPreview',egd:'egdAutoPreview',
  cfs:'cfsAutoPreview',opd:'opdAutoPreview'};
var COMBO_BASE={}, comboTool=null, comboBtn=null;

function comboAll(){ try{ return JSON.parse(localStorage.getItem(COMBO_KEY))||{}; }catch(e){ return {}; } }
function comboWrite(all){
  try{ localStorage.setItem(COMBO_KEY,JSON.stringify(all)); return true; }
  catch(e){ rdToast('存不進這台電腦（空間不足或無痕模式）',true); return false; }
}
function comboPage(t){ return RD.getElementById('page-'+t); }

/* 每個工具頁面放一顆「常用組合」按鈕，放在「下一位病人」前面。可重複執行。 */
function comboButtons(){
  RD.querySelectorAll('.page .sb-foot').forEach(function(f){
    if(f.querySelector('.btn-combo')) return;
    var clr=f.querySelector('.btn-clr'), m=clr&&(clr.getAttribute('onclick')||'').match(/^(\w+)Clear/);
    if(!m||!COMBO_VARS[m[1]]) return;
    var b=document.createElement('button'); b.type='button'; b.className='btn-combo'; b.textContent='常用組合';
    b.setAttribute('aria-expanded','false'); b.setAttribute('onclick',"comboOpen('"+m[1]+"',this)");
    f.insertBefore(b,clr);
  });
}
/* 剛開啟時的空白頁，當成比對基準 */
function comboCapture(){
  draftSyncAttrs();
  Object.keys(COMBO_VARS).forEach(function(t){ var p=comboPage(t); if(p) COMBO_BASE[t]=p.outerHTML; });
}

function comboSkip(el){
  return el.matches('.pt-bar, .report-out, .pop-done, input[type="date"], .btn-combo, .cfs-live');
}
/* 細項面板浮出時程式會補一顆「完成」，不算在結構裡 */
function comboKids(el){ return [].filter.call(el.children,function(c){ return !c.classList.contains('pop-done'); }); }
function comboSig(el){
  var k=el.id||el.getAttribute('data-val')||'';
  var n=comboKids(el).length;
  if(!k&&!n&&!el.classList.contains('ot-btn')) k=el.textContent.trim().slice(0,24);
  return el.tagName+'|'+k+'|'+n;
}
function comboDiff(b,c,path,out){
  if(comboSkip(b)||!c) return;
  var bc=comboKids(b), cc=comboKids(c), same=bc.length===cc.length;
  for(var i=0;same&&i<bc.length;i++) if(bc[i].tagName!==cc[i].tagName) same=false;
  // 版面程式自己會動的屬性不算（分欄、緊湊間距、欄位起點）
  var layout=c.matches('.sec-cols, .sec-flow'), inCols=c.parentNode&&c.parentNode.matches&&c.parentNode.matches('.sec-cols');
  var names={}, at={}, d={};
  if(!layout){
    [].forEach.call(b.attributes,function(a){ names[a.name]=1; });
    [].forEach.call(c.attributes,function(a){ names[a.name]=1; });
    Object.keys(names).forEach(function(n){
      if(n==='tabindex'||n==='role'||(n==='style'&&inCols)) return;
      var x=c.getAttribute(n); if(b.getAttribute(n)!==x){ at[n]=x; d.a=at; }
    });
  }
  if(!same) d.h=c.innerHTML;
  else if(!bc.length&&b.textContent!==c.textContent) d.t=c.textContent;
  if(d.a||d.h!=null||d.t!=null){ d.p=path; d.s=comboSig(b); out.push(d); }
  if(same) for(var j=0;j<bc.length;j++) comboDiff(bc[j],cc[j],path.concat(j),out);
}
function comboSave(t,name){
  var p=comboPage(t); if(!p||!COMBO_BASE[t]) return false;
  RD.querySelectorAll('.pop-panel:not(.pop-min)').forEach(function(o){ popMin(o); });
  draftSyncAttrs();
  var tp=document.createElement('template'); tp.innerHTML=COMBO_BASE[t];
  var b=tp.content.firstElementChild, out=[], bk=comboKids(b), pk=comboKids(p);
  for(var i=0;i<bk.length;i++) comboDiff(bk[i],pk[i],[i],out);
  var v={};
  COMBO_VARS[t].forEach(function(n){ var x=draftGet(n); if(x!==undefined) v[n]=JSON.parse(JSON.stringify(x)); });
  var all=comboAll(), list=(all[t]||[]).filter(function(c){ return c.n!==name; });
  var old=(all[t]||[]).findIndex(function(c){ return c.n===name; });
  var item={n:name,d:out,v:v,ts:Date.now()};
  if(old>-1) list.splice(Math.min(old,list.length),0,item); else list.push(item);
  all[t]=list;
  return comboWrite(all);
}
function comboApply(t,c){
  var p=comboPage(t); if(!p) return;
  // 已經輸入的病人欄位保留，其他照「下一位病人」清空後再套用
  var keep=[].map.call(p.querySelectorAll('.pt-bar input'),function(i){ return [i,i.type==='checkbox'?i.checked:i.value]; });
  draftPaused=true;
  var miss=0;
  try{
    if(typeof window[t+'Clear']==='function') window[t+'Clear']();
    RD.querySelectorAll('.fold:not(.open)').forEach(foldRefresh);
    keep.forEach(function(k){ if(k[0].type==='checkbox') k[0].checked=k[1]; else k[0].value=k[1]; });
    // 2026-12-30 以前存的超音波、胃鏡、大腸鏡組合要轉換
    if(t==='cfs'&&!c.v.cfsS) cfsFromOld(c);
    else if(t==='egd'&&!c.v.egdS) egdFromOld(c);
    else if(t==='abd'&&!c.v.abdS) abdFromOld(c);
    else if(t==='thy'&&!c.v.thyS) thyFromOld(c);
    else if(t==='car'&&!c.v.carS) carFromOld(c);
    else c.d.forEach(function(d){
      var el=p;
      for(var i=0;el&&i<d.p.length;i++) el=comboKids(el)[d.p[i]];
      if(!el||comboSig(el)!==d.s){ miss++; return; }
      if(d.a) Object.keys(d.a).forEach(function(n){
        var x=d.a[n];
        if(x==null) el.removeAttribute(n); else el.setAttribute(n,x);
        if(n==='value') el.value=x==null?'':x;
        if(n==='checked') el.checked=x!=null;
        if(n==='selected') el.selected=x!=null;
      });
      if(d.h!=null) el.innerHTML=d.h;
      if(d.t!=null){ el.textContent=d.t; if(el.tagName==='TEXTAREA') el.value=d.t; }
    });
    COMBO_VARS[t].forEach(function(n){
      if(!(n in c.v)) return;
      var x=c.v[n]; if(x&&typeof x==='object') draftPutObj(n,x); else draftPut(n,x);
    });
    stampKeyboard(p);
    RD.querySelectorAll('.fold:not(.open)').forEach(foldRefresh);
    if(t==='cfs') cfsDraw();
    if(t==='egd') egdDraw();
    if(t==='abd') abdDraw();
    if(t==='thy') thyUS.draw();
    if(t==='car') carUS.draw();
    if(t==='cert'){ certRenderDx(); certRenderOrder(); }
    else if(COMBO_PREVIEW[t]&&typeof window[COMBO_PREVIEW[t]]==='function') window[COMBO_PREVIEW[t]]();
    fitColumns();
  }finally{ draftPaused=false; }
  draftTouch();
  rdToast('已套用「'+c.n+'」'+(miss?'，有 '+miss+' 項因改版沒有套上，請檢查':''),!!miss);
}

/* 浮出面板 */
function comboEsc(s){ return String(s).replace(/[<&>"]/g,function(c){ return {'<':'&lt;','&':'&amp;','>':'&gt;','"':'&quot;'}[c]; }); }
function comboPop(){
  var el=RD.getElementById('combo-pop');
  if(!el){
    el=document.createElement('div'); el.id='combo-pop'; el.className='combo-pop';
    el.setAttribute('role','dialog'); el.setAttribute('aria-label','常用組合'); el.hidden=true;
    RB.appendChild(el);
    el.addEventListener('click',comboClick);
    el.addEventListener('keydown',function(e){
      if(e.key!=='Enter'||e.isComposing||e.keyCode===229) return;
      var b=e.target.closest('.cp-row, .cp-saverow'); b=b&&b.querySelector('.cp-ok');
      if(b){ e.preventDefault(); b.click(); }
    });
  }
  return el;
}
function comboRender(focusSave){
  var el=comboPop(), list=comboAll()[comboTool]||[];
  el.innerHTML='<div class="cp-head">常用組合・'+comboEsc(TOOL_NAMES[comboTool])+'</div>'
    +(list.length?list.map(function(c,i){
      return '<div class="cp-row" data-i="'+i+'"><button type="button" class="cp-use" title="套用到目前這位病人">'+comboEsc(c.n)+'</button>'
        +'<button type="button" class="cp-act cp-ren">改名</button><button type="button" class="cp-act cp-del">刪除</button></div>';
    }).join(''):'<div class="cp-empty">還沒有存過組合。選好片語後，在下面取個名字存起來。</div>')
    +'<div class="cp-save"><label for="cp-name">把目前的內容存成</label>'
    +'<div class="cp-saverow"><input type="text" id="cp-name" autocomplete="off"><button type="button" class="cp-ok cp-new">儲存</button></div></div>';
  if(focusSave) RD.getElementById('cp-name').focus();
}
function comboPlace(){
  var el=comboPop(); if(el.hidden||!comboBtn) return;
  var r=comboBtn.getBoundingClientRect(), w=el.offsetWidth, h=el.offsetHeight;
  var x=Math.min(Math.max(8,r.right-w),window.innerWidth-w-8);
  var y=r.bottom+6; if(y+h>window.innerHeight-8) y=Math.max(8,r.top-h-6);
  el.style.left=x+'px'; el.style.top=y+'px';
}
function comboOpen(t,btn){
  var el=comboPop();
  if(!el.hidden&&comboTool===t){ comboClose(); return; }
  comboTool=t; comboBtn=btn;
  RD.querySelectorAll('.btn-combo').forEach(function(b){ b.setAttribute('aria-expanded',b===btn?'true':'false'); });
  el.hidden=false; comboRender(false); comboPlace();
}
function comboClose(){
  var el=RD.getElementById('combo-pop'); if(!el||el.hidden) return;
  el.hidden=true;
  RD.querySelectorAll('.btn-combo').forEach(function(b){ b.setAttribute('aria-expanded','false'); });
  if(comboBtn&&comboBtn.isConnected) comboBtn.focus();
}
function comboClick(e){
  var b=e.target.closest('button'); if(!b) return;
  var all=comboAll(), list=all[comboTool]||[], row=b.closest('.cp-row'), i=row?+row.dataset.i:-1;
  if(b.classList.contains('cp-use')){ var c=list[i]; comboClose(); if(c) comboApply(comboTool,c); return; }
  if(b.classList.contains('cp-del')){
    if(!b.classList.contains('warn')){ b.classList.add('warn'); b.textContent='確定刪除'; return; }
    list.splice(i,1); all[comboTool]=list; comboWrite(all); comboRender(false); comboPlace(); return;
  }
  if(b.classList.contains('cp-ren')){
    row.innerHTML='<label class="cp-sr" for="cp-ren-'+i+'">新名稱</label><input type="text" id="cp-ren-'+i+'" autocomplete="off" value="'+comboEsc(list[i].n)+'">'
      +'<button type="button" class="cp-ok cp-renok">確定</button>';
    var x=row.querySelector('input'); x.focus(); x.select(); return;
  }
  if(b.classList.contains('cp-renok')){
    var nx=row.querySelector('input'), nn=nx.value.trim();
    if(!nn||list.some(function(c,j){ return j!==i&&c.n===nn; })){ nx.classList.add('bad'); nx.focus(); return; }
    list[i].n=nn; all[comboTool]=list; comboWrite(all); comboRender(false); comboPlace(); return;
  }
  if(b.classList.contains('cp-new')){
    var inp=RD.getElementById('cp-name'), name=inp.value.trim();
    if(!name){ inp.classList.add('bad'); inp.focus(); return; }
    if(list.some(function(c){ return c.n===name; })&&!b.classList.contains('warn')){
      b.classList.add('warn'); b.textContent='覆蓋同名'; return;
    }
    if(comboSave(comboTool,name)){ rdToast('已存成「'+name+'」'); comboRender(false); comboPlace(); }
  }
}
RD.addEventListener('input',function(e){
  if(e.target.closest&&e.target.closest('#combo-pop')){
    e.target.classList.remove('bad');
    var w=RD.querySelector('#combo-pop .cp-new.warn'); if(w&&e.target.id==='cp-name'){ w.classList.remove('warn'); w.textContent='儲存'; }
  }
});
document.addEventListener('mousedown',function(e){
  var el=RD.getElementById('combo-pop'), t=e.composedPath()[0];
  if(el&&!el.hidden&&!el.contains(t)&&!(t.closest&&t.closest('.btn-combo'))) comboClose();
},true);
/* 焦點不在報告裡時按鍵到不了 shadow root，所以 Esc 收面板掛在 document，只在 Dr. Lin 分頁作用 */
document.addEventListener('keydown',function(e){
  if(!rdActive()) return;
  var el=RD.getElementById('combo-pop');
  if(e.key==='Escape'&&el&&!el.hidden){ e.preventDefault(); e.stopPropagation(); comboClose(); }
},true);
window.addEventListener('resize',comboPlace);

/* ── 列印 ──────────────────────────────────────────────────────
   報告本文放在 textarea，textarea 不會自己長高，
   列印前先把高度撐到內容全長，印完再還原。 */
window.addEventListener('beforeprint',function(){
  if(!document.body.classList.contains('print-drlin')) return;   // 印的是別的分頁
  RD.querySelectorAll('.rep-content').forEach(function(t){
    t.dataset.prevH=t.style.height||'';
    t.style.height='auto';
    t.style.height=t.scrollHeight+'px';
  });
});
window.addEventListener('afterprint',function(){
  RD.querySelectorAll('.rep-content').forEach(function(t){
    if(!('prevH' in t.dataset)) return;
    t.style.height=t.dataset.prevH;
    delete t.dataset.prevH;
  });
});
function printRpt(id){
  var el=RD.getElementById(id);
  if(!el || !el.value.trim()){ rdToast('報告沒有內容，沒有列印','warn'); return; }
  outText[id]=el.value;
  DRLIN_PRINT();
}

/* ── 鍵盤操作 ──────────────────────────────────────────────────
   原本 372 個片語標籤都是 <span>，只能用滑鼠點。
   補上 tabindex 與 Enter／空白鍵，內視鏡當下可以單手用鍵盤選。 */
var KB_SEL='.ftag,.ind-tag,.tc,.nav-item,.sec-head,.cert-phrase';
function stampKeyboard(root){
  (root||RD).querySelectorAll(KB_SEL).forEach(function(el){
    if(!el.hasAttribute('tabindex')) el.setAttribute('tabindex','0');
    if(!el.hasAttribute('role')) el.setAttribute('role','button');
  });
}
RD.addEventListener('keydown',function(e){
  if(e.key!=='Enter' && e.key!==' ' && e.key!=='Spacebar') return;
  if(e.isComposing || e.keyCode===229) return;
  var t=e.target;
  if(!t || typeof t.closest!=='function') return;
  var hit=t.closest(KB_SEL);
  if(!hit) return;
  e.preventDefault();
  // 有些片語點了之後整塊重畫（例如結節計分），焦點要留在同一個位置，才能接著選下一項
  var host=hit.parentElement&&hit.parentElement.closest('[id]');
  var at=host?Array.prototype.indexOf.call(host.querySelectorAll(KB_SEL),hit):-1;
  hit.click();
  if(hit.isConnected || !host) return;
  host=RD.getElementById(host.id);
  var again=host&&host.querySelectorAll(KB_SEL)[at];
  if(again){ stampKeyboard(host); again.focus({preventScroll:true}); }
});

/* ── 綁定：任何點擊或輸入都觸發一次去抖動存檔 ─────────────── */
RD.addEventListener('click',draftTouch,true);
RD.addEventListener('input',draftTouch,true);
RD.addEventListener('change',draftTouch,true);

/* ── 報告手動修改保護 ──────────────────────────────────────────
   報告框可以直接改字，但舊版只要再點一個片語，自動預覽就把手改的內容整段蓋掉。
   現在手動改過之後，自動預覽先停住，報告上方出現提示；
   按「改回片語版本」或左側「重新產生報告」才重寫。
   狀態記在 .report-out 的 class 上，草稿存檔（outerHTML）會一起留住。 */
var REP_OUT={abd:'abd-rtxt',thy:'thy-rtxt',car:'car-rtxt',egd:'egd-rtxt',cfs:'cfs-rtxt',opd:'opd-note-out'};
var REP_GEN={abd:'abdGenerate',thy:'thyGenerate',car:'carGenerate',egd:'egdGenerate',cfs:'cfsGenerate',opd:'opdGenNote'};
var REP_CLR={abd:'abdClear',thy:'thyClear',car:'carClear',egd:'egdClear',cfs:'cfsClear',opd:'opdClear'};
var SPLIT_MQ=window.matchMedia?window.matchMedia('(min-width:1280px)'):{matches:false};

function repBox(p){
  var t=RD.getElementById(REP_OUT[p]);
  return t?t.closest('.report-out'):null;
}
function repSetEdited(p,on){
  var b=repBox(p); if(!b) return;
  b.classList.toggle('edited',!!on);
}
function repRegen(p){
  var fn=window[REP_GEN[p]];
  if(typeof fn==='function') fn();
}
/* 產生報告後：直式版面捲到報告；寬螢幕報告已固定在右側，只閃一下提示位置 */
function repReveal(el){
  if(!el) return;
  var box=el.closest?el.closest('.report-out'):null; box=box||el;
  if(SPLIT_MQ.matches && box.parentNode && box.parentNode.classList.contains('main-content')){
    box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash');
    setTimeout(function(){ box.classList.remove('flash'); },700);
  }else{
    box.scrollIntoView({behavior:'smooth',block:'start'});
  }
}
Object.keys(REP_OUT).forEach(function(p){
  var prevName=p+'AutoPreview', prev=window[prevName];
  if(typeof prev==='function'){
    window[prevName]=function(){
      var b=repBox(p);
      if(!(b && b.classList.contains('edited'))) prev.apply(this,arguments);   // 手改過：不覆蓋
      repWarn(p);
    };
  }
  var gen=window[REP_GEN[p]];
  if(typeof gen==='function'){
    window[REP_GEN[p]]=function(){ repSetEdited(p,false); gen.apply(this,arguments); repWarn(p); };
  }
  var clr=window[REP_CLR[p]];
  if(typeof clr==='function'){
    window[REP_CLR[p]]=function(){
      repSetEdited(p,false);
      outForget(p);
      clr.apply(this,arguments);
      repFill(p);
      repWarn(p);
    };
  }
});
RD.addEventListener('input',function(e){
  var t=e.target;
  if(!t || !t.classList || !t.classList.contains('rep-content')) return;
  Object.keys(REP_OUT).forEach(function(p){ if(REP_OUT[p]===t.id) repSetEdited(p,true); });
  Object.keys(OUT_IDS).forEach(function(p){ if(OUT_IDS[p].indexOf(t.id)>-1) repWarn(p); });
},true);

/* 寬螢幕右側報告欄一打開就有內容（預設的正常描述），不必先點片語 */
function repFill(p){
  var t=RD.getElementById(REP_OUT[p]);
  if(!t || t.value.trim()) return;
  var fn=window[p+'AutoPreview'];
  try{ if(typeof fn==='function') fn(); }catch(e){}
}
function repInitPreviews(){
  ['abd','thy','car','egd','cfs'].forEach(repFill);
}

/* ── 複製前提醒 ────────────────────────────────────────────────
   報告下方列出還沒處理的項目（沒填的 __、結節沒選完、斑塊沒選狹窄程度、數值看起來打錯……）。
   以報告框現在的文字判斷，手動改過的也算；只提醒，不擋複製。
   outText 記下每個報告框最後一次複製或列印的內容，用來判斷「複製後又改過」。 */
var OUT_IDS={cert:['cert-dx-text','cert-order-text']};
Object.keys(REP_OUT).forEach(function(p){ OUT_IDS[p]=[REP_OUT[p]]; });
var outText={};
function outVal(id){ var e=RD.getElementById(id); return e?e.value:''; }
function outNow(t){ return OUT_IDS[t].map(outVal).join('\n'); }
/* 點圖報告共用的提醒接點 */
function usScope(u){ return {edited:u.edited,fresh:u.fresh,blocked:function(){return u.blocked;},missing:u.missing,stale:u.stale,mark:u.mark,go:u.go}; }
var SCOPE={
  abd:{edited:function(){return abdEdited();},fresh:function(){return abdFresh();},blocked:function(){return abdBlocked;},missing:function(){return abdMissing();},stale:function(){return abdStale();},mark:function(){abdMark();},go:function(x){abdGo(x);}},
  thy:usScope(thyUS), car:usScope(carUS),
  egd:{edited:function(){return egdEdited();},fresh:function(){return egdFresh();},blocked:function(){return egdBlocked;},missing:function(){return egdMissing();},stale:function(){return egdStale();},mark:function(){egdMark();},go:function(x){egdGo(x);}},
  cfs:{edited:function(){return cfsEdited();},fresh:function(){return cfsFresh();},blocked:function(){return cfsBlocked;},missing:function(){return cfsMissing();},stale:function(){return cfsStale();},mark:function(){cfsMark();},go:function(x){cfsGo(x);}}
};
function outForget(t){ OUT_IDS[t].forEach(function(id){ delete outText[id]; }); }
function repIssues(t){
  var out=[], id=OUT_IDS[t][0], txt=outVal(id);
  function add(msg,find,box){ out.push({msg:msg,find:find||'',id:box||id}); }
  if(t==='cert'){
    if(/__/.test(outVal('cert-order-text'))) add('就醫日期沒填','_{2,}','cert-order-text');
  }else{
    var n=(txt.match(/_{2,}/g)||[]).length, sc=SCOPE[t], ask=sc&&!sc.edited();
    if(ask&&!sc.fresh()){
      if(sc.blocked()) out.push({msg:'仍要複製',find:'',id:id,go:'force'});
      sc.missing().forEach(function(x){ out.push({msg:x.msg,find:'',id:id,go:x.go}); });
    }
    else if(n) add(n+' 處沒填','_{2,}');
    if(sc&&sc.edited()&&sc.stale()) add('後來選的沒有帶入');
  }
  if(t==='opd'){
    var bt=(txt.match(/body temperature (-?[\d.]+)/)||[])[1];
    if(bt && (bt<34||bt>42)) add('體溫 '+bt+'℃，請確認','body temperature -?[\\d.]+');
  }
  OUT_IDS[t].forEach(function(b){
    if(outText[b]!=null && outText[b]!==outVal(b)) add('複製後又改過，記得重新複製','',b);
  });
  return out;
}
// 報告下方固定高度的提醒區；草稿還原會換掉整頁 HTML，所以用到時才確認有沒有
function repFoot(box){
  var f=box.querySelector('.rep-foot');
  if(!f){
    f=document.createElement('div'); f.className='rep-foot';
    box.querySelector('.rep-content').insertAdjacentElement('afterend',f);
  }
  var e=box.querySelector('.rep-edited'); if(e&&e.parentNode!==f) f.insertBefore(e,f.firstChild);
  return f;
}
function repFootAll(){ RD.querySelectorAll('.page .report-out').forEach(function(b){ if(b.querySelector('.rep-content')) repFoot(b); }); }
function repWarn(t){
  if(!OUT_IDS||!OUT_IDS[t]) return;
  var all=repIssues(t);
  if(SCOPE[t]) SCOPE[t].mark();
  OUT_IDS[t].forEach(function(id){
    var ta=RD.getElementById(id), box=ta&&ta.closest('.report-out'); if(!box) return;
    var list=all.filter(function(x){ return x.id===id; }), el=box.querySelector('.rep-warn');
    if(!list.length){ if(el) el.remove(); return; }
    if(!el){
      el=document.createElement('div'); el.className='rep-warn'; el.setAttribute('role','status');
      repFoot(box).appendChild(el);
    }
    var html=list.map(function(x){
      if(x.go) return '<button type="button" data-go="'+escHtml(x.go)+'">'+escHtml(x.msg)+'</button>';
      return x.find?'<button type="button" data-find="'+escHtml(x.find)+'">'+escHtml(x.msg)+'</button>':'<span>'+escHtml(x.msg)+'</span>';
    }).join('');
    if(el.dataset.now!==html){ el.dataset.now=html; el.innerHTML=html; }
  });
}
// 點提醒：在報告裡選到那個位置
RD.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('.rep-warn button'); if(!b) return;
  if(b.dataset.go){ SCOPE[phPage(b).id.slice(5)].go(b.dataset.go); return; }
  var ta=b.closest('.report-out').querySelector('.rep-content'), m=ta.value.match(new RegExp(b.dataset.find));
  if(!m) return;
  ta.focus({preventScroll:SPLIT_MQ.matches});
  ta.setSelectionRange(m.index,m.index+m[0].length);
  var lh=parseFloat(getComputedStyle(ta).lineHeight)||24, line=ta.value.slice(0,m.index).split('\n').length;
  if(ta.scrollHeight>ta.clientHeight) ta.scrollTop=Math.max(0,line*lh-ta.clientHeight/2);
});
// 在報告框裡自己選取複製，也算複製過
RD.addEventListener('copy',function(e){
  var t=e.target;
  if(!t || !t.classList || !t.classList.contains('rep-content')) return;
  outText[t.id]=t.value;
  Object.keys(OUT_IDS).forEach(function(p){ if(OUT_IDS[p].indexOf(t.id)>-1) repWarn(p); });
});

/* ── 換下一位病人 ──────────────────────────────────────────────
   按「下一位病人」前先在記憶體留一份快照（和草稿同格式，不寫進 localStorage），按錯可以復原。
   開始輸入下一位的內容後，快照立刻丟掉，不會把上一位的內容帶回來。
   其他工具還留著內容時一併提醒，可以一起清空。
   只聽按鈕點擊，不包 xxxClear：套用常用組合也會呼叫 xxxClear。 */
var blankText={}, undoSnap=null, undoSig='', undoArm=null, undoDone=[], undoNote=false;
function toolDirty(t){
  if(t==='cert') return !!outVal('cert-dx-text').trim() || outVal('cert-order-text')!==certOrderText([]);
  if(['-n','-id'].some(function(x){ return outVal(t+x).trim(); })) return true;
  if(t==='opd') return opdHasText(outNow(t));
  return blankText[t]!=null && outNow(t)!==blankText[t];
}
function toolUncopied(t){
  return OUT_IDS[t].some(function(id){
    var v=outVal(id);
    return v.trim() && v!==outText[id] && !(id==='cert-order-text' && v===certOrderText([]));
  });
}
function undoOthers(t){ return TOOL_ORDER.filter(function(x){ return x!==t && toolDirty(x); }); }
function undoSign(){
  return TOOL_ORDER.map(function(t){ return outNow(t)+'\n'+outVal(t+'-n')+'\n'+outVal(t+'-id'); }).join('\n\n');
}
function undoHide(){ RD.querySelectorAll('.undo-bar').forEach(function(b){ b.remove(); }); }
function undoDrop(){ undoSnap=null; undoDone=[]; undoHide(); }
function undoShow(t,note){
  undoHide(); undoNote=!!note;
  var rest=undoOthers(t), names=function(a){ return a.map(function(x){ return TOOL_NAMES[x]; }).join('、'); };
  if(!undoDone.length && !rest.length){ undoDrop(); return; }
  var b=document.createElement('div'); b.className='undo-bar'; b.setAttribute('role','status');
  b.innerHTML='<span>'+(undoDone.length?'已清空'+names(undoDone)+(note?'，剛才的內容還沒複製。':'。'):'')
    +(rest.length?names(rest)+'還留著內容。':'')+'</span>'
    +(rest.length?'<button type="button" class="ub-all">一起清空</button>':'')
    +(undoDone.length?'<button type="button" class="ub-undo">復原</button>':'');
  (repBox(t)||RD.getElementById('page-'+t)).appendChild(b);
  undoSig=undoSign();
}
function undoRestore(){
  if(!undoSnap) return;
  var asked=draftPending;   // 開啟時的「繼續編輯」還沒回答，復原後照樣問
  draftPending=undoSnap;
  undoDrop();
  draftRestore();
  if(asked){
    draftPending=asked;
    RD.getElementById('restore-bar').classList.add('on');
  }
  draftTouch();
  rdToast('已復原');
}
function undoClearRest(t){
  var rest=undoOthers(t), note=undoNote||rest.some(toolUncopied);   // 清空前先算，清完就看不出來了
  rest.forEach(function(x){ undoDone.push(x); window[x+'Clear'](); });
  undoShow(t,note);
}
RD.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('.page .btn-clr'); if(!b) return;
  var t=b.closest('.page').id.slice(5); if(!OUT_IDS[t]) return;
  var had=toolDirty(t);
  if(!had && (undoSnap || !undoOthers(t).length)) return;   // 連按兩次時，保留第一次的快照
  undoHide();
  undoSnap=JSON.parse(JSON.stringify(draftMake()));
  undoArm={tool:t, had:had, uncopied:had&&toolUncopied(t)};
},true);
RD.addEventListener('click',function(e){
  if(undoArm){
    var a=undoArm; undoArm=null;
    undoDone=a.had?[a.tool]:[];
    undoShow(a.tool,a.uncopied);
    return;
  }
  var b=e.target.closest&&e.target.closest('.undo-bar button');
  if(!b){ undoCheck(); return; }
  if(b.classList.contains('ub-undo')) undoRestore(); else undoClearRest(b.closest('.page').id.slice(5));
});
function undoCheck(){ if(undoSnap && undoSign()!==undoSig) undoDrop(); }
RD.addEventListener('input',undoCheck);
RD.addEventListener('change',undoCheck);

/* ── 過夜沒關分頁 ──────────────────────────────────────────────
   日期只在開啟時帶入，隔天直接看診會印成昨天。換日時把沒有內容的工具改成今天；
   已經有內容、或日期手動改過的不動。 */
var dayNow=localToday();
function dayRoll(now){
  now=now||new Date();
  var today=localToday(now), prev=dayNow;
  if(today===prev) return;
  dayNow=today;
  ['abd','thy','car','egd','cfs'].forEach(function(t){
    var d=RD.getElementById(t+'-d');
    if(d && d.value===prev && !toolDirty(t)) d.value=today;
  });
  var p=prev.split('-').map(Number);
  if(!toolDirty('cert') && +outVal('cert-yr')===p[0]-1911 && +outVal('cert-mo')===p[1] && +outVal('cert-day')===p[2]){
    certInitDate(now); certRenderOrder();
  }
}
setInterval(function(){ dayRoll(); },60000);
document.addEventListener('visibilitychange',function(){ if(!document.hidden) dayRoll(); });

/* ── 提示訊息 ─────────────────────────────────────────────── */
var toastTimer=null;
function rdToast(msg,isErr){   // isErr：true 是錯誤，'warn' 是提醒
  var el=RD.getElementById('toast'); if(!el) return;
  el.textContent=msg;
  el.classList.toggle('err',isErr===true);
  el.classList.toggle('warn',isErr==='warn');
  // 復原列固定在畫面下緣時（窄螢幕、診斷書），訊息往上讓開
  var ub=[].find.call(RD.querySelectorAll('.undo-bar'),function(b){ return b.offsetHeight && getComputedStyle(b).position==='fixed'; });
  el.style.bottom=ub?(ub.offsetHeight+26)+'px':'';
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){ el.classList.remove('on'); },isErr?3600:1800);
}
var _doCopyBase=_doCopy;
_doCopy=function(text,onOk,onFail){
  var t=currentTool, id=(OUT_IDS[t]||[]).find(function(x){ return outVal(x)===text; });
  _doCopyBase(text,
    function(){
      if(onOk) onOk();
      if(id) outText[id]=text;
      var left=id?repIssues(t).filter(function(x){ return x.id===id; }):[];
      if(id) repWarn(t);
      if(left.length) rdToast('已複製。提醒：'+left.map(function(x){ return x.msg; }).join('；'),'warn');
      else rdToast('已複製，可以貼進 HIS');
    },
    function(){ if(onFail) onFail(); rdToast('複製失敗，請在報告框內全選後手動複製',true); });
};

/* ── 快捷鍵（由工作台的 hub.js 在 Dr. Lin 分頁時呼叫，用到這次按鍵就回傳 true）──
   報告首頁按上下鍵選報告，Enter 開啟（KB_SEL 處理）
   Ctrl／⌘＋Enter：複製目前工具的報告；診斷書是複製診斷，加按 Shift 複製醫囑 */
var TOOL_ORDER=['abd','thy','car','egd','cfs','opd','cert'];
function DRLIN_KEY(e){
  if(currentTool==='cover' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key==='ArrowDown' || e.key==='ArrowUp') && !typingInField(e)){
    e.preventDefault();
    var rows=[].slice.call(RD.querySelectorAll('#page-cover .tc')), i=rows.indexOf(RD.activeElement);
    rows[i<0 ? 0 : (i+(e.key==='ArrowDown' ? 1 : rows.length-1))%rows.length].focus();
    return true;
  }
  if((e.ctrlKey||e.metaKey) && e.key==='Enter' && !e.isComposing && e.keyCode!==229){
    var p=currentTool;
    if(p==='cover') return false;
    if(p==='opd'){ e.preventDefault(); opdCopyNote(); }
    else if(REP_OUT[p]){ e.preventDefault(); copyRpt(REP_OUT[p]); }
    else if(p==='cert'){
      e.preventDefault();
      var c=e.shiftKey?'cert-order':'cert-dx';
      certCopyField(c+'-text',RD.querySelector('#'+c+'-rpt .btn-copy'));
    }
  }
  return e.defaultPrevented;
}
/* Dr. Lin 分頁正在畫面上（沒有被封面蓋住） */
function rdActive(){ return main.dataset.view==='drlin' && cover.hidden; }

/* ── Esc 返回上一層 ───────────────────────────────────────────
   第一層：游標在輸入框裡，Esc 先離開輸入框（打字時不會被誤觸跳頁）。
   第二層：在 Dr. Lin 的報告，Esc 回報告首頁。
   已在首頁或在超音波就回傳 false，由工作台叫出封面。
   換頁也記進瀏覽器歷史，滑鼠側鍵、瀏覽器「上一頁」一樣能返回。 */
function DRLIN_BACK(){
  var a=RD.activeElement;
  if(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)){ a.blur(); RB.focus({preventScroll:true}); return true; }
  if(currentTool!=='cover' && US_TOOLS.indexOf(currentTool)<0){ showCover(); return true; }
  return false;
}
window.addEventListener('popstate',function(e){
  if(!rdActive()) return;
  var id=e.state && e.state.tool;
  if(!id || !RD.getElementById('page-'+id)){ if(US_TOOLS.indexOf(currentTool)>-1){ openCover(); return; } id='cover'; }
  navFromHistory=true;
  try{ showPage(id); }finally{ navFromHistory=false; }
});

/* ── 字級切換：標準／大／特大，只記在這台電腦 ───────────────── */
var FS_KEY='ytlin-report-fs';
function setFontScale(v){
  RD.host.style.setProperty('--fs',v);
  if(typeof fitColumns==='function') requestAnimationFrame(fitColumns);
  RD.querySelectorAll('.fs-switch button').forEach(function(b){
    b.classList.toggle('on',+b.dataset.fs===+v);
  });
  try{ localStorage.setItem(FS_KEY,String(v)); }catch(e){}
}
function initFontScale(){
  var v=1.12;
  try{ var s=parseFloat(localStorage.getItem(FS_KEY)); if([1,1.12,1.25].indexOf(s)>-1) v=s; }catch(e){}
  setFontScale(v);
}

/* ── 片語區分兩欄 ─────────────────────────────────────────────
   把各工具的 .section 依序分到左右兩欄，以片語數量估算份量，左右大約各半。
   順序不變：左欄由上往下讀完，再讀右欄。窄螢幕時兩欄用 display:contents 還原成單欄。
   已分過欄（例如草稿還原回來的頁面）就不再處理。 */
function layoutSections(){
  setTimeout(foldFreeText,0);
  RD.querySelectorAll('.main-content').forEach(function(mc){
    if(mc.querySelector(':scope>.sec-flow')) return;
    var secs=Array.prototype.filter.call(mc.children,function(c){ return c.classList.contains('section')||c.classList.contains('ind-bar'); });
    if(secs.length<2) return;
    var flow=document.createElement('div'); flow.className='sec-flow';
    var cols=document.createElement('div'); cols.className='sec-cols';
    flow.appendChild(cols); mc.insertBefore(flow,secs[0]);
    secs.forEach(function(sec){ cols.appendChild(sec); });
    // 有欄位計畫的頁面（data-col-plan：以 | 分欄、空白分段落）照計畫排固定欄，不用自動分欄
    var plan=mc.closest('[data-col-plan]');
    if(plan){
      cols.classList.add('planned');
      plan.dataset.colPlan.split('|').forEach(function(ids){
        var c=document.createElement('div'); c.className='sec-col'; cols.appendChild(c);
        ids.trim().split(/\s+/).forEach(function(id){ var e=RD.getElementById(id); if(e) c.appendChild(e); });
      });
      secs.forEach(function(sec){ if(sec.parentNode===cols) cols.lastChild.appendChild(sec); });
    }
  });
}

/* ── 自由輸入欄摺疊（門診病歷與診斷書除外） ──────────────────────
   每個 .ot-field 與適應症的自由輸入框，平常只顯示一顆按鈕；點了在按鈕下方浮出輸入框，
   離開輸入框就收起。輸入框本身（id、內容）不變，報告產生的程式不用改。可重複執行（草稿還原後再跑一次）。 */
function foldLabel(f){
  var l=f.querySelector(':scope>label'); return f.dataset.foldName||(l?l.textContent.trim():'Other');
}
function foldRefresh(f){
  var b=f.querySelector(':scope>.ot-btn'), x=f.querySelector(':scope>textarea, :scope>input'); if(!b||!x) return;
  var v=x.value.trim().replace(/\s+/g,' ');
  b.textContent=v ? foldLabel(f)+'：'+v : '＋ '+foldLabel(f);
  b.classList.toggle('has',!!v);
}
function foldFreeText(){
  RD.querySelectorAll('.ind-free').forEach(function(x){
    if(x.closest('#page-opd, #page-cert')||x.parentNode.classList.contains('fold')) return;
    var w=document.createElement('div'); w.className='fold'; w.dataset.foldName='其他適應症';
    x.parentNode.insertBefore(w,x); w.appendChild(x);
  });
  RD.querySelectorAll('.ot-field').forEach(function(f){
    if(f.closest('#page-opd, #page-cert')) return;
    f.classList.add('fold');
  });
  RD.querySelectorAll('.fold').forEach(function(f){
    f.classList.remove('open');
    if(!f.querySelector(':scope>.ot-btn')){
      var b=document.createElement('button'); b.type='button'; b.className='ot-btn';
      var x=f.querySelector(':scope>textarea, :scope>input'); f.insertBefore(b,x);
    }
    foldRefresh(f);
  });
}
function foldPlace(f){
  var b=f.querySelector(':scope>.ot-btn'), x=f.querySelector(':scope>textarea, :scope>input');
  var r=b.getBoundingClientRect(), w=x.offsetWidth||480, h=x.offsetHeight||140;
  var ro=RD.querySelector('.page.visible .report-out'), lim=ro?ro.getBoundingClientRect().left-8:window.innerWidth-8;
  if(lim-w<8) lim=window.innerWidth-8;
  var y=r.bottom+4; if(y+h>window.innerHeight-8) y=Math.max(8,r.top-h-4);
  x.style.left=Math.min(Math.max(8,r.left),lim-w)+'px'; x.style.top=y+'px';
}
function foldClose(f){ f.classList.remove('open'); var x=f.querySelector(':scope>textarea, :scope>input'); if(x){ x.style.left=''; x.style.top=''; } foldRefresh(f); }
RD.addEventListener('mousedown',function(e){
  // 輸入框開著時按自己的按鈕：不讓輸入框先失焦，交給 click 收起
  var b=e.target.closest&&e.target.closest('.ot-btn'); if(b&&b.parentNode.classList.contains('open')) e.preventDefault();
});
RD.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('.ot-btn');
  if(b){
    var f=b.parentNode;
    if(f.classList.contains('open')){ foldClose(f); return; }
    RD.querySelectorAll('.fold.open').forEach(foldClose);
    f.classList.add('open'); foldPlace(f);
    var x=f.querySelector(':scope>textarea, :scope>input'); x.focus(); x.setSelectionRange&&x.setSelectionRange(x.value.length,x.value.length);
    return;
  }
  // 「下一位病人」等程式清空欄位後，按鈕上的文字跟著更新
  setTimeout(function(){ RD.querySelectorAll('.fold:not(.open)').forEach(foldRefresh); },0);
});
RD.addEventListener('focusout',function(e){
  var f=e.target.parentNode; if(!f||!f.classList||!f.classList.contains('fold')||!f.classList.contains('open')) return;
  setTimeout(function(){ if(!f.contains(RD.activeElement)) foldClose(f); },0);
});
RD.addEventListener('keydown',function(e){
  // Enter 在單行輸入框直接收起（注音選字中的 Enter 不算）
  if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229&&e.target.matches&&e.target.matches('.fold.open>input')){ e.preventDefault(); e.target.blur(); }
});
function foldReplace(){ RD.querySelectorAll('.fold.open').forEach(foldPlace); }
window.addEventListener('resize',function(){ foldReplace(); setTimeout(foldReplace,200); });
RD.addEventListener('scroll',foldReplace,true);
/* 一頁版面：段落不拆開、照順序分成 3 至 5 欄，挑最高那欄最矮的分法；
   一般間距塞不下就改緊湊間距（.cmp，只縮留白，字級不變）再算一次；還是塞不下才片語區上下捲動。
   有欄位計畫的頁面（胃鏡）欄數固定，只判斷要不要緊湊間距。 */
// 同一種視窗大小與字級只算一次，之後沿用：點片語、清空、套用組合後欄位都不搬家
var fitMemo={};
var FIT_MQ=window.matchMedia('(min-width:1280px)');
function fitSplit(h,k){
  // h 依序切成 k 段，回傳 [最高段, 各段起點]；段落最多 10 個左右，直接窮舉
  var best=[Infinity,null];
  (function rec(i,left,mx,starts){
    if(left===1){ var s=0; for(var j=i;j<h.length;j++) s+=h[j]; s=Math.max(mx,s); if(s<best[0]) best=[s,starts.concat(i)]; return; }
    var t=0; for(var j=i;j<=h.length-left;j++){ t+=h[j]; if(Math.max(mx,t)>=best[0]) break; rec(j+1,left-1,Math.max(mx,t),starts.concat(i)); }
  })(0,Math.min(k,h.length),0,[]);
  return best;
}
function fitColumns(){
  var cols=RD.querySelector('.page.visible .sec-cols');
  if(!cols) return;
  var planned=cols.classList.contains('planned'), flow=cols.parentNode, secs=[].slice.call(cols.children);
  var key=[currentTool,window.innerWidth,window.innerHeight,getComputedStyle(RD.host).getPropertyValue('--fs')].join('|'), memo=fitMemo[key];
  cols.classList.remove('scroll','cmp');
  if(!planned) secs.forEach(function(s){ s.style.breakBefore=''; });
  if(!FIT_MQ.matches){ if(!planned) cols.style.columnCount=''; return; }
  if(memo){
    cols.classList.toggle('cmp',memo.cmp);
    if(!planned) fitApply(cols,secs,memo.pick);
    return;
  }
  if(planned){
    if(flow.scrollHeight>flow.clientHeight+2) cols.classList.add('cmp');
    fitMemo[key]={cmp:cols.classList.contains('cmp')};
    return;
  }
  // 每欄至少約 210px（隨字級放大），太窄時片語與標題擠成好幾行，寧可少一欄
  var fs=parseFloat(getComputedStyle(RD.host).getPropertyValue('--fs'))||1;
  var kmax=Math.max(3,Math.min(5,Math.floor((cols.clientWidth+12)/(210*fs+12))));
  var avail=flow.clientHeight, pick=null;
  for(var c=0;c<2&&!pick;c++){
    cols.classList.toggle('cmp',c===1);
    var cand=null;
    for(var k=3;k<=kmax;k++){
      // 每段各占一欄，量出這個欄寬下各段的高度（含下方間距）
      cols.style.columnCount=k;
      secs.forEach(function(s){ s.style.breakBefore='column'; });
      var h=secs.map(function(s){ return s.offsetHeight+(parseFloat(getComputedStyle(s).marginBottom)||0); });
      var r=fitSplit(h,k);
      if(!cand||r[0]<cand.h) cand={k:k,h:r[0],starts:r[1]};
    }
    if(cand.h<=avail+2||c===1) pick=cand;
  }
  fitMemo[key]={cmp:cols.classList.contains('cmp'),pick:pick};
  fitApply(cols,secs,pick);
}
function fitApply(cols,secs,pick){
  cols.style.columnCount=pick.k;
  secs.forEach(function(s,i){ s.style.breakBefore=(i>0&&pick.starts.indexOf(i)>-1)?'column':''; });
}
// 字型載入後字寬會變，重新量一次
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){ fitMemo={}; fitColumns(); });
/* 細項面板浮出：面板打開（JS 把 display 改成 block）時，移到觸發片語旁邊。
   點面板外面、按「完成」或 Esc 只是收起，選的內容保留；再點觸發片語就叫回來。
   面板顯示中再點觸發片語，維持原本「關閉並清除」的行為。 */
/* 觸發片語通常是面板的前一個元素；結節、斑塊工作區另用 data-pop-trigger 指定 */
function popTrig(p){ return p.dataset.popTrigger ? RD.getElementById(p.dataset.popTrigger) : p.previousElementSibling; }
function popOf(t){
  if(!t) return null;
  var n=t.nextElementSibling; if(n && /-panel$/.test(n.id)) return n;
  return t.id ? RD.querySelector('[data-pop-trigger="'+t.id+'"]') : null;
}
var POP_SEL='.section [id$="-panel"], .section [data-pop-trigger]';
function popOpen(p){ return !!p.style.display && p.style.display!=='none'; }
function popPlace(p){
  var t=popTrig(p); if(!t) return;
  var r=t.getBoundingClientRect(), w=p.offsetWidth||460, h=p.offsetHeight||200;
  // 右邊界停在報告欄左側，不蓋住報告預覽
  var ro=RD.querySelector('.page.visible .report-out'), lim=ro?ro.getBoundingClientRect().left-8:window.innerWidth-8;
  if(lim-w<8) lim=window.innerWidth-8;
  var x=Math.min(Math.max(8,r.left), lim-w);
  // 先放下方，再放上方；都放不下就貼著畫面下緣往上排，盡量不蓋住上方兩排工具列
  var bar=RD.querySelector('.page.visible .sidebar')||RD.querySelector('.topnav'), top=bar?bar.getBoundingClientRect().bottom+6:8, end=window.innerHeight-8;
  var y=r.bottom+6;
  if(y+h>end) y=r.top-h-6>=top?r.top-h-6:Math.max(8,end-h);
  p.style.left=x+'px'; p.style.top=y+'px';
}
function popSync(p){
  var t=popTrig(p), on=popOpen(p);
  p.classList.toggle('pop-panel',on);
  if(!on){ p.classList.remove('pop-min'); if(t) t.classList.remove('pop-has'); return; }
  if(!p.querySelector(':scope>.pop-done')){
    var b=document.createElement('button'); b.type='button'; b.className='pop-done'; b.textContent='完成';
    b.addEventListener('click',function(e){ e.stopPropagation(); popMin(p); });
    p.appendChild(b);
  }
  if(!p.classList.contains('pop-min')){
    RD.querySelectorAll('.pop-panel:not(.pop-min)').forEach(function(o){ if(o!==p) popMin(o); });
    popPlace(p);
  }
}
function popMin(p){ p.classList.add('pop-min'); var t=popTrig(p); if(t) t.classList.add('pop-has'); }
function popInit(){
  // 監聽整個 body：草稿還原會整頁換掉 HTML，個別掛在面板上的監聽會失效
  var allPanels=function(){ return RD.querySelectorAll(POP_SEL); };
  new MutationObserver(function(list){ list.forEach(function(m){
    var p=m.target; if(!p.matches(POP_SEL)) return;
    if(m.oldValue!==p.getAttribute('style')) popSync(p);
  }); }).observe(RB,{subtree:true,attributes:true,attributeFilter:['style'],attributeOldValue:true});
  // 收起中的面板：點觸發片語只叫回來，不執行原本的關閉清除
  RD.addEventListener('click',function(e){
    var t=e.target.closest&&e.target.closest('.ftag'); var p=popOf(t);
    if(p && p.classList.contains('pop-min')){
      e.stopPropagation(); e.preventDefault();
      p.classList.remove('pop-min'); t.classList.remove('pop-has'); popSync(p); return;
    }
    if(!e.target.isConnected) return;
    RD.querySelectorAll('.pop-panel:not(.pop-min)').forEach(function(o){
      if(!o.contains(e.target) && popTrig(o)!==t) popMin(o);
    });
  },true);
  document.addEventListener('keydown',function(e){
    if(e.key!=='Escape' || e.defaultPrevented || !rdActive()) return;
    var o=RD.querySelector('.pop-panel:not(.pop-min)');
    if(o){ popMin(o); e.preventDefault(); }
  },true);
  // 頁面捲動時面板跟著觸發片語走
  RD.addEventListener('scroll',function(e){
    if(e.target.closest&&e.target.closest('.pop-panel')) return;
    RD.querySelectorAll('.pop-panel:not(.pop-min)').forEach(popPlace);
  },true);
  window.addEventListener('resize',function(){ allPanels().forEach(popSync); fitColumns(); });
  if(FIT_MQ.addEventListener) FIT_MQ.addEventListener('change',function(){ allPanels().forEach(popSync); fitColumns(); });
  // 自由輸入有字時保持展開
  RD.addEventListener('input',function(e){ if(e.target.matches&&e.target.matches('.ot-field textarea')) e.target.classList.toggle('has-text',!!e.target.value.trim()); });
}


/* ── 首頁卡片的段落捷徑 ───────────────────────────────────────
   從各工具的段落導覽自動產生，點了直接開工具並捲到那一段（例：腹部超音波 → Kidneys）。
   每次都整個重建，草稿還原回來的首頁也不會重複。 */
function buildCoverShortcuts(){
  RD.querySelectorAll('#page-cover .tc').forEach(function(card){
    var m=(card.getAttribute('onclick')||'').match(/showTool\('(\w+)'\)/);
    if(!m) return;
    var tool=m[1], old=card.querySelector('.tc-secs');
    if(old) old.parentNode.removeChild(old);
    var items=RD.querySelectorAll('#page-'+tool+' .nav-list .nav-item');
    if(!items.length) return;
    var box=document.createElement('div'); box.className='tc-secs';
    Array.prototype.forEach.call(items,function(it,i){
      var label=(it.textContent||'').replace(/^\s*\S+\s+/,'').trim();
      var chip=document.createElement('span');
      chip.className='tc-sec'; chip.textContent=label;
      chip.setAttribute('onclick',"event.stopPropagation();openSection('"+tool+"',"+i+")");
      box.appendChild(chip);
    });
    card.insertBefore(box,card.querySelector('.tc-arr'));
  });
}
function openSection(tool,i){
  showTool(tool);
  var it=RD.querySelectorAll('#page-'+tool+' .nav-list .nav-item')[i];
  if(it) setTimeout(function(){ it.click(); },30);
}

function rdInit(){
  rdInitTools();
  layoutSections();
  repFootAll();
  popInit();
  buildCoverShortcuts();
  initFontScale();
  stampKeyboard(RD);
  comboButtons();
  setTimeout(comboCapture,0);
  draftOffer();
  repInitPreviews();
  Object.keys(REP_OUT).forEach(function(p){ blankText[p]=outNow(p); });

  /* 動態產生的片語標籤（+ Add lesion 等）也要能用鍵盤 */
  if(window.MutationObserver){
    new MutationObserver(function(muts){
      muts.forEach(function(m){
        Array.prototype.forEach.call(m.addedNodes,function(n){
          if(n.nodeType!==1) return;
          if(n.matches&&n.matches(KB_SEL)){
            if(!n.hasAttribute('tabindex')) n.setAttribute('tabindex','0');
            if(!n.hasAttribute('role')) n.setAttribute('role','button');
          }
          stampKeyboard(n);
        });
      });
    }).observe(RB,{childList:true,subtree:true});
  }

}
rdInit();
