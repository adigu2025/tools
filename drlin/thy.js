/* 甲狀腺超音波：整份報告一個畫面（畫面與操作在 us.js） */
var thyS={};

/* ── ACR TI-RADS 2017 ──
   <https://pubmed.ncbi.nlm.nih.gov/28372962/>。五項特徵都選完、尺寸也填了才下結論 */
var tiF={
  composition:{label:'Composition',zh:'組成',opts:[{v:'cystic or almost completely cystic',p:0,l:'囊性'},{v:'spongiform',p:0,l:'海綿狀'},{v:'mixed cystic and solid',p:1,l:'囊實混合'},{v:'solid or almost completely solid',p:2,l:'實質'}]},
  echogenicity:{label:'Echo',zh:'回音',opts:[{v:'anechoic',p:0,l:'無回音'},{v:'hyperechoic or isoechoic',p:1,l:'高或等'},{v:'hypoechoic',p:2,l:'低'},{v:'very hypoechoic',p:3,l:'極低'}]},
  shape:{label:'Shape',zh:'形狀',opts:[{v:'wider than tall',p:0,l:'寬大於高'},{v:'taller than wide',p:3,l:'高大於寬'}]},
  margin:{label:'Margin',zh:'邊緣',opts:[{v:'smooth',p:0,l:'平滑'},{v:'ill-defined',p:0,l:'不清楚'},{v:'lobulated or irregular',p:2,l:'分葉或不規則'},{v:'extra-thyroidal extension',p:3,l:'甲狀腺外侵犯'}]},
  foci:{label:'Foci',zh:'鈣化',opts:[{v:'none or comet-tail artifacts',p:0,l:'無或彗星尾'},{v:'macrocalcifications',p:1,l:'粗鈣化'},{v:'rim calcifications',p:2,l:'環狀鈣化'},{v:'punctate echogenic foci (microcalcifications)',p:3,l:'點狀微鈣化'}]}
};
var TI_KEYS=Object.keys(tiF), TI_NOFOCI=tiF.foci.opts[0].v;
// FNA 與追蹤門檻，以最大徑判斷，單位 cm
var TI_TH={TR3:{fna:2.5,fu:1.5,sch:'at 1, 3, and 5 years'},TR4:{fna:1.5,fu:1.0,sch:'at 1, 2, 3, and 5 years'},TR5:{fna:1.0,fu:0.5,sch:'annually for up to 5 years'}};
// 鈣化可以複選，存成陣列；其他項目存單一值
function tiVals(l,k){ return [].concat(l[k]||[]); }
// spongiform 依 ACR 直接 0 分，不看其他四項；其餘要五項都選完才算完成
function tiDone(l){ return l.composition==='spongiform'||TI_KEYS.every(function(k){return tiVals(l,k).length;}); }
function tiPts(l,k){ return tiVals(l,k).reduce(function(s,v){ var o=tiF[k].opts.filter(function(x){return x.v===v;})[0]; return s+(o?o.p:0); },0); }
function tiScore(l){ return l.composition==='spongiform'?0:TI_KEYS.reduce(function(s,k){return s+tiPts(l,k);},0); }
// 0 分 TR1、1 至 2 分 TR2（ACR 沒有定義 1 分，照舊版歸 TR2）、3 分 TR3、4 至 6 分 TR4、7 分以上 TR5
function tiCat(pts){
  if(pts===0) return {l:'TR1',d:'Benign — No FNA'};
  if(pts<=2) return {l:'TR2',d:'Not suspicious — No FNA'};
  if(pts<=3) return {l:'TR3',d:'Mildly suspicious — FNA if ≥2.5cm'};
  if(pts<=6) return {l:'TR4',d:'Moderately suspicious — FNA if ≥1.5cm'};
  return {l:'TR5',d:'Highly suspicious — FNA if ≥1.0cm'};
}
// 最大徑（cm）。大於等於 10 的多半是用 mm 打的，不猜，回傳 NaN
function tiMaxCm(l){
  var v=[l.a,l.b,l.c].filter(Boolean).map(Number), m=v.length?Math.max.apply(null,v):NaN;
  return m<10?m:NaN;
}
// 門檻結果：fna、fu、no（未達追蹤門檻）、ben（TR1、TR2），資料不完整是空字串
function tiAct(l){
  if(!tiDone(l)) return '';
  var th=TI_TH[tiCat(tiScore(l)).l], cm=tiMaxCm(l);
  return !th?'ben':isNaN(cm)?'':cm>=th.fna?'fna':cm>=th.fu?'fu':'no';
}
function tiAdvice(l,n){
  var act=tiAct(l), cm=tiMaxCm(l); if(!act||isNaN(cm)) return '';
  var cat=tiCat(tiScore(l)).l, th=TI_TH[cat], tag='Nodule '+n+' ('+cat+', '+cm+' cm): ';
  if(act==='ben') return tag+'benign or not suspicious, no FNA or ultrasound follow-up needed per ACR TI-RADS.';
  if(act==='fna') return tag+'FNA recommended per ACR TI-RADS (FNA if ≥'+th.fna+' cm).';
  if(act==='fu') return tag+'ultrasound follow-up '+th.sch+' recommended per ACR TI-RADS (FNA if ≥'+th.fna+' cm).';
  return tag+'below the ACR TI-RADS follow-up threshold ('+th.fu+' cm), no FNA needed.';
}

