/* 頸動脈超音波：整份報告一個畫面（畫面與操作在 us.js） */
var carS={};

/* ── 斑塊 ── */
var CAR_GRADE={'<50%':1,'50-69%':2,'≥70%':3,'Near-occlusion':4};
function carGrade(l){ return CAR_GRADE[l.sten]||0; }
// 部位分成側別與血管：right proximal ICA → right、ICA
function carSide(l){ return l.loc.split(' ')[0]; }
function carVessel(l){ var m=l.loc.match(/ICA|ECA|CCA|bifurcation/); return m?m[0]:''; }
function carStenText(l){ return l.sten==='Near-occlusion'?'near-occlusion':'stenosis '+l.sten.replace('-','\u2013'); }
function carPlaqText(l,i){
  var memo=oneLine(l.note), cap=l.loc?l.loc.charAt(0).toUpperCase()+l.loc.slice(1):'location unspecified';
  return ['Plaque '+(i+1)+': '+cap,'size '+(l.a?l.a+' mm':l.raw||'not measured'),l.echo&&l.echo+' echogenicity',l.surface&&l.surface+' surface',l.sten?carStenText(l):'stenosis not estimated'].filter(Boolean).join(', ')+(memo?'; '+memo:'');
}
function carPlaqImps(){
  var major=carS.les.filter(function(l){return carGrade(l)>1;}).sort(function(a,b){return carGrade(b)-carGrade(a);});
  var rest=carS.les.filter(function(l){return carGrade(l)<2;});
  function mm(l){ return l.a?l.a+' mm':l.raw||''; }
  var out=major.map(function(l){
    var w={2:'Moderate stenosis (50–69%)',3:'Severe stenosis (≥70%)',4:'Near-occlusion'}[carGrade(l)];
    return w+(l.loc?' at '+l.loc:'')+' with plaque'+(mm(l)?', '+mm(l):'');
  });
  if(rest.length===1) out.push([(rest[0].loc?rest[0].loc+' plaque':'Carotid plaque'),mm(rest[0]),rest[0].sten&&carStenText(rest[0])].filter(Boolean).join(', '));
  if(rest.length>1){
    var top=rest.slice().sort(function(a,b){return (+b.a||0)-(+a.a||0);})[0];
    var at=rest.map(function(l){return l.loc;}).filter(function(x,i,a){return x&&a.indexOf(x)===i;}).join(', ');
    out.push(['Carotid plaques'+(at?' ('+at+')':''),top.a&&'largest '+top.a+' mm'+(top.loc?' at '+top.loc:''),rest.every(function(l){return l.sten;})&&'all with stenosis <50%'].filter(Boolean).join(', '));
  }
  return out;
}

/* ── 內膜中層厚度（IMT）：依最厚的一處自動帶判讀，之後仍可手動改 ── */
var CAR_IMT={'imt-rcca':['rcca','R-CCA'],'imt-lcca':['lcca','L-CCA'],'imt-rica':['rica','R-ICA'],'imt-lica':['lica','L-ICA']};
function carMm(v){
  var m=v.normalize('NFKC').trim().match(/^(\d*\.\d+|\d+)\s*(cm|公分|mm|毫米)?$/i); if(!m) return '';
  var n=m[1].charAt(0)==='.'?'0'+m[1]:m[1];
  return /^(cm|公分)$/i.test(m[2]||'')?String(+(n*10).toFixed(2)):n;
}
function carImtLevel(){
  var v=Object.keys(carS.imtv).map(function(k){return +carS.imtv[k];}), m=v.length?Math.max.apply(null,v):0;
  return !v.length?'':m>1?'high':m>=0.8?'mild':'ok';
}
function carImtNow(){ return carS.imt[0]||(carUS.normal('imt')?'ok':''); }
function carImtSet(k,v){
  v=carMm(v); if(v) carS.imtv[k]=v; else delete carS.imtv[k];
  var lv=carImtLevel(); if(lv===carS.imta) return;
  carS.imta=lv; carS.imt=lv&&lv!=='ok'?[lv]:[];
  if(lv==='ok') delete carS.hide.imt; else carS.hide.imt=true;
}

