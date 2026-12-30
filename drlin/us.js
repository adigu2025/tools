/* 甲狀腺、頸動脈共用的一頁式畫面：點選、圖上標位置、即時報告、未填提醒。
   行為照腹部超音波（abd.js）。各工具的選項、圖與報告文字在 thy.js、car.js。
   狀態物件（thyS、carS）是全域變數，草稿與常用組合直接存取它，只能原地換內容，不可重新指定。 */
/* T 的欄位：
   p 工具代號；S 狀態物件；sec 段落 id 開頭；title 報告標題；mapName 圖的名稱；add 點圖要做的事
   g 組 → {值:[按鈕字, 發現, 印象]}，ok 是正常句；印象省略＝同發現，false＝不進印象
   blankHide 預設不印正常句的組；one 互斥的值；keep 選了不取消正常句的值；no(g) 正常句現在不成立
   opt 其他選項 組 → [[按鈕字, 值]]；reco 值 → [按鈕字, 句子]；recoOne 互斥的建議
   notes 清空時要清的文字欄；fields 輸入框 id → {get, set, off, note}；extra 其他狀態
   seg [[圖上文字, 部位, 中文, 輪廓, 標籤 x, y, 編號起點 x, y, 方向, 可用長度]]
   item(部位) 新的一顆；num(第幾顆) 圖上編號；name(顆) 清單文字；head(顆, 第幾顆) 編輯區標題
   off(k,v,顆)、pick(k,v,顆) 回傳 true＝已處理；secs() 報告各段；imps() 印象；recos() 自動產生的建議；missing(add) 未填 */