/* ── 結節與囊腫 ── */
function thyNods(){ return thyS.les.filter(function(l){return l.kind==='nod';}); }
function thyCysts(){ return thyS.les.filter(function(l){return l.kind==='cyst';}); }
function thyNum(i){ var l=thyS.les[i]; return l.kind==='cyst'?'C':thyNods().indexOf(l)+1; }
function thySize(l){ var v=[l.a,l.b,l.c].filter(Boolean); return v.length?v.join(' x ')+' cm':l.raw||''; }
function thyBig(l){ var v=[l.a,l.b,l.c].filter(Boolean).map(Number); return v.length?Math.max.apply(null,v)+'cm':l.raw||''; }
function thyNodText(l){
  var feats=TI_KEYS.map(function(k){ var v=tiVals(l,k); return v.length?tiF[k].label+': '+v.join(' and '):''; }).filter(Boolean).join(', ');
  var sc=tiScore(l), cat=tiCat(sc), memo=oneLine(l.note);
  return 'Nodule '+(thyNods().indexOf(l)+1)+': '+(l.loc||'location unspecified')+', size '+(thySize(l)||'not measured')+'; '+(feats||'features not fully characterized')+
    (tiDone(l)?'; TI-RADS score '+sc+' ('+cat.l+' — '+cat.d+')':'')+(memo?'; '+memo:'');
}
function thyCystText(l){
  var at=l.loc?'at '+l.loc:'within the thyroid gland', memo=oneLine(l.note), cm=l.a?l.a+'cm':l.raw;
  return (l.multi?'multiple cystic lesions '+at+(cm?', up to '+cm:''):'one '+(cm?cm+' ':'')+'cystic lesion '+at)+(memo?' ('+memo+')':'');
}
function thyNodImp(){
  var ns=thyNods(); if(!ns.length) return [];
  // 最高分類；同分類取最大顆。都沒評完就取最大顆
  function rank(l){ return (tiDone(l)?100*(+tiCat(tiScore(l)).l.slice(2)):0)+(tiMaxCm(l)||0); }
  var top=ns.slice().sort(function(a,b){return rank(b)-rank(a);})[0], cat=tiDone(top)?tiCat(tiScore(top)):null;
  var tr=cat?'ACR TI-RADS '+cat.l+' ('+cat.d.split(' — ')[0].toLowerCase()+')':'', big=thyBig(top);
  var where=[big,top.loc?'at '+top.loc:''].filter(Boolean).join(' ');
  if(ns.length===1) return [['Thyroid nodule',where,tr].filter(Boolean).join(', ')];
  return ['Thyroid nodules'+(tr?', highest '+tr+(where?': '+where:''):where?', largest '+where:'')];
}