/* ── 流速 ── */
var CAR_VEL={'car-rpsv':'rpsv','car-redv':'redv','car-rcca':'rcca','car-lpsv':'lpsv','car-ledv':'ledv','car-lcca':'lcca'};
function carVel(s){
  var v=carS.vel, p=v[s+'psv'], c=v[s+'cca'], side=s==='r'?'right':'left';
  var ica=[p&&'PSV '+p+' cm/s',v[s+'edv']&&'EDV '+v[s+'edv']+' cm/s'].filter(Boolean).join(', ');
  return [ica&&side+' ICA '+ica,c&&side+' CCA PSV '+c+' cm/s',p&&+c&&side+' ICA/CCA PSV ratio '+(p/c).toFixed(1)].filter(Boolean);
}

function carFlowG(s){
  return {ok:['正常',s+' carotid flow normal, no significant stenosis'],cca:['CCA <50%',s+' CCA mild stenosis (<50%)'],i1:['<50%',s+' ICA mild stenosis (<50%)'],
    i2:['50 至 69%',s+' ICA moderate stenosis (50–69%)'],i3:['≥70%',s+' ICA severe stenosis (≥70%)'],i4:['近乎阻塞',s+' ICA near-occlusion']};
}
var CAR_G={
  imt:{ok:['正常','IMT within normal limits bilaterally','Carotid IMT within normal limits bilaterally'],
    mild:['0.8 至 1.0 mm','mildly increased IMT (0.8–1.0mm)','Borderline carotid IMT (0.8–1.0 mm). Intermediate cardiovascular risk'],
    high:['>1.0 mm','increased IMT (>1.0mm)','Increased carotid IMT indicating significant subclinical atherosclerosis and elevated cardiovascular risk']},
  asym:{r:['右側較厚','asymmetric IMT (right > left)'],l:['左側較厚','asymmetric IMT (left > right)']},
  flowR:carFlowG('right'), flowL:carFlowG('left'),
  flow:{turb:['分叉處亂流','turbulent flow at carotid bifurcation'],psv:['PSV 升高','elevated PSV (peak systolic velocity)'],damp:['波形低平','dampened waveform'],rev:['逆流','reversed flow']},
  vert:{ok:['兩側正常','bilateral vertebral arteries normal flow']}
};
[['r','right','右'],['l','left','左']].forEach(function(s){
  var a=s[1]+' vertebral artery ', g=CAR_G.vert;
  g[s[0]+'dom']=[s[2]+'優勢',a+'dominant',false]; g[s[0]+'hypo']=[s[2]+'發育不全',a+'hypoplastic'];
  g[s[0]+'rev']=[s[2]+'逆流',a+'reversed flow (subclavian steal)']; g[s[0]+'no']=[s[2]+'看不到',a+'not visualized'];
});
var CAR_OPT={
  ind:[['健檢','health examination'],['心血管風險評估','cardiovascular risk assessment'],['高血壓','hypertension follow-up'],['糖尿病','diabetes mellitus follow-up'],['高血脂','hyperlipidemia follow-up'],
    ['TIA／中風','TIA/stroke workup'],['頭暈','dizziness evaluation'],['頸動脈雜音','carotid bruit'],['支架術後','post-stenting follow-up']],
  both:[['兩側正常','ok']],
  'l-echo':[['低回音','Soft/hypoechoic'],['混合','Mixed'],['纖維性','Fibrous/echogenic'],['鈣化','Calcified']],
  'l-surface':[['平滑','Smooth'],['不規則','Irregular'],['潰瘍','Ulcerated']],
  'l-sten':[['<50%','<50%'],['50 至 69%','50-69%'],['≥70%','≥70%'],['近乎阻塞','Near-occlusion']]
};
var CAR_RECO={
  y13:['1 至 3 年','Continue cardiovascular risk factor management. Repeat carotid ultrasound in 1–3 years as clinically indicated.'],
  m6:['6 個月','Repeat carotid ultrasound in 6 months for plaque surveillance.'],
  m12:['12 個月','Repeat carotid ultrasound in 12 months for surveillance.'],
  risk:['控制危險因子','Cardiovascular risk factor modification recommended (lipid management, blood pressure control, lifestyle modification).'],
  vas:['照會血管科','Vascular consultation recommended.'],
  urg:['緊急照會血管外科','Urgent vascular surgery consultation recommended.'],
  ref:['轉診','Transfer to hospital for further evaluation and management.']
};
/* 分叉形，病人右側在左邊；左側由右側左右翻轉 */
var CAR_SEG=[];
[['ICA','right ICA','ICA','M14 10H76V58H14Z',45,26,33,44,1,24],
 ['近端','right proximal ICA','ICA 近端','M14 60H76V112H14Z',45,78,33,98,1,24],
 ['ECA','right ECA','ECA','M92 6H156V112H92Z',124,34,112,64,1,24],
 ['分叉','right carotid bifurcation','分叉','M16 114H154Q150 150 118 160H52Q20 150 16 114Z',56,142,88,137,1,36],
 ['CCA','right CCA','CCA','M52 162H118V236H52Z',85,184,73,210,1,24]].forEach(function(s){
  CAR_SEG.push(['右'+s[0],s[1],'右側 '+s[2]].concat(s.slice(3)));
  var d=s[3].replace(/([MLQ])|([HV])([\d.]+)|([\d.]+) ([\d.]+)/g,function(m,c,hv,n,x,y){
    return c?c:hv?(hv==='H'?'H'+(350-n):m):(350-x)+' '+y;
  });
  CAR_SEG.push(['左'+s[0],s[1].replace('right','left'),'左側 '+s[2],d,350-s[4],s[5],350-s[6],s[7],-1,s[9]]);
});
function CAR_ITEM(loc){ return {loc:loc,a:'',echo:'',surface:'',sten:'',note:''}; }
function carField(set,get){ return {set:set,get:get,off:function(){return false;}}; }
var carFields={
  'car-la':{get:function(L){return L&&L.a;},set:function(v,L){ L.a=carMm(v); delete L.raw; },off:function(L){return !L;}},
  'car-lnote':{get:function(L){return L&&L.note;},set:function(v,L){ L.note=v; },off:function(L){return !L;}}
};
Object.keys(CAR_IMT).forEach(function(id){ var k=CAR_IMT[id][0]; carFields[id]=carField(function(v){ carImtSet(k,v); },function(){ return carS.imtv[k]; }); });
Object.keys(CAR_VEL).forEach(function(id){ var k=CAR_VEL[id]; carFields[id]=carField(function(v){
  var m=v.normalize('NFKC').trim().match(/^\d+(\.\d+)?/); if(m) carS.vel[k]=m[0]; else delete carS.vel[k];
},function(){ return carS.vel[k]; }); });

