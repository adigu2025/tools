/* Dr. Lin 區：七個報告工具（腹超、甲狀腺、頸動脈、胃鏡、大腸鏡、門診病歷、診斷書）。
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
function indTag(el){
  el.classList.toggle('sel');
  var fn=COMBO_PREVIEW[phPage(el).id.slice(5)];
  if(fn) window[fn]();
}
function getIndication(prefix){
  const tags=[...RD.querySelectorAll(`#ind-bar-${prefix} .ind-tag.sel`)].map(t=>t.dataset.val);
  const free=RD.getElementById(`ind-free-${prefix}`)?.value.trim()||'';
  return [...tags,...(free?[free]:[])].join('; ');
}
var currentTool='cover';
function showPage(id){
  var cp=RD.getElementById('combo-pop'); if(cp&&!cp.hidden){ cp.hidden=true; RD.querySelectorAll('.btn-combo').forEach(function(b){ b.setAttribute('aria-expanded','false'); }); }
  RD.querySelectorAll('.page').forEach(p=>p.classList.remove('visible','with-banner'));
  RD.getElementById('page-'+id).classList.add('visible');
  RD.querySelectorAll('.tt').forEach(function(t){var on=t.dataset.tool===id;t.classList.toggle('on',on);if(on)t.setAttribute('aria-current','page');else t.removeAttribute('aria-current');});
  var changed=currentTool!==id;
  currentTool=id;
  RB.scrollTop=0;
  if(typeof fitColumns==='function') fitColumns();   // 同一個畫面就排好，不可以先出現單欄再重排
  if(changed && !navFromHistory){ try{ history.pushState({tool:id},''); }catch(e){} }
}
var navFromHistory=false;
function showCover(){showPage('cover')}
function showTool(id){showPage(id)}
function tSec(id){RD.getElementById(id).classList.toggle('open')}

var abdRecoSel = [];
var thyRecoSel = [];
var carRecoSel = [];

function _recoTag(el, arr, stId, previewFn) {
  var v=el.dataset.val, lv=el.dataset.lvl||'ok', idx=arr.indexOf(v);
  if(idx>-1){arr.splice(idx,1);el.classList.remove('sel-ok','sel-warn','sel-danger');}
  else{arr.push(v);el.classList.add('sel-'+lv);}
  var st=RD.getElementById(stId);
  if(st){st.textContent=arr.length?'SET':'—';st.className='sec-status'+(arr.length?' normal':'');}
  previewFn();
}
// 腹超選正常：關閉同一個正常值底下的簡單病灶面板；膽囊正常另外關閉結石、瘜肉、膽囊炎面板
function abdNormalReset(org,normalVal){
  Object.keys(abdSimpleCfg).forEach(function(sid){
    var sc=abdSimpleCfg[sid];
    if(sc.normalVal!==normalVal)return;
    abdPlusItems[sid]=[];
    var p=gEl(sid+'-panel');if(p)p.style.display='none';
    clrCls(gEl('ftag-'+sid.toLowerCase()+'-btn'));
    var li=gEl(sid+'-list');if(li)li.innerHTML='';
    delete aS[org]['__'+sid+'__'];
  });
  if(org==='gb'&&normalVal==='gallbladder normal'){
    Object.keys(aS.gb).forEach(function(k){
      if(/^__(GBSTONE|GBPOLY|GBCHOL)__/.test(k))delete aS.gb[k];
    });
    ['gbstone-panel','gbpoly-panel','gbchol-panel'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
    ['ftag-gbstone-btn','ftag-gbpoly-btn','ftag-gbchol-btn','gbchol-acute','gbchol-chronic'].forEach(function(id){clrCls(gEl(id));});
    gbStoneItems=[];gbCholType=null;gbPolyItems=[];
    ['gbstone-list','gbpoly-list'].forEach(function(id){var l=gEl(id);if(l)l.innerHTML='';});
  }
}
// 胃鏡選正常：關閉該段（食道、胃、十二指腸）所有細項面板並清空內容
function egdNormalReset(grp){
  if(grp==='esoph'){
    Object.keys(eFillCfg).forEach(function(k){
      var c=eFillCfg[k];var p=gEl(c.panel);if(p)p.style.display='none';
      clrCls(gEl(c.btn));c.inputs.forEach(function(id){var e=gEl(id);if(e)e.value='';});
    });
    removeFillVal('__EULCER__');removeFillVal('__EPOLYP__');
    // Reset EGD ml V2 esoph panels
    ['eulcer','epolyp'].forEach(function(id){
      egdMlState[id]={lesions:[],activeIdx:0};
      var p=RD.getElementById(id+'-panel');if(p)p.style.display='none';
      clrCls(RD.getElementById('ftag-'+id+'-btn'));
      ['tabs','panels'].forEach(function(s){var e=RD.getElementById(id+'-'+s);if(e)e.innerHTML='';});
    });
    // Close LA panel and clear grade
    var laP=gEl('la-panel');if(laP)laP.style.display='none';
    if(laGrade){removeFillVal('Mucosal breaks');laGrade=null;}
    clrCls(gEl('ftag-la-btn'));['la-A','la-B','la-C','la-D'].forEach(function(id){clrCls(gEl(id));});
    // Close eca panel
    var ecaP=gEl('eca-panel');if(ecaP)ecaP.style.display='none';
    if(ecaType){removeEcaFromSel();ecaType=null;}
    clrCls(gEl('ftag-eca-btn'));['eca-semi','eca-adv','eca-steno'].forEach(function(id){clrCls(gEl(id));});
    ['eca-sub-semi','eca-sub-adv','eca-sub-steno'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
    // Close eatyp panel
    var eatypP=gEl('eatyp-panel');if(eatypP)eatypP.style.display='none';
    clrCls(gEl('ftag-eatyp-btn'));
  }
  if(grp==='stomach'){
    Object.keys(sFillCfg).forEach(function(k){
      var c=sFillCfg[k];var p=gEl(c.panel);if(p)p.style.display='none';
      clrCls(gEl(c.btn));c.inputs.forEach(function(id){var e=gEl(id);if(e)e.value='';});
    });
    removeStomachFill('__ULCER__');removeStomachFill('__GPOLYP__');removeStomachFill('__OGAST__');
    // Reset EGD ml V2 stomach panels
    ['ulcer','gpolyp'].forEach(function(id){
      egdMlState[id]={lesions:[],activeIdx:0};
      var p=RD.getElementById(id+'-panel');if(p)p.style.display='none';
      clrCls(RD.getElementById('ftag-'+id+'-btn'));
      ['tabs','panels'].forEach(function(s){var e=RD.getElementById(id+'-'+s);if(e)e.innerHTML='';});
    });
    oGastType=null;oGastKTReset();var ogp=gEl('ogastritis-panel');if(ogp)ogp.style.display='none';
    clrCls(gEl('ftag-ogastritis-btn'));
    ['ogast-chronic','ogast-atrophic','ogast-bile','ogast-hemorrhagic'].forEach(function(id){clrCls(gEl(id));});
  }
  if(grp==='duo'){
    removeDuoFill('__DULCER__');removeDuoFill('__DPOLYP__');
    // Reset EGD ml V2 duo panels
    ['dulcer','dpolyp'].forEach(function(id){
      egdMlState[id]={lesions:[],activeIdx:0};
      var p=RD.getElementById(id+'-panel');if(p)p.style.display='none';
      clrCls(RD.getElementById('ftag-'+id+'-btn'));
      ['tabs','panels'].forEach(function(s){var e=RD.getElementById(id+'-'+s);if(e)e.innerHTML='';});
    });
  }
}
/* ── 共用片語引擎 ─────────────────────────────────────────────
   腹超、甲狀腺、頸動脈、胃鏡、大腸鏡的片語按鈕共用三個函式：
     tag(el, 段落)                    點一下選、再點取消
     tagEx(el, 段落, 群組[, 正常值])   同一個 data-group 只能選一個；有給正常值就順便取消它
     tagMutex(el, 段落, 正常值)        選了異常就取消同段的「正常」
   工具由按鈕所在頁面判斷；段落給 null 時讀按鈕的 data-org（甲狀腺）。
   各工具只差在狀態存在哪裡，寫在下面的 PH 轉接表。 */
var SEL_CLS=['sel-ok','sel-warn','sel-danger'];
function isSel(el){ return !!el && SEL_CLS.some(function(c){ return el.classList.contains(c); }); }
// 存成 {片語: 等級}
function phMap(get,upd,prev,more){ return Object.assign({
  lvl:function(el){ return el.dataset.lvl; },
  on:function(el){ return isSel(el); },
  add:function(g,v,l){ get()[g][v]=l; },
  del:function(g,v){ delete get()[g][v]; },
  // 清掉同段除了 keep 以外的片語；有 re 時只清符合的
  clearExcept:function(pg,g,keep,re){
    Object.keys(get()[g]).forEach(function(v){
      if(v===keep||(re&&!re.test(v))) return;
      delete get()[g][v];
      pg.querySelectorAll('.ftag[data-val="'+v+'"]').forEach(clrCls);
    });
  },
  done:function(g){ upd(g); prev(); }
},more||{}); }
// 存成陣列；胃鏡另外記片語的顯示文字
function phArr(get,text,upd,prev,sec,more){ return Object.assign({
  lvl:function(el){ return el.dataset.lvl||'ok'; },
  on:function(el,g){ return get()[g].indexOf(el.dataset.val)>-1; },
  add:function(g,v,l,el){ get()[g].push(v); if(text) text()[g][v]=el.dataset.label||el.innerText.trim(); },
  del:function(g,v){ var a=get()[g],i=a.indexOf(v); if(i>-1){ a.splice(i,1); if(text) delete text()[g][v]; } },
  clearExcept:function(pg,g,keep){
    var a=get()[g];
    for(var i=a.length-1;i>=0;i--) if(a[i]!==keep){ if(text) delete text()[g][a[i]]; a.splice(i,1); }
    pg.querySelectorAll('[data-grp="'+g+'"], #'+sec+g+' .ftag').forEach(function(e){ if(e.dataset.val!==keep) clrCls(e); });
  },
  done:function(g){ upd(g); prev(); }
},more||{}); }
var PH={
  abd:phMap(function(){return aS;},function(g){aUpdSt(g);},function(){abdAutoPreview();},{
    // 已勾膽囊切除：膽囊（不含膽管）的異常片語點不下去，閃紅框提示
    guard:function(el,g){
      if(g==='gb'&&gbIsPostChole()&&gbIsGbVal(el.dataset.val)){
        flash(el); return false;
      }
      return true;
    },
    onNormal:abdNormalReset}),
  thy:phMap(function(){return tS;},function(g){tUpdSt(g);},function(){thyAutoPreview();},{
    // 甲狀腺選正常：關閉囊腫面板
    onNormal:function(g){
      if(g!=='gland'||!thyCystItems||!thyCystItems.length) return;
      thyCystItems=[]; delete tS.gland['__THYCYST__'];
      var p=gEl('thycyst-panel'); if(p) p.style.display='none';
      clrCls(gEl('ftag-thycyst-btn')); var li=gEl('thycyst-list'); if(li) li.innerHTML='';
    }}),
  car:phMap(function(){return cS;},function(g){cUpdSt(g);},function(){carAutoPreview();},{
    // 有 prefix 時（IMT、ICA 狹窄），同一組互斥片語的外觀也一起清掉
    onNormal:function(g,normalVal,re){
      if(re) RD.querySelectorAll('#page-car .ftag[data-group]').forEach(function(e){ if(re.test(e.dataset.val||'')) clrCls(e); });
    }}),
  egd:phArr(function(){return egdSel;},function(){return egdSelText;},function(g){egdUpdStatus(g);},function(){egdAutoPreview();},'esec-',{onNormal:egdNormalReset}),
  cfs:phArr(function(){return cfsSel;},null,function(g){cfsUpdStatus(g);},function(){cfsAutoPreview();},'csec-',{
    onNormal:function(g){
      if(g!=='rectum') return;
      clearHemoState();
      var hp=gEl('hemo-panel'); if(hp) hp.style.display='none';
      clrCfsSel(gEl('ftag-hemo-btn'));
    },
    // 選了迴腸異常，也要取消「未進入迴腸」
    alsoNormal:{term:['terminal ileum not intubated']},
    // 醫師手動點追蹤間隔後，不再依瘜肉自動改
    afterEx:function(el,group){
      if(group==='cfs-repeat'&&!cfsRepeatAuto){ cfsRepeatManual=true; var h=gEl('cfs-repeat-hint'); if(h) h.hidden=true; }
    }})
};
function phPage(el){ return el.closest('.page'); }
/* tagNormal(el, 段落, 正常值[, prefix])：選「正常」時先清掉同段的異常與細項面板再選；
   prefix 是正規式字串，只清掉符合的異常（例如同一段裡只清 IMT 相關）。已選時再點就是取消。 */
function tagNormal(el,g,normalVal,prefix){
  var pg=phPage(el), S=PH[pg.id.slice(5)]; g=g||el.dataset.org;
  if(isSel(el)){ tag(el,g); return; }
  if(S.guard && !S.guard(el,g)) return;
  var re=prefix?new RegExp(prefix,'i'):null;
  S.clearExcept(pg,g,normalVal,re);
  if(S.onNormal) S.onNormal(g,normalVal,re);
  tag(el,g);
}
function tag(el,g){
  var S=PH[phPage(el).id.slice(5)], v=el.dataset.val; g=g||el.dataset.org;
  if(S.on(el,g)){ clrCls(el); S.del(g,v); }
  else { var l=S.lvl(el); el.classList.add('sel-'+l); S.add(g,v,l,el); }
  S.done(g);
}
function tagEx(el,g,group,normalVal){
  var pg=phPage(el), S=PH[pg.id.slice(5)], was=isSel(el); g=g||el.dataset.org;
  pg.querySelectorAll('[data-group="'+group+'"]').forEach(function(e){ clrCls(e); S.del(g,e.dataset.val); });
  if(!was){
    var l=S.lvl(el); el.classList.add('sel-'+l); S.add(g,el.dataset.val,l,el);
    if(normalVal){ pg.querySelectorAll('.ftag[data-val="'+normalVal+'"]').forEach(clrCls); S.del(g,normalVal); }
  }
  if(S.afterEx) S.afterEx(el,group);
  S.done(g);
}
function tagMutex(el,g,normalVal){
  var pg=phPage(el), S=PH[pg.id.slice(5)]; g=g||el.dataset.org;
  if(S.guard && !S.guard(el,g)) return;
  tag(el,g);
  if(!isSel(el)) return;
  [normalVal].concat((S.alsoNormal||{})[g]||[]).forEach(function(v){
    pg.querySelectorAll('.ftag[data-val="'+v+'"]').forEach(clrCls); S.del(g,v);
  });
  S.done(g);
}

function abdRecoTag(el){_recoTag(el,abdRecoSel,'ast-areco',abdAutoPreview);}
function _recoTagEx(el,group,arr,pageId,previewFn){
  var wasOn=isSel(el);
  RD.querySelectorAll('#'+pageId+' .ftag[data-group="'+group+'"]').forEach(function(e){
    clrCls(e);var i=arr.indexOf(e.dataset.val);if(i>-1)arr.splice(i,1);
  });
  if(!wasOn){el.classList.add('sel-'+el.dataset.lvl);arr.push(el.dataset.val);}
  previewFn();
}
function abdRecoTagEx(el,group){_recoTagEx(el,group,abdRecoSel,'page-abd',abdAutoPreview);}
function thyRecoTag(el){_recoTag(el,thyRecoSel,'tst-treco',thyAutoPreview);}
function thyRecoTagEx(el,group){_recoTagEx(el,group,thyRecoSel,'page-thy',thyAutoPreview);}
function carRecoTag(el){_recoTag(el,carRecoSel,'cst-creco2',carAutoPreview);}
function carRecoTagEx(el,group){_recoTagEx(el,group,carRecoSel,'page-car',carAutoPreview);}

function ensureDot(s){s=(s||'').trim();return s&&!/[.!?]$/.test(s)?s+'.':s;}
/* 片語以分號串接時，前面各段結尾的句點拿掉，避免出現「insufflation.; stomach」 */
function joinSemi(parts){return parts.map(function(x,i){return i<parts.length-1?String(x).replace(/\.\s*$/,''):x;}).join('; ');}