var THY_G={
  gland:{ok:['正常','thyroid gland normal in size and shape'],big:['腫大','thyroid gland enlarged (goiter)'],small:['萎縮','thyroid gland small (atrophy)'],
    post:['切除術後','post-thyroidectomy — thyroid bed unremarkable']},
  echo:{ok:['正常','normal echogenicity and homogeneous texture'],low:['瀰漫性偏低','diffusely decreased echogenicity'],het:['不均質','heterogeneous echotexture'],
    hashi:['橋本氏型',"diffuse heterogeneity with increased vascularity (Hashimoto's thyroiditis pattern)"],graves:['葛瑞夫茲氏型',"diffuse increased vascularity (Graves' disease pattern)"]},
  lymph:{ok:['無腫大','no cervical lymphadenopathy'],react:['反應性','reactive cervical lymph nodes'],big:['短軸 >10 mm','enlarged cervical lymph nodes (short axis >10mm)'],
    susp:['可疑','suspicious cervical lymph nodes (loss of fatty hilum, round shape)'],calc:['鈣化','lymph node calcification'],cyst:['囊性變化','cystic changes in cervical lymph node']}
};
var THY_OPT={
  ind:[['健檢','health examination'],['結節追蹤','thyroid nodule follow-up'],['功能異常','thyroid function abnormality'],['頸部腫塊','neck mass evaluation'],
    ['切除術後追蹤','post-thyroidectomy follow-up'],['甲狀腺腫','goiter evaluation'],['疑似甲狀腺炎','suspected thyroiditis']],
  'l-kind':[['結節','nod'],['囊腫','cyst']],
  'l-multi':[['單顆','one'],['多顆','multi']],
  'l-zero':[['其餘 0 分','zero']]
};
TI_KEYS.forEach(function(k){ THY_OPT['l-'+k]=tiF[k].opts.map(function(o){return [o.l+' '+o.p,o.v];}); });
var THY_RECO={
  fu:['常規追蹤','Routine follow-up as clinically indicated.'],
  m6:['6 個月','Repeat thyroid ultrasound in 6 months for nodule surveillance.'],
  m12:['12 個月','Repeat thyroid ultrasound in 12 months for nodule surveillance.'],
  ti:['依 TI-RADS 逐顆建議',''],
  fna:['FNA','FNA biopsy recommended per ACR TI-RADS guideline based on nodule size and category. Clinical correlation advised.'],
  ref:['轉診','Transfer to hospital for further evaluation and management.']
};
/* 蝴蝶形，病人右側在左邊 */
var THY_SEG=[
  ['右上','upper right lobe','右葉上段','M92 14Q118 8 134 40L140 88H66Q64 40 92 14Z',103,46,82,72,1,46],
  ['右中','mid right lobe','右葉中段','M66 90H142L148 150H62Z',105,113,78,136,1,54],
  ['右下','lower right lobe','右葉下段','M62 152H148Q150 200 112 226Q70 214 62 152Z',106,176,82,200,1,48],
  ['左上','upper left lobe','左葉上段','M258 14Q232 8 216 40L210 88H284Q286 40 258 14Z',247,46,226,72,1,46],
  ['左中','mid left lobe','左葉中段','M284 90H208L202 150H288Z',245,113,218,136,1,54],
  ['左下','lower left lobe','左葉下段','M288 152H202Q200 200 238 226Q280 214 288 152Z',244,176,220,200,1,48],
  ['峽部','isthmus','峽部','M150 124Q175 132 200 124V170Q175 178 150 170Z',175,144,164,161,1,22]
];
function thyDim(k){
  return {get:function(L){return L&&L[k];},set:function(v,L){ L[k]=cfsNum(v,true); delete L.raw; },off:function(L){return !L||(k!=='a'&&L.kind==='cyst');}};
}
var thyUS=usTool({
  p:'thy', S:thyS, sec:'tsec-', title:'THYROID ULTRASOUND REPORT', mapName:'甲狀腺圖', add:'新增結節',
  g:THY_G, opt:THY_OPT, reco:THY_RECO, recoOne:[['fu','m6','m12','ti'],['ti','fna']], recoNote:'tot-treco', seg:THY_SEG,
  blankHide:['lymph'], one:[['gland',['big','small','post']],['echo',['hashi','graves']]], keep:{},
  notes:['ind-free-thy','tot-gland','tot-lymph','tot-treco'],
  no:function(g){ return g==='echo'&&thyS.gland.indexOf('post')>-1; },   // 切除術後不寫腺體回音正常
  fields:{'thy-la':thyDim('a'),'thy-lb':thyDim('b'),'thy-lc':thyDim('c'),
    'thy-lnote':{get:function(L){return L&&L.note;},set:function(v,L){L.note=v;},off:function(L){return !L;}}},
  item:THY_ITEM,
  num:thyNum,
  name:function(l){
    var bits=[thySize(l).replace(/ x /g,'×'),l.multi&&'多顆',l.kind==='nod'&&(tiDone(l)?tiScore(l)+' 分 '+tiCat(tiScore(l)).l:'未評完'),l.note].filter(Boolean).join('・');
    return thyUS.zh(l.loc)+(l.kind==='cyst'?' 囊腫':'')+(bits?'・'+bits:'');
  },
  head:function(l,i){
    if(l.kind==='cyst') return '囊腫 '+thyUS.zh(l.loc);
    var s='結節 '+thyNum(i)+' '+thyUS.zh(l.loc); if(!tiDone(l)) return s;
    return s+'・'+tiScore(l)+' 分 '+tiCat(tiScore(l)).l+({fna:'・達 FNA 門檻',fu:'・達追蹤門檻',no:'・未達追蹤門檻'}[tiAct(l)]||'');
  },
  picked:function(k,L){
    if(k==='l-multi') return L.kind==='cyst'?[L.multi?'multi':'one']:[];
    if(k==='l-zero') return [];
  },
  off:function(k,v,L){
    if(k==='l-multi') return L.kind!=='cyst';
    if(k.indexOf('l-')!==0||k==='l-kind') return false;
    return L.kind==='cyst'||(L.composition==='spongiform'&&k!=='l-composition');
  },
  pick:function(k,v,L){
    if(k==='l-kind'){
      if(L.kind===v) return true;
      L.kind=v; L.multi=false;
      if(v==='cyst') Object.assign(L,{b:'',c:'',composition:'',echogenicity:'',shape:'',margin:'',foci:[]});
      return true;
    }
    if(k==='l-multi'){ L.multi=v==='multi'; return true; }
    if(k==='l-foci'){
      if(cfsFlip(L.foci,v)) L.foci=v===TI_NOFOCI?[v]:L.foci.filter(function(x){return x!==TI_NOFOCI;});
      return true;
    }
    if(k==='l-zero'){   // 還沒選的項目補 0 分的選項，已選的不動
      L.shape=L.shape||'wider than tall'; L.margin=L.margin||'smooth'; if(!L.foci.length) L.foci=[TI_NOFOCI];
      return true;
    }
    if(k==='l-composition'&&v==='spongiform'&&L.composition!==v){ Object.assign(L,{composition:v,echogenicity:'',shape:'',margin:'',foci:[]}); return true; }
  },
  secs:function(){
    var U=thyUS, lymph=U.finds('lymph').concat(U.note('tot-lymph')||[]), ns=thyNods();
    var gland=U.finds('gland').concat(U.finds('echo'),thyCysts().map(thyCystText),U.note('tot-gland')||[]);
    return [['THYROID GLAND',gland.length?[joinSemi(gland)]:[]],
      ['THYROID NODULES',ns.length?ns.map(thyNodText):['No thyroid nodule identified.']],
      ['CERVICAL LYMPH NODES',lymph.length?[joinSemi(lymph)]:[]]];
  },
  imps:function(){
    var U=thyUS, cy=thyCysts(), out=thyNodImp();
    out=out.concat(U.imps('lymph',['susp','calc','cyst']),U.imps('gland'),U.imps('echo'),U.noteImps('tot-gland'));
    if(cy.length) out.push(cy.length>1||cy[0].multi?'Thyroid cystic lesions':'Thyroid cystic lesion');
    if(!thyNods().length) out.push('No thyroid nodule identified');
    return out.concat(U.imps('lymph',['react','big']),U.noteImps('tot-lymph'));
  },
  recos:function(){ return thyS.reco.ti?thyNods().map(function(l,i){return tiAdvice(l,i+1);}).filter(Boolean):[]; },
  missing:function(req,tip){
    var U=thyUS, act=false;
    if(!U.finds('gland').concat(U.finds('echo'),thyCysts(),U.note('tot-gland')||[]).length) req('腺體沒有描述','gland');
    thyS.les.forEach(function(l,i){
      var g=i+':', n=(l.kind==='cyst'?'囊腫':'結節 '+thyNum(i))+' '+(l.loc?thyUS.zh(l.loc):'');
      if(!l.loc&&!(l.kind==='cyst'&&l.note)) req(n+'：部位',g+'loc');
      if(!thySize(l)){ if(!/\d\s*(cm|mm|公分)/i.test(l.note)) (l.kind==='cyst'?tip:req)(n+'：大小',g+'#thy-la'); }
      else if(isNaN(tiMaxCm(l))) tip(n+'：大小 '+thySize(l)+'，請確認單位',g+'#thy-la');
      if(l.kind==='nod'&&!tiDone(l)) TI_KEYS.forEach(function(k){ if(!tiVals(l,k).length) req(n+'：'+tiF[k].zh,g+'l-'+k); });
      if(['fna','fu'].indexOf(tiAct(l))>-1) act=true;
    });
    if(U.noReco()&&(act||thyS.lymph.indexOf('susp')>-1)) tip(act?'結節達 TI-RADS 門檻，還沒選建議':'可疑淋巴結還沒選建議','reco');
  }
});
function thyAutoPreview(){ thyUS.preview(); }
function thyGenerate(){ thyUS.generate(); }
function thyInit(){ thyUS.init(); }
function thyClear(){ thyUS.clear(); }
function thyScroll(id){ thyUS.scroll(id); }