var carUS=usTool({
  p:'car', S:carS, sec:'csec-', title:'CAROTID ULTRASOUND REPORT', mapName:'頸動脈圖', add:'新增斑塊',
  g:CAR_G, opt:CAR_OPT, reco:CAR_RECO, recoOne:[['y13','m6','m12'],['vas','urg']], recoNote:'cot-creco2', seg:CAR_SEG,
  blankHide:['imt','flowR','flowL','vert'], keep:{vert:['rdom','ldom']},
  one:[['imt',['mild','high']],['asym',['r','l']],['flowR',['i1','i2','i3','i4']],['flowL',['i1','i2','i3','i4']],['vert',['rdom','ldom']],
    ['vert',['rhypo','rdom','rno']],['vert',['lhypo','ldom','lno']],['vert',['rno','rrev']],['vert',['lno','lrev']]],
  notes:['ind-free-car','cot-imt','cot-plaque','cot-flow','cot-vert','cot-creco2'],
  extra:function(){ return {imtv:{},imta:'',vel:{}}; },
  // 同側有 50% 以上狹窄的斑塊，就不能寫血流正常、無明顯狹窄
  no:function(g){ var s={flowR:'right',flowL:'left'}[g]; return !!s&&carS.les.some(function(l){return carSide(l)===s&&carGrade(l)>1;}); },
  fields:carFields, item:CAR_ITEM, num:function(i){ return i+1; },
  name:function(l){
    var z=[l.a?l.a+' mm':l.raw,carUS.optZh('l-echo',l.echo),carUS.optZh('l-surface',l.surface),l.sten&&'狹窄 '+carUS.optZh('l-sten',l.sten),l.note].filter(Boolean).join('・');
    return carUS.zh(l.loc)+(z?'・'+z:'');
  },
  head:function(l,i){ return '斑塊 '+(i+1)+' '+carUS.zh(l.loc); },
  picked:function(k){ if(k==='both') return carUS.normal('flowR')&&carUS.normal('flowL')?['ok']:[]; },
  off:function(k){ return k==='both'&&carS.les.some(function(l){return l.loc&&carGrade(l)>1;}); },
  pick:function(k){
    if(k!=='both') return false;
    var on=carUS.normal('flowR')&&carUS.normal('flowL');
    ['flowR','flowL'].forEach(function(g){ carS[g]=[]; if(on) carS.hide[g]=true; else delete carS.hide[g]; });
    return true;
  },
  secs:function(){
    var U=carUS, vals=Object.keys(CAR_IMT).filter(function(id){return carS.imtv[CAR_IMT[id][0]];}).map(function(id){return CAR_IMT[id][1]+': '+carS.imtv[CAR_IMT[id][0]]+' mm';});
    var imt=vals.concat(U.finds('imt'),U.finds('asym'),U.note('cot-imt')||[]);
    var flow=U.finds('flowR').concat(U.finds('flowL'),U.finds('flow'),carVel('r'),carVel('l'),U.note('cot-flow')||[]);
    var vert=U.finds('vert').concat(U.note('cot-vert')||[]), pn=U.note('cot-plaque');
    var plaq=carS.les.map(carPlaqText); if(pn) plaq.push(pn); if(!plaq.length) plaq.push('No plaque identified');
    return [['INTIMA-MEDIA THICKNESS (IMT)',imt.length?[joinSemi(imt)]:[]],['PLAQUE',plaq],
      ['FLOW AND STENOSIS',flow.length?[joinSemi(flow)]:[]],['VERTEBRAL ARTERIES',vert.length?[joinSemi(vert)]:[]]];
  },
  imps:function(){
    var U=carUS, major=[], minor=[];
    // 斑塊那邊已經寫了同一條血管、同等級的狹窄，血流就不重複寫
    [['flowR','right'],['flowL','left']].forEach(function(s){
      Object.keys(CAR_G[s[0]]).reverse().forEach(function(v){
        if(v==='ok'||carS[s[0]].indexOf(v)<0) return;
        var g=v==='cca'?1:+v.charAt(1), vs=v==='cca'?'CCA':'ICA';
        if(carS.les.some(function(l){return carSide(l)===s[1]&&carVessel(l)===vs&&carGrade(l)===g;})) return;
        (g>1?major:minor).push(CAR_G[s[0]][v][1]);
      });
    });
    var out=major.concat(carPlaqImps(),minor,U.noteImps('cot-plaque'),U.imps('flow'),U.noteImps('cot-flow'));
    if(!carS.les.length&&!U.note('cot-plaque')) out.push('No significant carotid plaque identified');
    var lv=carImtNow(); if(lv) out.push(CAR_G.imt[lv][2]);
    return out.concat(U.imps('asym'),U.noteImps('cot-imt'),U.imps('vert'),U.noteImps('cot-vert'));
  },
  recos:function(){ return []; },
  missing:function(req,tip){
    var U=carUS, lv=carImtNow(), auto=carImtLevel(), big=false;
    if(!lv&&!U.note('cot-imt')) req('IMT','#imt-rcca');
    else if(lv&&auto&&lv!==auto) tip('IMT 數值與選的判讀不同','imt');
    Object.keys(CAR_IMT).forEach(function(id){ if(+carS.imtv[CAR_IMT[id][0]]>=5) tip('IMT '+carS.imtv[CAR_IMT[id][0]]+' mm，請確認單位','#'+id); });
    carS.les.forEach(function(l,i){
      var g=i+':', n='斑塊 '+(i+1)+(l.loc?' '+U.zh(l.loc):'');
      if(!l.loc) req(n+'：部位',g+'loc');
      if(!l.a&&!l.raw) req(n+'：大小',g+'#car-la');
      else if(+l.a>=10||l.raw) tip(n+'：大小 '+(l.a?l.a+' mm':l.raw)+'，請確認單位',g+'#car-la');
      if(!l.sten) req(n+'：狹窄程度',g+'l-sten');
      if(!l.echo) tip(n+'：回音',g+'l-echo');
      if(!l.surface) tip(n+'：表面',g+'l-surface');
      if(carGrade(l)>1) big=true;
    });
    [['flowR','right','右側','r'],['flowL','left','左側','l']].forEach(function(s){
      var mine=carS.les.filter(function(l){return carSide(l)===s[1]&&carVessel(l)==='ICA'&&carGrade(l);}), top=Math.max.apply(null,[0].concat(mine.map(carGrade)));
      var own=carS[s[0]].filter(function(v){return v!=='cca';})[0], g=own?+own.charAt(1):0;
      if(g>1) big=true;
      if(!U.finds(s[0]).length&&!U.note('cot-flow')&&!carS.les.some(function(l){return carSide(l)===s[1]&&carGrade(l)>1;})) req(s[2]+'血流',s[0]);
      if(g&&top&&g!==top) tip(s[2]+' ICA 狹窄程度，血流與斑塊選的不同',s[0]);
      if(+carS.vel[s[3]+'psv']>=125&&Math.max(g,top)<2) tip(s[2]+' ICA PSV '+carS.vel[s[3]+'psv']+' cm/s（125 以上），沒選 50% 以上狹窄',s[0]);
    });
    if(carS.flow.length&&U.normal('flowR')&&U.normal('flowL')) tip('兩側血流寫正常，又選了異常','flow');
    if(!U.finds('vert').length&&!U.note('cot-vert')) req('椎動脈','vert');
    var steal=carS.vert.some(function(v){return v==='rrev'||v==='lrev';});
    if((big||steal)&&U.noReco()) tip((big?'狹窄 50% 以上':'鎖骨下動脈竊流')+'，還沒選建議','reco');
  }
});
function carAutoPreview(){ carUS.preview(); }
function carGenerate(){ carUS.generate(); }
function carInit(){ carUS.init(); }
function carClear(){ carUS.clear(); }
function carScroll(id){ carUS.scroll(id); }