function usTool(T){
  var U={gen:null,blocked:false}, S=T.S, p=T.p, force=false, last='';
  function el(k){ return gEl(p+'-'+k); }
  function page(){ return gEl('page-'+p); }
  function cur(){ return S.les[S.cur]; }
  function note(id){ return oneLine((gEl(id)||{value:''}).value); }

  /* ── 狀態 ── */
  U.blank=function(){
    var o={ind:[],hide:{},les:[],cur:-1,reco:{}};
    Object.keys(T.g).forEach(function(g){ o[g]=[]; });
    T.blankHide.forEach(function(g){ o.hide[g]=true; });
    return Object.assign(o,T.extra?T.extra():{});
  };
  U.put=function(o){ Object.keys(S).forEach(function(k){ delete S[k]; }); Object.assign(S,o); };
  U.fresh=function(){
    return !U.blocked && JSON.stringify(S)===JSON.stringify(U.blank()) && T.notes.every(function(id){ var e=gEl(id); return !e||!e.value.trim(); });
  };
  U.bad=function(g){ return S[g].filter(function(v){ return (T.keep[g]||[]).indexOf(v)<0; }); };
  U.normal=function(g){ return !!T.g[g].ok&&!S.hide[g]&&!U.bad(g).length&&!T.no(g); };
  U.finds=function(g){ return Object.keys(T.g[g]).filter(function(v){return v==='ok'?U.normal(g):S[g].indexOf(v)>-1;}).map(function(v){return T.g[g][v][1];}); };
  U.imps=function(g,only){
    return Object.keys(T.g[g]).filter(function(v){ return v!=='ok'&&S[g].indexOf(v)>-1&&T.g[g][v][2]!==false&&(!only||only.indexOf(v)>-1); })
      .map(function(v){ return T.g[g][v][2]||T.g[g][v][1]; });
  };
  U.note=note;
  // 自由文字裡的異常才進印象；正常描述與純量測值留在發現
  U.noteImps=function(id){
    return note(id).split(';').filter(function(s){
      return s.trim()&&!isNormalText(s)&&(!(/\d/.test(s)&&/\b(PSV|EDV|RI|PI)\b|cm\/s/i.test(s))||/steno|occlu|elevat|increas|revers|abnormal|dampen|turbul/i.test(s));
    });
  };
  U.zh=function(loc){ var s=T.seg.filter(function(x){return x[1]===loc;})[0]; return s?s[2]:'部位未填'; };
  U.optZh=function(k,v){ var o=options(k).filter(function(x){return x[1]===v;})[0]; return o?o[0]:''; };

  /* ── 選項 ── */
  function options(k){
    if(k==='reco') return Object.keys(T.reco).map(function(v){return [T.reco[v][0],v];});
    if(T.g[k]) return Object.keys(T.g[k]).map(function(v){return [T.g[k][v][0],v];});
    return T.opt[k];
  }
  function picked(k){
    var L=cur()||{}, own=T.picked&&T.picked(k,L);
    if(own) return own;
    if(k==='reco') return Object.keys(S.reco).filter(function(x){return S.reco[x];});
    if(k.indexOf('l-')===0) return [].concat(L[k.slice(2)]);
    return S[k].concat(T.g[k]&&U.normal(k)?['ok']:[]);
  }
  /* 現在不適用的選項：停用，不隱藏，版面才不會跳 */
  function off(k,v){
    if(k.indexOf('l-')===0&&!cur()) return true;
    if(v==='ok'&&T.g[k]&&T.no(k)) return true;
    return !!T.off(k,v,cur());
  }
  U.pick=function(k,v){
    var L=cur(), i;
    if(off(k,v)) return;
    if(T.pick(k,v,L)) return;
    if(k==='ind') cfsFlip(S.ind,v);
    else if(k==='reco'){
      if(S.reco[v]) delete S.reco[v];
      else {
        T.recoOne.forEach(function(o){ if(o.indexOf(v)>-1) o.forEach(function(x){ delete S.reco[x]; }); });
        S.reco[v]=true;
      }
    }
    else if(k.indexOf('l-')===0){ i=k.slice(2); L[i]=L[i]===v?'':v; }
    else if(v==='ok'){
      if(U.bad(k).length){ S[k]=S[k].filter(function(x){return (T.keep[k]||[]).indexOf(x)>-1;}); delete S.hide[k]; }
      else if(S.hide[k]) delete S.hide[k];
      else S.hide[k]=true;
    }
    else if(cfsFlip(S[k],v)){
      T.one.forEach(function(o){ if(o[0]===k&&o[1].indexOf(v)>-1) cfsKeepOnly(S[k],v,o[1]); });
      if(T.blankHide.indexOf(k)<0&&(T.keep[k]||[]).indexOf(v)<0) delete S.hide[k];
    }
  };
  U.addAt=function(loc){
    var L=cur(), i;
    if(L&&!L.loc){ L.loc=loc; return; }   // 舊組合沒記部位的，點圖補上
    for(i=0;i<S.les.length;i++) if(S.les[i].loc===loc&&JSON.stringify(S.les[i])===JSON.stringify(T.item(loc))){ S.cur=i; return; }
    S.les.push(T.item(loc)); S.cur=S.les.length-1;
  };

  /* ── 畫面 ── */
  function map(){
    var segs='', names='';
    T.seg.forEach(function(s){
      segs+='<g class="cfs-seg egd-seg" data-aseg="'+s[1]+'" role="button" tabindex="0" aria-label="'+s[2]+'：'+T.add+'"><path d="'+s[3]+'"/></g>';
      names+='<text x="'+s[4]+'" y="'+s[5]+'">'+s[0]+'</text>';
    });
    return '<svg viewBox="0 2 350 240" role="group" aria-label="'+T.mapName+'">'+segs+'<g class="cfs-names">'+names+'</g><g id="'+p+'-pts"></g></svg>';
  }
  function points(){
    return T.seg.map(function(s){
      var here=[]; S.les.forEach(function(l,i){ if(l.loc===s[1]) here.push(i); });
      var gap=here.length>1?Math.min(24,s[9]/(here.length-1)):0;
      return here.map(function(i,n){
        var x=(s[6]+s[8]*gap*n).toFixed(1);
        return '<g class="cfs-pt'+(i===S.cur?' on':'')+'" data-apt="'+i+'"><circle cx="'+x+'" cy="'+s[7]+'" r="11"/><text x="'+x+'" y="'+(s[7]+6)+'">'+T.num(i)+'</text></g>';
      }).join('');
    }).join('');
  }
  U.build=function(){
    var pg=page(); if(!pg) return;
    pg.querySelectorAll('[data-ag]').forEach(function(box){
      var k=box.dataset.ag, only=box.dataset.only, skip=box.dataset.skip;   // only、skip：同一組分兩處放
      function inList(s,v){ return s.split(' ').indexOf(v)>-1; }
      box.innerHTML=options(k).filter(function(o){return (!only||inList(only,o[1]))&&(!skip||!inList(skip,o[1]));}).map(function(o){
        return '<button type="button" class="ftag" data-ak="'+k+'" data-av="'+escHtml(o[1])+'" aria-pressed="false">'+o[0]+'</button>';
      }).join('');
    });
    el('map').innerHTML=map();
  };
  U.draw=function(){
    var pg=page(), L=cur(), got={}; if(!pg) return;
    pg.querySelectorAll('[data-ak]').forEach(function(b){
      var k=b.dataset.ak, v=b.dataset.av, on=(got[k]||(got[k]=picked(k))).indexOf(v)>-1;
      b.classList.toggle('sel-ok',on); b.setAttribute('aria-pressed',on?'true':'false'); b.disabled=off(k,v);
    });
    el('pts').innerHTML=points();
    var box=el('list');
    box.innerHTML=S.les.map(function(l,i){
      return '<div class="cfs-li'+(i===S.cur?' on':'')+'"><button type="button" data-ali="'+i+'" aria-pressed="'+(i===S.cur)+'"><b>'+T.num(i)+'</b><span>'+T.name(l).split('・').map(function(x,n,a){return '<i class="us-nb">'+escHtml(x)+(n<a.length-1?'・':'')+'</i>';}).join('')+'</span></button>'+
        '<button type="button" class="cfs-del" data-adel="'+i+'" aria-label="刪除 '+T.num(i)+' '+U.zh(l.loc)+'">✕</button></div>';
    }).join('');
    var on=box.querySelector('.on');
    if(on){ var t=on.offsetTop-box.offsetTop; if(t<box.scrollTop) box.scrollTop=t; else if(t+on.offsetHeight>box.scrollTop+box.clientHeight) box.scrollTop=t+on.offsetHeight-box.clientHeight; }
    el('ed').classList.toggle('off',!L);
    el('ed-t').textContent=L?T.head(L,S.cur):'點圖'+T.add;
    Object.keys(T.fields).forEach(function(id){
      var f=T.fields[id]; gEl(id).disabled=!!f.off(L);
      cfsSync(id,f.get(L)||'');
    });
    U.mark();
  };
  U.change=function(){ U.draw(); window[p+'AutoPreview'](); };   // 走外層包裝：手改過的報告不覆蓋，提醒列一起更新

  /* ── 報告文字 ── */
  U.text=function(){
    function val(id){ return (gEl(id)||{value:''}).value.trim(); }
    var i=1, n=val(p+'-n')||'—', d=val(p+'-d')||'—', doc=val(p+'-doc')||'—', lines=[T.title];
    var ind=S.ind.concat(val('ind-free-'+p)||[]).join('; ');
    var imp=T.imps().map(function(s){ var t=s.trim().replace(/[.!?]+$/,''); return t.charAt(0).toUpperCase()+t.slice(1); });
    var rec=T.recos().concat(Object.keys(T.reco).filter(function(k){return S.reco[k]&&T.reco[k][1];}).map(function(k){return T.reco[k][1];}),recoText(val(T.recoNote))||[]);
    if((el('ptchk')||{}).checked&&(n!=='—'||d!=='—'||doc!=='—')) lines.push(['Patient: '+n,'Date: '+d,'Physician: '+doc].join('  '));
    if(ind) lines.push('Indication: '+ind);
    lines.push('','FINDINGS:');
    T.secs().forEach(function(x){ if(x[1].length) lines.push(i+++'. '+x[0]+': '+x[1].map(ensureDot).join('\n')); });
    lines.push('','IMPRESSION:',imp.length?imp.join('. ')+'.':'No significant abnormality detected on this examination.');
    if(rec.length) lines.push('','RECOMMENDATION:',rec.join(' '));
    return lines.join('\n');
  };
  U.preview=function(){
    var out=el('rtxt'); if(!out||!el('pts')) return;
    U.blocked=false;
    out.value=U.gen=U.text(); delete S.stale;
    el('rpt').classList.add('vis');
  };
  // 手動改過報告之後又選了別的
  U.stale=function(){
    var now=U.text();
    if(U.gen==null){ if(S.stale) return true; U.gen=now; }
    if(now!==U.gen) S.stale=true; else delete S.stale;
    return !!S.stale;
  };

  /* ── 沒填的項目：req 會先擋複製，其他只提醒 ── */
  U.missing=function(){
    var req=[], tip=[];
    T.missing(function(msg,go){ req.push({msg:msg,go:go,req:true}); },function(msg,go){ tip.push({msg:msg,go:go,req:false}); });
    if(!S.ind.length&&!gEl('ind-free-'+p).value.trim()) tip.push({msg:'適應症',go:'ind',req:false});
    return req.concat(tip);
  };
  U.noReco=function(){ return !Object.keys(S.reco).length&&!gEl(T.recoNote).value.trim(); };
  U.edited=function(){ var r=el('rpt'); return !!r&&r.classList.contains('edited'); };
  function spot(k){
    if(k.charAt(0)==='#'){ var e=gEl(k.slice(1)); return el('ed').contains(e)?e.closest('.cfs-row'):e.closest('.cfs-num')||e.closest('.cfs-note'); }
    var g=page().querySelector('[data-ag="'+k+'"]');
    return g&&(g.closest('.cfs-row')||g);
  }
  /* 沒填的欄位加底色：只改底色，不動版面。其他顆的欄位不在畫面上，改標在清單那一列 */
  U.mark=function(){
    var pg=page(), want=[]; if(!pg) return;
    if(!U.fresh()&&!U.edited()) U.missing().forEach(function(x){
      var m=x.go.match(/^(\d+):(.+)$/), k=m?m[2]:x.go;
      if(m){
        var li=pg.querySelector('[data-ali="'+m[1]+'"]'); if(li) want.push(li.parentNode);
        if(+m[1]!==S.cur||k==='loc') return;
      }
      want.push(spot(k));
    });
    pg.querySelectorAll('.cfs-need').forEach(function(e){ if(want.indexOf(e)<0) e.classList.remove('cfs-need'); });
    want.forEach(function(e){ if(e) e.classList.add('cfs-need'); });
  };
  // 複製前：還有必填沒填就先不複製，列出「仍要複製」。手改過的報告不擋
  U.hold=function(){
    if(U.edited()||force) return false;
    var n=U.missing().filter(function(x){return x.req;}).length; if(!n) return false;
    U.blocked=true; repWarn(p);
    rdToast('還有 '+n+' 項沒填，沒有複製','warn');
    return true;
  };
  U.go=function(go){
    if(go==='force'){ force=true; try{ copyRpt(p+'-rtxt'); }finally{ force=false; } U.blocked=false; repWarn(p); return; }
    var m=go.match(/^(\d+):(.+)$/), e;
    if(m){ S.cur=+m[1]; U.draw(); go=m[2]; }
    if(go==='loc') e=el('map').querySelector('.egd-seg');
    else e=go.charAt(0)==='#'?gEl(go.slice(1)):page().querySelector('[data-ak="'+go+'"]:not(:disabled)');
    if(!e) return;
    e.scrollIntoView({block:'nearest'}); e.focus({preventScroll:true});
    var row=e.closest('.cfs-row')||e.closest('.cfs-chips')||e;
    row.classList.add('cfs-ask'); setTimeout(function(){ row.classList.remove('cfs-ask'); },1600);
  };

  /* ── 操作 ── */
  function live(e,sel){ var t=e.target.closest&&e.target.closest(sel); return t&&t.closest('#page-'+p)?t:null; }
  function act(e){
    var t, look=false;
    if((t=live(e,'[data-ak]'))) U.pick(t.dataset.ak,t.dataset.av);
    else if((t=live(e,'[data-adel]'))){
      var i=+t.dataset.adel; S.les.splice(i,1);
      if(S.cur>i||S.cur>=S.les.length) S.cur--;
    }
    else if((t=live(e,'[data-ali],[data-apt]'))){ S.cur=+(t.dataset.ali||t.dataset.apt); look=true; }
    else if((t=live(e,'[data-aseg]'))) U.addAt(t.dataset.aseg);
    else return;
    if(look) U.draw(); else U.change();
  }
  // 同一個選項或同一段連點兩下，第二下不算
  RD.addEventListener('click',function(e){
    var t=live(e,'[data-ak],[data-aseg]'), k=t?(t.dataset.aseg||t.dataset.ak+'|'+t.dataset.av):'';
    if(k&&e.detail>1&&k===last) return;
    last=k; act(e);
  });
  RD.addEventListener('keydown',function(e){
    if((e.key!=='Enter'&&e.key!==' ')||e.isComposing||e.ctrlKey||!live(e,'[data-aseg]')) return;
    e.preventDefault(); e.stopPropagation(); act(e);
  });
  RD.addEventListener('input',function(e){
    var t=live(e,'input,textarea'); if(!t) return;
    var f=T.fields[t.id];
    if(f){ if(!f.off(cur())) f.set(t.value,cur()); }
    else if(T.notes.indexOf(t.id)<0) return;
    U.change();
  });

  /* ── 初始、清空、側欄 ── */
  U.init=function(){ U.put(U.blank()); U.build(); U.draw(); U.preview(); };
  U.clear=function(){
    T.notes.concat(p+'-rtxt').forEach(function(id){ var e=gEl(id); if(e) e.value=''; });
    U.init();
    clearPatientBar(p);
    draftClear();
  };
  U.scroll=function(id){ var e=gEl(T.sec+id); if(e) e.scrollIntoView({behavior:'smooth',block:'nearest'}); };
  U.generate=function(){
    U.preview();
    repReveal(el('rtxt'));
    var bi=el('bi'), bt=el('bt');
    if(bi) bi.textContent='✓'; if(bt) bt.textContent='已更新';
    setTimeout(function(){ if(bi)bi.textContent='↻'; if(bt)bt.textContent='重新產生報告'; },1200);
  };
  // 舊的常用組合：適應症標籤與文字欄。回傳 欄位 id → 內容
  U.oldFields=function(c,s){
    var txt={};
    (c.d||[]).forEach(function(x){
      var id=(x.s||'').split('|')[1]||'', a=x.a||{}, val=x.t!=null?x.t:a.value;
      if(/^SPAN\|/.test(x.s)&&T.opt.ind.some(function(o){return o[1]===id;})&&/(^| )sel( |$)/.test(a['class']||'')) s.ind.push(id);
      if(val!=null) txt[id]=val;
    });
    return txt;
  };
  U.oldNotes=function(txt){ T.notes.forEach(function(id){ var e=gEl(id); if(e&&txt[id]!=null) e.value=txt[id]; }); };
  U.oldPick=function(s,g,old){ Object.keys(T.g[g]).forEach(function(v){ if((old||{})[T.g[g][v][1]]){ if(v==='ok') delete s.hide[g]; else s[g].push(v); } }); };
  U.oldReco=function(s,list){ (list||[]).forEach(function(x){ Object.keys(T.reco).forEach(function(k){ if(T.reco[k][1]===x) s.reco[k]=true; }); }); };
  U.put(U.blank());
  return U;
}