/* 自由輸入的換行改成分號。報告是依行首標籤拆段的，留著換行會讓第二行以後消失或跑到別段。 */
function oneLine(s){return joinSemi(String(s||'').split(/\r?\n/).map(function(x){return x.trim().replace(/;+$/,'');}).filter(Boolean));}
/* 尺寸只填數字時補上欄位標示的單位；自己寫了單位或文字就照原文 */
function withUnit(s,u){s=oneLine(s);return /^[\d.\s×x*~-]+$/i.test(s)&&/\d/.test(s)?s+' '+u:s;}
/* 自由輸入寫的是正常描述（normal…、no…、unremarkable…），不列進 IMPRESSION */
function isNormalText(s){return /^\s*(no\b|normal|unremarkable|intact|grossly normal|within normal|z-line (regular|at normal)|(terminal ileum|z-line|cardia|mucosa)?\s*(is |was |are )?(normal|unremarkable|intact)\b)/i.test(s)&&!/\b(but|except|however|with)\b/i.test(s);}
/* 建議欄：每一行各自成句 */
function recoText(s){return String(s||'').split(/\r?\n/).map(ensureDot).filter(Boolean).join(' ');}
function escHtml(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
/* 當地日期 yyyy-mm-dd。toISOString() 是 UTC，台灣早上 8 點以前會變成前一天。 */
function localToday(d){d=d||new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}

/* 腹超 IMPRESSION 用：各器官「片語＋自由輸入」裡，扣掉細項面板已經各自寫進結論的項目。
   abdCollect() 每次都會重算；skip 是正常片語與另外處理的片語。 */
var abdParts={};
function abdOthers(org,skip){
  var p=abdParts[org]||{tags:[],free:''};
  return p.tags.concat(p.free?p.free.split(';'):[]).map(function(x){return x.trim();})
    .filter(function(x){return x&&!skip.test(x);})
    .map(function(x){return x.charAt(0).toUpperCase()+x.slice(1);});
}

function localAbdReport(n, d, doc, indication, findings) {
  var sections = {liver:'',gb:'',pan:'',spl:'',kid:'',aoth:''};
  var lines = findings.split('\n');
  lines.forEach(function(line){
    if(line.startsWith('Liver:')) sections.liver = line.replace('Liver:','').trim();
    else if(line.startsWith('Gallbladder')) sections.gb = line.replace(/Gallbladder[^:]*:/,'').trim();
    else if(line.startsWith('Pancreas:')) sections.pan = line.replace('Pancreas:','').trim();
    else if(line.startsWith('Spleen:')) sections.spl = line.replace('Spleen:','').trim();
    else if(line.startsWith('Kidneys:')) sections.kid = line.replace('Kidneys:','').trim();
    else if(line.startsWith('Others:')) sections.aoth = line.replace('Others:','').trim();
  });

  // Build impression
  var impItems = [];

  // ── LIVER ──
  if(sections.liver && !/^normal size; homogeneous echotexture; no focal lesion$/i.test(sections.liver.trim())) {
    var liverParts = [];
    if(/severe fatty liver/i.test(sections.liver))        liverParts.push('Severe fatty liver');
    else if(/moderate fatty liver/i.test(sections.liver)) liverParts.push('Moderate fatty liver');
    else if(/mild fatty liver/i.test(sections.liver))     liverParts.push('Mild fatty liver');
    if(/cirrhotic change/i.test(sections.liver))          liverParts.push('Overt parenchymal liver disease, favor liver cirrhosis');
    if(/heterogeneous echotexture compatible with parenchymal/i.test(sections.liver)) liverParts.push('Parenchymal liver disease');
    if(/polycystic liver disease/i.test(sections.liver))  liverParts.push('Polycystic liver disease (PLD)');
    // Simple lesions from panels
    ['Lcyst','Lhem','Lcalc','Lpvt'].forEach(function(id){
      var cnt=abdPlusItems[id]?abdPlusItems[id].length:0;
      var scfg=abdSimpleCfg[id];
      if(cnt>0&&scfg)liverParts.push(cnt>1?scfg.impPlur:scfg.impSing);
    });
    if(/portal vein thrombosis/i.test(sections.liver)&&!(abdPlusItems.Lpvt&&abdPlusItems.Lpvt.length))
      liverParts.push('Portal vein thrombosis');
    // Nodule (from plus items)
    if(abdPlusItems.Lnod&&abdPlusItems.Lnod.length){
      var nCount=abdPlusItems.Lnod.length;
      liverParts.push('Liver '+(nCount>1?'nodules':'nodule'));
    }
    // Mass (from plus items)
    if(abdPlusItems.Lmass&&abdPlusItems.Lmass.length){
      var mCount=abdPlusItems.Lmass.length;
      var mType=(abdPlusItems.Lmass[0].type||'tumor');
      liverParts.push('Liver '+(mCount>1?mType+'s':mType)+' (suspicious for malignancy)');
    }
    if(/enlarged liver/i.test(sections.liver))   liverParts.push('Enlarged liver');
    else if(/small liver/i.test(sections.liver)) liverParts.push('Small liver');
    // 上面沒寫到的片語與自由輸入，一律補進結論
    liverParts=liverParts.concat(abdOthers('liver',/^normal size$|^homogeneous echotexture$|^no focal lesion$|(severe|moderate|mild) fatty liver|cirrhotic change|heterogeneous echotexture compatible with parenchymal|polycystic liver disease|portal vein thrombosis|enlarged liver|small liver/i));
    liverParts.forEach(function(p){ impItems.push(p); });
  }

  // ── GALLBLADDER / BILE DUCT ──
  if(sections.gb) {
    // GB stone/sludge — count types, push once each with plural
    var stoneCount=gbStoneItems.filter(function(n){return n.type==='stone';}).length;
    var sludgeCount=gbStoneItems.filter(function(n){return n.type==='sludge';}).length;
    if(stoneCount>0) impItems.push('Cholelithiasis');
    if(sludgeCount===1) impItems.push('Gallbladder sludge');
    else if(sludgeCount>1) impItems.push('Gallbladder sludges');
    // GB cholecystitis
    if(gbCholType&&gbCholVals[gbCholType])impItems.push(gbCholVals[gbCholType].imp);
    // GB polypoid lesions — polyp types aggregated, others individually
    var polypTypeCount=gbPolyItems.filter(function(n){return n.type&&['p5','p59','p10'].includes(n.type);}).length;
    var polypPushed=false;
    gbPolyItems.forEach(function(n){
      if(!n.type)return;
      if(['p5','p59','p10'].includes(n.type)){
        if(!polypPushed){
          impItems.push(polypTypeCount>1?'Gallbladder polyps':gbPolyOpts.find(function(o){return o.id===n.type;}).imp);
          polypPushed=true;
        }
      } else if(n.type==='adm'){
        impItems.push('Gallbladder adenomyomatosis');
      } else if(n.type==='sm'){
        impItems.push('Suspicious gallbladder mass');
      }
    });
    // Other GB findings (excluding panel-managed items and One... findings)
    abdOthers('gb',/^gallbladder normal$|^CBD within normal limits$|^gallbladder wall thickening \(>3 mm\), wall edema|^thickened and hypoechoic gallbladder wall/i).forEach(function(p){impItems.push(p);});
  }

  // ── PANCREAS ──
  if(sections.pan) {
    if(panitisType&&panitisVals[panitisType])impItems.push(panitisVals[panitisType].imp);
    ['Pancyst','Panmass'].forEach(function(id){
      var cnt=(abdPlusItems[id]||[]).length,scfg=abdSimpleCfg[id];
      if(cnt>0&&scfg)impItems.push(cnt>1?scfg.impPlur:scfg.impSing);
    });
    abdOthers('pan',/^pancreas unremarkable$|^swollen, hypoechoic pancreas|^pancreatic calcification \(chronic/i).forEach(function(p){impItems.push(p);});
  }

  // ── SPLEEN ──
  if(sections.spl) {
    ['Splcyst','Splcalc'].forEach(function(id){
      var cnt=(abdPlusItems[id]||[]).length,scfg=abdSimpleCfg[id];
      if(cnt>0&&scfg)impItems.push(cnt>1?scfg.impPlur:scfg.impSing);
    });
    abdOthers('spl',/^spleen normal in size and echotexture$/i).forEach(function(p){impItems.push(p);});
  }

  // ── KIDNEYS ──
  if(sections.kid) {
    ['Rkcyst','Rkstone','Rkmass','Lkcyst','Lkstone','Lkmass'].forEach(function(id){
      var cnt=(abdPlusItems[id]||[]).length,scfg=abdSimpleCfg[id];
      if(cnt>0&&scfg)impItems.push(cnt>1?scfg.impPlur:scfg.impSing);
    });
    abdOthers('kid',/^left kidney unremarkable$|^right kidney unremarkable$/i).forEach(function(p){impItems.push(p);});
  }

  // ── OTHERS ──
  if(sections.aoth) {
    var aothParts = sections.aoth.split(';').map(function(p){return p.trim();})
      .filter(function(p){ return p && !/^no ascites$|^aorta normal caliber$/i.test(p); });
    aothParts.forEach(function(p){ impItems.push(p.charAt(0).toUpperCase()+p.slice(1)); });
  }

  var impression = impItems.length
    ? impItems.map(function(f){var s=f.trim().replace(/[.!?]+$/,'');return s.charAt(0).toUpperCase()+s.slice(1);}).join('. ')+'.'
    : 'No significant abnormality detected on this examination.';

  var recoFreeAbd = (RD.getElementById('aot-areco')||{value:''}).value.trim();
  var recoPartsAbd = abdRecoSel.slice();
  if(recoFreeAbd) recoPartsAbd.push(recoFreeAbd);
  var reco = recoPartsAbd.length
    ? recoPartsAbd.map(function(s){return ensureDot(s);}).join(' ')
    : '';

  var headerParts = [];
  if(n && n !== '—') headerParts.push('Patient: ' + n);
  if(d && d !== '—') headerParts.push('Date: ' + d);
  if(doc && doc !== '—') headerParts.push('Physician: ' + doc);
  var header = headerParts.join('  ');

  var lines = ['ABDOMINAL ULTRASOUND REPORT'];
  if(header) lines.push(header);
  if(indication) lines.push('Indication: ' + indication);
  lines.push('');
  lines.push('FINDINGS:');
  lines.push('1. LIVER: ' + ensureDot(sections.liver || 'Normal size and echogenicity. No focal lesion identified.'));
  lines.push('2. GALLBLADDER AND BILE DUCT: ' + ensureDot(sections.gb || 'Gallbladder normal. CBD within normal limits.'));
  lines.push('3. PANCREAS: ' + ensureDot(sections.pan || 'Pancreas unremarkable.'));
  lines.push('4. SPLEEN: ' + ensureDot(sections.spl || 'Spleen normal in size and echotexture.'));
  lines.push('5. KIDNEYS: ' + ensureDot(sections.kid || 'Bilateral kidneys unremarkable.'));
  lines.push('6. OTHER FINDINGS: ' + ensureDot(sections.aoth || 'No ascites. Aorta normal caliber.'));
  lines.push('');
  lines.push('IMPRESSION:');
  lines.push(impression);
  if(reco){
    lines.push('');
    lines.push('RECOMMENDATION:');
    lines.push(reco);
  }
  return lines.join('\n');
}

function localThyReport(n, d, doc, indication, findings) {
  var gland = '', nodules = '', lymph = '';
  var inNod = false;
  var nodLines = [];
  findings.split('\n').forEach(function(line){
    if(line.startsWith('Thyroid gland:')) { gland = line.replace('Thyroid gland:','').trim(); inNod=false; }
    else if(line.startsWith('Nodules:')) { inNod=true; }
    else if(line.startsWith('Lymph nodes:')) { lymph = line.replace('Lymph nodes:','').trim(); inNod=false; }
    else if(inNod && line.trim()) { nodLines.push(line.trim()); }
  });
  nodules = nodLines.join('\n') || 'No thyroid nodule identified.';

  var hasNod = nodLines.length > 0 && !/no thyroid nodule/i.test(nodLines[0]);
  var impression, reco;
  function ensurePeriod(s){ s=s.trim(); return (/[.!?]$/.test(s)?s:s+'.'); }

  var thyImpItems = [];

  // Gland findings (always include if abnormal)
  if(gland && !/^thyroid gland normal in size and shape$/i.test(gland.trim())) {
    var glandParts = gland.split(';').map(function(p){return p.trim();})
      .filter(function(p){ return p && !/thyroid gland normal in size and shape$/i.test(p) && !/^One cystic lesion within the thyroid gland/i.test(p); });
    if(glandParts.length) {
      var glandStr = glandParts.join('; ');
      glandStr = glandStr.charAt(0).toUpperCase() + glandStr.slice(1);
      thyImpItems.push(ensurePeriod(glandStr));
    }
  }
  // Thyroid cystic lesion impression (singular/plural)
  if(thyCystItems.length>0){
    thyImpItems.push(thyCystItems.length>1?'Thyroid cystic lesions':'Thyroid cystic lesion');
  }

  // Nodule findings
  if(!hasNod){
    thyImpItems.push('No thyroid nodule identified.');
  } else {
    var trMatches = nodLines.map(function(l){ var m=l.match(/TR(\d)/); return m?'TR'+m[1]:null; }).filter(Boolean);
    var highestTR = trMatches.sort().reverse()[0];
    thyImpItems.push('Thyroid nodule(s) identified.' + (highestTR ? ' Highest ACR TI-RADS category: ' + highestTR + '.' : ''));
  }

  // Lymph nodes (always include if abnormal)
  if(lymph && !/^no cervical lymphadenopathy$/i.test(lymph.trim())) {
    var lymphParts = lymph.split(';').map(function(p){return p.trim();})
      .filter(function(p){ return p && !/^no cervical lymphadenopathy$/i.test(p); });
    if(lymphParts.length) thyImpItems.push(ensurePeriod(lymphParts.join('; ')));
  }

  if(!thyImpItems.length) thyImpItems.push('No significant abnormality detected.');
  impression = thyImpItems.map(function(s){ var t=s.trim().replace(/[.!?]+$/,''); return t.charAt(0).toUpperCase()+t.slice(1); }).join('. ')+'.';

  var recoFreeThy = (RD.getElementById('tot-treco')||{value:''}).value.trim();
  var recoPartsThy = tNods.map(tiAdvice).filter(Boolean).concat(thyRecoSel);
  if(recoFreeThy) recoPartsThy.push(recoFreeThy);
  reco = recoPartsThy.length
    ? recoPartsThy.map(function(s){return ensureDot(s);}).join(' ')
    : '';

  var headerPartsT = [];
  if(n && n !== '—') headerPartsT.push('Patient: ' + n);
  if(d && d !== '—') headerPartsT.push('Date: ' + d);
  if(doc && doc !== '—') headerPartsT.push('Physician: ' + doc);
  var headerT = headerPartsT.join('  ');

  var lines = ['THYROID ULTRASOUND REPORT'];
  if(headerT) lines.push(headerT);
  if(indication) lines.push('Indication: ' + indication);
  lines.push('');
  lines.push('FINDINGS:');
  var findIdx = 1;
  lines.push(findIdx++ + '. THYROID GLAND: ' + ensureDot(gland || 'Normal size.'));
  lines.push(findIdx++ + '. THYROID NODULES: ' + ensureDot(nodules));
  if(lymph) lines.push(findIdx++ + '. CERVICAL LYMPH NODES: ' + ensureDot(lymph));
  lines.push('');
  lines.push('IMPRESSION:');
  lines.push(impression);
  if(reco){
    lines.push('');
    lines.push('RECOMMENDATION:');
    lines.push(reco);
  }
  return lines.join('\n');
}

function localCarReport(n, d, doc, indication, findings) {
  var imt='', plaque='', flow='', vert='';
  var section = '';
  findings.split('\n').forEach(function(line){
    if(line.startsWith('IMT:')) { section='imt'; imt=line.replace('IMT:','').trim(); }
    else if(line.startsWith('Plaque:')) { section='plaque'; plaque=line.replace('Plaque:','').trim(); }
    else if(line.startsWith('Flow')) { section='flow'; flow=line.replace(/Flow[^:]*:/,'').trim(); }
    else if(line.startsWith('Vertebral')) { section='vert'; vert=line.replace(/Vertebral[^:]*:/,'').trim(); }
    else if(line.trim()){
      if(section==='imt') imt += (imt?' ':'') + line.trim();
      else if(section==='plaque') plaque += (plaque?'\n':'') + line.trim();
      else if(section==='flow') flow += (flow?' ':'') + line.trim();
      else if(section==='vert') vert += (vert?' ':'') + line.trim();
    }
  });

  var hasPlaque = plaque && !/no plaque/i.test(plaque);
  // IMT 等級看片語；數值換級時 imtUpdate 會自動換片語
  var imtRisk = /(^|; )increased IMT|high risk/i.test(imt) ? 'high'
              : /borderline|mildly increased/i.test(imt) ? 'borderline' : 'normal';
  // 狹窄程度取斑塊表格與血流段較重的一個；兩邊都沒寫就不下百分比
  var stenText = plaque + '\n' + flow;
  var stenosis = /≥70%|near-occlusion/i.test(stenText) ? 'severe'
               : /50[-–]69%/.test(stenText) ? 'moderate' : /<50%/.test(stenText) ? 'mild' : '';

  var impression = [];
  if(imtRisk==='high') impression.push('Increased carotid IMT indicating significant subclinical atherosclerosis and elevated cardiovascular risk.');
  else if(imtRisk==='borderline') impression.push('Borderline carotid IMT (0.8–1.0 mm). Intermediate cardiovascular risk.');
  else impression.push('Carotid IMT within normal limits bilaterally.');
  if(hasPlaque){
    if(stenosis==='severe') impression.push('Atherosclerotic plaque with severe stenosis (≥70%) identified. Urgent vascular surgery consultation recommended.');
    else if(stenosis==='moderate') impression.push('Atherosclerotic plaque with moderate stenosis (50–69%) identified. Vascular consultation recommended.');
    else impression.push(stenosis==='mild' ? 'Atherosclerotic plaque identified with less than 50% stenosis.' : 'Atherosclerotic plaque identified.');
  } else {
    impression.push('No significant carotid plaque identified.');
  }
  if(flow) {
    flow.split(';').map(function(p){return p.trim();})
      .filter(function(p){ return p && !/^right carotid flow normal|^left carotid flow normal/i.test(p); })
      // 只是量測值（PSV 82 cm/s）留在 FINDINGS，不當成異常
      .filter(function(p){ return !(/\d/.test(p) && /\b(PSV|EDV|RI|PI)\b|cm\/s/i.test(p)) || /steno|occlu|elevat|increas|revers|abnormal|dampen|turbul/i.test(p); })
      .forEach(function(p){ impression.push('Flow abnormality: ' + p + '.'); });
  }
  if(vert) {
    vert.split(';').map(function(p){return p.trim();})
      .filter(function(p){ return p && !/bilateral vertebral arteries normal|^normal/i.test(p); })
      .forEach(function(p){ impression.push('Vertebral artery: ' + p + '.'); });
  }

  var recoFreeCar = (RD.getElementById('cot-creco2')||{value:''}).value.trim();
  var recoPartsCar = carRecoSel.slice();
  if(recoFreeCar) recoPartsCar.push(recoFreeCar);
  var reco = recoPartsCar.length
    ? recoPartsCar.map(function(s){return ensureDot(s);}).join(' ')
    : '';

  var headerPartsC = [];
  if(n && n !== '—') headerPartsC.push('Patient: ' + n);
  if(d && d !== '—') headerPartsC.push('Date: ' + d);
  if(doc && doc !== '—') headerPartsC.push('Physician: ' + doc);
  var headerC = headerPartsC.join('  ');

  function dotLines(s){return (s||'').split('\n').map(ensureDot).join('\n');}

  var lines = ['CAROTID ULTRASOUND REPORT'];
  if(headerC) lines.push(headerC);
  if(indication) lines.push('Indication: ' + indication);
  lines.push('');
  lines.push('FINDINGS:');
  var carIdx = 1;
  lines.push(carIdx++ + '. INTIMA-MEDIA THICKNESS (IMT): ' + dotLines(imt || 'IMT within normal limits bilaterally.'));
  lines.push(carIdx++ + '. PLAQUE: ' + dotLines(plaque || 'No plaque identified.'));
  if(flow) lines.push(carIdx++ + '. FLOW AND STENOSIS: ' + dotLines(flow));
  if(vert) lines.push(carIdx++ + '. VERTEBRAL ARTERIES: ' + dotLines(vert));
  lines.push('');
  lines.push('IMPRESSION:');
  lines.push(impression.map(function(s){var t=s.trim().replace(/[.!?]+$/,'');return t.charAt(0).toUpperCase()+t.slice(1);}).join('. ')+'.');
  if(reco){
    lines.push('');
    lines.push('RECOMMENDATION:');
    lines.push(reco);
  }
  return lines.join('\n');
}

function rdInitTools(){
  const today=localToday();
  ['abd-d','thy-d','car-d','egd-d','cfs-d'].forEach(id=>{const el=RD.getElementById(id);if(el)el.value=today});
  initAbd(); initThy(); initCar();
  certInitDate(); certRenderOrder();
  egdInit();
  cfsInit();
}

// ABDOMINAL
const aS={liver:{},gb:{},pan:{},spl:{},kid:{},aoth:{}};
const aDef={liver:['normal size','homogeneous echotexture','no focal lesion'],gb:['gallbladder normal','CBD within normal limits'],pan:['pancreas unremarkable'],spl:['spleen normal in size and echotexture'],kid:['left kidney unremarkable','right kidney unremarkable'],aoth:['no ascites','aorta normal caliber']};

function initAbd(){
  for(const[o,vs]of Object.entries(aDef)){vs.forEach(v=>{aS[o][v]='ok'});aUpdSt(o)}
}
// ---- ABD Liver Lesion panels ----
var abdPlusItems={Lcyst:[],Lhem:[],Lnod:[],Lmass:[],Lcalc:[],Lpvt:[],Pancyst:[],Panmass:[],Splcyst:[],Splcalc:[],Rkcyst:[],Rkstone:[],Rkmass:[],Lkcyst:[],Lkstone:[],Lkmass:[]};

// Select and deselect a "normal" val when abnormal is chosen
function gbIsPostChole(){return !!aS.gb['post-cholecystectomy (gallbladder absent)'];}
// Liver: selecting "Normal size" clears ALL liver abnormals (size group + echotexture + lesions)
// Pancreas: selecting unremarkable clears all pan abnormals including panels
function aTagPanNormal(el){
  var isOn=isSel(el);
  if(isOn){tag(el,'pan');return;}
  // Clear all pan aS entries
  Object.keys(aS.pan).forEach(function(v){
    if(v==='pancreas unremarkable')return;
    delete aS.pan[v];
    RD.querySelectorAll('#page-abd .ftag[data-val="'+v+'"]').forEach(clrCls);
  });
  // Close pancreatitis panel
  var pp=gEl('panitis-panel');if(pp)pp.style.display='none';
  if(panitisType){panitisType=null;}
  ['panitis-acute','panitis-chronic'].forEach(function(id){clrCls(gEl(id));});
  clrCls(gEl('ftag-panitis-btn'));
  // Close simple pan panels
  ['Pancyst','Panmass'].forEach(function(id){
    abdPlusItems[id]=[];delete aS.pan['__'+id+'__'];
    var p=gEl(id+'-panel');if(p)p.style.display='none';
    var li=gEl(id+'-list');if(li)li.innerHTML='';
    clrCls(gEl('ftag-'+id.toLowerCase()+'-btn'));
  });
  tag(el,'pan');
}

function gbIsGbVal(val){return !(/^(CBD|mildly dilated CBD|dilated CBD|intrahepatic bile duct|choledocholithiasis)/i.test(val));}

// Simple lesion button (Cyst, Hemangioma, Calcification, PV thrombosis)
function aTagLesion(el,org,id){
  tag(el,org);
  aTagNoFL(null);
  var isOn=isSel(el);
  var ex=gEl(id+'-extra');
  if(ex)ex.style.display=isOn?'block':'none';
  if(!isOn){abdPlusItems[id]=[];var li=gEl(id+'-list');if(li)li.innerHTML='';}
}
function abdPlusAdd(id,baseLabel){
  var item={base:baseLabel||'',note:''};
  if(id==='Lnod')item={base:'',echo:'',note:''};
  if(id==='Lmass')item={base:'',type:'tumor',note:''}; // default tumor pre-selected
  abdPlusItems[id].push(item);
  abdPlusRender(id);
}
function abdPlusRemove(id,i){
  abdPlusItems[id].splice(i,1);
  abdPlusRender(id);abdAutoPreview();
}
function abdPlusChange(id,i,field,val){
  abdPlusItems[id][i][field]=val;abdAutoPreview();
}
function abdPlusSetEcho(id,i,echo,el){
  var cur=abdPlusItems[id][i].echo;
  abdPlusItems[id][i].echo=(cur===echo)?'':echo;
  abdPlusRender(id);abdAutoPreview();
}
function abdPlusSetType(id,i,type,el){
  abdPlusItems[id][i].type=type;
  abdPlusRender(id);abdAutoPreview();
}
var _echoOpts=['hypo-echoic','iso-echoic','hyper-echoic','mixed-echoic'];
function abdPlusRender(id){
  var el=gEl(id+'-list');if(!el)return;
  el.innerHTML=abdPlusItems[id].map(function(item,i){
    var echoRow='';
    if(id==='Lnod'){
      var eBtns=_echoOpts.map(function(e){
        return '<span class="ftag'+(item.echo===e?' sel-warn':'')+'" onclick="abdPlusSetEcho(\'Lnod\','+i+',\''+e+'\',this)">'+e+'</span>';
      }).join('');
      echoRow='<div class="chips6 mb6">'+eBtns+'</div>';
    }
    if(id==='Lmass'){
      var tBtns=['tumor','mass'].map(function(t){
        return '<span class="ftag'+(item.type===t?' sel-danger':'')+'" onclick="abdPlusSetType(\'Lmass\','+i+',\''+t+'\',this)">'+t.charAt(0).toUpperCase()+t.slice(1)+'</span>';
      }).join('');
      echoRow='<div class="chips6 mb6">'+tBtns+'</div>';
    }
    return '<div style="margin-bottom:8px;padding:5px 7px;background:var(--surface2);border:1px solid var(--border);border-radius:3px">'
      +echoRow
      +'<div class="row4">'
      +'<input class="in-flex" type="text" value="'+(item.note||'').replace(/"/g,'&quot;')+'" oninput="abdPlusChange(\''+id+'\','+i+',\'note\',this.value)">'
      +'<button class="mini-btn-xs" onclick="abdPlusRemove(\''+id+'\','+i+')">✕</button>'
      +'</div></div>';
  }).join('');
}

// Simple lesion config: id → {label, defaultNote, lv, impSing, impPlur}
var abdSimpleCfg={
  Lcyst:  {org:'liver',label:'simple cyst',       lv:'ok',    normalVal:null,                      impSing:'Hepatic cyst',          impPlur:'Hepatic cysts'},
  Lhem:   {org:'liver',label:'hemangioma',        lv:'ok',    normalVal:null,                      impSing:'Hepatic hemangioma',     impPlur:'Hepatic hemangiomas'},
  Lcalc:  {org:'liver',label:'calcification',     lv:'warn',  normalVal:null,                      impSing:'Hepatic calcification',  impPlur:'Hepatic calcifications'},
  Lpvt:   {org:'liver',label:'hypoechogenic filling defect was noted in venous lumen with decreased blood flow on Doppler',lv:'danger',normalVal:null,                  impSing:'Portal vein thrombosis', impPlur:'Portal vein thrombosis'},
  Pancyst:{org:'pan',  label:'pancreatic cystic lesion',lv:'warn',  normalVal:'pancreas unremarkable',     impSing:'Pancreatic cystic lesion', impPlur:'Pancreatic cystic lesions'},
  Panmass:{org:'pan',  label:'pancreatic solid mass (malignancy cannot be excluded)',lv:'danger',normalVal:'pancreas unremarkable',impSing:'Pancreatic solid mass',impPlur:'Pancreatic solid masses'},
  Splcyst:{org:'spl',  label:'splenic cyst',      lv:'ok',    normalVal:'spleen normal in size and echotexture',impSing:'Splenic cyst',  impPlur:'Splenic cysts'},
  Splcalc:{org:'spl',  label:'splenic calcification',lv:'ok', normalVal:'spleen normal in size and echotexture',impSing:'Splenic calcification',impPlur:'Splenic calcifications'},
  Rkcyst: {org:'kid',  label:'right renal cyst',  lv:'ok',    normalVal:'right kidney unremarkable',impSing:'Right renal cyst',       impPlur:'Right renal cysts'},
  Rkstone:{org:'kid',  label:'right renal stone', lv:'warn',  normalVal:'right kidney unremarkable',impSing:'Right renal stone',      impPlur:'Right renal stones'},
  Rkmass: {org:'kid',  label:'right renal mass',  lv:'danger',normalVal:'right kidney unremarkable',impSing:'Right renal mass',       impPlur:'Right renal masses'},
  Lkcyst: {org:'kid',  label:'left renal cyst',   lv:'ok',    normalVal:'left kidney unremarkable', impSing:'Left renal cyst',        impPlur:'Left renal cysts'},
  Lkstone:{org:'kid',  label:'left renal stone',  lv:'warn',  normalVal:'left kidney unremarkable', impSing:'Left renal stone',       impPlur:'Left renal stones'},
  Lkmass: {org:'kid',  label:'left renal mass',   lv:'danger',normalVal:'left kidney unremarkable', impSing:'Left renal mass',        impPlur:'Left renal masses'},
};
/* 細項面板外框：HTML 只在按鈕旁放 <div data-panel="id"> 佔位，外框由設定表產生。
   腹超單純病灶（abdSimpleCfg）是清單＋新增鈕；胃鏡（egdMlCfg）與大腸鏡（cMlCfg、CML）多病灶是分頁＋新增鈕。
   lv 為 ok 的用 note-box，其他用 sub-panel 加顏色。 */
function panelShell(id,lv,inner){
  var ph=RD.querySelector('[data-panel="'+id+'"]');if(!ph)return;
  ph.outerHTML='<div class="'+(lv==='ok'?'note-box':'sub-panel '+lv)+'" id="'+id+'-panel" style="display:none">'+inner+'</div>';
}
function mlShell(id,lv,addCall){
  panelShell(id,lv,'<div class="row-head"><div class="chips" id="'+id+'-tabs"></div><button class="mini-btn" onclick="'+addCall+'">+ Add lesion</button></div><div id="'+id+'-panels"></div>');
}
Object.keys(abdSimpleCfg).forEach(function(id){
  panelShell(id,abdSimpleCfg[id].lv,'<div id="'+id+'-list"></div><button class="mini-btn" onclick="abdSimplePlusAdd(\''+id+'\')">+ Add lesion</button>');
});
function toggleAbdSimplePanel(id){
  var cfg=abdSimpleCfg[id];
  if(!cfg)return;
  var org=cfg.org;
  var btn=gEl('ftag-'+id.toLowerCase()+'-btn'),opening=panelFlip(id+'-panel');
  if(opening===null)return;
  if(opening){
    if(org==='liver')aTagNoFL(null);
    // Clear the normalVal (unremarkable) for this org
    if(cfg.normalVal){
      delete aS[org][cfg.normalVal];
      RD.querySelectorAll('#page-abd .ftag[data-val="'+cfg.normalVal+'"]').forEach(clrCls);
    }
    if(!abdPlusItems[id])abdPlusItems[id]=[];
    if(!abdPlusItems[id].length)abdSimplePlusAdd(id);
    abdPlusRenderSimple(id);
    setCls(btn,cfg.lv);
    aS[org]['__'+id+'__']='ok';aUpdSt(org);abdAutoPreview();
  } else {
    abdPlusItems[id]=[];
    var li=gEl(id+'-list');if(li)li.innerHTML='';
    delete aS[org]['__'+id+'__'];
    clrCls(btn);aUpdSt(org);abdAutoPreview();
  }
}
function abdSimplePlusAdd(id){
  abdPlusItems[id].push({note:''});
  abdPlusRenderSimple(id);abdAutoPreview();
}
function abdSimplePlusRemove(id,i){
  abdPlusItems[id].splice(i,1);
  if(!abdPlusItems[id].length){
    var scfg=abdSimpleCfg[id],org=scfg?scfg.org:'liver';
    var p=gEl(id+'-panel');if(p)p.style.display='none';
    delete aS[org]['__'+id+'__'];
    clrCls(gEl('ftag-'+id.toLowerCase()+'-btn'));
  }
  abdPlusRenderSimple(id);abdAutoPreview();
}
function abdSimpleNoteChange(id,i,val){
  abdPlusItems[id][i].note=val;abdAutoPreview();
}
function abdPlusRenderSimple(id){
  var el=gEl(id+'-list');if(!el)return;
  var cfg=abdSimpleCfg[id];
  el.innerHTML=abdPlusItems[id].map(function(item,i){
    return '<div class="row4 mb6">'
      +'<input class="in-flex" type="text" value="'+(item.note||'').replace(/"/g,'&quot;')+'" oninput="abdSimpleNoteChange(\''+id+'\','+i+',this.value)">'
      +(abdPlusItems[id].length>1?'<button class="mini-btn-xs" onclick="abdSimplePlusRemove(\''+id+'\','+i+')">✕</button>':'')
      +'</div>';
  }).join('');
}
// ---- end simple lesion panels ----

// Nodule panel
function toggleAbdNodulePanel(){
  var btn=gEl('ftag-lnod-btn'),opening=panelFlip('Lnod-panel');
  if(opening===null)return;
  if(opening){
    aTagNoFL(null);
    if(!abdPlusItems.Lnod.length) abdPlusAdd('Lnod'); // auto-add first lesion
    abdPlusRender('Lnod');
    setCls(btn,'warn');
  } else {
    delete aS.liver['__Lnod__'];
    clrCls(btn);
    abdPlusItems.Lnod=[];var li=gEl('Lnod-list');if(li)li.innerHTML='';
    aUpdSt('liver');abdAutoPreview();
  }
}
// Mass panel
function toggleAbdMassPanel(){
  var btn=gEl('ftag-lmass-btn'),opening=panelFlip('Lmass-panel');
  if(opening===null)return;
  if(opening){
    aTagNoFL(null);
    if(!abdPlusItems.Lmass.length)abdPlusAdd('Lmass');
    abdPlusRender('Lmass');
    setCls(btn,'danger');
  } else {
    ['lmass-tumor','lmass-mass'].forEach(function(id){clrCls(gEl(id));});
    delete aS.liver['__Lmass__'];
    clrCls(btn);
    abdPlusItems.Lmass=[];var li=gEl('Lmass-list');if(li)li.innerHTML='';
    aUpdSt('liver');abdAutoPreview();
  }
}

function aTagNoFL(el){
  if(el){
    var isOn=isSel(el);
    if(isOn){tag(el,'liver');return;} // already selected → deselect
    // Clear all lesion selections then select NFL
    ['hepatic cyst','hepatic hemangioma','hepatic calcification','portal vein thrombosis'].forEach(function(v){
      delete aS.liver[v];
      RD.querySelectorAll('#page-abd .ftag[data-val="'+v+'"]').forEach(clrCls);
    });
    delete aS.liver['__Lnod__'];delete aS.liver['__Lmass__'];
    ['lnod-hypo','lnod-iso','lnod-hyper','lnod-mixed','lmass-tumor','lmass-mass'].forEach(function(id){clrCls(gEl(id));});
    ['Lnod-panel','Lmass-panel'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
    clrCls(gEl('ftag-lnod-btn'));clrCls(gEl('ftag-lmass-btn'));
    // Close simple panels
    ['Lcyst','Lhem','Lcalc','Lpvt'].forEach(function(id){
      delete aS.liver['__'+id+'__'];
      abdPlusItems[id]=[];
      var p=gEl(id+'-panel');if(p)p.style.display='none';
      var li=gEl(id+'-list');if(li)li.innerHTML='';
      clrCls(gEl('ftag-'+id.toLowerCase()+'-btn'));
    });
    aUpdSt('liver');
    tag(el,'liver');
  } else {
    var nflBtn=gEl('ftag-nfl-btn');
    if(nflBtn){clrCls(nflBtn);delete aS.liver['no focal lesion'];}
  }
}
// ---- end ABD Liver Lesion panels ----

// ---- GB Stone/Sludge Panel ----
var gbStoneItems=[];
var gbStoneOpts=[
  {id:'stone', lv:'warn',  label:'Stone',
   def:'0.5cm gallbladder stone with posterior acoustic shadowing',
   imp:'Cholelithiasis'},
  {id:'sludge',lv:'warn',  label:'Sludge',
   def:'gallbladder sludge',
   imp:'Gallbladder sludge'},
];
function toggleGbStonePanel(){
  if(gbIsPostChole()){
    flash(gEl('ftag-gbstone-btn'));
    return;
  }
  var btn=gEl('ftag-gbstone-btn'),opening=panelFlip('gbstone-panel');
  if(opening===null)return;
  if(opening){
    unselect('abd','gb','gallbladder normal');
    if(!gbStoneItems.length)gbStoneAdd();
    gbStoneRender();setCls(btn,'warn');
  } else {
    gbStoneItems=[];
    Object.keys(aS.gb).forEach(function(k){if(k.indexOf('__GBSTONE__')===0)delete aS.gb[k];});
    clrCls(btn);gEl('gbstone-list').innerHTML='';
    aUpdSt('gb');abdAutoPreview();
  }
}
function gbStoneAdd(){gbStoneItems.push({type:'stone',note:''});gbStoneRender();}
function gbStoneRemove(i){gbStoneItems.splice(i,1);if(!gbStoneItems.length)gbStoneItems=[{type:'stone',note:''}];gbStoneRender();gbStoneUpdate();}
function gbStoneSetType(i,typeId){gbStoneItems[i].type=typeId;gbStoneRender();gbStoneUpdate();}
function gbStoneNoteChange(i,val){gbStoneItems[i].note=val;gbStoneUpdate();}
function gbStoneRender(){
  var el=gEl('gbstone-list');if(!el)return;
  el.innerHTML=gbStoneItems.map(function(item,i){
    var typeBtns=gbStoneOpts.map(function(o){
      return '<span class="mb4 ftag'+(item.type===o.id?' sel-'+o.lv:'')+'" onclick="gbStoneSetType('+i+',\''+o.id+'\')">'+o.label+'</span>';
    }).join('');
    var selOpt=gbStoneOpts.find(function(o){return o.id===item.type;})||gbStoneOpts[0];
    return '<div class="card-sm">'
      +'<div class="chips5 mb6">'+typeBtns+'</div>'
      +'<div class="row4">'
      +'<input class="in-flex" type="text" value="'+(item.note||'').replace(/"/g,'&quot;')+'" oninput="gbStoneNoteChange('+i+',this.value)">'
      +(gbStoneItems.length>1?'<button class="mini-btn-xs" onclick="gbStoneRemove('+i+')">✕</button>':'')
      +'</div></div>';
  }).join('');
}
function gbStoneUpdate(){
  Object.keys(aS.gb).forEach(function(k){if(k.indexOf('__GBSTONE__')===0)delete aS.gb[k];});
  if(!gbStoneItems.length){clrCls(gEl('ftag-gbstone-btn'));aUpdSt('gb');abdAutoPreview();return;}
  gbStoneItems.forEach(function(n,i){
    var opt=gbStoneOpts.find(function(o){return o.id===n.type;})||gbStoneOpts[0];
    var baseLabel=n.type==='stone'?'gallbladder stone':'gallbladder sludge';
    var finding=n.note?(baseLabel+' '+n.note.trim()):opt.def;
    aS.gb['__GBSTONE__'+i+'__'+finding]=opt.lv;
  });
  setCls(gEl('ftag-gbstone-btn'),'warn');
  aUpdSt('gb');abdAutoPreview();
}

// ---- GB Cholecystitis Panel ----
var gbCholType=null;
var gbCholVals={
  acute:{
    val:'gallbladder wall thickening (>3 mm), wall edema, pericholecystic fluid, and gallstones, combined with a positive sonographic Murphy sign.',
    imp:'Acute cholecystitis',lv:'danger'
  },
  chronic:{
    val:'thickened and hypoechoic gallbladder wall, and a contracted gallbladder.',
    imp:'Gallbladder wall thickening favor chronic cholecystitis',lv:'warn'
  }
};
function toggleGbCholPanel(){
  if(gbIsPostChole()){
    flash(gEl('ftag-gbchol-btn'));
    return;
  }
  var btn=gEl('ftag-gbchol-btn'),opening=panelFlip('gbchol-panel');
  if(opening===null)return;
  if(opening){
    unselect('abd','gb','gallbladder normal');
    setCls(btn,'warn');
  } else {
    if(gbCholType){delete aS.gb[gbCholVals[gbCholType].val];gbCholType=null;}
    ['gbchol-acute','gbchol-chronic'].forEach(function(id){clrCls(gEl(id));});
    clrCls(btn);aUpdSt('gb');abdAutoPreview();
  }
}
function selectGbChol(type){
  ['gbchol-acute','gbchol-chronic'].forEach(function(id){clrCls(gEl(id));});
  if(gbCholType&&gbCholType!==type)delete aS.gb[gbCholVals[gbCholType].val];
  if(gbCholType===type){
    delete aS.gb[gbCholVals[type].val];gbCholType=null;
    clrCls(gEl('ftag-gbchol-btn'));aUpdSt('gb');abdAutoPreview();return;
  }
  gbCholType=type;
  var info=gbCholVals[type];
  aS.gb[info.val]=info.lv;
  setCls(gEl('gbchol-'+type),info.lv);
  setCls(gEl('ftag-gbchol-btn'),info.lv);
  aUpdSt('gb');abdAutoPreview();
}
// ---- end GB panels ----

// Post-cholecystectomy: fully exclusive with all other GB items
function aTagPostChole(el){
  var isOn=isSel(el);
  if(isOn){tag(el,'gb');return;}
  // Clear GB-only selections (preserve CBD vals)
  Object.keys(aS.gb).forEach(function(k){if(gbIsGbVal(k))delete aS.gb[k];});
  RD.querySelectorAll('#asec-gb .ftag').forEach(function(t){
    if(gbIsGbVal(t.dataset.val||''))clrCls(t);
  });
  ['gbstone-panel','gbpoly-panel','gbchol-panel'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  ['ftag-gbstone-btn','ftag-gbpoly-btn','ftag-gbchol-btn','gbchol-acute','gbchol-chronic'].forEach(function(id){clrCls(gEl(id));});
  gbStoneItems=[];gbCholType=null;gbPolyItems=[];
  ['gbstone-list','gbpoly-list'].forEach(function(id){var l=gEl(id);if(l)l.innerHTML='';});
  aS.gb[el.dataset.val]='ok';
  el.classList.add('sel-ok');
  aUpdSt('gb');abdAutoPreview();
}

// ---- Pancreatitis Panel ----
var panitisType=null;
var panitisVals={
  acute:{
    val:'swollen, hypoechoic pancreas with little amount peripancreatic fluid.',
    imp:'Acute pancreatitis',lv:'danger'
  },
  chronic:{
    val:'pancreatic calcification (chronic pancreatitis pattern).',
    imp:'Chronic pancreatitis',lv:'warn'
  }
};
function togglePanitisPanel(){
  var btn=gEl('ftag-panitis-btn'),opening=panelFlip('panitis-panel');
  if(opening===null)return;
  if(opening){
    unselect('abd','pan','pancreas unremarkable');
    setCls(btn,'warn');
  } else {
    if(panitisType){delete aS.pan[panitisVals[panitisType].val];panitisType=null;}
    ['panitis-acute','panitis-chronic'].forEach(function(id){clrCls(gEl(id));});
    clrCls(btn);aUpdSt('pan');abdAutoPreview();
  }
}
function selectPanitis(type){
  ['panitis-acute','panitis-chronic'].forEach(function(id){clrCls(gEl(id));});
  if(panitisType&&panitisType!==type)delete aS.pan[panitisVals[panitisType].val];
  if(panitisType===type){
    delete aS.pan[panitisVals[type].val];panitisType=null;
    clrCls(gEl('ftag-panitis-btn'));aUpdSt('pan');abdAutoPreview();return;
  }
  panitisType=type;
  var info=panitisVals[type];
  aS.pan[info.val]=info.lv;
  setCls(gEl('panitis-'+type),info.lv);
  setCls(gEl('ftag-panitis-btn'),info.lv);
  aUpdSt('pan');abdAutoPreview();
}
// ---- end Pancreatitis Panel ----

// ---- GB Polypoid Lesion Panel ----
var gbPolyItems=[];
var gbPolyOpts=[
  {id:'p5',  lv:'ok',    label:'Polyp <5mm',
   def:'gallbladder polyp less than 5mm',
   imp:'Gallbladder polyp (<5mm)'},
  {id:'p59', lv:'warn',  label:'Polyp 5–9mm',
   def:'gallbladder polyp 5–9mm (surveillance recommended)',
   imp:'Gallbladder polyp (5–9mm, surveillance recommended)'},
  {id:'p10', lv:'danger',label:'Polyp ≥10mm',
   def:'gallbladder polyp ≥10mm (surgical consultation recommended)',
   imp:'Gallbladder polyp (≥10mm, surgical consultation recommended)'},
  {id:'adm', lv:'warn',  label:'Adenomyomatosis',
   def:'focal gallbladder wall thickening with comet tail sign, compatible with gallbladder adenomyomatosis',
   imp:'Gallbladder adenomyomatosis'},
  {id:'sm',  lv:'danger',label:'Suspicious mass',
   def:'suspicious gallbladder mass',
   imp:'Suspicious gallbladder mass'},
];
function toggleGbPolyPanel(){
  if(gbIsPostChole()){
    flash(gEl('ftag-gbpoly-btn'));
    return;
  }
  var btn=gEl('ftag-gbpoly-btn'),opening=panelFlip('gbpoly-panel');
  if(opening===null)return;
  if(opening){
    // Remove GB normal (mutex)
    unselect('abd','gb','gallbladder normal');
    if(!gbPolyItems.length)gbPolyAdd();
    gbPolyRender();setCls(btn,'warn');
  } else {
    gbPolyItems=[];
    Object.keys(aS.gb).forEach(function(k){if(k.indexOf('__GBPOLY__')===0)delete aS.gb[k];});
    clrCls(btn);gEl('gbpoly-list').innerHTML='';
    aUpdSt('gb');abdAutoPreview();
  }
}
function gbPolyAdd(){
  gbPolyItems.push({type:'',note:''});
  gbPolyRender();
}
function gbPolyRemove(i){
  gbPolyItems.splice(i,1);
  if(!gbPolyItems.length)gbPolyItems=[{type:'',note:''}];
  gbPolyRender();gbPolyUpdate();
}
function gbPolySetType(i,typeId){
  gbPolyItems[i].type=(gbPolyItems[i].type===typeId)?'':typeId;
  gbPolyRender();gbPolyUpdate();
}
function gbPolyNoteChange(i,val){gbPolyItems[i].note=val;gbPolyUpdate();}
function gbPolyRender(){
  var el=gEl('gbpoly-list');if(!el)return;
  el.innerHTML=gbPolyItems.map(function(item,i){
    var typeBtns=gbPolyOpts.map(function(o){
      return '<span class="mb4 ftag'+(item.type===o.id?' sel-'+o.lv:'')+'" onclick="gbPolySetType('+i+',\''+o.id+'\')">'+o.label+'</span>';
    }).join('');
    return '<div class="card-sm">'
      +'<div class="chips5 mb6">'+typeBtns+'</div>'
      +'<div class="row4">'
      +'<input class="in-flex" type="text" value="'+(item.note||'').replace(/"/g,'&quot;')+'" oninput="gbPolyNoteChange('+i+',this.value)">'
      +(gbPolyItems.length>1?'<button class="mini-btn-xs" onclick="gbPolyRemove('+i+')">✕</button>':'')
      +'</div></div>';
  }).join('');
}
function gbPolyUpdate(){
  Object.keys(aS.gb).forEach(function(k){if(k.indexOf('__GBPOLY__')===0)delete aS.gb[k];});
  var hasAny=gbPolyItems.some(function(n){return n.type;});
  if(!hasAny){clrCls(gEl('ftag-gbpoly-btn'));aUpdSt('gb');abdAutoPreview();return;}
  gbPolyItems.forEach(function(n,i){
    if(!n.type)return;
    var opt=gbPolyOpts.find(function(o){return o.id===n.type;});
    var finding=n.note?opt.def+' '+n.note.trim():opt.def;
    aS.gb['__GBPOLY__'+i+'__One '+finding]=opt.lv;
  });
  setCls(gEl('ftag-gbpoly-btn'),'warn');
  aUpdSt('gb');abdAutoPreview();
}
// ---- end GB Polypoid Panel ----

// Select and deselect homogeneous echo (fatty/cirrhotic/PLD → remove homo)
function aTagMutex(el,org,mutexVal){
  tag(el,org);
  // If newly selected, remove mutexVal
  if(isSel(el)){
    var homoEl=RD.getElementById('ftag-homo-btn');
    if(homoEl&&isSel(homoEl)){
      clrCls(homoEl);
      delete aS[org][mutexVal];
      aUpdSt(org);abdAutoPreview();
    }
  }
}
// Fatty liver panel
var fattyGrade=null;
var fattyVals={
  mild:{val:'mild fatty liver (bright liver parenchyma with increased liver-kidney contrast)',lv:'warn'},
  moderate:{val:'moderate fatty liver (bright liver parenchyma with increased liver-kidney contrast, far attenuation and obscured vessel)',lv:'warn'},
  severe:{val:'severe fatty liver (bright liver parenchyma with increased liver-kidney contrast, far attenuation, obscured vessel, gallbladder and diaphragm)',lv:'danger'}
};
// ---- Liver echotexture mutual exclusion ----
function _clearEchoAbnormals(){
  // Clear fatty panel state + button
  if(fattyGrade){delete aS.liver[fattyVals[fattyGrade].val];fattyGrade=null;}
  var fp=gEl('fatty-panel');if(fp)fp.style.display='none';
  ['ftag-fatty-btn','fatty-mild','fatty-moderate','fatty-severe'].forEach(function(id){clrCls(gEl(id));});
  // Clear hetero/cirrhotic/PLD vals from aS and DOM
  ['heterogeneous echotexture compatible with parenchymal liver disease',
   'cirrhotic change with heterogeneous echotexture and irregular surface',
   'polycystic liver disease (PLD)'].forEach(function(v){
    delete aS.liver[v];
    RD.querySelectorAll('#page-abd .ftag[data-val="'+v+'"]').forEach(clrCls);
  });
}
function aTagEchoNormal(el){
  var isOn=isSel(el);
  if(isOn){// deselect homogeneous echo
    clrCls(el);
    delete aS.liver['homogeneous echotexture'];
    aUpdSt('liver');abdAutoPreview();
    return;
  }
  // Clear all echotexture abnormals, then select homo
  _clearEchoAbnormals();
  aS.liver['homogeneous echotexture']='ok';
  el.classList.add('sel-ok');
  aUpdSt('liver');abdAutoPreview();
}
function aTagEchoAbnormal(el){
  var v=el.dataset.val,l=el.dataset.lvl;
  var isOn=isSel(el);
  // Always clear homogeneous echo
  clrCls(gEl('ftag-homo-btn'));
  delete aS.liver['homogeneous echotexture'];
  if(isOn){// toggle off this abnormal
    clrCls(el);
    delete aS.liver[v];
  } else {
    el.classList.add('sel-'+l);
    aS.liver[v]=l;
  }
  aUpdSt('liver');abdAutoPreview();
}
// ---- end echotexture ----

function toggleFattyPanel(){
  var btn=gEl('ftag-fatty-btn'),opening=panelFlip('fatty-panel');
  if(opening===null)return;
  if(opening){
    // Clear homogeneous echo
    clrCls(gEl('ftag-homo-btn'));
    delete aS.liver['homogeneous echotexture'];
    aUpdSt('liver');abdAutoPreview();
  } else {
    if(fattyGrade){delete aS.liver[fattyVals[fattyGrade].val];fattyGrade=null;}
    clrCls(btn);
    ['fatty-mild','fatty-moderate','fatty-severe'].forEach(function(id){var e=RD.getElementById(id);if(e)clrCls(e);});
    aUpdSt('liver');abdAutoPreview();
  }
}
function selectFatty(el){
  var grade=el.dataset.fgrade;
  ['fatty-mild','fatty-moderate','fatty-severe'].forEach(function(id){var e=RD.getElementById(id);if(e)clrCls(e);});
  if(fattyGrade){delete aS.liver[fattyVals[fattyGrade].val];}
  if(fattyGrade===grade){fattyGrade=null;['sel-ok','sel-warn','sel-danger'].forEach(c=>RD.getElementById('ftag-fatty-btn').classList.remove(c));aUpdSt('liver');abdAutoPreview();return;}
  fattyGrade=grade;
  var info=fattyVals[grade];
  aS.liver[info.val]=info.lv;
  el.classList.add('sel-'+info.lv);
  var btn=RD.getElementById('ftag-fatty-btn');
  clrCls(btn);
  btn.classList.add('sel-'+info.lv);
  // Remove homogeneous echo (already cleared on panel open, but ensure consistency)
  gEl('ftag-homo-btn').classList.remove('sel-ok','sel-warn','sel-danger');
  delete aS.liver['homogeneous echotexture'];
  aUpdSt('liver');abdAutoPreview();
}
function abdAutoPreview(){
  const oe=RD.getElementById('abd-rpt'),te=RD.getElementById('abd-rtxt');
  if(!oe||!te)return;
  oe.classList.add('vis');
  const chk=RD.getElementById('abd-ptchk').checked;
  const n=chk?RD.getElementById('abd-n').value.trim():'',d=chk?RD.getElementById('abd-d').value||'':'',doc=chk?RD.getElementById('abd-doc').value.trim():'';
  te.value=localAbdReport(n,d,doc,getIndication('abd'),abdCollect());
}
function aUpdSt(o){
  const vs=Object.values(aS[o]),st=RD.getElementById('ast-'+o),nd=RD.getElementById('and-'+o);
  if(!st)return;
  if(!vs.length){st.textContent='—';st.className='sec-status';nd.className='ndot';return}
  let lv='ok';if(vs.includes('warn'))lv='warn';if(vs.includes('danger'))lv='danger';
  st.textContent={ok:'NORMAL',warn:'NOTE',danger:'ABNORMAL'}[lv];
  st.className='sec-status '+(lv==='ok'?'normal':lv==='warn'?'partial':'abnormal');
  nd.className='ndot '+lv;
}
function abdScroll(id){RD.getElementById('asec-'+id)?.scrollIntoView({behavior:'smooth',block:'start'})}
function abdClear(){
  RD.querySelectorAll('#page-abd .ftag').forEach(t=>t.classList.remove('sel-ok','sel-warn','sel-danger'));
  RD.querySelectorAll('#page-abd textarea').forEach(t=>t.value='');
  RD.querySelectorAll('#ind-bar-abd .ind-tag').forEach(t=>t.classList.remove('sel'));
  const f=RD.getElementById('ind-free-abd');if(f)f.value='';
  for(const o in aS)aS[o]={};
  for(const[o,vs]of Object.entries(aDef)){vs.forEach(v=>{aS[o][v]='ok';RD.querySelectorAll(`#page-abd .ftag[data-val="${v}"]`).forEach(el=>el.classList.add('sel-ok'))});}
  for(const o in aS)aUpdSt(o);
  fattyGrade=null;
  var fp=RD.getElementById('fatty-panel');if(fp)fp.style.display='none';
  gbPolyItems=[];
  var gpp=gEl('gbpoly-panel');if(gpp)gpp.style.display='none';
  clrCls(gEl('ftag-gbpoly-btn'));
  var gplist=gEl('gbpoly-list');if(gplist)gplist.innerHTML='';
  gbStoneItems=[];gbCholType=null;gbPolyItems=[];panitisType=null;
  ['gbstone-panel','gbchol-panel','panitis-panel'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  ['ftag-gbstone-btn','ftag-gbchol-btn','gbchol-acute','gbchol-chronic','ftag-panitis-btn','panitis-acute','panitis-chronic'].forEach(function(id){clrCls(gEl(id));});
  var gsl=gEl('gbstone-list');if(gsl)gsl.innerHTML='';
  // Reset all simple panels + Lnod/Lmass
  Object.keys(abdSimpleCfg).forEach(function(id){
    if(abdPlusItems[id])abdPlusItems[id]=[];
    var p=gEl(id+'-panel');if(p)p.style.display='none';
    clrCls(gEl('ftag-'+id.toLowerCase()+'-btn'));
    var li=gEl(id+'-list');if(li)li.innerHTML='';
    var scfg=abdSimpleCfg[id];if(scfg&&aS[scfg.org])delete aS[scfg.org]['__'+id+'__'];
  });
  abdPlusItems.Lnod=[];abdPlusItems.Lmass=[];
  ['Lnod-panel','Lmass-panel'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  ['ftag-lnod-btn','ftag-lmass-btn'].forEach(function(id){clrCls(gEl(id));});
  ['Lnod','Lmass'].forEach(function(id){var li=gEl(id+'-list');if(li)li.innerHTML='';});
  var nb=gEl('ftag-lnod-btn');if(nb)nb.dataset.resolvedVal='';
  var mb=gEl('ftag-lmass-btn');if(mb)mb.dataset.resolvedVal='';
  abdRecoSel=[];
  var st=RD.getElementById('ast-areco');if(st){st.textContent='—';st.className='sec-status';}
  RD.getElementById('abd-rpt').classList.remove('vis');
  var rt=RD.getElementById('abd-rtxt');if(rt)rt.value='';
  clearPatientBar('abd');
  draftClear();
}
function abdCollect(){
  const lb={liver:'Liver',gb:'Gallbladder & Bile Duct',pan:'Pancreas',spl:'Spleen',kid:'Kidneys',aoth:'Others'};
  return Object.entries(lb).map(([o,l])=>{
    let ts=Object.keys(aS[o]).filter(k=>!/^__\w+__/.test(k)).map(function(k){return k.replace(/^__\w+__\d+__/,'');});
    const tagsOnly=ts.slice();
    // Simple panel items for this org
    Object.keys(abdSimpleCfg).forEach(function(sid){
      var scfg=abdSimpleCfg[sid];
      if(scfg.org!==o||!abdPlusItems[sid]||!abdPlusItems[sid].length)return;
      abdPlusItems[sid].forEach(function(item){
        ts.push('One '+scfg.label+(item.note?' '+item.note.trim():''));
      });
    });
    if(o==='liver'){
      // Add Lnod/Lmass (simple cfg items already added above)
      ['Lnod','Lmass'].forEach(function(id){
        (abdPlusItems[id]||[]).forEach(function(item){
          var note=item.note?item.note.trim():'';
          if(id==='Lnod'){var base=(item.echo?item.echo+' nodule':'nodule');ts.push('One '+base+(note?' '+note:''));}
          else{var base=(item.type||'tumor')+' (suspicious for malignancy)';ts.push('One '+base+(note?' '+note:''));}
        });
      });
    }
    if(o==='gb'){
      gbStoneItems.forEach(function(n){
        var opt=gbStoneOpts.find(function(x){return x.id===n.type;})||gbStoneOpts[0];
        var baseLabel=n.type==='stone'?'gallbladder stone':'gallbladder sludge';
        ts.push('One '+(n.note?baseLabel+' '+n.note.trim():opt.def));
      });
      gbPolyItems.forEach(function(n){
        if(!n.type)return;
        var opt=gbPolyOpts.find(function(x){return x.id===n.type;});
        if(!opt)return;
        var finding=n.note?opt.def+' '+n.note.trim():opt.def;
        // adenomyomatosis: no "One" prefix; others: prefix "One"
        ts.push(n.type==='adm'?finding:'One '+finding);
      });
    }
    const byside=a=>[...a.filter(v=>/^right/i.test(v)),...a.filter(v=>/^left/i.test(v)),...a.filter(v=>!/^right|^left/i.test(v))];
    if(o==='kid') ts=byside(ts);
    const ex=oneLine(RD.getElementById('aot-'+o)?.value);
    abdParts[o]={tags:o==='kid'?byside(tagsOnly):tagsOnly,free:ex};
    return `${l}: ${[...ts,...(ex?[ex]:[])].join('; ')||'unremarkable'}`;
  }).join('\n');
}
function abdGenerate(){
  const b=RD.getElementById('abd-gbtn'),bi=RD.getElementById('abd-bi'),bt=RD.getElementById('abd-bt');
  const chk=RD.getElementById('abd-ptchk').checked;
  const n=chk?RD.getElementById('abd-n').value.trim():'',d=chk?RD.getElementById('abd-d').value||'':'',doc=chk?RD.getElementById('abd-doc').value.trim():'';
  const indication=getIndication('abd');
  const oe=RD.getElementById('abd-rpt'),te=RD.getElementById('abd-rtxt');
  oe.classList.add('vis');
  const text = localAbdReport(n, d, doc, indication, abdCollect());
  te.value=text;
  repReveal(oe);
  bi.textContent='✓';bt.textContent='已更新';
  setTimeout(function(){bi.textContent='↻';bt.textContent='重新產生報告';},1200);
}

// THYROID (TI-RADS)
const tS={gland:{},lymph:{}};
let tNods=[],tActiveN=0;
const tiF={
  composition:{label:'Composition',opts:[{v:'cystic or almost completely cystic',p:0,l:'Cystic'},{v:'spongiform',p:0,l:'Spongiform'},{v:'mixed cystic and solid',p:1,l:'Mixed'},{v:'solid or almost completely solid',p:2,l:'Solid'}]},
  echogenicity:{label:'Echo',opts:[{v:'anechoic',p:0,l:'Anechoic'},{v:'hyperechoic or isoechoic',p:1,l:'Hyper/Iso'},{v:'hypoechoic',p:2,l:'Hypo'},{v:'very hypoechoic',p:3,l:'Very hypo'}]},
  shape:{label:'Shape',opts:[{v:'wider than tall',p:0,l:'Wider-than-tall'},{v:'taller than wide',p:3,l:'Taller-than-wide'}]},
  margin:{label:'Margin',opts:[{v:'smooth',p:0,l:'Smooth'},{v:'ill-defined',p:0,l:'Ill-defined'},{v:'lobulated or irregular',p:2,l:'Lobulated/Irreg'},{v:'extra-thyroidal extension',p:3,l:'Extra-thyroidal'}]},
  foci:{label:'Foci',opts:[{v:'none or comet-tail artifacts',p:0,l:'None/Comet-tail'},{v:'macrocalcifications',p:1,l:'Macrocalc'},{v:'rim calcifications',p:2,l:'Rim calc'},{v:'punctate echogenic foci (microcalcifications)',p:3,l:'Punctate/Micro'}]}
};
// ACR TI-RADS 2017 的 FNA 與追蹤門檻（以結節最大徑判斷，單位 cm）。
// 五項特徵都選完、尺寸也填了才給建議，避免沒計分的結節被當成 TR1。
const TI_TH={TR3:{fna:2.5,fu:1.5,sch:'at 1, 3, and 5 years'},TR4:{fna:1.5,fu:1.0,sch:'at 1, 2, 3, and 5 years'},TR5:{fna:1.0,fu:0.5,sch:'annually for up to 5 years'}};
// 換算成 cm：有寫 mm 就除以 10；沒寫單位又大於等於 10 的，多半是用 mm 打的，不猜，回傳 NaN
function tiMaxCm(s){
  s=String(s||'');const unit=((s.match(/mm|cm/gi)||[]).pop()||'').toLowerCase();
  const m=[...s.matchAll(/(\d+(?:\.\d+)?)\s*(mm|cm)?/gi)];if(!m.length)return NaN;
  const v=m.map(x=>{const u=(x[2]||unit).toLowerCase(),k=Number(x[1]);return u==='mm'?k/10:u==='cm'||k<10?k:NaN;});
  return v.some(isNaN)?NaN:+Math.max.apply(null,v).toFixed(2);
}
// 一項特徵選了哪些值：鈣化可以複選，存成陣列；其他項目存單一值
function tiVals(sc,k){const v=sc[k];return Array.isArray(v)?v:v?[v]:[];}
// spongiform 依 ACR 直接 0 分，不看其他四項；其餘要五項都選完才算完成
function tiDone(sc){return sc.composition==='spongiform'||Object.keys(tiF).every(k=>tiVals(sc,k).length);}
function tiMissing(sc){return tiDone(sc)?[]:Object.keys(tiF).filter(k=>!tiVals(sc,k).length).map(k=>tiF[k].label);}
function tiAdvice(n,i){
  if(!n||!tiDone(n.sc))return '';
  const cm=tiMaxCm(n.size);if(isNaN(cm))return '';
  const cat=tiCat(tiScore(n.sc)).l,th=TI_TH[cat],tag='Nodule '+(i+1)+' ('+cat+', '+cm+' cm): ';
  if(!th)return tag+'benign or not suspicious, no FNA or ultrasound follow-up needed per ACR TI-RADS.';
  if(cm>=th.fna)return tag+'FNA recommended per ACR TI-RADS (FNA if ≥'+th.fna+' cm).';
  if(cm>=th.fu)return tag+'ultrasound follow-up '+th.sch+' recommended per ACR TI-RADS (FNA if ≥'+th.fna+' cm).';
  return tag+'below the ACR TI-RADS follow-up threshold ('+th.fu+' cm), no FNA needed.';
}
// ACR TI-RADS 2017：0 分 TR1、2 分 TR2、3 分 TR3、4 至 6 分 TR4、7 分以上 TR5
function tiCat(pts){
  if(pts===0)return{l:'TR1',d:'Benign — No FNA'};
  if(pts<=2)return{l:'TR2',d:'Not suspicious — No FNA'};
  if(pts<=3)return{l:'TR3',d:'Mildly suspicious — FNA if ≥2.5cm'};
  if(pts<=6)return{l:'TR4',d:'Moderately suspicious — FNA if ≥1.5cm'};
  return{l:'TR5',d:'Highly suspicious — FNA if ≥1.0cm'};
}
function tiPts(sc,k){return tiVals(sc,k).reduce((s,v)=>{const o=tiF[k].opts.find(x=>x.v===v);return s+(o?o.p:0)},0)}
function tiScore(sc){return sc.composition==='spongiform'?0:Object.keys(tiF).reduce((s,k)=>s+tiPts(sc,k),0)}

function initThy(){
  const def={gland:['thyroid gland normal in size and shape']};
  for(const[o,vs]of Object.entries(def)){vs.forEach(v=>{tS[o][v]='ok';RD.querySelectorAll(`#page-thy .ftag[data-val="${v}"]`).forEach(el=>el.classList.add('sel-ok'))});tUpdSt(o);}
  tS.lymph={};tUpdSt('lymph');
  RD.getElementById('tst-nod').textContent='NO NODULE';
  RD.getElementById('tst-nod').className='sec-status normal';
  RD.getElementById('tnd-nod').className='ndot ok';
}
// Hashimoto/Graves: exclusive within group + clears normal echo
function tTagDiffuse(el){
  var o=el.dataset.org,v=el.dataset.val,l=el.dataset.lvl;
  var wasOn=isSel(el);
  // Clear all in thy-diffuse group
  RD.querySelectorAll('#page-thy .ftag[data-group="thy-diffuse"]').forEach(function(e){
    clrCls(e);delete tS[o][e.dataset.val];
  });
  if(!wasOn){
    el.classList.add('sel-'+l);tS[o][v]=l;
    // Clear normal echo
    var normalEl=RD.querySelector('#page-thy .ftag[data-val="normal echogenicity and homogeneous texture"]');
    if(normalEl){clrCls(normalEl);delete tS[o]['normal echogenicity and homogeneous texture'];}
  }
  tUpdSt(o);thyAutoPreview();
}

// ---- Thyroid cystic lesion panel ----
var thyCystItems=[];
function toggleThyCystPanel(){
  var btn=gEl('ftag-thycyst-btn'),opening=panelFlip('thycyst-panel');
  if(opening===null)return;
  if(opening){
    // Clear normal echo (tTagMutexOrg effect)
    unselect('thy','gland','normal echogenicity and homogeneous texture');
    if(!thyCystItems.length)thyCystItems=[{note:''}];
    thyCystRender();setCls(btn,'warn');
    tUpdSt('gland');thyAutoPreview();
  } else {
    thyCystItems=[];clrCls(btn);
    delete tS.gland['__THYCYST__'];
    gEl('thycyst-list').innerHTML='';
    tUpdSt('gland');thyAutoPreview();
  }
}
function thyCystAdd(){thyCystItems.push({note:''});thyCystRender();thyCystUpdate();}
function thyCystRemove(i){
  thyCystItems.splice(i,1);
  if(!thyCystItems.length){
    gEl('thycyst-panel').style.display='none';clrCls(gEl('ftag-thycyst-btn'));
    delete tS.gland['__THYCYST__'];tUpdSt('gland');thyAutoPreview();return;
  }
  thyCystRender();thyCystUpdate();
}
function thyCystNoteChange(i,val){thyCystItems[i].note=val;thyCystUpdate();}
function thyCystRender(){
  var el=gEl('thycyst-list');if(!el)return;
  el.innerHTML=thyCystItems.map(function(item,i){
    return '<div class="row4 mb6">'
      +'<input class="in-flex" type="text" value="'+(item.note||'').replace(/"/g,'&quot;')+'" oninput="thyCystNoteChange('+i+',this.value)">'
      +(thyCystItems.length>1?'<button class="mini-btn-xs" onclick="thyCystRemove('+i+')">✕</button>':'')
      +'</div>';
  }).join('');
}
function thyCystUpdate(){
  delete tS.gland['__THYCYST__'];
  if(!thyCystItems.length){clrCls(gEl('ftag-thycyst-btn'));tUpdSt('gland');thyAutoPreview();return;}
  var findings=thyCystItems.map(function(item){
    return 'One cystic lesion within the thyroid gland'+(item.note?' ('+item.note.trim()+')':'');
  }).join('; ');
  tS.gland['__THYCYST__']=findings;
  setCls(gEl('ftag-thycyst-btn'),'warn');
  tUpdSt('gland');thyAutoPreview();
}
// ---- end thyroid cyst panel ----

function thyAutoPreview(){
  const oe=RD.getElementById('thy-rpt'),te=RD.getElementById('thy-rtxt');
  if(!oe||!te)return;
  oe.classList.add('vis');
  const chk=RD.getElementById('thy-ptchk').checked;
  const n=chk?RD.getElementById('thy-n').value.trim():'',d=chk?RD.getElementById('thy-d').value||'':'',doc=chk?RD.getElementById('thy-doc').value.trim():'';
  te.value=localThyReport(n,d,doc,getIndication('thy'),thyCollect());
}
function tUpdSt(o){
  const rawVs=Object.entries(tS[o]||{});
  // __THYCYST__ stores findings string, not lv; treat as 'warn' if present
  const vs=rawVs.map(([k,v])=>k==='__THYCYST__'?'warn':v);
  const st=RD.getElementById('tst-'+o),nd=RD.getElementById('tnd-'+o);
  if(!st)return;
  if(!vs.length){st.textContent='—';st.className='sec-status';nd.className='ndot';return}
  let lv='ok';if(vs.includes('warn'))lv='warn';if(vs.includes('danger'))lv='danger';
  st.textContent={ok:'NORMAL',warn:'NOTE',danger:'ABNORMAL'}[lv];
  st.className='sec-status '+(lv==='ok'?'normal':lv==='warn'?'partial':'abnormal');
  nd.className='ndot '+lv;
}
function thyScroll(id){RD.getElementById('tsec-'+id)?.scrollIntoView({behavior:'smooth',block:'start'})}
function tNoNod(){
  RD.getElementById('t-nonod').classList.add('sel-ok');
  RD.getElementById('t-hasnod').classList.remove('sel-ok','sel-warn');
  RD.getElementById('t-nod-ws').style.display='none';
  tNods=[];
  RD.getElementById('tst-nod').textContent='NO NODULE';
  RD.getElementById('tst-nod').className='sec-status normal';
  RD.getElementById('tnd-nod').className='ndot ok';
  thyAutoPreview();
}
function tHasNod(){
  RD.getElementById('t-hasnod').classList.add('sel-warn');
  RD.getElementById('t-nonod').classList.remove('sel-ok');
  RD.getElementById('t-nod-ws').style.display='block';
  if(!tNods.length)tAddNod();
  tNodStatus();
  thyAutoPreview();
}
function tAddNod(){tNods.push({loc:'',size:'',sc:{}});tRenderTabs();tSetActive(tNods.length-1);tNodStatus();thyAutoPreview();}
function tRenderTabs(){RD.getElementById('t-ntabs').innerHTML=tNods.map((n,i)=>`<div class="nodule-tab ${i===tActiveN?'active':''}" onclick="tSetActive(${i})">Nodule ${i+1}<\/div>`).join('');}
function tSetActive(i){tActiveN=i;tRenderTabs();tRenderPanels();}
function tRenderPanels(){
  RD.getElementById('t-npanels').innerHTML=tNods.map((n,ni)=>{
    const sc=n.sc,done=tiDone(sc),miss=tiMissing(sc),cat=tiCat(tiScore(sc));
    return `
  <div class="nodule-panel ${ni===tActiveN?'active':''}" id="tnp-${ni}">
    <div class="ti-top">
      <div class="pt-field"><label for="tn-loc-${ni}">Location<\/label>
        <select id="tn-loc-${ni}" onchange="tNods[${ni}].loc=this.value;tNodStatus();thyAutoPreview()">
          <option value="">—<\/option>
          ${['right lobe upper','right lobe mid','right lobe lower','left lobe upper','left lobe mid','left lobe lower','isthmus'].map(l=>`<option ${n.loc===l?'selected':''}>${l}<\/option>`).join('')}
        <\/select>
      <\/div>
      <div class="pt-field"><label for="tn-size-${ni}">Size cm (W×H)<\/label>
        <input type="text" id="tn-size-${ni}" inputmode="decimal" autocomplete="off" value="${escHtml(n.size)}" oninput="tNods[${ni}].size=this.value;thyAutoPreview()">
      <\/div>
    <\/div>
    ${Object.entries(tiF).map(([k,f])=>`
      <div class="ti-row"><div class="fl">${f.label}<\/div><div class="fg">
        ${f.opts.map(o=>`<span class="ftag ${tiVals(sc,k).includes(o.v)?'sel-warn':''}" onclick="tSetScore(${ni},'${k}','${o.v}')" title="${o.p}pt">${o.l} <span style="font-size:12px">(${o.p})<\/span><\/span>`).join('')}
      <\/div><div class="ti-pt">${tiVals(sc,k).length?tiPts(sc,k)+' 分':'—'}<\/div><\/div>
    `).join('')}
    <div class="ti-score-bar">
      <div class="sc-box hl"><span class="sl">TOTAL<\/span><span class="sv">${done?tiScore(sc):'—'}<\/span><\/div>
      <div class="ti-cat-info">${done?`<div class="tl">${cat.l}<\/div><div class="td">${cat.d}<\/div>`:`<div class="td">未選：${miss.join('、')}<\/div>`}<\/div>
      ${miss.some(x=>/Shape|Margin|Foci/.test(x))?`<button type="button" class="btn-row-add ti-rest" onclick="tRestZero(${ni})">其餘 0 分<\/button>`:''}
    <\/div>
    <div class="ot-field"><label for="tn-note-${ni}">Additional notes<\/label><textarea id="tn-note-${ni}" oninput="tNods[${ni}].notes=this.value;thyAutoPreview()">${escHtml(n.notes)}<\/textarea><\/div>
    ${tNods.length>1?`<button onclick="tRemNod(${ni})" style="margin-top:6px;padding:3px 9px;font-size:12px;font-family:var(--mono);cursor:pointer;border:1px solid var(--border);border-radius:3px;background:var(--bg);color:var(--text-muted)">✕ Remove nodule ${ni+1}<\/button>`:''}
  <\/div>`;}).join('');
}
// 再點一次取消；鈣化可以複選，none 與其他鈣化互斥
function tSetScore(ni,k,v){
  const sc=tNods[ni].sc;
  if(k==='foci'){
    const none=tiF.foci.opts[0].v,cur=tiVals(sc,k);
    let next=cur.includes(v)?cur.filter(x=>x!==v):v===none?[v]:cur.filter(x=>x!==none).concat(v);
    next=tiF.foci.opts.map(o=>o.v).filter(x=>next.includes(x));
    if(next.length)sc.foci=next;else delete sc.foci;
  }else if(sc[k]===v)delete sc[k];else sc[k]=v;
  tRenderPanels();tNodStatus();thyAutoPreview();
}
// 形狀、邊緣、鈣化還沒選的，一次補成 0 分的選項（wider than tall、smooth、none）
function tRestZero(ni){
  const sc=tNods[ni].sc;
  if(!sc.shape)sc.shape=tiF.shape.opts[0].v;
  if(!sc.margin)sc.margin=tiF.margin.opts[0].v;
  if(!tiVals(sc,'foci').length)sc.foci=[tiF.foci.opts[0].v];
  tRenderPanels();tNodStatus();thyAutoPreview();
}
function tRemNod(i){tNods.splice(i,1);tActiveN=Math.min(tActiveN,tNods.length-1);if(!tNods.length){tNoNod();return}tRenderTabs();tRenderPanels();tNodStatus();thyAutoPreview();}
function tNodStatus(){
  const st=RD.getElementById('tst-nod'),nd=RD.getElementById('tnd-nod');if(!st)return;
  if(!tNods.length){st.textContent='NO NODULE';st.className='sec-status normal';nd.className='ndot ok';return;}
  const done=tNods.filter(n=>tiDone(n.sc)),mx=done.length?Math.max(...done.map(n=>tiScore(n.sc))):-1;
  // 有結節還沒選完時至少顯示黃燈，不顯示成正常
  let lv=done.length<tNods.length?'warn':'ok';if(mx>=3)lv='warn';if(mx>=4)lv='danger';
  st.textContent=mx<0?'NODULE':`${tiCat(mx).l} (${mx}pts)`;
  st.className='sec-status '+(lv==='ok'?'normal':lv==='warn'?'partial':'abnormal');
  nd.className='ndot '+lv;
}
function thyClear(){
  RD.querySelectorAll('#page-thy .ftag').forEach(t=>t.classList.remove('sel-ok','sel-warn','sel-danger'));
  RD.querySelectorAll('#page-thy textarea').forEach(t=>t.value='');
  RD.querySelectorAll('#ind-bar-thy .ind-tag').forEach(t=>t.classList.remove('sel'));
  const f=RD.getElementById('ind-free-thy');if(f)f.value='';
  for(const o in tS)tS[o]={};
  tNods=[];tActiveN=0;
  RD.getElementById('t-nod-ws').style.display='none';
  RD.getElementById('t-ntabs').innerHTML='';
  RD.getElementById('t-npanels').innerHTML='';
  RD.getElementById('t-nonod').classList.add('sel-ok');
  RD.getElementById('t-hasnod').classList.remove('sel-ok','sel-warn');
  initThy();
  thyRecoSel=[];
  thyCystItems=[];delete tS.gland['__THYCYST__'];
  var tp=gEl('thycyst-panel');if(tp)tp.style.display='none';
  clrCls(gEl('ftag-thycyst-btn'));var tl=gEl('thycyst-list');if(tl)tl.innerHTML='';
  var st=RD.getElementById('tst-treco');if(st){st.textContent='—';st.className='sec-status';}
  RD.getElementById('thy-rpt').classList.remove('vis');
  var rt=RD.getElementById('thy-rtxt');if(rt)rt.value='';
  clearPatientBar('thy');
  draftClear();
}
function thyCollect(){
  const gRaw=Object.keys(tS.gland).filter(k=>k!=='__THYCYST__');
  const gg=oneLine(RD.getElementById('tot-gland').value);
  const l=Object.keys(tS.lymph),ll=oneLine(RD.getElementById('tot-lymph').value);
  const hasLymph = l.length>0 || ll.length>0;
  // Add thyroid cyst findings
  const cystLines=thyCystItems.map(function(item){
    return 'One cystic lesion within the thyroid gland'+(item.note?' ('+item.note.trim()+')':'');
  });
  const gAll=[...gRaw,...cystLines,...(gg?[gg]:[])];
  const nodLines=!tNods.length?'No thyroid nodule identified.':tNods.map((n,i)=>{
    const sc=tiScore(n.sc),cat=tiCat(sc);
    const feats=Object.entries(tiF).map(([k,f])=>{const v=tiVals(n.sc,k);return v.length?`${f.label}: ${v.join(' and ')}`:null}).filter(Boolean).join(', ');
    const notes=oneLine(n.notes);
    return `Nodule ${i+1}: ${n.loc||'location unspecified'}, size ${withUnit(n.size,'cm')||'not measured'}; ${feats||'features not fully characterized'}${tiDone(n.sc)?`; TI-RADS score ${sc} (${cat.l} — ${cat.d})`:''}${notes?'; '+notes:''}`;
  }).join('\n');
  let result=`Thyroid gland: ${gAll.join('; ')||'normal'}\nNodules:\n${nodLines}`;
  if(hasLymph) result+=`\nLymph nodes: ${[...l,...(ll?[ll]:[])].join('; ')}`;
  return result;
}
function thyGenerate(){
  const b=RD.getElementById('thy-gbtn'),bi=RD.getElementById('thy-bi'),bt=RD.getElementById('thy-bt');
  const chk=RD.getElementById('thy-ptchk').checked;
  const n=chk?RD.getElementById('thy-n').value.trim():'',d=chk?RD.getElementById('thy-d').value||'':'',doc=chk?RD.getElementById('thy-doc').value.trim():'';
  const indication=getIndication('thy');
  const oe=RD.getElementById('thy-rpt'),te=RD.getElementById('thy-rtxt');
  oe.classList.add('vis');
  const text = localThyReport(n, d, doc, indication, thyCollect());
  te.value=text;
  repReveal(oe);
  bi.textContent='✓';bt.textContent='已更新';
  setTimeout(function(){bi.textContent='↻';bt.textContent='重新產生報告';},1200);
}

// CAROTID ULTRASOUND
const cS={imt:{},plaque:{},flow:{},vert:{}};
let cPlaques=[];
let cHasPlaq=false;

const cDef={
  imt:['IMT within normal limits bilaterally'],
  plaque:[],
  flow:[],
  vert:[]
};

function initCar(){
  for(const[o,vs]of Object.entries(cDef)){
    vs.forEach(v=>{cS[o][v]='ok';RD.querySelectorAll(`#page-car .ftag[data-val="${v}"]`).forEach(el=>el.classList.add('sel-ok'))});
    cUpdSt(o);
  }
  // No plaque default
  RD.getElementById('c-noplaq').classList.add('sel-ok');
  cUpdPlaqSt();
}

function carAutoPreview(){
  const oe=RD.getElementById('car-rpt'),te=RD.getElementById('car-rtxt');
  if(!oe||!te)return;
  oe.classList.add('vis');
  const chk=RD.getElementById('car-ptchk').checked;
  const n=chk?RD.getElementById('car-n').value.trim():'',d=chk?RD.getElementById('car-d').value||'':'',doc=chk?RD.getElementById('car-doc').value.trim():'';
  te.value=localCarReport(n,d,doc,getIndication('car'),carCollect());
}
function cUpdSt(o){
  const vs=Object.values(cS[o]),st=RD.getElementById('cst-'+o),nd=RD.getElementById('cnd-'+o);
  if(!st)return;
  if(!vs.length){st.textContent='—';st.className='sec-status';nd.className='ndot';return}
  let lv='ok';if(vs.includes('warn'))lv='warn';if(vs.includes('danger'))lv='danger';
  st.textContent={ok:'NORMAL',warn:'NOTE',danger:'ABNORMAL'}[lv];
  st.className='sec-status '+(lv==='ok'?'normal':lv==='warn'?'partial':'abnormal');
  nd.className='ndot '+lv;
}
function carScroll(id){RD.getElementById('csec-'+id)?.scrollIntoView({behavior:'smooth',block:'start'})}

function imtUpdate(){
  const ids=['rcca','lcca','rica','lica'];
  let maxV=null,maxLv=null;
  ids.forEach(id=>{
    const el=RD.getElementById('imt-'+id);
    const ind=RD.getElementById('ind-'+id);
    const hint=RD.getElementById('hint-'+id);
    const v=parseFloat(el.value);
    if(isNaN(v)||el.value===''){ind.className='imt-indicator';hint.textContent='';return}
    let lv,ht;
    if(v<0.8){lv='ok';ht='Ideal (<0.8mm)'}
    else if(v<=1.0){lv='warn';ht='Borderline (0.8–1.0mm)'}
    else{lv='danger';ht='High risk (>1.0mm)'}
    ind.className='imt-indicator '+lv;
    hint.textContent=ht;
    hint.style.color=lv==='ok'?'var(--ok)':lv==='warn'?'var(--warn)':'var(--danger)';
    if(maxV===null||v>maxV){maxV=v;maxLv=lv;}
  });
  const sumEl=RD.getElementById('imt-summary');
  const maxEl=RD.getElementById('imt-max-val');
  const badgeEl=RD.getElementById('imt-risk-badge');
  if(maxV!==null){
    sumEl.style.display='flex';
    maxEl.textContent=maxV.toFixed(2);
    const badges={ok:{txt:'IDEAL',bg:var2('ok-light'),color:var2('ok')},warn:{txt:'BORDERLINE',bg:var2('warn-light'),color:var2('warn')},danger:{txt:'HIGH RISK',bg:var2('danger-light'),color:var2('danger')}};
    const b=badges[maxLv];
    badgeEl.textContent=b.txt;
    badgeEl.style.background=b.bg;
    badgeEl.style.color=b.color;
  } else {
    sumEl.style.display='none';
  }
  imtSyncTag(maxLv);
  cUpdSt('imt');
  carAutoPreview();
}
/* IMT 數值換級時，自動換成對應的片語，報告才不會同時寫 1.2 mm 又寫正常。
   同一級內手動改選的片語不動；數值全部清掉時，只收回自動選上的那一個。 */
var imtAuto=null;
const IMT_VAL={ok:'IMT within normal limits bilaterally',warn:'mildly increased IMT (0.8–1.0mm)',danger:'increased IMT (>1.0mm)'};
function imtSyncTag(lv){
  if(lv===imtAuto)return;
  const prev=imtAuto;imtAuto=lv;
  if(lv===null){if(!(IMT_VAL[prev] in cS.imt))return;lv='ok';}
  Object.keys(IMT_VAL).forEach(k=>{delete cS.imt[IMT_VAL[k]];});
  const asym=Object.keys(cS.imt).some(v=>/^asymmetric/.test(v));
  if(lv!=='ok'||!asym)cS.imt=Object.assign({[IMT_VAL[lv]]:lv},cS.imt);
  RD.querySelectorAll('#page-car .ftag[data-org="imt"]').forEach(e=>{clrCls(e);const l=cS.imt[e.dataset.val];if(l)e.classList.add('sel-'+l);});
}
function var2(name){
  return getComputedStyle(RD.host).getPropertyValue('--'+name).trim();
}

function cNoPlaque(){
  cHasPlaq=false;
  cS.plaque={};RD.querySelectorAll('#page-car .ftag[data-org="plaque"]').forEach(clrCls);
  RD.getElementById('c-noplaq').classList.add('sel-ok');
  RD.getElementById('c-hasplaq').classList.remove('sel-ok','sel-warn');
  RD.getElementById('c-plaq-ws').style.display='none';
  cPlaques=[];
  cUpdPlaqSt();
  carAutoPreview();
}
function cHasPlaque(){
  cHasPlaq=true;
  RD.getElementById('c-hasplaq').classList.add('sel-warn');
  RD.getElementById('c-noplaq').classList.remove('sel-ok');
  RD.getElementById('c-plaq-ws').style.display='block';
  if(!cPlaques.length)addPlaqueRow();
  cUpdPlaqSt();
  carAutoPreview();
}
function cUpdPlaqSt(){
  const st=RD.getElementById('cst-plaque'),nd=RD.getElementById('cnd-plaque');
  if(!cHasPlaq){st.textContent='NO PLAQUE';st.className='sec-status normal';nd.className='ndot ok';return}
  const tags=Object.values(cS.plaque);
  let lv='warn';if(tags.includes('danger'))lv='danger';
  st.textContent='PLAQUE';
  st.className='sec-status '+(lv==='warn'?'partial':'abnormal');
  nd.className='ndot '+lv;
}
function addPlaqueRow(){
  cPlaques.push({loc:'',side:'',size:'',echo:'',surface:'',sten:''});
  renderPlaqueTable();
  carAutoPreview();
}
function renderPlaqueTable(){
  const tb=RD.getElementById('plaq-body');
  tb.innerHTML=cPlaques.map((p,i)=>`
    <tr>
      <td><select onchange="cPlaques[${i}].loc=this.value;carAutoPreview()">
        <option value="">—<\/option>
        ${['CCA','Bifurcation','ICA proximal','ICA','ECA'].map(l=>`<option ${p.loc===l?'selected':''}>${l}<\/option>`).join('')}
      <\/select><\/td>
      <td><select onchange="cPlaques[${i}].side=this.value;carAutoPreview()">
        <option value="">—<\/option>
        <option ${p.side==='Right'?'selected':''}>Right<\/option>
        <option ${p.side==='Left'?'selected':''}>Left<\/option>
        <option ${p.side==='Bilateral'?'selected':''}>Bilateral<\/option>
      <\/select><\/td>
      <td><input type="text" inputmode="decimal" autocomplete="off" aria-label="Plaque ${i+1} size (mm)" value="${escHtml(p.size)}" oninput="cPlaques[${i}].size=this.value;carAutoPreview()"><\/td>
      <td><select onchange="cPlaques[${i}].echo=this.value;carAutoPreview()">
        <option value="">—<\/option>
        <option ${p.echo==='Soft/hypoechoic'?'selected':''}>Soft/hypoechoic<\/option>
        <option ${p.echo==='Mixed'?'selected':''}>Mixed<\/option>
        <option ${p.echo==='Fibrous/echogenic'?'selected':''}>Fibrous/echogenic<\/option>
        <option ${p.echo==='Calcified'?'selected':''}>Calcified<\/option>
      <\/select><\/td>
      <td><select onchange="cPlaques[${i}].surface=this.value;carAutoPreview()">
        <option value="">—<\/option>
        <option ${p.surface==='Smooth'?'selected':''}>Smooth<\/option>
        <option ${p.surface==='Irregular'?'selected':''}>Irregular<\/option>
        <option ${p.surface==='Ulcerated'?'selected':''}>Ulcerated<\/option>
      <\/select><\/td>
      <td><select onchange="cPlaques[${i}].sten=this.value;carAutoPreview()">
        <option value="">—<\/option>
        <option ${p.sten==='<50%'?'selected':''}>&lt;50%<\/option>
        <option ${p.sten==='50-69%'?'selected':''}>50-69%<\/option>
        <option ${p.sten==='≥70%'?'selected':''}>≥70%<\/option>
        <option ${p.sten==='Near-occlusion'?'selected':''}>Near-occlusion<\/option>
      <\/select><\/td>
      <td><button class="btn-row-del" onclick="removePlaqueRow(${i})">✕<\/button><\/td>
    <\/tr>
  `).join('');
}
function removePlaqueRow(i){cPlaques.splice(i,1);if(!cPlaques.length)cNoPlaque();else{renderPlaqueTable();carAutoPreview();}}

function carClear(){
  RD.querySelectorAll('#page-car .ftag').forEach(t=>t.classList.remove('sel-ok','sel-warn','sel-danger'));
  RD.querySelectorAll('#page-car textarea').forEach(t=>t.value='');
  RD.querySelectorAll('#page-car input[type=number]').forEach(t=>t.value='');
  RD.querySelectorAll('#ind-bar-car .ind-tag').forEach(t=>t.classList.remove('sel'));
  const f=RD.getElementById('ind-free-car');if(f)f.value='';
  for(const o in cS)cS[o]={};
  cPlaques=[];cHasPlaq=false;imtAuto=null;
  RD.getElementById('c-plaq-ws').style.display='none';
  RD.getElementById('plaq-body').innerHTML='';
  imtUpdate();
  RD.getElementById('imt-summary').style.display='none';
  initCar();
  carRecoSel=[];
  var st=RD.getElementById('cst-creco2');if(st){st.textContent='—';st.className='sec-status';}
  RD.getElementById('car-rpt').classList.remove('vis');
  var rt=RD.getElementById('car-rtxt');if(rt)rt.value='';
  clearPatientBar('car');
  draftClear();
}

function carCollect(){
  const ids=['rcca','lcca','rica','lica'];
  const labels_={'rcca':'R-CCA','lcca':'L-CCA','rica':'R-ICA','lica':'L-ICA'};
  const imtLines=ids.map(id=>{const v=RD.getElementById('imt-'+id).value;return v?`${labels_[id]}: ${v} mm`:null}).filter(Boolean);
  const imtTags=Object.keys(cS.imt);
  const imtOt=oneLine(RD.getElementById('cot-imt').value);

  const plaqLines=cHasPlaq?cPlaques.map((p,i)=>`Plaque ${i+1}: `+[[p.side,p.loc].filter(Boolean).join(' ')||'location unspecified',
    'size '+(withUnit(p.size,'mm')||'not measured'),p.echo&&p.echo+' echogenicity',p.surface&&p.surface+' surface',
    'stenosis '+(p.sten||'not estimated')].filter(Boolean).join(', ')).join('\n'):'No plaque identified';
  const plaqTags=Object.keys(cS.plaque);
  const plaqOt=oneLine(RD.getElementById('cot-plaque').value);

  const flowTags=Object.keys(cS.flow);
  const flowOt=oneLine(RD.getElementById('cot-flow').value);
  const vertTags=Object.keys(cS.vert);
  const vertOt=oneLine(RD.getElementById('cot-vert').value);

  const parts=[
    `IMT:\n${joinSemi([...imtLines,...imtTags,...(imtOt?[imtOt]:[])])||'Within normal limits'}`,
    `Plaque:\n${plaqLines}\n${[...plaqTags,...(plaqOt?[plaqOt]:[])].join('; ')||''}`
  ];
  const flowStr=[...flowTags,...(flowOt?[flowOt]:[])].join('; ');
  if(flowStr) parts.push(`Flow & Stenosis:\n${flowStr}`);
  const vertStr=[...vertTags,...(vertOt?[vertOt]:[])].join('; ');
  if(vertStr) parts.push(`Vertebral Arteries:\n${vertStr}`);
  return parts.join('\n\n');
}

function carGenerate(){
  const b=RD.getElementById('car-gbtn'),bi=RD.getElementById('car-bi'),bt=RD.getElementById('car-bt');
  const chk=RD.getElementById('car-ptchk').checked;
  const n=chk?RD.getElementById('car-n').value.trim():'',d=chk?RD.getElementById('car-d').value||'':'',doc=chk?RD.getElementById('car-doc').value.trim():'';
  const indication=getIndication('car');
  const oe=RD.getElementById('car-rpt'),te=RD.getElementById('car-rtxt');
  oe.classList.add('vis');
  const text = localCarReport(n, d, doc, indication, carCollect());
  te.value=text;
  repReveal(oe);
  bi.textContent='✓';bt.textContent='已更新';
  setTimeout(function(){bi.textContent='↻';bt.textContent='重新產生報告';},1200);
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

var egdSel     = {prep:[],esoph:[],ej:[],stomach:[],duo:[],eoth:[],ereco:[]};
// parallel store: val -> button label text (innerText)
var egdSelText = {prep:{},esoph:{},ej:{},stomach:{},duo:{},eoth:{},ereco:{}};

// Default pre-selections for EGD
var egdDef = {
  prep: [
    {v:'Simethicone (20mg/mL) 5mL PO', lv:'ok'},
    {v:'10% Lidocaine local spray', lv:'ok'},
    {v:'Hyoscine (Scopolamine) 20mg IV slowly', lv:'ok'},
    {v:'adequate preparation', lv:'ok'},
    {v:'performed without sedation', lv:'ok'}
  ],
  esoph: [{v:'No obvious mucosa lesion nor mass along the lumen. The squamous columnar junction is at 40cm level from incisor.', lv:'ok'}],
  ej:    [],
  stomach:[{v:'Clear lumen with good contraction and insufflation.', lv:'ok'},{v:'stomach mucosa normal', lv:'ok'}],
  duo:   [{v:'No active mucosal lesion nor mass of the bulb. Negative findings of the proximal 2nd portion. (papilla not approachable)', lv:'ok'}],
  eoth:  [],
  ereco: []
};

function egdInit() {
  for(var grp in egdDef){
    egdDef[grp].forEach(function(item){
      egdSel[grp].push(item.v);
      var el = RD.querySelector('#page-egd .ftag[data-val="'+item.v.replace(/"/g,'\\"')+'"]');
      egdSelText[grp][item.v] = el ? el.innerText.trim() : item.v;
      RD.querySelectorAll('#page-egd .ftag[data-val="'+item.v+'"]').forEach(function(el){
        el.classList.add('sel-'+item.lv);
      });
    });
    egdUpdStatus(grp);
  }
}
// EGD esophagus panel state
var kodsiGrade=null, laGrade=null, varicesForm=null, causticGrade=null;
var laVals={
  A:{val:'Mucosal breaks < 5 mm at squamous columnar junction that do not extend between the tops of two mucosal folds.',lv:'warn'},
  B:{val:'Mucosal breaks > 5 mm at squamous columnar junction that do not extend between the tops of two mucosal folds.',lv:'warn'},
  C:{val:'Mucosal breaks at squamous columnar junction that are continuous between the tops of two mucosal folds but which involve less than 75% of the circumference.',lv:'danger'},
  D:{val:'Mucosal breaks at squamous columnar junction which involve at least 75% of the circumference.',lv:'danger'}
};
var causticLvMap={'0':'ok','I':'warn','IIA':'warn','IIB':'warn','IIIA':'danger','IIIB':'danger','IV':'danger'};

// Generic helpers
function gEl(id){return RD.getElementById(id);}
function gVal(id){return (gEl(id)||{value:''}).value.trim()||'__';}
/* 細項面板開關：切換面板顯示，回傳 true＝剛打開、false＝剛關上、null＝找不到面板 */
function panelFlip(id){ var p=gEl(id); if(!p) return null; var o=p.style.display==='none'; p.style.display=o?'block':'none'; return o; }
/* 取消某個片語（外觀與報告狀態都清掉），例如打開異常面板時取消同段的「正常」 */
function unselect(tool,g,val){ RD.querySelectorAll('#page-'+tool+' .ftag[data-val="'+val+'"]').forEach(clrCls); PH[tool].del(g,val); }
/* 不能點的片語閃一下紅框 */
function flash(el){ if(!el) return; el.style.outline='2px solid var(--danger)'; setTimeout(function(){ el.style.outline=''; },600); }
function clrCls(el){if(el)el.classList.remove('sel-ok','sel-warn','sel-danger');}
function setCls(el,lv){if(el){clrCls(el);el.classList.add('sel-'+lv);}}
function removeFillVal(key){
  var arr=egdSel.esoph;
  for(var i=arr.length-1;i>=0;i--){
    if(arr[i].indexOf(key)===0){delete egdSelText.esoph[arr[i]];arr.splice(i,1);}
  }
}
function pushEsoph(val,label){egdSel.esoph.push(val);egdSelText.esoph[val]=label;}
function esophRefresh(){egdUpdStatus('esoph');egdAutoPreview();}

// Generic toggle for simple grade-based panels (KODSI/LA/Varices/Caustic)
function toggleGradePanel(panelId,btnId,childIds,stateRef,clearFn){
  var btn=gEl(btnId),opening=panelFlip(panelId);
  if(opening===null)return;
  if(!opening){clearFn();clrCls(btn);childIds.forEach(function(id){clrCls(gEl(id));});esophRefresh();}
}

// LA
var ESOPH_UNREM='No obvious mucosa lesion nor mass along the lumen. The squamous columnar junction is at 40cm level from incisor.';
function clearEsophUnrem(){
  var idx=egdSel.esoph.indexOf(ESOPH_UNREM);
  if(idx>-1){egdSel.esoph.splice(idx,1);delete egdSelText.esoph[ESOPH_UNREM];}
  RD.querySelectorAll('#page-egd .ftag[data-val="'+ESOPH_UNREM+'"]').forEach(clrCls);
}
function toggleLaPanel(){
  var opening=gEl('la-panel')&&gEl('la-panel').style.display==='none';
  if(opening)clearEsophUnrem();
  toggleGradePanel('la-panel','ftag-la-btn',['la-A','la-B','la-C','la-D'],null,function(){
    removeFillVal('Mucosal breaks');laGrade=null;
  });
}
function selectLa(el){
  var grade=el.dataset.grade;
  ['la-A','la-B','la-C','la-D'].forEach(function(id){clrCls(gEl(id));});
  removeFillVal('Mucosal breaks');
  if(laGrade&&laGrade===grade){laGrade=null;clrCls(gEl('ftag-la-btn'));esophRefresh();return;}
  laGrade=grade;
  clearEsophUnrem(); // remove unremarkable when LA grade selected
  var info=laVals[grade];
  pushEsoph(info.val,'Reflux esophagitis LA grade '+grade);
  setCls(el,info.lv);setCls(gEl('ftag-la-btn'),info.lv);
  esophRefresh();
}

// Varices
function toggleVaricesPanel(){toggleGradePanel('varices-panel','ftag-varices-btn',['varices-F1','varices-F2','varices-F3'],null,function(){
  removeFillVal('Varices,');varicesForm=null;
});}
function selectVarices(el){
  var form=el.dataset.form,shape=el.dataset.shape;
  ['varices-F1','varices-F2','varices-F3'].forEach(function(id){clrCls(gEl(id));});
  removeFillVal('Varices,');
  if(varicesForm&&varicesForm===form){varicesForm=null;clrCls(gEl('ftag-varices-btn'));esophRefresh();return;}
  varicesForm=form;
  pushEsoph('Varices, '+shape+', color blue, location inferior, without red color sign, without active bleeding.','Esophageal varices ('+form+')');
  setCls(el,'danger');setCls(gEl('ftag-varices-btn'),'danger');
  esophRefresh();
}

// Esophageal cancer
var ecaType=null;
function toggleEcaPanel(){
  var btn=gEl('ftag-eca-btn'),opening=panelFlip('eca-panel');
  if(opening===null)return;
  if(!opening){
    ecaType=null;
    removeEcaFromSel();clrCls(btn);
    ['eca-semi','eca-adv','eca-steno'].forEach(function(id){clrCls(gEl(id));});
    ['eca-sub-semi','eca-sub-adv','eca-sub-steno'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
    ['eca-loc1','eca-cm1','eca-cm2','eca-loc3'].forEach(function(id){var e=gEl(id);if(e)e.value='';});
    esophRefresh();
  }
}
function removeEcaFromSel(){
  var arr=egdSel.esoph;
  for(var i=arr.length-1;i>=0;i--){
    if(arr[i].indexOf('__ECA__')===0){delete egdSelText.esoph[arr[i]];arr.splice(i,1);}
  }
}
function selectEca(type){
  ['eca-semi','eca-adv','eca-steno'].forEach(function(id){clrCls(gEl(id));});
  ['eca-sub-semi','eca-sub-adv','eca-sub-steno'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  removeEcaFromSel();
  if(ecaType===type){ecaType=null;clrCls(gEl('ftag-eca-btn'));esophRefresh();return;}
  ecaType=type;
  setCls(gEl('eca-'+type),'danger');
  var sub=gEl('eca-sub-'+type);if(sub)sub.style.display='block';
  setCls(gEl('ftag-eca-btn'),'danger');
  updateEcaVal();
}
function updateEcaVal(){
  removeEcaFromSel();
  var val='';
  if(ecaType==='semi') val='One semi-circumferential ulcerative lesion with easy contact bleeding at '+(gVal('eca-loc1')||'__')+', s/p biopsy.';
  else if(ecaType==='adv') val='Long segment, ulcerative, punch-out esophageal tumor occupying 75% of the circumference, extending from '+(gVal('eca-cm1')||'__')+'cm level from incisor, cause lumen stenosis at '+(gVal('eca-cm2')||'__')+'cm level, s/p biopsy.';
  else if(ecaType==='steno') val='Stenotic esophageal tumor at '+(gVal('eca-loc3')||'__')+'cm from incisor, scope could not pass, s/p biopsy.';
  if(val){pushEsoph('__ECA__'+val,'Esophageal cancer');setCls(gEl('ftag-eca-btn'),'danger');}
  else clrCls(gEl('ftag-eca-btn'));
  esophRefresh();
}

// Caustic
function toggleCausticPanel(){toggleGradePanel('caustic-panel','ftag-caustic-btn',['caustic-0','caustic-I','caustic-IIA','caustic-IIB','caustic-IIIA','caustic-IIIB','caustic-IV'],null,function(){
  removeFillVal('Esophageal caustic injury,');causticGrade=null;
});}
function selectCaustic(el){
  var grade=el.dataset.grade,desc=el.dataset.desc;
  ['caustic-0','caustic-I','caustic-IIA','caustic-IIB','caustic-IIIA','caustic-IIIB','caustic-IV'].forEach(function(id){clrCls(gEl(id));});
  removeFillVal('Esophageal caustic injury,');
  if(causticGrade&&causticGrade===grade){causticGrade=null;clrCls(gEl('ftag-caustic-btn'));esophRefresh();return;}
  causticGrade=grade;
  var lv=causticLvMap[grade]||'warn';
  pushEsoph('Esophageal caustic injury, Zargar classification grade '+grade+': '+desc+'.','Esophageal caustic injury (Zargar grade '+grade+')');
  setCls(el,lv);setCls(gEl('ftag-caustic-btn'),lv);
  esophRefresh();
}

// Generic fillable mini-panels
function toggleFillPanel(panelId,btnId,key){
  var btn=gEl(btnId),opening=panelFlip(panelId);
  if(opening===null)return;
  if(!opening){removeFillVal(key);clrCls(btn);esophRefresh();}
}

// Esoph simple fill panels (data-driven)
var eFillCfg={
  EATYP:{panel:'eatyp-panel',btn:'ftag-eatyp-btn',key:'__EATYP__',inputs:['eatyp-loc'],lv:'danger',
    build:function(){return{val:'__EATYP__',label:'Atypical infection'};},},
  ESOPHX:{panel:'esophx-panel',btn:'ftag-esophx-btn',key:'__ESOPHX__',inputs:['esophx-cm'],lv:'warn',
    build:function(){return{val:'__ESOPHX__Status post partial esophagectomy with suture stitches retention and anastomosis site at '+gVal('esophx-cm')+'cm from incisor.',label:'Status post partial esophagectomy with gastric pulled-up'};},},
};
function toggleEFill(key){
  var c=eFillCfg[key];toggleFillPanel(c.panel,c.btn,c.key);
}
function updateEFill(key){
  var c=eFillCfg[key];removeFillVal(c.key);
  var r=c.build();pushEsoph(r.val,r.label);setCls(gEl(c.btn),c.lv);esophRefresh();
}

// ---- Papilloma multi-lesion ----
var papilItems=[];
function togglePapilPanel(){
  var btn=gEl('ftag-papil-btn'),opening=panelFlip('papil-panel');
  if(opening===null)return;
  if(opening){
    clearEsophUnrem();
    if(!papilItems.length)papilItems=[{cm:'',lv:''}];
    papilRender();setCls(btn,'warn');
  } else {
    papilItems=[];removeFillVal('__PAPIL__');clrCls(btn);
    var li=gEl('papil-list');if(li)li.innerHTML='';
    esophRefresh();
  }
}
function papilAdd(){papilItems.push({cm:'',lv:''});papilRender();papilUpdate();}
function papilRemove(i){papilItems.splice(i,1);if(!papilItems.length)papilItems=[{cm:'',lv:''}];papilRender();papilUpdate();}
function papilField(i,f,v){papilItems[i][f]=v;papilUpdate();}
function papilRender(){
  var el=gEl('papil-list');if(!el)return;
  el.innerHTML=papilItems.map(function(item,i){
    return '<div style="margin-bottom:6px;display:flex;align-items:center;flex-wrap:wrap;gap:4px;">'
      +'<span class="fs12">One</span>'
      +'<input class="in-sm w44" type="text" value="'+(item.cm||'')+'" oninput="papilField('+i+',\'cm\',this.value)">'
      +'<span class="fs12">cm whitish wart-like polyp at esophagus,</span>'
      +'<input class="in-sm w44" type="text" value="'+(item.lv||'')+'" oninput="papilField('+i+',\'lv\',this.value)">'
      +'<span class="fs12">cm from incisor, favor papilloma, s/p biopsy.</span>'
      +(papilItems.length>1?'<button class="mini-btn-xs" onclick="papilRemove('+i+')">✕</button>':'')
      +'</div>';
  }).join('');
}
function papilUpdate(){
  removeFillVal('__PAPIL__');
  if(!papilItems.length){clrCls(gEl('ftag-papil-btn'));esophRefresh();return;}
  papilItems.forEach(function(item,i){
    var val='__PAPIL__'+i+'__One '+(item.cm||'__')+'cm whitish and wart-like projection polyp at esophagus, '+(item.lv||'__')+'cm from incisor, favor papilloma, s/p biopsy.';
    pushEsoph(val,'Esophageal papilloma, s/p biopsy');
  });
  setCls(gEl('ftag-papil-btn'),'warn');esophRefresh();
}
// ---- end Papilloma ----
// ---- Atypical Infection Panel ----
var eatypType=null, candLoc='', hcmvLoc='', kodsiGradeC=null;
function toggleEatypPanel(){
  var btn=gEl('ftag-eatyp-btn'),opening=panelFlip('eatyp-panel');
  if(opening===null)return;
  if(opening){
    clearEsophUnrem();
    setCls(btn,'danger');
  } else {
    clearEatypState();clrCls(btn);esophRefresh();
  }
}
function clearEatypState(){
  eatypType=null;candLoc='';hcmvLoc='';kodsiGradeC=null;
  ['eatyp-hcmv','eatyp-cand','hcmv-upper','hcmv-mid','hcmv-lower','cand-upper','cand-mid','cand-lower','kodsi-I','kodsi-II','kodsi-III','kodsi-IV'].forEach(function(id){clrCls(gEl(id));});
  ['eatyp-sub-hcmv','eatyp-sub-cand'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  var el=gEl('eatyp-loc');if(el)el.value='';
  removeFillVal('Several circumferential ulcers');removeFillVal('Multiple small white plaques');
}
function selectEatyp(type){
  clearEatypState();
  if(eatypType===type){eatypType=null;clrCls(gEl('ftag-eatyp-btn'));esophRefresh();return;}
  eatypType=type;
  var sub=gEl('eatyp-sub-'+type);if(sub)sub.style.display='block';
  setCls(gEl('eatyp-'+type),'danger');
  setCls(gEl('ftag-eatyp-btn'),'danger');
  updateEatypVal();
}
function updateEatypVal(){
  removeFillVal('Several circumferential ulcers');removeFillVal('Multiple small white plaques');
  if(!eatypType){clrCls(gEl('ftag-eatyp-btn'));esophRefresh();return;}
  if(eatypType==='hcmv'){
    var loc=hcmvLoc||'__';
    pushEsoph('Several circumferential ulcers at '+loc+' esophagus, suspect atypical infection related (ex HSV, CMV), s/p biopsy.','Atypical infection (HSV/CMV), s/p biopsy');
  } else if(eatypType==='cand'){
    var kd=kodsiGradeC?'('+gEl('kodsi-'+kodsiGradeC).dataset.kd+') ':'';
    var loc2=candLoc||'__';
    pushEsoph('Multiple small white plaques '+kd+'along the '+loc2+' esophageal lumen, suspect esophageal candidiasis, s/p biopsy.',"Esophageal candidiasis, KODSI's grade "+(kodsiGradeC||'__')+', s/p biopsy');
  }
  setCls(gEl('ftag-eatyp-btn'),'danger');
  esophRefresh();
}
function selectCandLoc(el){
  ['cand-upper','cand-mid','cand-lower'].forEach(function(id){clrCls(gEl(id));});
  candLoc=el.dataset.loc;setCls(el,'ok');updateEatypVal();
}
function selectHcmvLoc(el){
  ['hcmv-upper','hcmv-mid','hcmv-lower'].forEach(function(id){clrCls(gEl(id));});
  hcmvLoc=el.dataset.loc;setCls(el,'ok');updateEatypVal();
}
function selectKodsi(el){
  var kg=el.dataset.kg;
  ['kodsi-I','kodsi-II','kodsi-III','kodsi-IV'].forEach(function(id){clrCls(gEl(id));});
  if(kodsiGradeC===kg){kodsiGradeC=null;updateEatypVal();return;}
  kodsiGradeC=kg;setCls(el,'danger');updateEatypVal();
}
// ---- end Atypical Infection Panel ----
function toggleEsophxPanel(){toggleEFill('ESOPHX');}function updateEsophxVal(){updateEFill('ESOPHX');}
     function updateSmlVal(){updateEFill('SML');}

function toggleInletPanel(){
  var btn=gEl('ftag-inlet-btn'),opening=panelFlip('inlet-panel');
  if(opening===null)return;
  if(opening){ updateInletVal(); }
  else{ removeFillVal('__INLET__');clrCls(btn);['inlet-cm1','inlet-cm2'].forEach(function(id){var e=gEl(id);if(e)e.value='';});esophRefresh(); }
}
function updateInletVal(){
  removeFillVal('__INLET__');
  var val='__INLET__One '+gVal('inlet-cm1')+'cm salmon-colored mucosa patch at '+gVal('inlet-cm2')+'cm level from incisor, favor ectopic gastric mucosa.';
  pushEsoph(val,'Esophageal cervical inlet patch');setCls(gEl('ftag-inlet-btn'),'warn');esophRefresh();
}

// s/p OP panel (stomach group)
var spopType = null;
var egdSpopActive = false;
var spopVals = {
  BII: {
    findings: 'Status post subtotal gastrectomy. Some bile juice retained in the stomach. Reddish mucosa with edema over the remain stomach. Patent afferent & efferent loop. No mass or ulcer noted at the anastomosis site & saddle.',
    label: "Status post subtotal gastrectomy + Billroth's II anastomosis. Stoma gastritis.",
    lv: 'warn'
  },
  ROUX: {
    findings: 'Post radical gastrectomy with Roux-en-Y double tract reconstruction (esophagojejunostomy and gastrojejunostomy) with several retained stitches over anastomosis. The efferent loop is patent. The end of afferent loop can be reached.',
    label: 'Status post radical gastrectomy with Roux-en-Y double tract reconstruction (esophagojejunostomy and gastrojejunostomy) with retained stitches.',
    lv: 'warn'
  }
};
function toggleSpopPanel(){
  var btn=gEl('ftag-spop-btn'),opening=panelFlip('spop-panel');
  if(opening===null)return;
  if(!opening){
    removeStomachFill('__SPOP__');spopType=null;egdSpopActive=false;clrCls(btn);
    ['spop-bii','spop-roux'].forEach(function(id){clrCls(gEl(id));});
    egdUpdStatus('stomach');egdAutoPreview();
  }
}
function clearEjStomachForSpop(){
  // Clear ej
  egdSel.ej.forEach(function(v){delete egdSelText.ej[v];});
  egdSel.ej=[];
  RD.querySelectorAll('#esec-ej .ftag').forEach(function(t){t.classList.remove('sel-ok','sel-warn','sel-danger');});
  var ep=gEl('esem-panel');if(ep)ep.style.display='none';
  // Clear stomach
  egdSel.stomach=[];
  Object.keys(egdSelText.stomach).forEach(function(k){delete egdSelText.stomach[k];});
  RD.querySelectorAll('#esec-stomach .ftag').forEach(function(t){t.classList.remove('sel-ok','sel-warn','sel-danger');});
  ['gero-panel','im-panel','angio-panel','rugae-panel','xanth-panel','gsml-panel'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  laGrade=null;var lp=gEl('la-panel');if(lp)lp.style.display='none';
  // Clear duo
  egdSel.duo.forEach(function(v){delete egdSelText.duo[v];});
  egdSel.duo=[];
  RD.querySelectorAll('#esec-duo .ftag').forEach(function(t){t.classList.remove('sel-ok','sel-warn','sel-danger');});
  var duoOt=gEl('eot-duo');if(duoOt)duoOt.value='';
  rutResult=null;incompReasons=[];
  ['dulcer','dpolyp'].forEach(function(id){egdMlState[id]={lesions:[],activeIdx:0};var panel=gEl(id+'-panel');if(panel)panel.style.display='none';clrCls(gEl('ftag-'+id+'-btn'));['tabs','panels'].forEach(function(s){var e=gEl(id+'-'+s);if(e)e.innerHTML='';});});
  ['rut-panel','incomp-panel'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  ['ftag-rut-btn','ftag-incomp-btn','rut-pos','rut-neg',
   'incomp-food','incomp-prep','incomp-blood','incomp-intol'].forEach(function(id){clrCls(gEl(id));});
  egdUpdStatus('ej');egdUpdStatus('duo');
}
function selectSpop(el){
  var type=el.dataset.type;
  ['spop-bii','spop-roux'].forEach(function(id){clrCls(gEl(id));});
  removeStomachFill('__SPOP__');
  if(spopType&&spopType===type){
    spopType=null;egdSpopActive=false;clrCls(gEl('ftag-spop-btn'));
    egdUpdStatus('stomach');egdAutoPreview();return;
  }
  clearEjStomachForSpop();
  spopType=type;egdSpopActive=true;
  var info=spopVals[type];
  var val='__SPOP__'+info.findings;
  egdSel.stomach.push(val);egdSelText.stomach[val]=info.label;
  setCls(el,info.lv);setCls(gEl('ftag-spop-btn'),info.lv);
  egdUpdStatus('stomach');egdAutoPreview();
}
// ---- Forrest Ulcer Panel (multi-lesion) ----
var forrestOpts=[
  {g:'Ia',  desc:'Spurting hemorrhage'},
  {g:'Ib',  desc:'Oozing hemorrhage'},
  {g:'IIa', desc:'Nonbleeding visible vessel'},
  {g:'IIb', desc:'Adherent clot'},
  {g:'IIc', desc:'Flat pigmented spot'},
  {g:'III', desc:'Clean ulcer base'}
];
var parisOpts=[
  {g:'0-Ip',  desc:'Polypoid/pedunculated',    shortDesc:'pedunculated'},
  {g:'0-Isp', desc:'Polypoid/semi-pedunculated',shortDesc:'semi-pedunculated'},
  {g:'0-Is',  desc:'Polypoid/sessile, broad-based',shortDesc:'sessile, broad-based'},
  {g:'0-IIa', desc:'Flat and elevated',          shortDesc:'Flat and elevated'},
  {g:'0-IIb', desc:'Completely flat',             shortDesc:'Completely flat'},
  {g:'0-IIc', desc:'Superficially depressed',     shortDesc:'Superficially depressed'},
  {g:'0-III', desc:'Excavated/ulcerated',         shortDesc:'Excavated/ulcerated'}
];
var niceOpts=[
  {g:'NICE 1', desc:'Hyperplastic, no vessel pattern'},
  {g:'NICE 2', desc:'Adenoma, lacy vessel pattern'},
  {g:'NICE 3', desc:'Deep submucosal invasion suspected'},
];

// Shared multi-lesion render engine
// Esoph helpers
function _esophRem(k){removeFillVal(k);}
function _esophPush(v,l){pushEsoph(v,l);}
function _esophRef(){esophRefresh();}
// Stomach helpers
function _stomRem(k){removeStomachFill(k);}
function _stomPush(v,l){egdSel.stomach.push(v);egdSelText.stomach[v]=l;}
function _stomRef(){egdUpdStatus('stomach');egdAutoPreview();}
// Duo helpers
function removeDuoFill(key){var arr=egdSel.duo;for(var i=arr.length-1;i>=0;i--){if(arr[i].indexOf(key)===0){delete egdSelText.duo[arr[i]];arr.splice(i,1);}}}
function pushDuo(val,label){egdSel.duo.push(val);egdSelText.duo[val]=label;}
function _duoRem(k){removeDuoFill(k);}
function _duoPush(v,l){pushDuo(v,l);}
function _duoRef(){egdUpdStatus('duo');egdAutoPreview();}

// ============================================================
// EGD Multi-Lesion V2 — CFS-style
// ============================================================
var egdMlCfg={
  eulcer:{grp:'esoph',type:'ulcer',color:'danger', key:'__EULCER__', locType:'esoph', procList:'ulcer',  pushFn:_esophPush,removeFn:_esophRem,refreshFn:_esophRef,impPfx:'Esophageal ulcer'},
  epolyp:{grp:'esoph',type:'polyp',color:'warn',   key:'__EPOLYP__', locType:'esoph', procList:'polyp',  pushFn:_esophPush,removeFn:_esophRem,refreshFn:_esophRef,impPfx:'Esophageal polyp'},
  esml:  {grp:'esoph', type:'sml',  color:'warn',   key:'__ESML__',  locType:'esoph', procList:'ulcer',  pushFn:_esophPush,removeFn:_esophRem,refreshFn:_esophRef,impPfx:'Esophageal submucosal lesion'},
  eeml:  {grp:'esoph', type:'eml',  color:'danger',  key:'__EEML__',  locType:'esoph', procList:'ulcer',  pushFn:_esophPush,removeFn:_esophRem,refreshFn:_esophRef,impPfx:'Esophageal mucosal lesion'},
  ulcer: {grp:'stomach',type:'ulcer',color:'danger',key:'__ULCER__',  locType:'stomach',procList:'ulcer', pushFn:_stomPush, removeFn:_stomRem, refreshFn:_stomRef, impPfx:'Gastric ulcer'},
  gpolyp:{grp:'stomach',type:'polyp',color:'warn',  key:'__GPOLYP__', locType:'stomach',procList:'polyp', pushFn:_stomPush, removeFn:_stomRem, refreshFn:_stomRef, impPfx:'Gastric polyp'},
  gsml:  {grp:'stomach',type:'sml',  color:'warn',   key:'__GSML__',  locType:'stomach',procList:'ulcer', pushFn:_stomPush, removeFn:_stomRem, refreshFn:_stomRef, impPfx:'Gastric submucosal lesion'},
  dulcer:{grp:'duo',   type:'ulcer',color:'danger', key:'__DULCER__', locType:'duo',   procList:'ulcer',  pushFn:_duoPush,  removeFn:_duoRem,  refreshFn:_duoRef,  impPfx:'Duodenal ulcer'},
  dpolyp:{grp:'duo',   type:'polyp',color:'warn',   key:'__DPOLYP__', locType:'duo',   procList:'polyp',  pushFn:_duoPush,  removeFn:_duoRem,  refreshFn:_duoRef,  impPfx:'Duodenal polyp'},
  dsml:  {grp:'duo',   type:'sml',  color:'warn',   key:'__DSML__',  locType:'duo',   procList:'ulcer',  pushFn:_duoPush,  removeFn:_duoRem,  refreshFn:_duoRef,  impPfx:'Duodenal submucosal lesion'},
};
var egdMlLocs={
  esoph:  {single:['upper third','mid third','lower third']},
  stomach:{pos:['cardia','high body','mid body','low body','antrum','pylorus'], wall:['anterior wall','posterior wall','greater curvature side','lesser curvature side']},
  duo:    {single:['bulb','2nd portion']},
};
var egdMlState={};
Object.keys(egdMlCfg).forEach(function(id){egdMlState[id]={lesions:[],activeIdx:0};mlShell(id,egdMlCfg[id].color,'egdMlAdd(\''+id+'\')');});

function egdMlNewLesion(type){return {grade:'',nice:'',cm:'',cm2:'',loc:'',loc2:'',procs:type==='sml'?['bx']:[]};}
function toggleEgdMlPanel(id){
  var cfg=egdMlCfg[id];
  var btn=gEl('ftag-'+id+'-btn'),opening=panelFlip(id+'-panel');
  if(opening===null)return;
  if(opening){
    clearEsophUnrem();
    var st=egdMlState[id];
    if(!st.lesions.length)st.lesions=[egdMlNewLesion(cfg.type)];
    egdMlRender(id);setCls(btn,cfg.color);
  } else {
    cfg.removeFn(cfg.key);
    egdMlState[id]={lesions:[],activeIdx:0};
    var li=RD.getElementById(id+'-list');if(li)li.innerHTML='';
    var tabs=RD.getElementById(id+'-tabs');if(tabs)tabs.innerHTML='';
    var panels=RD.getElementById(id+'-panels');if(panels)panels.innerHTML='';
    clrCls(btn);cfg.refreshFn();
  }
}
function egdMlAdd(id){
  var st=egdMlState[id];
  st.lesions.push(egdMlNewLesion(egdMlCfg[id].type));st.activeIdx=st.lesions.length-1;
  egdMlRender(id);
}
function egdMlRemove(id,i){
  var st=egdMlState[id];
  st.lesions.splice(i,1);st.activeIdx=Math.min(st.activeIdx,st.lesions.length-1);
  if(!st.lesions.length)st.lesions=[egdMlNewLesion(egdMlCfg[id].type)];
  egdMlRender(id);egdMlUpdate(id);
}
function egdMlSetActive(id,i){egdMlState[id].activeIdx=i;egdMlRender(id);}
function egdMlSetField(id,i,field,val){
  egdMlState[id].lesions[i][field]=val;
  if(field==='grade')egdMlRender(id);
  egdMlUpdate(id);
}
function egdMlToggleProc(id,i,procId){
  var l=egdMlState[id].lesions[i];
  var idx=l.procs.indexOf(procId);if(idx>-1)l.procs.splice(idx,1);else l.procs.push(procId);
  egdMlRender(id);egdMlUpdate(id);
}
function egdMlRender(id){
  var cfg=egdMlCfg[id],st=egdMlState[id];
  var isSml=cfg.type==='sml', isEml=cfg.type==='eml';
  var tabsEl=RD.getElementById(id+'-tabs');
  if(tabsEl)tabsEl.innerHTML=st.lesions.map(function(l,i){
    var lbl=(isSml?'SML':isEml?'EML':cfg.type==='ulcer'?'Ulcer':'Polyp')+' '+(i+1);
    return '<div class="nodule-tab '+(i===st.activeIdx?'active':'')+'" onclick="egdMlSetActive(\''+id+'\','+i+')">'+lbl+'</div>';
  }).join('');
  var panelsEl=RD.getElementById(id+'-panels');if(!panelsEl)return;
  var locCfg=egdMlLocs[cfg.locType];
  // Location HTML
  function buildLocHtml(l){
    if(locCfg.single){
      return '<select class="in-sm mx4" oninput="egdMlSetField(\''+id+'\','+st.lesions.indexOf(l)+',\'loc\',this.value)"><option value="">Location</option>'+
        locCfg.single.map(function(v){return '<option value="'+v+'"'+(l.loc===v?' selected':'')+'>'+v+'</option>';}).join('')+'</select>';
    }
    return '<select class="in-sm mx4" oninput="egdMlSetField(\''+id+'\','+st.lesions.indexOf(l)+',\'loc\',this.value)"><option value="">Position</option>'+
      locCfg.pos.map(function(v){return '<option value="'+v+'"'+(l.loc===v?' selected':'')+'>'+v+'</option>';}).join('')+'</select>'+
      '<select class="in-sm mx4" oninput="egdMlSetField(\''+id+'\','+st.lesions.indexOf(l)+',\'loc2\',this.value)"><option value="">Wall</option>'+
      locCfg.wall.map(function(v){return '<option value="'+v+'"'+(l.loc2===v?' selected':'')+'>'+v+'</option>';}).join('')+'</select>';
  }
  panelsEl.innerHTML=st.lesions.map(function(l,i){
    var body='';
    if(isSml){
      body='<div class="lh2 mt4">Size: <input class="in-sm w44 mx4" type="text" value="'+(l.cm||'')+'" oninput="egdMlSetField(\''+id+'\','+i+',\'cm\',this.value)">cm'+buildLocHtml(l)+'</div>'
        +'<div class="mt6 fs12 fw5 c-muted">Procedure:</div>'
        +'<div class="chips mt4">'+smlProcs.map(function(p){return '<span class="fs12 ftag'+(l.procs.includes(p.id)?' sel-ok':'')+'" onclick="egdMlToggleProc(\''+id+'\','+i+',\''+p.id+'\')">'+p.label+'</span>';}).join('')+'</div>';
    } else if(isEml){
      body='<div class="lh2 mt4">Size: <input class="in-sm w44 mx4" type="text" value="'+(l.cm||'')+'" oninput="egdMlSetField(\''+id+'\','+i+',\'cm\',this.value)">cm'+buildLocHtml(l)+'Level: <input class="in-sm w44 mx4" type="text" value="'+(l.cm2||'')+'" oninput="egdMlSetField(\''+id+'\','+i+',\'cm2\',this.value)">cm from incisor</div>'
        +'<div class="mt6 fs12 fw5 c-muted">Procedure:</div>'
        +'<div class="chips mt4">'+colonUlcerProcs.map(function(p){return '<span class="fs12 ftag'+(l.procs.includes(p.id)?' sel-ok':'')+'" onclick="egdMlToggleProc(\''+id+'\','+i+',\''+p.id+'\')">'+p.label+'</span>';}).join('')+'</div>';
    } else {
      var opts=cfg.type==='ulcer'?forrestOpts:parisOpts;
      var gradeRow=opts.map(function(o){return '<span class="fs12 ftag'+(l.grade===o.g?' sel-'+cfg.color:'')+'" onclick="egdMlSetField(\''+id+'\','+i+',\'grade\',\''+(l.grade===o.g?'':o.g)+'\')">'+o.g+'</span>';}).join('');
      var desc=opts.find(function(o){return o.g===l.grade;});
      var descTxt='';
      var procList=cfg.type==='ulcer'?colonUlcerProcs:colonProcs;
      var procRow=procList.map(function(p){return '<span class="fs12 mb3 ftag'+(l.procs.includes(p.id)?' sel-ok':'')+'" onclick="egdMlToggleProc(\''+id+'\','+i+',\''+p.id+'\')">'+p.label+'</span>';}).join('');
      body='<div class="chips5 mb4">'+gradeRow+'</div>'
        +descTxt
        +'<div class="lh2 mt5">Size: <input class="in-sm w44 mx4" type="text" value="'+(l.cm||'')+'" oninput="egdMlSetField(\''+id+'\','+i+',\'cm\',this.value)">cm'+buildLocHtml(l)+'</div>'
        +'<div class="mt6 fs12 fw5 c-muted">Procedure:</div>'
        +'<div class="chips mt4">'+procRow+'</div>';
    }
    return '<div class="nodule-panel '+(i===st.activeIdx?'active':'')+'">'+body
      +(st.lesions.length>1?'<button class="mini-btn mt6" onclick="egdMlRemove(\''+id+'\','+i+')">✕ Remove</button>':'')
      +'</div>';
  }).join('');
}
function egdMlUpdate(id){
  var cfg=egdMlCfg[id],st=egdMlState[id];
  cfg.removeFn(cfg.key);
  var isSml=cfg.type==='sml',isEml=cfg.type==='eml';
  var hasAny=(isSml||isEml)?st.lesions.some(function(l){return l.cm;}):st.lesions.some(function(l){return l.grade;});
  if(!hasAny){clrCls(RD.getElementById('ftag-'+id+'-btn'));cfg.refreshFn();return;}
  var btn=RD.getElementById('ftag-'+id+'-btn');
  if(isSml||isEml){
    var procSrc=isSml?smlProcs:colonUlcerProcs;
    function resolveProcLabel(p){var f=procSrc.find(function(o){return o.id===p;})||colonProcs.find(function(o){return o.id===p;});return f?f.label:p;}
    var validLesions=st.lesions.filter(function(l){return l.cm;});
    // Sentinel impression: combined locs + procs
    var allLocs=[],allProcs=[];
    validLesions.forEach(function(l){
      var lp=[l.loc,l.loc2].filter(Boolean).join(', ');
      if(lp&&allLocs.indexOf(lp)===-1)allLocs.push(lp);
      l.procs.forEach(function(p){var label=resolveProcLabel(p);if(allProcs.indexOf(label)===-1)allProcs.push(label);});
    });
    var locStr=allLocs.length?' at '+allLocs.join(', '):'';
    var impProc=allProcs.length?', '+allProcs.join(', '):', s/p biopsy';
    var baseLabel=validLesions.length>1?cfg.impPfx.replace(/lesion$/,'lesions'):cfg.impPfx;
    cfg.pushFn(cfg.key+'__IMP__',baseLabel+locStr+impProc);
    // Per-lesion findings
    validLesions.forEach(function(l,i){
      var cm=l.cm||'__';
      var loc=[l.loc,l.loc2].filter(Boolean).join(', ');
      var lProcStr=l.procs.map(resolveProcLabel).join(', ');
      var finding;
      if(isSml){
        finding='One '+cm+'cm submucosal lesion with intact overlying mucosa'+(loc?' at '+loc:'')+(lProcStr?', '+lProcStr:', s/p biopsy');
      } else {
        var cmLevel=l.cm2||'__';
        finding='One '+cm+'cm Paris 0-IIb mucosal lesion with discoloration'+(loc?' at '+loc:'')+(cmLevel!=='__'?' ('+cmLevel+'cm level)':'')+(lProcStr?', '+lProcStr:', s/p biopsy');
      }
      cfg.pushFn(cfg.key+i+'__'+finding+'.','');
    });
    setCls(btn,cfg.color);cfg.refreshFn();
    return;
  }
  // ulcer/polyp
  var isUlcer=cfg.type==='ulcer';
  var procSrc2=isUlcer?colonUlcerProcs:colonProcs;
  var opts=isUlcer?forrestOpts:parisOpts;
  st.lesions.forEach(function(l,i){
    if(!l.grade)return;
    var cm=l.cm||'__';
    var loc=[l.loc,l.loc2].filter(Boolean).join(', ');
    var locSuf=loc?', '+loc:'';
    var procStr=l.procs.map(function(p){var f=procSrc2.find(function(o){return o.id===p;})||colonProcs.find(function(o){return o.id===p;});return f?f.label:p;}).join(', ');
    var impProc=procStr||'s/p biopsy';
    var desc=opts.find(function(o){return o.g===l.grade;});
    var finding,imp;
    if(isUlcer){
      finding='One Forrest '+l.grade+' ('+(desc?desc.desc:'__')+') ulcer around '+cm+'cm'+(loc?' at '+loc:'')+(procStr?', '+procStr:'');
      imp=cfg.impPfx+' Forrest ('+l.grade+')'+locSuf+', '+impProc;
    } else {
      var sd=desc?(desc.shortDesc||desc.desc):'__';
      finding='One '+cm+'cm Paris '+l.grade+' ('+sd.toLowerCase()+') polypoid lesion'+(loc?' at '+loc:'')+(procStr?', '+procStr:'');
      imp=cfg.impPfx+' Paris ('+l.grade+')'+locSuf+', '+impProc;
    }
    cfg.pushFn(cfg.key+i+'__'+finding+'.',imp);
  });
  setCls(btn,cfg.color);cfg.refreshFn();
}
// ============================================================

// ---- end Gastric Polyp Panel ----

// ---- end Duodenum panels ----

// ---- Other Gastritis Panel ----
var oGastType=null;
var oGastVals={
  chronic:    {val:'Reddish uneven mucosa over antrum and low body.',                                                                            imp:'Chronic gastritis',lv:'warn'},
  atrophic:   {val:'Thinning with discoloration mucosa over (antrum and low body) with increased visibility of vessels and loss of gastric folds after adequate inspiration.', imp:'Atrophic gastritis',lv:'warn'},
  bile:       {val:'Much bile reflux with hyperemic mucosa over antrum and low body.',                                                           imp:'Bile reflux gastritis',lv:'warn'},
  hemorrhagic:{val:'Reddish spots with much hematin clots and erythematous patches on mucosa over antrum and body.',                            imp:'Hemorrhagic gastritis',lv:'danger'},
};
function toggleOGastritisPanel(){
  var btn=gEl('ftag-ogastritis-btn'),opening=panelFlip('ogastritis-panel');
  if(opening===null)return;
  if(opening){setCls(btn,'warn');}
  else{
    if(oGastType){removeStomachFill('__OGAST__');oGastType=null;}
    ['ogast-chronic','ogast-atrophic','ogast-bile','ogast-hemorrhagic'].forEach(function(id){clrCls(gEl(id));});
    clrCls(btn);egdUpdStatus('stomach');egdAutoPreview();
  }
}
// Kimura-Takemoto 只描述萎縮範圍，不在報告裡寫追蹤年數（指引間隔尚未查證）
var oGastKT=null,KT_GRADES=['C-1','C-2','C-3','O-1','O-2','O-3'];
function oGastKTReset(){oGastKT=null;KT_GRADES.forEach(function(g){clrCls(gEl('kt-'+g));});}
function selectKimura(g){
  if(oGastType!=='atrophic')return;
  removeStomachFill('__OGAST__');
  oGastKT=(oGastKT===g)?null:g;
  KT_GRADES.forEach(function(x){clrCls(gEl('kt-'+x));});
  var info=oGastVals.atrophic,val=info.val,imp=info.imp;
  if(oGastKT){
    setCls(gEl('kt-'+g),'warn');
    val=val.replace(/\.$/,'')+'; endoscopic atrophic border Kimura-Takemoto '+g+' ('+(g[0]==='O'?'open':'closed')+' type).';
    imp=imp+' (Kimura-Takemoto '+g+')';
  }
  egdSel.stomach.push('__OGAST__'+val);egdSelText.stomach['__OGAST__'+val]=imp;
  egdUpdStatus('stomach');egdAutoPreview();
}
function selectOGastritis(type){
  oGastKTReset();
  ['ogast-chronic','ogast-atrophic','ogast-bile','ogast-hemorrhagic'].forEach(function(id){clrCls(gEl(id));});
  if(oGastType)removeStomachFill('__OGAST__');
  if(oGastType===type){
    oGastType=null;clrCls(gEl('ftag-ogastritis-btn'));egdUpdStatus('stomach');egdAutoPreview();return;
  }
  oGastType=type;
  var ktRow=gEl('ogast-kt-row');if(ktRow)ktRow.style.display=type==='atrophic'?'block':'none';
  var info=oGastVals[type];
  egdSel.stomach.push('__OGAST__'+info.val);
  egdSelText.stomach['__OGAST__'+info.val]=info.imp;
  setCls(gEl('ogast-'+type),info.lv);
  setCls(gEl('ftag-ogastritis-btn'),info.lv);
  // Remove mucosa normal
  var ni=egdSel.stomach.indexOf('stomach mucosa normal');
  if(ni>-1){egdSel.stomach.splice(ni,1);delete egdSelText.stomach['stomach mucosa normal'];}
  RD.querySelectorAll('#page-egd .ftag[data-val="stomach mucosa normal"]').forEach(clrCls);
  egdUpdStatus('stomach');egdAutoPreview();
}
// ---- end Other Gastritis Panel ----

function removeStomachFill(key){
  var arr=egdSel.stomach;
  for(var i=arr.length-1;i>=0;i--){
    if(arr[i].indexOf(key)===0){delete egdSelText.stomach[arr[i]];arr.splice(i,1);}
  }
}
function removeAllUlcers(){removeStomachFill('__ULCER__');}
// Gastric cancer
var gcaType=null;
function toggleGcaPanel(){
  var btn=gEl('ftag-gca-btn'),opening=panelFlip('gca-panel');
  if(opening===null)return;
  if(!opening){
    gcaType=null;
    removeStomachFill('__GCA__');clrCls(btn);
    ['gca-semi','gca-adv','gca-inf'].forEach(function(id){clrCls(gEl(id));});
    ['gca-sub-semi','gca-sub-adv','gca-sub-inf'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
    ['gca-loc1','gca-loc2','ginf-cm','ginf-loc'].forEach(function(id){var e=gEl(id);if(e)e.value='';});
    egdUpdStatus('stomach');egdAutoPreview();
  }
}
function selectGca(type){
  ['gca-semi','gca-adv','gca-inf'].forEach(function(id){clrCls(gEl(id));});
  ['gca-sub-semi','gca-sub-adv','gca-sub-inf'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  removeStomachFill('__GCA__');
  if(gcaType===type){gcaType=null;clrCls(gEl('ftag-gca-btn'));egdUpdStatus('stomach');egdAutoPreview();return;}
  gcaType=type;
  setCls(gEl('gca-'+type),'danger');
  var sub=gEl('gca-sub-'+type);if(sub)sub.style.display='block';
  setCls(gEl('ftag-gca-btn'),'danger');
  updateGcaVal();
}
function updateGcaVal(){
  removeStomachFill('__GCA__');
  var val='';
  if(gcaType==='semi') val='One semi-circumferential ulcerative lesion with easy contact bleeding at '+(gVal('gca-loc1')||'__')+', s/p biopsy.';
  else if(gcaType==='adv') val='Large ulcerative mass with irregular border at '+(gVal('gca-loc2')||'__')+', suspect advanced gastric cancer, s/p biopsy.';
  else if(gcaType==='inf') val='One '+(gVal('ginf-cm')||'__')+'cm mucosal lesion with fold convergence and central depression at '+(gVal('ginf-loc')||'__')+', suspect malignancy Borrmann type 3, s/p biopsy.';
  if(val){egdSel.stomach.push('__GCA__'+val);egdSelText.stomach['__GCA__'+val]='Gastric cancer, s/p biopsy';setCls(gEl('ftag-gca-btn'),'danger');}
  else clrCls(gEl('ftag-gca-btn'));
  egdUpdStatus('stomach');egdAutoPreview();
}
// Gastric varices
var gvarType=null;
// ---- Vascular Lesion Panel ----
var vascSel={angio:false,gvar:false,rugae:false,gave:false};
function toggleVascPanel(){
  var btn=gEl('ftag-vasc-btn'),opening=panelFlip('vasc-panel');
  if(opening===null)return;
  if(opening){setCls(btn,'danger');}
  else{
    clearVascState();clrCls(btn);egdUpdStatus('stomach');egdAutoPreview();
  }
}
function clearVascState(){
  // Clear gvar
  if(gvarType){var v=egdSel.stomach;var idx=v.findIndex(x=>x.startsWith('__GVAR__'));if(idx>-1){delete egdSelText.stomach[v[idx]];v.splice(idx,1);}gvarType=null;}
  ['gvar-gov1','gvar-gov2','gvar-igv1','gvar-igv2'].forEach(function(id){clrCls(gEl(id));});
  // Clear angio and rugae via sFillCfg
  removeStomachFill('__ANGIO__');removeStomachFill('__RUGAE__');
  // Clear sub-panels
  ['vasc-angio-sub','vasc-gvar-sub','vasc-rugae-sub','vasc-gave-sub'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  ['vasc-angio','vasc-gvar','vasc-rugae','vasc-gave'].forEach(function(id){clrCls(gEl(id));});
  vascSel={angio:false,gvar:false,rugae:false,gave:false};
  // Clear inputs
  var al=gEl('angio-loc');if(al)al.value='';
  var rl=gEl('rugae-loc');if(rl)rl.value='';
}
function selectVasc(type){
  var sub=gEl('vasc-'+type+'-sub');
  var btn=gEl('vasc-'+type);
  if(vascSel[type]){
    // Deselect
    vascSel[type]=false;clrCls(btn);
    if(sub)sub.style.display='none';
    if(type==='gvar'){
      if(gvarType){removeStomachFill('__GVAR__');gvarType=null;}
      ['gvar-gov1','gvar-gov2','gvar-igv1','gvar-igv2'].forEach(function(id){clrCls(gEl(id));});
    } else if(type==='angio'){removeStomachFill('__ANGIO__');var al=gEl('angio-loc');if(al)al.value='';}
    else if(type==='rugae'){removeStomachFill('__RUGAE__');var rl=gEl('rugae-loc');if(rl)rl.value='';}
    else if(type==='gave'){
      var gaveVal='Erythematous radial stripes over the antrum and the pylorus, resembling the rind of a watermelon, compatible with gastric antral vascular ectasia.';
      var gi=egdSel.stomach.indexOf(gaveVal);if(gi>-1){egdSel.stomach.splice(gi,1);delete egdSelText.stomach[gaveVal];}
    }
  } else {
    // Select
    vascSel[type]=true;setCls(btn,'danger');
    if(sub)sub.style.display='block';
    // Trigger auto-fill for angio/rugae if empty
    if(type==='angio')updateAngioVal();
    else if(type==='rugae')updateRugaeVal();
    else if(type==='gave'){
      egdSel.stomach.push('Erythematous radial stripes over the antrum and the pylorus, resembling the rind of a watermelon, compatible with gastric antral vascular ectasia.');
      egdSelText.stomach['Erythematous radial stripes over the antrum and the pylorus, resembling the rind of a watermelon, compatible with gastric antral vascular ectasia.']='Gastric antral vascular ectasia (GAVE)';
    }
  }
  var hasAny=vascSel.angio||vascSel.gvar||vascSel.rugae||vascSel.gave;
  if(hasAny)setCls(gEl('ftag-vasc-btn'),'danger');else clrCls(gEl('ftag-vasc-btn'));
  egdUpdStatus('stomach');egdAutoPreview();
}
// ---- end Vascular Lesion Panel ----

function selectGvar(el){
  var type=el.dataset.gtype,desc=el.dataset.gdesc;
  ['gvar-gov1','gvar-gov2','gvar-igv1','gvar-igv2'].forEach(function(id){clrCls(gEl(id));});
  removeStomachFill('__GVAR__');
  if(gvarType&&gvarType===type){gvarType=null;clrCls(gEl('vasc-gvar'));egdUpdStatus('stomach');egdAutoPreview();return;}
  gvarType=type;
  var val='__GVAR__'+desc;
  egdSel.stomach.push(val);egdSelText.stomach[val]='Gastric varices, '+type;
  setCls(el,'danger');setCls(gEl('ftag-vasc-btn'),'danger');
  egdUpdStatus('stomach');egdAutoPreview();
}
// ---- Stomach single-input fill panels (data-driven) ----
var sFillCfg={
  ANGIO:{panel:null,btn:'vasc-angio',inputs:['angio-loc'],lv:'danger',
    build:function(){var l=gVal('angio-loc');return{val:'__ANGIO__Round reddish mucosal vasculature lesions at '+l+', suspect angiodysplastic lesion.',label:'Angiodysplastic lesion, '+l};},},
  RUGAE:{panel:null,btn:'vasc-rugae',inputs:['rugae-loc'],lv:'danger',
    build:function(){var l=gVal('rugae-loc');return{val:'__RUGAE__Giant gastric rugae over '+l+' was noted under full insufflation, r/o infiltrative disease, s/p biopsy.',label:'Giant gastric rugae, r/o infiltrative disease (r/o adenocarcinoma or lymphoma), post biopsy'};},},
  XANTH:{panel:'xanth-panel',btn:'ftag-xanth-btn',inputs:['xanth-cm'],lv:'warn',
    build:function(){return{val:'__XANTH__Small '+gVal('xanth-cm')+'cm yellow nodules in the gastric fundus, s/p biopsy.',label:'Gastric xanthoma s/p biopsy'};},},

};
function toggleSFill(key){
  var c=sFillCfg[key],btn=gEl(c.btn),opening=panelFlip(c.panel);
  if(opening===null)return;
  if(!opening){removeStomachFill('__'+key+'__');clrCls(btn);c.inputs.forEach(function(id){var e=gEl(id);if(e)e.value='';});egdUpdStatus('stomach');egdAutoPreview();}
}
function updateSFill(key){
  var c=sFillCfg[key];removeStomachFill('__'+key+'__');
  var r=c.build();egdSel.stomach.push(r.val);egdSelText.stomach[r.val]=r.label;
  setCls(gEl(c.btn),c.lv);egdUpdStatus('stomach');egdAutoPreview();
}
function toggleXanthPanel(){toggleSFill('XANTH');}  function updateXanthVal(){updateSFill('XANTH');}
    
function updateAngioVal(){updateSFill('ANGIO');}
function updateRugaeVal(){updateSFill('RUGAE');}
// ---- end stomach fill panels ----

function toggleEsemPanel(){
  var btn=gEl('ftag-esem-btn'),opening=panelFlip('esem-panel');
  if(opening===null)return;
  if(!opening){
    removeEsemFromSel();clrCls(btn);
    ['esem-hd','esem-gej','esem-scj','esem-prox','esem-c','esem-m'].forEach(function(id){var e=gEl(id);if(e)e.value='';});
    egdUpdStatus('ej');egdAutoPreview();
  }
}
function removeEsemFromSel(){
  var arr=egdSel.ej;
  for(var i=arr.length-1;i>=0;i--){
    if(arr[i].indexOf('__ESEM__')===0){delete egdSelText.ej[arr[i]];arr.splice(i,1);}
  }
}
function updateEsemVal(){
  removeEsemFromSel();
  var hd=gVal('esem-hd'),gej=gVal('esem-gej'),scj=gVal('esem-scj'),prox=gVal('esem-prox');
  var c=gVal('esem-c'),m=gVal('esem-m');
  var findings='__ESEM__The hiatus diaphragmaticus is at '+hd+'cm level.\n'+
    'The gastroesophageal junction is at '+gej+'cm level.\n'+
    'The displacement of squamocolumnar junction is at '+scj+'cm level.\n'+
    'The most proximal circumferential extent of suspect columnar metaplasia is at '+prox+'cm level.\n'+
    'Biopsy was taken under NBI guidance.';
  var label='Endoscopically suspected esophageal (columnar) metaplasia, Prague C'+c+'M'+m+', s/p biopsy under NBI guidance.';
  egdSel.ej.push(findings);egdSelText.ej[findings]=label;
  setCls(gEl('ftag-esem-btn'),'danger');
  egdUpdStatus('ej');egdAutoPreview();
}

// ---- Rapid Urease Test panel ----
var rutResult=null;
function toggleRutPanel(){
  var btn=gEl('ftag-rut-btn'),opening=panelFlip('rut-panel');
  if(opening===null)return;
  if(!opening){
    removeEothFill('Rapid Urease Test for H. pylori:');rutResult=null;clrCls(btn);
    clrCls(gEl('rut-pos'));clrCls(gEl('rut-neg'));
    egdUpdStatus('eoth');egdAutoPreview();
  }
}
function selectRut(result){
  clrCls(gEl('rut-pos'));clrCls(gEl('rut-neg'));
  removeEothFill('Rapid Urease Test for H. pylori:');
  if(rutResult===result){rutResult=null;clrCls(gEl('ftag-rut-btn'));egdUpdStatus('eoth');egdAutoPreview();return;}
  rutResult=result;
  var lv=result==='POSITIVE'?'danger':'ok';
  var val='Rapid Urease Test for H. pylori: '+result+'.';
  egdSel.eoth.push(val);egdSelText.eoth[val]='Rapid Urease Test: '+result;
  setCls(gEl(result==='POSITIVE'?'rut-pos':'rut-neg'),lv);
  setCls(gEl('ftag-rut-btn'),lv);
  egdUpdStatus('eoth');egdAutoPreview();
}
// ---- Incomplete study panel ----
var incompReasons=[];
function toggleIncompPanel(){
  var btn=gEl('ftag-incomp-btn'),opening=panelFlip('incomp-panel');
  if(opening===null)return;
  if(!opening){
    removeEothFill('Incomplete study due to');incompReasons=[];clrCls(btn);
    ['incomp-food','incomp-prep','incomp-blood','incomp-intol'].forEach(function(id){clrCls(gEl(id));});
    egdUpdStatus('eoth');egdAutoPreview();
  }
}
function toggleIncompReason(reason,el){
  var idx=incompReasons.indexOf(reason);
  if(idx>-1){incompReasons.splice(idx,1);el.classList.remove('sel-warn','sel-ok','sel-danger');}
  else{incompReasons.push(reason);el.classList.add('sel-warn');}
  updateIncompVal();
}
function updateIncompVal(){
  removeEothFill('Incomplete study due to');
  if(!incompReasons.length){clrCls(gEl('ftag-incomp-btn'));egdUpdStatus('eoth');egdAutoPreview();return;}
  var val='Incomplete study due to '+incompReasons.join(', ')+'.';
  egdSel.eoth.push(val);egdSelText.eoth[val]='Incomplete study';
  setCls(gEl('ftag-incomp-btn'),'warn');egdUpdStatus('eoth');egdAutoPreview();
}
function removeEothFill(key){
  var arr=egdSel.eoth;
  for(var i=arr.length-1;i>=0;i--){
    if(arr[i].indexOf(key)===0){delete egdSelText.eoth[arr[i]];arr.splice(i,1);}
  }
}

function egdAutoPreview(){
  var oe=RD.getElementById('egd-rtxt'); if(!oe)return;
  // Trigger full generate without scroll/button animation
  var chk=(RD.getElementById('egd-ptchk')||{}).checked;
  var n=chk?((RD.getElementById('egd-n')||{value:''}).value.trim()||'—'):'';
  var id=chk?((RD.getElementById('egd-id')||{value:''}).value.trim()||'—'):'';
  var d=chk?((RD.getElementById('egd-d')||{value:''}).value||'—'):'';
  var doc=chk?((RD.getElementById('egd-doc')||{value:''}).value.trim()||'—'):'';
  function getOt(k){return oneLine((RD.getElementById('eot-'+k)||{value:''}).value);}
  var indication=getIndication('egd');
  var preMedVals=['Simethicone (20mg/mL) 5mL PO','10% Lidocaine local spray','2% Lidocaine gel for lubricant','Hyoscine (Scopolamine) 20mg IV slowly'];
  var preArr=egdSel.prep.filter(function(v){return preMedVals.indexOf(v)>-1;});
  var sedArr=egdSel.prep.filter(function(v){return preMedVals.indexOf(v)===-1;});
  // Bug 1 fix: use button labels (egdSelText) for pre-medication line
  var preLine=preArr.length?'* Pre-medication: '+preArr.map(function(v){return egdSelText.prep[v]||v;}).join('; '):'';
  var sedLine=sedArr.length?'* Preparation: '+sedArr.map(function(v){return egdSelText.prep[v]||v;}).join('; '):'* Preparation: adequate preparation; performed without sedation';
  var procLines=[preLine,sedLine].filter(Boolean);
  function stripPfx(v){
    if(/____IMP__$/.test(v)) return null;
    return v.replace(/^__[A-Z0-9]+__\d+__/,'').replace(/^__[A-Z0-9]+__/,'');
  }
  function sec(arr,ot,normal){var parts=arr.map(stripPfx).filter(Boolean);if(ot)parts.push(ot);return parts.length?joinSemi(parts):normal;}
  var esoph=sec(egdSel.esoph,getOt('esoph'),'No obvious mucosa lesion nor mass along the lumen. The squamous columnar junction is at 40cm level from incisor.');
  var ej = egdSpopActive ? '' : sec(egdSel.ej,getOt('ej'),'');
  var stomachBase = '';
  var stomachDetail = egdSpopActive
    ? sec(egdSel.stomach,getOt('stomach'),'')
    : sec(egdSel.stomach,getOt('stomach'),'Stomach mucosa normal. No ulcer or mass.');
  var stomach = egdSpopActive ? stomachDetail : (stomachBase+' '+stomachDetail);
  var duo=sec(egdSel.duo,getOt('duo'),'No active mucosal lesion nor mass of the bulb. Negative findings of the proximal 2nd portion. (papilla not approachable)');
  var eothArr=egdSel.eoth.slice().map(function(v){return v.replace(/^__[A-Z0-9]+__/,'');});var eothOt=getOt('eoth');if(eothOt)eothArr.push(eothOt);
  var eoth=joinSemi(eothArr);
  var recoArr=egdSel.ereco.slice();var recoOt=recoText((gEl('eot-ereco')||{value:''}).value);if(recoOt)recoArr.push(recoOt);
  var reco=recoArr.length?recoArr.join(' '):'';
  // Bug 2 & 3 fix: impression uses button labels (egdSelText), not raw data-val text.
  // "Normal" defaults that should NOT appear in impression:
  var impNormalVals={
    esoph:['No obvious mucosa lesion nor mass along the lumen. The squamous columnar junction is at 40cm level from incisor.'],
    ej:['Z-line at normal position','no hiatal hernia','cardia closes well','Z-line irregular','cardia does not close completely','small hiatal hernia (<3cm)','hiatal hernia (≥3cm)'],
    stomach:['stomach mucosa normal','Clear lumen with good contraction and insufflation.'],
    duo:['No active mucosal lesion nor mass of the bulb. Negative findings of the proximal 2nd portion. (papilla not approachable)']
  };
  function getImpLabels(grp,arr,ot){
    var labels=arr
      .filter(function(v){return (impNormalVals[grp]||[]).indexOf(v)===-1;})
      .map(function(v){return egdSelText[grp][v]||'';})
      .filter(function(s){return s!=='';});
    if(ot) labels.push(ot);
    return labels;
  }
  function stripDot(s){return (s||'').trim().replace(/[.!?]+$/,'');}
  function capFirst(s){s=stripDot(s);return s.charAt(0).toUpperCase()+s.slice(1);}
  var impression=[];
  var esophImp=getImpLabels('esoph',egdSel.esoph,getOt('esoph'));
  if(esophImp.length)impression.push(esophImp.map(capFirst).join('; '));
  var ejOt=egdSpopActive?'':getOt('ej');
  var ejImp=getImpLabels('ej',egdSel.ej,isNormalText(ejOt)?'':ejOt);
  if(ejImp.length)impression.push(ejImp.map(capFirst).join('; '));
  var stomachImp=getImpLabels('stomach',egdSel.stomach,getOt('stomach'));
  if(stomachImp.length)impression.push(stomachImp.map(capFirst).join('; '));
  var duoImp=getImpLabels('duo',egdSel.duo,getOt('duo'));
  if(duoImp.length)impression.push(duoImp.map(capFirst).join('; '));
  var eothImpLabels=egdSel.eoth.map(function(v){return egdSelText.eoth[v]||v;});
  var eothOtT=getOt('eoth');if(eothOtT)eothImpLabels.push(eothOtT);
  if(eothImpLabels.length)impression.push(eothImpLabels.map(capFirst).join('; '));
  if(!impression.length)impression.push('No significant abnormality detected on upper endoscopy');
  var impText=impression.map(capFirst).join('. ')+'.';
  var lines=['ESOPHAGOGASTRODUODENOSCOPY (EGD) REPORT'];
  if(chk&&(n!=='—'||d!=='—'||doc!=='—'))lines.push(['Patient: '+n,'Date: '+d,'Physician: '+doc].join('  '));
  if(indication)lines.push('Indication: '+indication);
  lines.push('','PREPARATION:',procLines.join('\n'),'','FINDINGS:');
  if(egdSpopActive){
    lines.push('1. Esophagus: '+ensureDot(esoph));
    lines.push('2. Stomach: '+ensureDot(stomach));
    if(eoth)lines.push('3. Others: '+ensureDot(eoth));
  } else {
    var ejNum=ej?['1. Esophagus:','2. Esophago-gastric junction:','3. Stomach:','4. Duodenum:','5. Others:']:['1. Esophagus:','2. Stomach:','3. Duodenum:','4. Others:'];
    lines.push(ejNum[0]+' '+ensureDot(esoph));
    if(ej)lines.push(ejNum[1]+' '+ensureDot(ej));
    lines.push((ej?ejNum[2]:ejNum[1])+' '+ensureDot(stomach));
    lines.push((ej?ejNum[3]:ejNum[2])+' '+ensureDot(duo));
    if(eoth)lines.push((ej?ejNum[4]:ejNum[3])+' '+ensureDot(eoth));
  }
  lines.push('','IMPRESSION:',impText);
  if(reco)lines.push('','RECOMMENDATION:',reco);
  oe.value=lines.join('\n');
  RD.getElementById('egd-rpt').classList.add('vis');
}
function egdUpdStatus(grp) {
  var st = RD.getElementById('est-'+grp);
  if(!st) return;
  var arr = egdSel[grp];
  var hasWarn = arr.some(function(v){ return v.match(/warn|erosion|ulcer|varices|candid|stricture|malign|hemorrhag|suspect|Barrett|Mucosal breaks|papilloma|atypical|HSV|CMV|Varices,|caustic|semi-circumferential|punch-out|anastomosis/i); });
  var hasDanger = arr.some(function(v){ return v.match(/malign|danger|grade 3|grade C|grade D|suspicious|early gastric|ampullary|75%|circumferential ulcer|atypical infection|KODSI grade (III|IV)|tumorous|nodular|punch-out|semi-circumferential|Zargar.*(IIIA|IIIB|IV)|Perforation/i); });
  if(!arr.length){ st.textContent=grp==='ereco'?'—':'NORMAL'; st.className=grp==='ereco'?'sec-status':'sec-status normal'; }
  else if(hasDanger){ st.textContent='ABNORMAL'; st.className='sec-status abnormal'; }
  else if(hasWarn){ st.textContent='NOTABLE'; st.className='sec-status partial'; }
  else { st.textContent='FILLED'; st.className='sec-status normal'; }
}
function egdScroll(id){ RD.getElementById('esec-'+id).scrollIntoView({behavior:'smooth',block:'start'}); }
function egdClear() {
  egdSel = {prep:[],esoph:[],ej:[],stomach:[],duo:[],eoth:[],ereco:[]};
  egdSelText = {prep:{},esoph:{},ej:{},stomach:{},duo:{},eoth:{},ereco:{}};
  RD.querySelectorAll('#page-egd .ftag').forEach(function(t){ t.className='ftag'; });
  kodsiGrade=null; laGrade=null; varicesForm=null; causticGrade=null; spopType=null; egdSpopActive=false; gvarType=null; oGastType=null; ecaType=null; gcaType=null;
  eatypType=null;candLoc='';hcmvLoc='';kodsiGradeC=null;
  ['eatyp-hcmv','eatyp-cand','hcmv-upper','hcmv-mid','hcmv-lower','cand-upper','cand-mid','cand-lower','kodsi-I','kodsi-II','kodsi-III','kodsi-IV'].forEach(function(id){clrCls(gEl(id));});
  ['eatyp-sub-hcmv','eatyp-sub-cand'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  vascSel={angio:false,gvar:false,rugae:false,gave:false};
  var vp=gEl('vasc-panel');if(vp)vp.style.display='none';
  clrCls(gEl('ftag-vasc-btn'));
  ['vasc-angio','vasc-gvar','vasc-rugae','vasc-gave'].forEach(function(id){clrCls(gEl(id));});
  ['vasc-angio-sub','vasc-gvar-sub','vasc-rugae-sub','vasc-gave-sub'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  ['gvar-gov1','gvar-gov2','gvar-igv1','gvar-igv2'].forEach(function(id){clrCls(gEl(id));});
  var ogp=gEl('ogastritis-panel');if(ogp)ogp.style.display='none';
  clrCls(gEl('ftag-ogastritis-btn'));
  ['ogast-chronic','ogast-atrophic','ogast-bile','ogast-hemorrhagic'].forEach(function(id){clrCls(gEl(id));});
  // Reset eca/gca sub-option buttons and sub-panels
  ['eca-semi','eca-adv','eca-steno','gca-semi','gca-adv','gca-inf'].forEach(function(id){clrCls(gEl(id));});
  ['eca-sub-semi','eca-sub-adv','eca-sub-steno','gca-sub-semi','gca-sub-adv','gca-sub-inf'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  // Collect panel IDs and input IDs from config tables
  papilItems=[];var ppl=gEl('papil-list');if(ppl)ppl.innerHTML='';
  // Reset EGD multi-lesion V2 panels
  Object.keys(egdMlCfg).forEach(function(id){
    egdMlState[id]={lesions:[],activeIdx:0};
    var p=RD.getElementById(id+'-panel');if(p)p.style.display='none';
    clrCls(RD.getElementById('ftag-'+id+'-btn'));
    var tabs=RD.getElementById(id+'-tabs');if(tabs)tabs.innerHTML='';
    var panels=RD.getElementById(id+'-panels');if(panels)panels.innerHTML='';
  });
  var allInputs=[];
  efbTool='';ehemoOpts={epi:false,clip:false,heat:false,apc:false};
  ['efb-panel','ehemo-panel','eband-panel'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  ['ftag-efb-btn','ftag-ehemo-btn','ftag-eband-btn','efb-alli','efb-snare','ehemo-epi-btn','ehemo-clip','ehemo-heat','ehemo-apc'].forEach(function(id){clrCls(gEl(id));});
  ['ehemo-epi-sub','ehemo-clip-sub','ehemo-heat-sub','ehemo-apc-sub'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  var allPanels=['kodsi-panel','la-panel','varices-panel','caustic-panel','eca-panel','esem-panel','spop-panel','gca-panel','inlet-panel','papil-panel'];
  Object.values(eFillCfg).forEach(function(c){if(c.panel)allPanels.push(c.panel);c.inputs.forEach(function(id){allInputs.push({id:id,type:'text'});});});
  Object.values(sFillCfg).forEach(function(c){if(c.panel)allPanels.push(c.panel);c.inputs.forEach(function(id){allInputs.push({id:id,type:'text'});});});
  allPanels.forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  ['inlet-cm1','inlet-cm2','eca-loc1','eca-cm1','eca-cm2','eca-loc3',
   'esem-hd','esem-gej','esem-scj','esem-prox','esem-c','esem-m',
   'gca-loc1','gca-loc2','ginf-cm','ginf-loc'
  ].forEach(function(id){allInputs.push({id:id,type:'text'});});
  allInputs.forEach(function(o){var e=gEl(o.id);if(!e)return;e.value='';});
  ['spop-bii','spop-roux','gvar-gov1','gvar-gov2','gvar-igv1','gvar-igv2'].forEach(function(id){clrCls(gEl(id));});
  ['prep','esoph','ej','stomach','duo','eoth','ereco'].forEach(function(g){
    var ot=gEl('eot-'+g); if(ot) ot.value='';
    egdUpdStatus(g);
  });
  RD.querySelectorAll('#ind-bar-egd .ind-tag').forEach(function(t){t.classList.remove('sel');});
  var f=gEl('ind-free-egd'); if(f) f.value='';
  var out=gEl('egd-rtxt'); if(out) out.value='';
  egdInit();
  clearPatientBar('egd');
  draftClear();
}
function egdGenerate() {
  egdAutoPreview();
  var out=RD.getElementById('egd-rtxt');
  repReveal(out);
  var bi=RD.getElementById('egd-bi'), bt=RD.getElementById('egd-bt');
  if(bi) bi.textContent='✓'; if(bt) bt.textContent='已更新';
  setTimeout(function(){ if(bi)bi.textContent='↻'; if(bt)bt.textContent='重新產生報告'; },1200);
}

var cfsSel = {cprep:[],term:[],colon:[],rectum:[],polyp:[],creco:[]};
var cfsInsLevel = '';  // stores insertion level text

var cfsDef = {
  cprep: [
    {v:'Split dose prep (PEG)', lv:'ok'},
    {v:'Hyoscine (Scopolamine) 20mg IV slowly', lv:'ok'},
    {v:'performed without sedation', lv:'ok'},
    {v:'good (BBPS 6–7)', lv:'ok'}
  ]
};

function cfsInit() {
  for(var grp in cfsDef){
    cfsDef[grp].forEach(function(item){
      if(cfsSel[grp].indexOf(item.v)===-1) cfsSel[grp].push(item.v);
      RD.querySelectorAll('#page-cfs .ftag[data-val="'+item.v+'"]').forEach(function(el){
        el.classList.add('sel-'+item.lv);
      });
    });
    cfsUpdStatus(grp);
  }
  // Default insertion level: cecum
  cfsInsLevel = 'cecum';
  var cecEl = RD.getElementById('cfs-ins-cec');
  if(cecEl) cecEl.classList.add('sel-ok');
  cfsUpdInsDisplay();
  // Default timing
  var it = RD.getElementById('cfs-ins-time'); if(it && !it.value) it.value = '5';
  var wt = RD.getElementById('cfs-wd-time');  if(wt && !wt.value) wt.value = '8';
}

function cfsSetInsLevel(el, val) {
  // Clear all insertion level tags
  ['cfs-ins-ti','cfs-ins-cec','cfs-ins-asc','cfs-ins-tc','cfs-ins-des','cfs-ins-sig'].forEach(function(id){
    var t=RD.getElementById(id); if(t)t.classList.remove('sel-ok','sel-warn','sel-danger');
  });
  var cm=RD.getElementById('cfs-ins-cm'); if(cm)cm.value='';
  // Toggle: if already selected, deselect
  if(cfsInsLevel===val){ cfsInsLevel=''; cfsUpdInsDisplay(); cfsAutoPreview(); return; }
  el.classList.add('sel-ok');
  cfsInsLevel=val;
  cfsUpdInsDisplay();
  cfsAutoPreview();
}

function cfsInsLevelCmInput() {
  // Clear tag selection when cm is typed
  ['cfs-ins-ti','cfs-ins-cec','cfs-ins-asc','cfs-ins-tc','cfs-ins-des','cfs-ins-sig'].forEach(function(id){
    var t=RD.getElementById(id); if(t)t.classList.remove('sel-ok','sel-warn','sel-danger');
  });
  var cm=RD.getElementById('cfs-ins-cm');
  cfsInsLevel= cm&&cm.value ? cm.value+'cm level' : '';
  cfsUpdInsDisplay();
  cfsAutoPreview();
}

function cfsUpdInsDisplay() {
  var disp=RD.getElementById('cfs-ins-display');
  if(!disp)return;
  disp.textContent = '';
}

function cfsGetInsLine() {
  var ins = cfsInsLevel;
  var cm = (RD.getElementById('cfs-ins-cm')||{value:''}).value;
  if(!ins && cm) ins = cm+'cm level';
  if(!ins) return '';
  return '* Insertion level: '+ins;
}

function cfsGetTimingLine() {
  var it = (RD.getElementById('cfs-ins-time')||{value:''}).value;
  var wt = (RD.getElementById('cfs-wd-time')||{value:''}).value;
  var parts = [];
  if(it) parts.push('insertion time '+it+' min');
  if(wt) parts.push('withdrawal time '+wt+' min');
  return parts.length ? '* Timing: '+parts.join('; ') : '';
}
// ---- Hemorrhoids Panel ----
var hemoSel={mixed:false,int:false,ext:false,grade:null};
var hemoVals={
  mixed:{val:'mixed hemorrhoids (internal and external components)',imp:'Mixed hemorrhoids',lv:'ok'},
  int:  {val:'internal hemorrhoids',imp:'Internal hemorrhoids',lv:'ok'},
  ext:  {val:'external hemorrhoids',imp:'External hemorrhoids',lv:'ok'},
  gr1:  {val:'internal hemorrhoids (grade 1, non-prolapsing)',imp:'Hemorrhoids grade 1',lv:'ok'},
  gr2:  {val:'internal hemorrhoids (grade 2, prolapse with spontaneous reduction)',imp:'Hemorrhoids grade 2',lv:'warn'},
  gr3:  {val:'internal hemorrhoids (grade 3, prolapse requiring manual reduction)',imp:'Hemorrhoids grade 3',lv:'warn'},
  gr4:  {val:'internal hemorrhoids (grade 4, permanently prolapsed)',imp:'Hemorrhoids grade 4',lv:'danger'},
};
function toggleHemoPanel(){
  var btn=gEl('ftag-hemo-btn'),opening=panelFlip('hemo-panel');
  if(opening===null)return;
  if(opening){
    setCfsSel(btn,'ok');
    // Clear rectum unremarkable
    unselect('cfs','rectum','rectum unremarkable');
  } else {clearHemoState();clrCfsSel(btn);cfsUpdStatus('rectum');cfsAutoPreview();}
}
function clearHemoState(){
  var allKeys=['mixed','int','ext','gr1','gr2','gr3','gr4'];
  allKeys.forEach(function(k){
    if(hemoVals[k]){
      var idx=cfsSel.rectum.indexOf(hemoVals[k].val);
      if(idx>-1)cfsSel.rectum.splice(idx,1);
    }
    clrCfsSel(gEl('hemo-'+k));
  });
  hemoSel={mixed:false,int:false,ext:false,grade:null};
}
function selectHemo(type){
  var info=hemoVals[type];
  if(type==='gr1'||type==='gr2'||type==='gr3'||type==='gr4'){
    // Grade: exclusive
    ['gr1','gr2','gr3','gr4'].forEach(function(g){
      if(g!==type&&hemoSel.grade===g){
        var idx=cfsSel.rectum.indexOf(hemoVals[g].val);if(idx>-1)cfsSel.rectum.splice(idx,1);
        clrCfsSel(gEl('hemo-'+g));
      }
    });
    if(hemoSel.grade===type){
      var idx=cfsSel.rectum.indexOf(info.val);if(idx>-1)cfsSel.rectum.splice(idx,1);
      hemoSel.grade=null;clrCfsSel(gEl('hemo-'+type));
    } else {
      hemoSel.grade=type;cfsSel.rectum.push(info.val);setCfsSel(gEl('hemo-'+type),info.lv);
    }
  } else {
    // Mixed / Internal / External: 三選一
    var typeGroup=['mixed','int','ext'];
    if(hemoSel[type]){
      var idx=cfsSel.rectum.indexOf(info.val);if(idx>-1)cfsSel.rectum.splice(idx,1);
      hemoSel[type]=false;clrCfsSel(gEl('hemo-'+type));
    } else {
      // Clear others in group
      typeGroup.forEach(function(t){
        if(t!==type&&hemoSel[t]){
          var i=cfsSel.rectum.indexOf(hemoVals[t].val);if(i>-1)cfsSel.rectum.splice(i,1);
          hemoSel[t]=false;clrCfsSel(gEl('hemo-'+t));
        }
      });
      hemoSel[type]=true;cfsSel.rectum.push(info.val);setCfsSel(gEl('hemo-'+type),info.lv);
    }
  }
  var hasAny=hemoSel.mixed||hemoSel.int||hemoSel.ext||hemoSel.grade;
  setCfsSel(gEl('ftag-hemo-btn'),hasAny?'ok':null);
  cfsUpdStatus('rectum');cfsAutoPreview();
}
// ---- end Hemorrhoids Panel ----

// ---- CFS Colitis Panel ----
var ccolitisGrade=null, ccolitisIschemic=false, ccolitisDiverti=false;
var ccolitisVals={
  mild:    {val:'mild colitis',lv:'warn',imp:'Mild colitis'},
  moderate:{val:'moderate colitis with mucosal edema and friability',lv:'warn',imp:'Moderate colitis'},
  severe:  {val:'severe colitis with spontaneous bleeding and deep ulcers',lv:'danger',imp:'Severe colitis'},
  ischemic:{val:'Patchy, segmental areas of friable, edematous, and erythematous mucosa. Scattered hemorrhagic erosions or deeper linear ulcerations.',lv:'danger',imp:'Ischemic colitis'},
  diverti: {val:'diverticulitis changes',lv:'danger',imp:'Diverticulitis'},
};
// ============================================================
// CFS Submucosal lesion + Suspicious malignancy multi-lesion
// ============================================================
var cMlCfg={
  csml:{grp:'colon', type:'sml', color:'warn',   label:'Colon submucosal lesion'},
  cmal:{grp:'colon', type:'mal', color:'danger',  label:'Colon suspicious malignancy'},
  rsml:{grp:'rectum',type:'sml', color:'warn',   label:'Rectal submucosal lesion'},
  rmal:{grp:'rectum',type:'mal', color:'danger',  label:'Rectal suspicious malignancy'},
};
var cMlState={csml:{lesions:[],activeIdx:0},cmal:{lesions:[],activeIdx:0},rsml:{lesions:[],activeIdx:0},rmal:{lesions:[],activeIdx:0}};
Object.keys(cMlCfg).forEach(function(id){ mlShell(id,cMlCfg[id].color,'cMlAdd(\''+id+'\')'); });

function cMlNewLesion(type){return type==='sml'?{cm:'',loc:'',procs:['bx']}:{grade:'',nice:'',cm:'',loc:'',procs:[]};}
function toggleCMlPanel(id){
  var cfg=cMlCfg[id];
  var btn=gEl('ftag-'+id+'-btn'),opening=panelFlip(id+'-panel');
  if(opening===null)return;
  if(opening){
    var st=cMlState[id];
    if(!st.lesions.length)st.lesions=[cMlNewLesion(cfg.type)];
    cMlRender(id);setCfsSel(btn,cfg.color);
  } else {
    cMlState[id]={lesions:[],activeIdx:0};
    ['tabs','panels'].forEach(function(s){var e=gEl(id+'-'+s);if(e)e.innerHTML='';});
    clrCfsSel(btn);
    // Remove from cfsSel
    var grp=cfg.grp;cfsSel[grp]=cfsSel[grp].filter(function(v){return !v.startsWith('__'+id.toUpperCase()+'__');});
    Object.keys(cfsPolypLabels).forEach(function(k){if(k.startsWith('__'+id.toUpperCase()+'__'))delete cfsPolypLabels[k];});
    cfsUpdStatus(grp);cfsAutoPreview();
  }
}
function cMlAdd(id){
  var st=cMlState[id];
  st.lesions.push(cMlNewLesion(cMlCfg[id].type));st.activeIdx=st.lesions.length-1;
  cMlRender(id);
}
function cMlRemove(id,i){
  var st=cMlState[id];
  st.lesions.splice(i,1);st.activeIdx=Math.min(st.activeIdx,st.lesions.length-1);
  if(!st.lesions.length)st.lesions=[cMlNewLesion(cMlCfg[id].type)];
  cMlRender(id);cMlUpdate(id);
}
function cMlSetActive(id,i){cMlState[id].activeIdx=i;cMlRender(id);}
function cMlField(id,i,field,val){
  cMlState[id].lesions[i][field]=val;
  if(field==='grade'||field==='nice')cMlRender(id);
  cMlUpdate(id);
}
function cMlToggleProc(id,i,procId){
  var l=cMlState[id].lesions[i];
  var idx=l.procs.indexOf(procId);if(idx>-1)l.procs.splice(idx,1);else l.procs.push(procId);
  cMlRender(id);cMlUpdate(id);
}
function cMlRender(id){
  var cfg=cMlCfg[id],st=cMlState[id];
  var tabsEl=gEl(id+'-tabs');
  if(tabsEl)tabsEl.innerHTML=st.lesions.map(function(l,i){
    return '<div class="nodule-tab '+(i===st.activeIdx?'active':'')+'" onclick="cMlSetActive(\''+id+'\','+i+')">Lesion '+(i+1)+'</div>';
  }).join('');
  var panelsEl=gEl(id+'-panels');if(!panelsEl)return;
  panelsEl.innerHTML=st.lesions.map(function(l,i){
    var isRectum=id.startsWith('r');
    var body='';
    if(cfg.type==='sml'){
      // Submucosal: size + location + biopsy
      var locHtml=isRectum
        ? '<input class="in-sm w100 mx4" type="text" value="'+(l.loc||'').replace(/"/g,'&quot;')+'" oninput="cMlField(\''+id+'\','+i+',\'loc\',this.value)">'
        : '<select class="in-sm mx4" oninput="cMlField(\''+id+'\','+i+',\'loc\',this.value)"><option value="">Location</option>'+colonLocs.map(function(loc){return '<option value="'+loc+'"'+(l.loc===loc?' selected':'')+'>'+loc+'</option>';}).join('')+'</select>';
      body='<div class="lh2 fs12 mb5">Size: <input class="in-sm w44 mx3" type="text" value="'+(l.cm||'').replace(/"/g,'&quot;')+'" oninput="cMlField(\''+id+'\','+i+',\'cm\',this.value)">cm'+locHtml+'</div>'
        +'<div class="chips mt4">'+smlProcs.map(function(p){return '<span class="fs12 ftag'+(l.procs.includes(p.id)?' sel-ok':'')+'" onclick="cMlToggleProc(\''+id+'\','+i+',\''+p.id+'\')">'+p.label+'</span>';}).join('')+'</div>';
    } else {
      // Malignancy: Paris + NICE + size + location + proc
      var gradeRow=parisOpts.map(function(o){return '<span class="fs12 ftag'+(l.grade===o.g?' sel-danger':'')+'" onclick="cMlField(\''+id+'\','+i+',\'grade\',\''+(l.grade===o.g?'':o.g)+'\')">'+o.g+'</span>';}).join('');
      var niceRow=niceOpts.map(function(o){return '<span class="fs12 ftag'+(l.nice===o.g?' sel-ok':'')+'" onclick="cMlField(\''+id+'\','+i+',\'nice\',\''+(l.nice===o.g?'':o.g)+'\')">'+o.g+'</span>';}).join('');
      var procRow=colonProcs.map(function(p){return '<span class="fs12 mb3 ftag'+(l.procs.includes(p.id)?' sel-ok':'')+'" onclick="cMlToggleProc(\''+id+'\','+i+',\''+p.id+'\')">'+p.label+'</span>';}).join('');
      var desc=parisOpts.find(function(o){return o.g===l.grade;});
      var locHtml2=isRectum
        ? '<input class="in-sm w100 mx4" type="text" value="'+(l.loc||'').replace(/"/g,'&quot;')+'" oninput="cMlField(\''+id+'\','+i+',\'loc\',this.value)">'
        : '<select class="in-sm mx4" oninput="cMlField(\''+id+'\','+i+',\'loc\',this.value)"><option value="">Location</option>'+colonLocs.map(function(loc){return '<option value="'+loc+'"'+(l.loc===loc?' selected':'')+'>'+loc+'</option>';}).join('')+'</select>';
      body='<div class="chips5 mb4">'+gradeRow+'</div>'
        
        +'<div class="chips mb4">'+niceRow+'</div>'
        +'<div class="lh2 fs12 mb4">Size: <input class="in-sm w44 mx3" type="text" value="'+(l.cm||'').replace(/"/g,'&quot;')+'" oninput="cMlField(\''+id+'\','+i+',\'cm\',this.value)">cm'+locHtml2+'</div>'
        +'<div class="chips">'+procRow+'</div>';
    }
    return '<div class="nodule-panel '+(i===st.activeIdx?'active':'')+'">'+body
      +(st.lesions.length>1?'<button class="mini-btn mt6" onclick="cMlRemove(\''+id+'\','+i+')">✕ Remove</button>':'')
      +'</div>';
  }).join('');
}
function cMlUpdate(id){
  var cfg=cMlCfg[id],st=cMlState[id],grp=cfg.grp;
  var pfxUp='__'+id.toUpperCase()+'__';
  cfsSel[grp]=cfsSel[grp].filter(function(v){return !v.startsWith(pfxUp);});
  Object.keys(cfsPolypLabels).forEach(function(k){if(k.startsWith(pfxUp))delete cfsPolypLabels[k];});
  var isSml=cfg.type==='sml';
  var validLesions=st.lesions.filter(function(l){return isSml?l.cm:l.grade;});
  if(!validLesions.length){clrCfsSel(gEl('ftag-'+id+'-btn'));cfsUpdStatus(grp);cfsAutoPreview();return;}
  var cmlProcSrc=isSml?smlProcs:colonProcs;
  function resolveProc(p){var f=cmlProcSrc.find(function(o){return o.id===p;});return f?f.label:p;}
  // Sentinel impression
  var allProcs=[];
  validLesions.forEach(function(l){
    l.procs.forEach(function(p){var label=resolveProc(p);if(allProcs.indexOf(label)===-1)allProcs.push(label);});
  });
  var combinedProcStr=allProcs.join(', ');
  var suffix=isSml?'lesion':'malignancy';
  var baseLabel=validLesions.length>1?cfg.label.replace(new RegExp(suffix+'$'),suffix+'s'):cfg.label;
  cfsPolypLabels[pfxUp+'IMP__']=baseLabel+(combinedProcStr?', '+combinedProcStr:', s/p biopsy');
  cfsSel[grp].push(pfxUp+'IMP__');
  // Per-lesion findings
  validLesions.forEach(function(l,i){
    var procStr=l.procs.map(resolveProc).join(', ');
    var cm=l.cm||'__';
    var loc=l.loc||'';
    var val;
    if(isSml){
      val=pfxUp+i+'__One Submucosal lesion '+cm+'cm'+(loc?' '+loc:'')+(procStr?', '+procStr:', s/p biopsy');
    } else {
      var gradeStr=l.grade?'Paris '+l.grade+' ':'';
      var niceStr=l.nice?l.nice+' ':'';
      val=pfxUp+i+'__One Suspicious malignancy '+(gradeStr||niceStr?'('+gradeStr.trim()+(niceStr?' '+niceStr.trim():'')+') ':'')+cm+'cm'+(loc?' '+loc:'')+(procStr?', '+procStr:'');
    }
    cfsSel[grp].push(val);
  });
  setCfsSel(gEl('ftag-'+id+'-btn'),cfg.color);cfsUpdStatus(grp);cfsAutoPreview();
}
// ============================================================

function toggleCcolitisPanel(){
  var btn=gEl('ftag-ccolitis-btn'),opening=panelFlip('ccolitis-panel');
  if(opening===null)return;
  if(opening){
    unselect('cfs','colon','colonic mucosa normal throughout');
    setCfsSel(btn,'warn');
  } else {
    clearCcolitisState();clrCfsSel(btn);cfsUpdStatus('colon');cfsAutoPreview();
  }
}
function clearCcolitisState(){
  var keys=[ccolitisGrade&&ccolitisVals[ccolitisGrade]&&ccolitisVals[ccolitisGrade].val,
    ccolitisIschemic&&ccolitisVals.ischemic.val,ccolitisDiverti&&ccolitisVals.diverti.val].filter(Boolean);
  keys.forEach(function(v){var i=cfsSel.colon.indexOf(v);if(i>-1)cfsSel.colon.splice(i,1);});
  ccolitisGrade=null;ccolitisIschemic=false;ccolitisDiverti=false;
  ['ccolitis-mild','ccolitis-moderate','ccolitis-severe','ccolitis-ischemic','ccolitis-diverti'].forEach(function(id){clrCfsSel(gEl(id));});
}
function selectCcolitis(type){
  var info=ccolitisVals[type];
  if(type==='ischemic'||type==='diverti'){
    var stateKey=type==='ischemic'?'ccolitisIschemic':'ccolitisDiverti';
    var curOn=window[stateKey];
    if(curOn){var i=cfsSel.colon.indexOf(info.val);if(i>-1)cfsSel.colon.splice(i,1);window[stateKey]=false;clrCfsSel(gEl('ccolitis-'+type));}
    else{cfsSel.colon.push(info.val);window[stateKey]=true;setCfsSel(gEl('ccolitis-'+type),info.lv);}
  } else {
    // grade: mild/moderate/severe — 三選一
    if(ccolitisGrade){var i=cfsSel.colon.indexOf(ccolitisVals[ccolitisGrade].val);if(i>-1)cfsSel.colon.splice(i,1);}
    ['ccolitis-mild','ccolitis-moderate','ccolitis-severe'].forEach(function(id){clrCfsSel(gEl(id));});
    if(ccolitisGrade===type){ccolitisGrade=null;}
    else{ccolitisGrade=type;cfsSel.colon.push(info.val);setCfsSel(gEl('ccolitis-'+type),info.lv);}
  }
  var hasAny=ccolitisGrade||ccolitisIschemic||ccolitisDiverti;
  if(hasAny)setCfsSel(gEl('ftag-ccolitis-btn'),'warn');else clrCfsSel(gEl('ftag-ccolitis-btn'));
  cfsUpdStatus('colon');cfsAutoPreview();
}
function setCfsSel(el,lv){if(!el)return;clrCls(el);if(lv)el.classList.add('sel-'+lv);}
function clrCfsSel(el){if(el)clrCls(el);}

// ---- CFS Colon multi-lesion Polyp / Ulcer ----
var colonLocs=['cecum','A-colon','hepatic flexure','T-colon','splenic flexure','D-colon','S-D junction','S-colon'];
var smlProcs=[
  {id:'bx',   label:'s/p biopsy'},
  {id:'bxbob',label:'s/p bite-on-bite biopsy'},
];
var colonProcs=[
  {id:'bx',   label:'s/p biopsy'},
  {id:'emr',  label:'s/p Endoscopic mucosal resection(EMR)'},
  {id:'emb',  label:'s/p en-bloc polypectomy (jumbo forceps)'},
  {id:'csp',  label:'s/p cold snare polypectomy'},
  {id:'hsp',  label:'s/p hot snare polypectomy'},
  {id:'hemo1',label:'s/p hemostasis with hemoclip'},
  {id:'hemo2',label:'s/p hemostasis with injection therapy'},
  {id:'hemo3',label:'s/p hemostasis with heater probe'},
];
var colonUlcerProcs=[
  {id:'bx',   label:'s/p biopsy'},
  {id:'hemo1',label:'s/p hemostasis with hemoclip'},
  {id:'hemo2',label:'s/p hemostasis with injection therapy'},
  {id:'hemo3',label:'s/p hemostasis with heater probe'},
];
// Colon polyp (Paris classification)
var cpolypState={lesions:[],activeIdx:0};
// Colon ulcer (Forrest classification)
var culcerState={lesions:[],activeIdx:0};
var rectumLocs=['rectum','anus'];

// Rectum ulcer (rulcer)
var rulcerState={lesions:[],activeIdx:0};

// Rectum polyp (rpolyp)
var rpolypState={lesions:[],activeIdx:0};
/* ── 大腸鏡多病灶面板：結腸／直腸 × 瘜肉／潰瘍，四種共用一套 ───────────────
   瘜肉用 Paris＋NICE 分類，潰瘍用 Forrest 分類；差別寫在 CML 設定表。
   狀態放在 cpolypState、culcerState、rpolypState、rulcerState（草稿存檔沿用這四個名稱），
   面板 HTML 與 colonRenderPanel 產生的按鈕仍呼叫 cpolypAdd()、rulcerSetField() 這類名稱，由最下面的迴圈產生。 */
var CML={
  cpolyp:{grp:'colon', site:'Colon', polyp:true,  lv:'warn'},
  culcer:{grp:'colon', site:'Colon', polyp:false, lv:'danger', locs:function(){return colonLocs;}},
  rpolyp:{grp:'rectum',site:'Rectal',polyp:true,  lv:'warn',   locs:function(){return rectumLocs;}},
  rulcer:{grp:'rectum',site:'Rectal',polyp:false, lv:'danger', locs:function(){return rectumLocs;}}
};
function cmlState(id){ return window[id+'State']; }
function cmlValid(id,l){ return CML[id].polyp ? !!(l.grade||l.nice) : !!l.grade; }
function cmlProc(id,p){ var f=(!CML[id].polyp&&colonUlcerProcs.find(function(o){return o.id===p;}))||colonProcs.find(function(o){return o.id===p;}); return f?f.label:p; }
function cmlClearSel(id){
  var g=CML[id].grp, P='__'+id.toUpperCase()+'__';
  cfsSel[g]=cfsSel[g].filter(function(v){ return v.indexOf(P)!==0; });
  Object.keys(cfsPolypLabels).forEach(function(k){ if(k.indexOf(P)===0) delete cfsPolypLabels[k]; });
}
function cmlToggle(id){
  var st=cmlState(id), btn=gEl('ftag-'+id+'-btn'), opening=panelFlip(id+'-panel');
  if(opening===null) return;
  if(opening){ if(!st.lesions.length) st.lesions=[colonNewLesion()]; cmlRender(id); return; }
  st.lesions=[]; st.activeIdx=0; clrCfsSel(btn); cmlClearSel(id);
  cfsUpdStatus(CML[id].grp); cfsAutoPreview();
}
function cmlAdd(id){ var st=cmlState(id); st.lesions.push(colonNewLesion()); st.activeIdx=st.lesions.length-1; cmlRender(id); }
function cmlRemove(id,i){
  var st=cmlState(id); st.lesions.splice(i,1); st.activeIdx=Math.min(st.activeIdx,st.lesions.length-1);
  if(!st.lesions.length) st.lesions=[colonNewLesion()];
  cmlRender(id); cmlUpdate(id);
}
function cmlSetActive(id,i){ cmlState(id).activeIdx=i; cmlRender(id); }
function cmlSetField(id,field,val,i){
  cmlState(id).lesions[i][field]=val;
  if(field==='grade'||(CML[id].polyp&&field==='nice')) cmlRender(id);
  cmlUpdate(id);
}
function cmlToggleProc(id,i,procId){
  var l=cmlState(id).lesions[i], k=l.procs.indexOf(procId);
  if(k>-1) l.procs.splice(k,1); else l.procs.push(procId);
  cmlRender(id); cmlUpdate(id);
}
function cmlRender(id){
  var c=CML[id];
  colonRenderPanel(id,cmlState(id),c.polyp?parisOpts:forrestOpts,c.lv,id+'SetField',id+'ToggleProc',id+'Remove',id+'SetActive',
    c.locs?c.locs():undefined, id==='cpolyp'?undefined:(c.polyp?colonProcs:colonUlcerProcs));
}
// 報告：先放一句總結（印象用），再逐顆描述
function cmlUpdate(id){
  var c=CML[id], st=cmlState(id), g=c.grp, P='__'+id.toUpperCase()+'__', btn=gEl('ftag-'+id+'-btn');
  cmlClearSel(id);
  var valid=st.lesions.filter(function(l){ return cmlValid(id,l); });
  if(!valid.length){ clrCfsSel(btn); cfsUpdStatus(g); cfsAutoPreview(); return; }
  var locs=[], procs=[];
  valid.forEach(function(l){
    if(l.loc&&locs.indexOf(l.loc)<0) locs.push(l.loc);
    l.procs.forEach(function(p){ var t=cmlProc(id,p); if(procs.indexOf(t)<0) procs.push(t); });
  });
  var key=P+'IMP__';
  cfsSel[g].push(key);
  cfsPolypLabels[key]=c.site+' '+(c.polyp?'polyp':'ulcer')+(valid.length>1?'s':'')
    +(locs.length?' at '+locs.join(', '):'')+(procs.length?' '+procs.join(', '):', s/p biopsy');
  st.lesions.forEach(function(l,i){
    if(!cmlValid(id,l)) return;
    var cm=l.cm||'__', where=(l.loc?' at '+l.loc:''), procStr=l.procs.map(function(p){ return cmlProc(id,p); }).join(', ');
    var body;
    if(c.polyp){
      var d=l.grade?parisOpts.find(function(o){return o.g===l.grade;}):null;
      var gradeStr=l.grade?'Paris '+l.grade+' ('+(d?d.shortDesc||d.desc:'')+') ':'';
      var niceStr=l.nice?l.nice+' ':'';
      body='One '+cm+'cm '+gradeStr+niceStr+'polypoid lesion';
    } else {
      body='One Forrest '+l.grade+' ('+forrestOpts.find(function(o){return o.g===l.grade;}).desc+') ulcer around '+cm+'cm';
    }
    cfsSel[g].push(P+i+'__'+body+where+(procStr?', '+procStr:''));
  });
  setCfsSel(btn,c.lv); cfsUpdStatus(g); cfsAutoPreview();
}
// 面板按鈕用的名稱：toggleCpolypPanel、cpolypAdd、cpolypSetField…
Object.keys(CML).forEach(function(id){
  mlShell(id,CML[id].lv,id+'Add()');
  window['toggle'+id[0].toUpperCase()+id.slice(1)+'Panel']=function(){ cmlToggle(id); };
  window[id+'Add']=function(){ cmlAdd(id); };
  window[id+'Remove']=function(i){ cmlRemove(id,i); };
  window[id+'SetActive']=function(i){ cmlSetActive(id,i); };
  window[id+'SetField']=function(f,v,i){ cmlSetField(id,f,v,i); };
  window[id+'ToggleProc']=function(i,p){ cmlToggleProc(id,i,p); };
  window[id+'Render']=function(){ cmlRender(id); };
  window[id+'Update']=function(){ cmlUpdate(id); };
});

function colonNewLesion(){return {grade:'',nice:'',cm:'',loc:'',procs:[]};}
function colonRenderPanel(id,state,opts,color,setFieldFn,toggleProcFn,removeFn,setActiveFn,locs,procList){
  locs=locs||colonLocs;procList=procList||colonProcs;
  var tabsEl=gEl(id+'-tabs');
  if(tabsEl)tabsEl.innerHTML=state.lesions.map(function(l,i){
    return '<div class="nodule-tab '+(i===state.activeIdx?'active':'')+'" onclick="'+setActiveFn+'('+i+')">Lesion '+(i+1)+'</div>';
  }).join('');
  var panelsEl=gEl(id+'-panels');if(!panelsEl)return;
  panelsEl.innerHTML=state.lesions.map(function(l,i){
    var gradeOpts=opts.map(function(o){
      return '<span class="fs12 ftag'+(l.grade===o.g?' sel-'+color:'')+'" onclick="'+setFieldFn+'(\'grade\',\''+(l.grade===o.g?'':o.g)+'\','+i+')">'+o.g+'</span>';
    }).join('');
    var desc=opts.find(o=>o.g===l.grade);
    var descTxt='';
    var niceRow='';
    if(opts===parisOpts){
      var niceBtns=niceOpts.map(function(o){
        return '<span class="fs12 ftag'+(l.nice===o.g?' sel-ok':'')+'" onclick="'+setFieldFn+'(\'nice\',\''+(l.nice===o.g?'':o.g)+'\','+i+')">'+o.g+'</span>';
      }).join('');
      var niceDesc=niceOpts.find(o=>o.g===l.nice);
      var niceDescTxt='';
      niceRow='<div class="chips5 mt5 mb3">'+niceBtns+'</div>'+niceDescTxt;
    }
    var locOpts='<select class="in-sm mx4" oninput="'+setFieldFn+'(\'loc\',this.value,'+i+')"><option value="">Location</option>'+locs.map(function(loc){return '<option value="'+loc+'"'+(l.loc===loc?' selected':'')+'>'+loc+'</option>';}).join('')+'</select>';
    var procOpts=procList.map(function(p){return '<span class="fs12 mb3 ftag'+(l.procs.includes(p.id)?' sel-ok':'')+'" onclick="'+toggleProcFn+'('+i+',\''+p.id+'\')">'+p.label+'</span>';}).join('');
    return '<div class="nodule-panel '+(i===state.activeIdx?'active':'')+'">'
      +'<div class="chips5 mb4">'+gradeOpts+'</div>'
      +descTxt
      +niceRow
      +'<div class="lh2 mt5">Size: <input class="in-sm w44 mx4" type="text" value="'+(l.cm||'')+'" oninput="'+setFieldFn+'(\'cm\',this.value,'+i+')">cm'+locOpts+'</div>'
      +'<div class="mt6 fs12 fw5 c-muted">Procedure:</div>'
      +'<div class="chips mt4">'+procOpts+'</div>'
      +(state.lesions.length>1?'<button class="mini-btn mt6" onclick="'+removeFn+'('+i+')">✕ Remove</button>':'')
      +'</div>';
  }).join('');
}
// ---- end CFS Colon panels ----

// Mutual-exclusive normal: deselects the other normal AND clears all abnormals in grp
function cfTagNormalEx(el,grp,group){
  var isOn=isSel(el);
  // Deselect all in group first
  RD.querySelectorAll('#page-cfs .ftag[data-val]').forEach(function(e){
    if(e===el)return;
    // Only deselect the other member of the same logical group (not intubated / unremarkable)
    var otherVals=['terminal ileum not intubated','terminal ileum unremarkable'];
    if(group==='ti-overall'&&otherVals.includes(e.dataset.val)){
      clrCls(e);
      var i=cfsSel[grp].indexOf(e.dataset.val);if(i>-1)cfsSel[grp].splice(i,1);
    }
  });
  if(isOn){// was on → just deselect, abnormals already cleared on selection so just update
    clrCls(el);
    var idx=cfsSel[grp].indexOf(el.dataset.val);if(idx>-1)cfsSel[grp].splice(idx,1);
  } else {
    // Clear abnormals
    var arr=cfsSel[grp];
    for(var i=arr.length-1;i>=0;i--){
      var v=arr[i];
      if(v!=='terminal ileum not intubated'&&v!=='terminal ileum unremarkable')arr.splice(i,1);
    }
    RD.querySelectorAll('#csec-term .ftag').forEach(function(e){
      var v=e.dataset.val||'';
      if(v!=='terminal ileum not intubated'&&v!=='terminal ileum unremarkable')clrCls(e);
    });
    cfsSel[grp].push(el.dataset.val);
    el.classList.add('sel-ok');
  }
  cfsUpdStatus(grp);cfsAutoPreview();
}
// ---- CFS Incomplete Study ----
var cincompReasons=[];
// ---- Foreign body retrieval (EGD) ----
var efbTool='';
function toggleEfbPanel(){
  var btn=gEl('ftag-efb-btn'),opening=panelFlip('efb-panel');
  if(opening===null)return;
  if(!opening){efbTool='';['efb-alli','efb-snare'].forEach(function(id){clrCls(gEl(id));});removeEothFill('The target was grasped');clrCls(btn);egdUpdStatus('eoth');egdAutoPreview();}
  else{setCls(btn,'warn');}
}
function selectEfbTool(el){
  ['efb-alli','efb-snare'].forEach(function(id){clrCls(gEl(id));});
  efbTool=el.dataset.tool;setCls(el,'ok');
  removeEothFill('The target was grasped');
  var val='The target was grasped by ('+efbTool+') following overtube insertion. It was retrieved successfully with the over tube method. The patient tolerated procedure well without immediate complication.';
  egdSel.eoth.push(val);egdSelText.eoth[val]='Foreign body retrieval';
  setCls(gEl('ftag-efb-btn'),'ok');egdUpdStatus('eoth');egdAutoPreview();
}

// ---- Endoscopic hemostasis (EGD) ----
var ehemoOpts={epi:false,clip:false,heat:false,apc:false};
function toggleEhemoPanel(){
  var btn=gEl('ftag-ehemo-btn'),opening=panelFlip('ehemo-panel');
  if(opening===null)return;
  if(!opening){
    ehemoOpts={epi:false,clip:false,heat:false,apc:false};
    ['ehemo-epi-btn','ehemo-clip','ehemo-heat','ehemo-apc'].forEach(function(id){clrCls(gEl(id));});
    ['ehemo-epi-sub','ehemo-clip-sub','ehemo-heat-sub','ehemo-apc-sub'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
    removeEothFill('__EHEMO__');clrCls(btn);egdUpdStatus('eoth');egdAutoPreview();
  } else {setCls(btn,'danger');updateEhemo();}
}
function toggleEhemoOpt(opt,el){
  ehemoOpts[opt]=!ehemoOpts[opt];
  if(ehemoOpts[opt])setCls(el,'ok');else clrCls(el);
  var sub=gEl('ehemo-'+opt+'-sub');if(sub)sub.style.display=ehemoOpts[opt]?'block':'none';
  updateEhemo();
}
function updateEhemo(){
  removeEothFill('__EHEMO__');
  var parts=[];
  if(ehemoOpts.epi){var epi=(gEl('ehemo-epi')||{value:'6'}).value||'6';parts.push('Epinephrine (1:10000, total '+epi+'mL) was locally injected into the submucosa layer closing upon the bleeder.');}
  if(ehemoOpts.clip){var n=parseInt((gEl('ehemo-clipN')||{value:'1'}).value)||1;parts.push(n===1?'Hemoclip was applied for the lesion.':n+' hemoclips were applied for the lesion.');}
  if(ehemoOpts.heat){var j=(gEl('ehemo-heatJ')||{value:'30'}).value||'30';parts.push('Heater probe '+j+'J was used for thermocoagulation at oozing area.');}
  if(ehemoOpts.apc){var w=(gEl('ehemo-apcW')||{value:'60'}).value||'60';var l=(gEl('ehemo-apcL')||{value:'1.5'}).value||'1.5';parts.push('Argon-Plasma Coagulation(APC) probe at '+w+'W power and '+l+'L/min gas flow to the bleeder. Probe held close to the mucosal surface without direct contact.');}
  var hasAny=ehemoOpts.epi||ehemoOpts.clip||ehemoOpts.heat||ehemoOpts.apc;
  if(!hasAny){clrCls(gEl('ftag-ehemo-btn'));egdUpdStatus('eoth');egdAutoPreview();return;}
  parts.push('The patient tolerated procedure well without immediate complication.');
  var val='__EHEMO__'+parts.join(' ');
  egdSel.eoth.push(val);
  var impOpts=[];
  if(ehemoOpts.epi)impOpts.push('epinephrine injection');
  if(ehemoOpts.clip){var nc=parseInt((gEl('ehemo-clipN')||{value:'1'}).value)||1;impOpts.push(nc===1?'hemoclip':'hemoclips');}
  if(ehemoOpts.heat)impOpts.push('heater probe');
  if(ehemoOpts.apc)impOpts.push('APC');
  egdSelText.eoth[val]='Endoscopic hemostasis'+(impOpts.length?' with '+impOpts.join(' + '):'');
  setCls(gEl('ftag-ehemo-btn'),'danger');egdUpdStatus('eoth');egdAutoPreview();
}

// ---- Band ligation (EGD) ----
function toggleEbandPanel(){
  var btn=gEl('ftag-eband-btn'),opening=panelFlip('eband-panel');
  if(opening===null)return;
  if(!opening){removeEothFill('I applied');clrCls(btn);egdUpdStatus('eoth');egdAutoPreview();}
  else{setCls(btn,'danger');updateEband();}
}
function updateEband(){
  removeEothFill('I applied');
  var n=Number((gEl('eband-n')||{value:''}).value)||3;
  var val='I applied '+n+(n===1?' rubber band':' rubber bands')+' to the target lesion by Speedband Superview Super 7 multiple-band ligator device. The patient tolerated procedure well without immediate complication.';
  egdSel.eoth.push(val);egdSelText.eoth[val]='Band ligation therapy';
  setCls(gEl('ftag-eband-btn'),'danger');egdUpdStatus('eoth');egdAutoPreview();
}

// ---- Foreign body retrieval (CFS) ----
var cfbTool='';
function toggleCfbPanel(){
  var btn=gEl('ftag-cfb-btn'),opening=panelFlip('cfb-panel');
  if(opening===null)return;
  if(!opening){cfbTool='';['cfb-alli','cfb-snare'].forEach(function(id){clrCls(gEl(id));});
    Object.keys(cfsPolypLabels).forEach(function(k){if(/^The target was grasped/.test(k))delete cfsPolypLabels[k];});
    removeCfsPolyp('The target was grasped');clrCls(btn);cfsUpdStatus('polyp');cfsAutoPreview();}
  else{setCls(btn,'warn');}
}
function selectCfbTool(el){
  ['cfb-alli','cfb-snare'].forEach(function(id){clrCls(gEl(id));});
  cfbTool=el.dataset.tool;setCls(el,'ok');
  removeCfsPolyp('The target was grasped');
  var val='The target was grasped by ('+cfbTool+') following overtube insertion. It was retrieved successfully with the over tube method. The patient tolerated procedure well without immediate complication.';
  cfsSel.polyp.push(val);
  cfsPolypLabels[val]='Foreign body retrieval';
  setCfsSel(gEl('ftag-cfb-btn'),'ok');cfsUpdStatus('polyp');cfsAutoPreview();
}

var cfsPolypLabels={}; // val -> short label for impression

var chemoOpts={epi:false,clip:false,heat:false,apc:false};
function toggleChemoPanel(){
  var btn=gEl('ftag-chemo-btn'),opening=panelFlip('chemo-panel');
  if(opening===null)return;
  if(!opening){
    chemoOpts={epi:false,clip:false,heat:false,apc:false};
    ['chemo-epi-btn','chemo-clip','chemo-heat','chemo-apc'].forEach(function(id){clrCls(gEl(id));});
    ['chemo-epi-sub','chemo-clip-sub','chemo-heat-sub','chemo-apc-sub'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
    Object.keys(cfsPolypLabels).forEach(function(k){if(/^__CHEMO__/.test(k))delete cfsPolypLabels[k];});
    removeCfsPolyp('__CHEMO__');clrCls(btn);cfsUpdStatus('polyp');cfsAutoPreview();
  } else {setCls(btn,'danger');updateChemo();}
}
function toggleChemoOpt(opt,el){
  chemoOpts[opt]=!chemoOpts[opt];
  if(chemoOpts[opt])setCls(el,'ok');else clrCls(el);
  var sub=gEl('chemo-'+opt+'-sub');if(sub)sub.style.display=chemoOpts[opt]?'block':'none';
  updateChemo();
}
function updateChemo(){
  removeCfsPolyp('__CHEMO__');
  var parts=[];
  if(chemoOpts.epi){var epi=(gEl('chemo-epi')||{value:'6'}).value||'6';parts.push('Epinephrine (1:10000, total '+epi+'mL) was locally injected into the submucosa layer closing upon the bleeder.');}
  if(chemoOpts.clip){var n=parseInt((gEl('chemo-clipN')||{value:'1'}).value)||1;parts.push(n===1?'Hemoclip was applied for the lesion.':n+' hemoclips were applied for the lesion.');}
  if(chemoOpts.heat){var j=(gEl('chemo-heatJ')||{value:'30'}).value||'30';parts.push('Heater probe '+j+'J was used for thermocoagulation at oozing area.');}
  if(chemoOpts.apc){var w=(gEl('chemo-apcW')||{value:'60'}).value||'60';var l=(gEl('chemo-apcL')||{value:'1.5'}).value||'1.5';parts.push('Argon-Plasma Coagulation(APC) probe at '+w+'W power and '+l+'L/min gas flow to the bleeder. Probe held close to the mucosal surface without direct contact.');}
  var hasAny=chemoOpts.epi||chemoOpts.clip||chemoOpts.heat||chemoOpts.apc;
  if(!hasAny){clrCls(gEl('ftag-chemo-btn'));cfsUpdStatus('polyp');cfsAutoPreview();return;}
  parts.push('The patient tolerated procedure well without immediate complication.');
  var val='__CHEMO__'+parts.join(' ');
  cfsSel.polyp.push(val);
  // Build impression label
  var impOpts=[];
  if(chemoOpts.epi)impOpts.push('epinephrine injection');
  if(chemoOpts.clip){var nc=parseInt((gEl('chemo-clipN')||{value:'1'}).value)||1;impOpts.push(nc===1?'hemoclip':'hemoclips');}
  if(chemoOpts.heat)impOpts.push('heater probe');
  if(chemoOpts.apc)impOpts.push('APC');
  cfsPolypLabels[val]='Endoscopic hemostasis'+(impOpts.length?' with '+impOpts.join(' + '):'');
  setCfsSel(gEl('ftag-chemo-btn'),'danger');cfsUpdStatus('polyp');cfsAutoPreview();
}
// ---- end new others panels ----

function toggleCincompPanel(){
  var btn=gEl('ftag-cincomp-btn'),opening=panelFlip('cincomp-panel');
  if(opening===null)return;
  if(!opening){
    removeCfsPolyp('Incomplete colonoscopy due to');
    cincompReasons=[];clrCfsSel(btn);
    ['cincomp-food','cincomp-prep','cincomp-blood','cincomp-intol'].forEach(function(id){clrCfsSel(gEl(id));});
    cfsUpdStatus('polyp');cfsAutoPreview();
  }
}
function toggleCincompReason(reason,el){
  var idx=cincompReasons.indexOf(reason);
  if(idx>-1){cincompReasons.splice(idx,1);clrCls(el);}
  else{cincompReasons.push(reason);el.classList.add('sel-warn');}
  updateCincompVal();
}
function updateCincompVal(){
  removeCfsPolyp('Incomplete colonoscopy due to');
  if(!cincompReasons.length){clrCfsSel(gEl('ftag-cincomp-btn'));cfsUpdStatus('polyp');cfsAutoPreview();return;}
  var val='Incomplete colonoscopy due to '+cincompReasons.join(', ')+'.';
  cfsSel.polyp.push(val);
  setCfsSel(gEl('ftag-cincomp-btn'),'warn');cfsUpdStatus('polyp');cfsAutoPreview();
}
function removeCfsPolyp(key){
  var arr=cfsSel.polyp;
  for(var i=arr.length-1;i>=0;i--){if(arr[i].indexOf(key)===0)arr.splice(i,1);}
}
// ---- end CFS Incomplete Study ----

// 依瘜肉數量與大小預選追蹤間隔（國健署《大腸癌篩檢指引》2021）。
// 病理還沒出來，只能用數量與大小判斷；醫師手動點過間隔之後就不再自動改。
var cfsRepeatManual=false,cfsRepeatAuto=false,cfsPendManual=false;
function cfsRepeatTier(){
  var ls=cpolypState.lesions.concat(rpolypState.lesions).filter(function(l){return l.grade||l.nice;});
  if(!ls.length)return '';
  if(ls.length>=10)return 'p10';
  var big=ls.some(function(l){var c=parseFloat(l.cm);return c>=1;});
  return (ls.length>=3||big)?'high':'low';
}
function cfsAutoRepeat(){
  if(cfsRepeatManual)return;
  var tier=cfsRepeatTier(),hint=gEl('cfs-repeat-hint');
  var cur=RD.querySelector('#page-cfs .ftag[data-group="cfs-repeat"].sel-ok, #page-cfs .ftag[data-group="cfs-repeat"].sel-warn, #page-cfs .ftag[data-group="cfs-repeat"].sel-danger');
  var want=tier?RD.querySelector('#page-cfs .ftag[data-tier="'+tier+'"]'):null;
  var pend=gEl('cfs-pend-tag');
  if(tier&&!cfsPendManual&&pend&&cfsSel.creco.indexOf(pend.dataset.val)<0)tag(pend,'creco');
  if(cur!==want){
    cfsRepeatAuto=true;
    if(want)tagEx(want,'creco','cfs-repeat');else if(cur)tagEx(cur,'creco','cfs-repeat');
    cfsRepeatAuto=false;
  }
  if(hint)hint.hidden=!tier;
}
var cfsRepeatBusy=false;
function cfsAutoPreview(){
  if(!cfsRepeatBusy){cfsRepeatBusy=true;try{cfsAutoRepeat();}finally{cfsRepeatBusy=false;}}
  var out=RD.getElementById('cfs-rtxt'); if(!out)return;
  // reuse cfsGenerate logic without scroll/button animation
  var chk=(RD.getElementById('cfs-ptchk')||{}).checked;
  var n=chk?((RD.getElementById('cfs-n')||{value:''}).value.trim()||'—'):'';
  var id=chk?((RD.getElementById('cfs-id')||{value:''}).value.trim()||'—'):'';
  var d=chk?((RD.getElementById('cfs-d')||{value:''}).value||'—'):'';
  var doc=chk?((RD.getElementById('cfs-doc')||{value:''}).value.trim()||'—'):'';
  function getOt(k){return oneLine((RD.getElementById('cot-'+k)||{value:''}).value);}
  var indication=getIndication('cfs');
  var preMedVals=['Split dose prep (Bowklean)','Split dose prep (PEG)',
                  '2% Lidocaine gel for lubricant','Hyoscine (Scopolamine) 20mg IV slowly'];
  var sedVals=['performed without sedation','performed under conscious sedation'];
  var preArr=cfsSel.cprep.filter(function(v){return preMedVals.indexOf(v)>-1;});
  var sedArr=cfsSel.cprep.filter(function(v){return sedVals.indexOf(v)>-1;});
  var qualArr=cfsSel.cprep.filter(function(v){return preMedVals.indexOf(v)===-1&&sedVals.indexOf(v)===-1;});
  var preLine=preArr.length?'* Pre-medication: '+preArr.join('; '):'';
  var sedLine=sedArr.length?'* Sedation: '+sedArr.join('; '):'* Sedation: performed without sedation';
  var qualLine=qualArr.length?'* Bowel preparation: '+qualArr.join('; '):'* Bowel preparation: adequate preparation';
  var prepExtra=getOt('cprep'); if(prepExtra)qualLine+='; '+prepExtra;
  var procLines=[preLine,sedLine,qualLine].filter(Boolean);
  var insLine=cfsGetInsLine();
  var timeLine=cfsGetTimingLine();
  var procInfoLines=[insLine,timeLine].filter(Boolean);
  function sec(arr,ot,normal){var parts=arr.map(function(v){return v.replace(/^__[A-Z0-9_]+__(\d+__)?/,'');}).filter(function(v){return v&&v!=='IMP__';});if(ot)parts.push(ot);return parts.length?joinSemi(parts):normal;}
  var colon=sec(cfsSel.colon,getOt('colon'),'Colonic mucosa normal throughout.');
  var rectum=sec(cfsSel.rectum,getOt('rectum'),'Rectum unremarkable.');
  var termArr=cfsSel.term.slice();var termOt=getOt('term');if(termOt)termArr.push(termOt);
  var hasTerm=termArr.length>0; var term=joinSemi(termArr);
  var polypArr=cfsSel.polyp.slice().map(function(v){return v.replace(/^__CHEMO__/,'');});var polypOt=getOt('polyp');if(polypOt)polypArr.push(polypOt);
  var hasPolyp=polypArr.length>0; var polyp=joinSemi(polypArr);
  // Build impression-ready polyp string (short labels for procedural entries)
  var polypImpParts=polypArr.map(function(v){
    var rawKey='__CHEMO__'+v; // check if stripped val maps to a chemo label
    if(cfsPolypLabels[rawKey])return cfsPolypLabels[rawKey];
    if(cfsPolypLabels[v])return cfsPolypLabels[v];
    if(/^Endoscopic mucosal resection\(EMR\)/.test(v)) return 'EMR';
    return v;
  });
  var impItems=[];
  function hasAbnl(s){return /polyp|adenoma|malign|colitis|divert|ulcer|ileitis|hemorrhoid|serrated|lesion|stricture|bleed/i.test(s);}
  var termImp=joinSemi(cfsSel.term.filter(function(v){return !/^terminal ileum (not intubated|unremarkable)$/.test(v);}).concat(termOt&&!isNormalText(termOt)?[termOt]:[]));
  if(termImp)impItems.push(termImp.replace(/[.!?]+$/,''));
  var colonImpParts=cfsSel.colon.map(function(v){
    if(cfsPolypLabels[v])return cfsPolypLabels[v];
    if(/^__(CSML|CMAL|RSML|RMAL|CPOLYP|CULCER)__\d+__/.test(v))return '';
    if(/melanosis coli/i.test(v))return 'Melanosis coli';
    return v.replace(/^__[A-Z0-9]+__\d+__/,'').replace(/^__[A-Z0-9]+__/,'');
  }).filter(Boolean);
  var colonOt=getOt('colon');if(colonOt)colonImpParts.push(colonOt);
  colonImpParts.forEach(function(p){if(p.trim())impItems.push(p.trim().replace(/[.!?]+$/,''));});
  var rectumImpParts=cfsSel.rectum.map(function(v){
    if(cfsPolypLabels[v])return cfsPolypLabels[v];
    if(/^__(RSML|RMAL|RULCER|RPOLYP)__\d+__/.test(v))return '';
    return v.replace(/^__[A-Z0-9_]+__\d+__/,'');
  }).filter(Boolean);var rectumOt=getOt('rectum');if(rectumOt)rectumImpParts.push(rectumOt);
  rectumImpParts.forEach(function(p){if(p.trim())impItems.push(p.trim().replace(/[.!?]+$/,''));});
  if(hasPolyp){
    var polypImpStr=polypImpParts.filter(Boolean).join('; ');
    if(hasAbnl(polyp)||polypImpStr)impItems.push(polypImpStr.trim().replace(/[.!?]+$/,''));
  }
  var impression=impItems.length?impItems.map(function(s){var t=s.trim().replace(/[.!?]+$/,'');return t.charAt(0).toUpperCase()+t.slice(1);}).join('. ')+'.':'No significant abnormality detected on colonoscopy.';
  var recoArr=cfsSel.creco.slice();var recoOt=recoText((gEl('cot-creco')||{value:''}).value);if(recoOt)recoArr.push(recoOt);
  // 建議段只在有勾選或自由輸入時才出現；追蹤間隔由 cfsAutoRepeat() 預選
  var reco=recoArr.join(' ');
  var lines=['COLONOSCOPY (CFS) REPORT'];
  if(chk&&(n!=='—'||d!=='—'||doc!=='—'))lines.push(['Patient: '+n,'Date: '+d,'Physician: '+doc].join('  '));
  if(indication)lines.push('Indication: '+indication);
  lines.push('','PREPARATION & PROCEDURE INFORMATION:');
  lines.push(procLines.join('\n'));
  if(procInfoLines.length){lines.push(procInfoLines.join('\n'));}
  lines.push('','FINDINGS:');
  var findNum=1;
  if(hasTerm)lines.push(findNum+++'. Terminal ileum: '+ensureDot(term));
  lines.push(findNum+++'. Colon: '+ensureDot(colon));
  lines.push(findNum+++'. Rectum and Anus: '+ensureDot(rectum));
  if(hasPolyp)lines.push(findNum+++'. Others: '+ensureDot(polyp));
  lines.push('','IMPRESSION:',impression);
  if(recoArr.length){lines.push('','RECOMMENDATION:',reco);}
  out.value=lines.join('\n');
  RD.getElementById('cfs-rpt').classList.add('vis');
}
function cfsUpdStatus(grp) {
  var st = RD.getElementById('cst-'+grp);
  if(!st) return;
  var arr = cfsSel[grp];
  var hasDanger = arr.some(function(v){ return v.match(/malign|danger|severe|inadequate|high-grade|HGD|tubulovillous/i); });
  var hasWarn = arr.some(function(v){ return v.match(/warn|polyp|adenoma|ulcer|colitis|divert|hemorrhoid|bleed|ileitis|stricture/i); });
  if(!arr.length){ st.textContent='—'; st.className=grp==='creco'?'sec-status':'sec-status normal'; }
  else if(hasDanger){ st.textContent='ABNORMAL'; st.className='sec-status abnormal'; }
  else if(hasWarn){ st.textContent='NOTABLE'; st.className='sec-status partial'; }
  else { st.textContent='FILLED'; st.className='sec-status normal'; }
}
function cfsScroll(id){
  var el = RD.getElementById('csec-'+id) || RD.getElementById(id);
  if(el) el.scrollIntoView({behavior:'smooth',block:'start'});
}
function cfsClear() {
  cfsSel = {cprep:[],term:[],colon:[],rectum:[],polyp:[],creco:[]};
  cfsRepeatManual=false;cfsPendManual=false;
  var rh=gEl('cfs-repeat-hint');if(rh)rh.hidden=true;
  RD.querySelectorAll('#page-cfs .ftag').forEach(function(t){ t.className='ftag'; });
  clearHemoState();
  var hp=gEl('hemo-panel');if(hp)hp.style.display='none';
  clrCfsSel(gEl('ftag-hemo-btn'));
  cfbTool='';chemoOpts={epi:false,clip:false,heat:false,apc:false};cfsPolypLabels={};
  ['cfb-panel','chemo-panel'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  ['ftag-cfb-btn','ftag-chemo-btn','cfb-alli','cfb-snare','chemo-epi-btn','chemo-clip','chemo-heat','chemo-apc'].forEach(function(id){clrCls(gEl(id));});
  ['chemo-epi-sub','chemo-clip-sub','chemo-heat-sub','chemo-apc-sub'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  clrCfsSel(gEl('ftag-cincomp-btn'));
  ['cincomp-food','cincomp-prep','cincomp-blood','cincomp-intol'].forEach(function(id){clrCfsSel(gEl(id));});
  // Reset colon panels
  clearCcolitisState();
  rpolypState={lesions:[],activeIdx:0};rulcerState={lesions:[],activeIdx:0};
  ['rpolyp-panel','rulcer-panel'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  ['ftag-rpolyp-btn','ftag-rulcer-btn'].forEach(function(id){clrCfsSel(gEl(id));});
  cpolypState={lesions:[],activeIdx:0};culcerState={lesions:[],activeIdx:0};
  Object.keys(cMlState).forEach(function(id){
    cMlState[id]={lesions:[],activeIdx:0};
    var p=gEl(id+'-panel');if(p)p.style.display='none';
    clrCfsSel(gEl('ftag-'+id+'-btn'));
    ['tabs','panels'].forEach(function(s){var e=gEl(id+'-'+s);if(e)e.innerHTML='';});
  });
  ['ccolitis-panel','cpolyp-panel','culcer-panel'].forEach(function(id){var p=gEl(id);if(p)p.style.display='none';});
  ['ftag-ccolitis-btn','ftag-cpolyp-btn','ftag-culcer-btn'].forEach(function(id){clrCfsSel(gEl(id));});
  ['cpolyp-tabs','cpolyp-panels','culcer-tabs','culcer-panels'].forEach(function(id){var e=gEl(id);if(e)e.innerHTML='';});
  ['cprep','term','colon','rectum','polyp','creco'].forEach(function(g){
    var ot = RD.getElementById('cot-'+g); if(ot) ot.value='';
    cfsUpdStatus(g);
  });
  RD.querySelectorAll('#ind-bar-cfs .ind-tag').forEach(function(t){ t.classList.remove('sel'); });
  var f=RD.getElementById('ind-free-cfs'); if(f) f.value='';
  var out = RD.getElementById('cfs-rtxt'); if(out) out.value='';
  // Reset insertion level & timing
  cfsInsLevel = '';
  ['cfs-ins-ti','cfs-ins-cec','cfs-ins-asc','cfs-ins-tc','cfs-ins-des','cfs-ins-sig'].forEach(function(id){
    var el=RD.getElementById(id); if(el)el.classList.remove('sel-ok','sel-warn','sel-danger');
  });
  var cm=RD.getElementById('cfs-ins-cm'); if(cm)cm.value='';
  var disp=RD.getElementById('cfs-ins-display'); if(disp)disp.textContent='';
  var it=RD.getElementById('cfs-ins-time'); if(it)it.value='';
  var wt=RD.getElementById('cfs-wd-time'); if(wt)wt.value='';
  cfsInit();  // re-applies defaults including cecum + times
  clearPatientBar('cfs');
  draftClear();
}
function cfsGenerate() {
  cfsAutoPreview();
  var out=RD.getElementById('cfs-rtxt');
  repReveal(out);
  var bi=RD.getElementById('cfs-bi'), bt=RD.getElementById('cfs-bt');
  if(bi) bi.textContent='✓'; if(bt) bt.textContent='已更新';
  setTimeout(function(){ if(bi)bi.textContent='↻'; if(bt)bt.textContent='重新產生報告'; },1200);
}

/* ════════════════════════════════════════════════════════════════
   改版日期 · 草稿自動存檔 · 鍵盤操作 · 離線快取
   ════════════════════════════════════════════════════════════════ */

/* ── 草稿的版本戳記 ────────────────────────────────────────────
   改了工具頁的元素或狀態變數就換成當天日期：版本一變，舊草稿一律不還原。
   改版日期與說明由工作台左下角負責（tools/revision.js）。 */
var RD_DRAFT_REV='2026-12-30';

/* ── 草稿自動存檔 ──────────────────────────────────────────────
   只寫進這台電腦的 localStorage，不會上傳。
   重新整理或分頁被關掉後，開啟時「詢問」是否還原，絕不自動帶入，
   避免把上一位病人的內容接到下一位身上。 */
var RD_DRAFT_KEY='ytlin-clinical-draft-v1';
var DRAFT_TTL=12*60*60*1000;   // 超過 12 小時的草稿直接捨棄

var TOOL_NAMES={abd:'腹部超音波',thy:'甲狀腺超音波',car:'頸動脈超音波',
  egd:'上消化道內視鏡',cfs:'大腸鏡',opd:'門診病歷',cert:'診斷書',cover:'首頁'};

/* 會變動的狀態變數。設定表（aDef、tiF、egdMlCfg…）不需要存，
   它們含有函式，也無法 JSON 序列化。 */
var DRAFT_OBJ=['abdRecoSel','thyRecoSel','carRecoSel','aS','abdPlusItems',
  'gbStoneItems','gbPolyItems','tS','tNods','thyCystItems','cS','cPlaques',
  'certDxSel','certOrderSel','opdSel','egdSel','egdSelText','papilItems',
  'egdMlState','vascSel','incompReasons','ehemoOpts','cfsSel','hemoSel',
  'cMlState','cpolypState','culcerState','rulcerState','rpolypState',
  'cincompReasons','chemoOpts','cfsPolypLabels','outText'];
var DRAFT_PRIM=['gbCholType','panitisType','fattyGrade','tActiveN','cHasPlaq',
  'kodsiGrade','laGrade','varicesForm','causticGrade','ecaType','eatypType',
  'candLoc','hcmvLoc','kodsiGradeC','spopType','egdSpopActive','oGastType',
  'gcaType','gvarType','rutResult','cfsInsLevel','ccolitisGrade',
  'ccolitisIschemic','ccolitisDiverti','efbTool','cfbTool','imtAuto','cfsRepeatManual','cfsPendManual','currentTool'];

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
    comboButtons();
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
  abd:['abdRecoSel','aS','abdPlusItems','gbStoneItems','gbPolyItems','gbCholType','panitisType','fattyGrade'],
  thy:['thyRecoSel','tS','tNods','thyCystItems','tActiveN'],
  car:['carRecoSel','cS','cPlaques','cHasPlaq','imtAuto'],
  egd:['egdSel','egdSelText','papilItems','egdMlState','vascSel','incompReasons','ehemoOpts','kodsiGrade',
    'laGrade','varicesForm','causticGrade','ecaType','eatypType','candLoc','hcmvLoc','kodsiGradeC','spopType',
    'egdSpopActive','oGastType','gcaType','gvarType','rutResult','efbTool'],
  cfs:['cfsSel','hemoSel','cMlState','cpolypState','culcerState','rulcerState','rpolypState','cincompReasons',
    'chemoOpts','cfsPolypLabels','cfsInsLevel','ccolitisGrade','ccolitisIschemic','ccolitisDiverti','cfbTool','cfsRepeatManual','cfsPendManual'],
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
  return el.matches('.pt-bar, .report-out, .pop-done, input[type="date"], .btn-combo');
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
    c.d.forEach(function(d){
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
    if(t==='thy'&&tNods.length){ tRenderTabs(); tRenderPanels(); tNodStatus(); }   // 組合存的是當時的面板，依狀態重畫成目前版本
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
var KB_SEL='.ftag,.ind-tag,.tc,.nav-item,.sec-head,.cert-phrase,.nodule-tab';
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
function outForget(t){ OUT_IDS[t].forEach(function(id){ delete outText[id]; }); }
function repIssues(t){
  var out=[], id=OUT_IDS[t][0], txt=outVal(id);
  function add(msg,find,box){ out.push({msg:msg,find:find||'',id:box||id}); }
  if(t==='cert'){
    if(/__/.test(outVal('cert-order-text'))) add('就醫日期沒填','_{2,}','cert-order-text');
  }else{
    var n=(txt.match(/_{2,}/g)||[]).length;
    if(n) add(n+' 處沒填','_{2,}');
  }
  if(t==='thy') txt.split('\n').forEach(function(l){
    var m=l.match(/(?:^|: )(Nodule \d+): .*?, size /); if(!m) return;
    var miss=[], size=(l.match(/, size ([^;]*)/)||[])[1]||'';
    if(l.indexOf('location unspecified')>-1) miss.push('位置');
    if(size==='not measured') miss.push('尺寸');
    if(l.indexOf('TI-RADS score')<0) Object.keys(tiF).forEach(function(k){ if(l.indexOf(tiF[k].label+': ')<0) miss.push(tiF[k].label); });
    if(miss.length) add(m[1]+' 還沒選：'+miss.join('、'),m[1]+':');
    var cm=tiMaxCm(size);
    if(size && size!=='not measured' && !(cm<10)) add(m[1]+' 尺寸 '+size+'，請確認單位',m[1]+':');
  });
  if(t==='car' && txt.indexOf('stenosis not estimated')>-1) add('斑塊狹窄程度還沒選','stenosis not estimated');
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
  OUT_IDS[t].forEach(function(id){
    var ta=RD.getElementById(id), box=ta&&ta.closest('.report-out'); if(!box) return;
    var list=all.filter(function(x){ return x.id===id; }), el=box.querySelector('.rep-warn');
    if(!list.length){ if(el) el.remove(); return; }
    if(!el){
      el=document.createElement('div'); el.className='rep-warn'; el.setAttribute('role','status');
      repFoot(box).appendChild(el);
    }
    var html=list.map(function(x){
      return x.find?'<button type="button" data-find="'+escHtml(x.find)+'">'+escHtml(x.msg)+'</button>':'<span>'+escHtml(x.msg)+'</span>';
    }).join('');
    if(el.dataset.now!==html){ el.dataset.now=html; el.innerHTML=html; }
  });
}
// 點提醒：在報告裡選到那個位置
RD.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('.rep-warn button'); if(!b) return;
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
   Alt＋1～7：切換七個報告（用 e.code，Mac 的 Option 鍵會改變 e.key）
   Ctrl／⌘＋Enter：複製目前工具的報告；診斷書是複製診斷，加按 Shift 複製醫囑 */
var TOOL_ORDER=['abd','thy','car','egd','cfs','opd','cert'];
function DRLIN_KEY(e){
  if(e.altKey && !e.ctrlKey && !e.metaKey && /^Digit[1-7]$/.test(e.code)){
    e.preventDefault();
    showTool(TOOL_ORDER[+e.code.slice(5)-1]);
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
   第二層：在工具頁，Esc 回首頁。
   已在首頁就回傳 false，由工作台叫出封面。
   換頁也記進瀏覽器歷史，滑鼠側鍵、瀏覽器「上一頁」一樣能返回。 */
function DRLIN_BACK(){
  var a=RD.activeElement;
  if(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)){ a.blur(); RB.focus({preventScroll:true}); return true; }
  if(currentTool!=='cover'){ showCover(); return true; }
  return false;
}
window.addEventListener('popstate',function(e){
  if(!rdActive()) return;
  var id=e.state && e.state.tool;
  if(!id || !RD.getElementById('page-'+id)) id='cover';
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