/* ── 舊的常用組合（cS、cPlaques）轉成 carS ── */
function carFromOld(c){
  var v=c.v||{}, old=v.cS||{}, s=carUS.blank(), txt=carUS.oldFields(c,s), flow=old.flow||{};
  carUS.oldPick(s,'imt',old.imt); carUS.oldPick(s,'asym',old.imt); carUS.oldPick(s,'vert',old.vert);
  ['flowR','flowL','flow'].forEach(function(g){ carUS.oldPick(s,g,flow); });
  Object.keys(CAR_IMT).forEach(function(id){ var n=carMm(txt[id]||''); if(n) s.imtv[CAR_IMT[id][0]]=n; });
  if(v.cHasPlaq!==false) (v.cPlaques||[]).forEach(function(o){
    (o.side==='Bilateral'?['right','left']:o.side?[o.side.toLowerCase()]:['']).forEach(function(side){
      var at={CCA:'CCA',Bifurcation:'carotid bifurcation','ICA proximal':'proximal ICA',ICA:'ICA',ECA:'ECA'}[o.loc];
      var l=CAR_ITEM(side&&at?side+' '+at:''); l.echo=o.echo||''; l.surface=o.surface||''; l.sten=o.sten||'';
      l.a=carMm(oneLine(o.size)); if(!l.a&&oneLine(o.size)) l.raw=oneLine(o.size);
      if(!l.loc) l.note=[side,at].filter(Boolean).join(' ');
      s.les.push(l);
    });
  });
  s.cur=s.les.length-1;
  // 舊版的整體斑塊片語沒有對應欄位，放進「其他」
  var extra=Object.keys(old.plaque||{}).filter(function(k){return old.plaque[k]&&!/^no\b/i.test(k);});
  if(extra.length) txt['cot-plaque']=extra.concat(oneLine(txt['cot-plaque'])||[]).join('; ');
  carUS.oldReco(s,v.carRecoSel);
  carUS.put(s); carS.imta=carImtLevel(); carUS.oldNotes(txt);
}