/* ── 舊的常用組合（tS、tNods、thyCystItems）轉成 thyS ── */
// 舊尺寸是自由文字：看得懂的拆成三個數字，看不懂的原樣留著
function thyOldSize(l,s){
  s=oneLine(s); if(!s) return;
  var u=(s.match(/mm|cm/gi)||[]).pop()||'', m=s.replace(/mm|cm/gi,' ').trim().split(/\s*[x×*]\s*|\s+/i);
  if(m.length>3||!m.every(function(x){return /^(\d+\.?\d*|\.\d+)$/.test(x);})){ l.raw=s; return; }
  ['a','b','c'].forEach(function(k,i){ if(m[i]) l[k]=cfsNum(m[i]+u,true)||m[i]; });
}
function thyFromOld(c){
  var v=c.v||{}, old=v.tS||{}, s=thyUS.blank(), txt=thyUS.oldFields(c,s);
  var any=Object.keys(old.gland||{}).some(function(k){return k!=='__THYCYST__'&&old.gland[k];});
  thyUS.oldPick(s,'gland',old.gland); thyUS.oldPick(s,'echo',old.gland); thyUS.oldPick(s,'lymph',old.lymph);
  // 舊組合沒選的正常句保持不印；整段空白的除外
  if(any||(txt['tot-gland']||'').trim()) ['gland','echo'].forEach(function(g){ if(!s[g].length&&!(old.gland||{})[THY_G[g].ok[1]]) s.hide[g]=true; });
  (v.tNods||[]).forEach(function(o){
    var l=THY_ITEM(o.loc), sc=o.sc||{};
    TI_KEYS.forEach(function(k){ if(k==='foci') l.foci=tiVals(sc,k).slice(); else l[k]=sc[k]||''; });
    if(l.composition==='spongiform') Object.assign(l,{echogenicity:'',shape:'',margin:'',foci:[]});
    thyOldSize(l,o.size); l.note=oneLine(o.notes); s.les.push(l);
  });
  (v.thyCystItems||[]).forEach(function(o){ var l=THY_ITEM(''); l.kind='cyst'; l.note=oneLine(o.note); s.les.push(l); });
  s.cur=s.les.length-1;
  thyUS.oldReco(s,v.thyRecoSel);
  // 舊版會自動寫 TI-RADS 建議，轉過來也照樣寫；FNA 與固定月數已選的以選的為準
  if(s.les.some(function(l){return tiAct(l);})&&!s.reco.fna&&!s.reco.fu&&!s.reco.m6&&!s.reco.m12) s.reco.ti=true;
  thyUS.put(s); thyUS.oldNotes(txt);
}
// 舊部位「right lobe mid」改成「mid right lobe」
function THY_ITEM(loc){
  var m=/^(right|left) lobe (upper|mid|lower)$/.exec(loc||'');
  return {kind:'nod',loc:m?m[2]+' '+m[1]+' lobe':loc||'',a:'',b:'',c:'',composition:'',echogenicity:'',shape:'',margin:'',foci:[],multi:false,note:''};
}
