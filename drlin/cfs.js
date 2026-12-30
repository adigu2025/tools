/* ════════════════════════════════════════════════════════════════
   大腸鏡（點大腸圖）。在 app.js 之前載入，共用 app.js 的 oneLine、joinSemi、recoText 等函式。
   畫面只有一份狀態 cfsS：點選項 → 改 cfsS → cfsDraw() 重畫 → cfsAutoPreview() 重寫報告。
   選項放在 [data-cg="組名"] 裡，由 cfsBuild() 填入；自由輸入欄與時間不進 cfsS，照一般欄位存。
   ════════════════════════════════════════════════════════════════ */

/* ── 選項：[畫面文字, 寫進報告的文字] ── */
var CFS_PREP=['Split dose prep (Bowklean)','Split dose prep (PEG)'];
var CFS_HYO='Hyoscine (Scopolamine) 20mg IV slowly';
var CFS_OPT={
  ind:[['健檢','health examination'],['大腸癌篩檢','colorectal cancer screening'],['瘜肉追蹤','polyp surveillance'],
    ['下消化道出血','lower GI bleeding workup'],['排便習慣改變','change in bowel habit evaluation'],
    ['FOBT 陽性','positive fecal occult blood test (FOBT)'],['缺鐵性貧血','iron deficiency anemia workup'],
    ['IBD 追蹤','IBD follow-up'],['大腸癌家族史','family history of colorectal cancer']],
  pre:[['Bowklean',CFS_PREP[0]],['PEG',CFS_PREP[1]],['Lidocaine gel','2% Lidocaine gel for lubricant'],['Hyoscine 20mg IV',CFS_HYO]],
  sed:[['無鎮靜','performed without sedation'],['清醒鎮靜','performed under conscious sedation']],
  bb0:[['0','0'],['1','1'],['2','2'],['3','3']],
  bb1:[['0','0'],['1','1'],['2','2'],['3','3']],
  bb2:[['0','0'],['1','1'],['2','2'],['3','3']],
  ins:[['末端迴腸','terminal ileum'],['盲腸','cecum'],['升結腸','ascending colon'],['橫結腸','transverse colon'],['降結腸','descending colon'],['乙狀結腸','sigmoid colon']],
  muc:[['憩室','diverticulosis of colon'],['大腸黑變','melanosis']],
  hemo:[['內痔 1 度','int1'],['2 度','int2'],['3 度','int3'],['4 度','int4'],['外痔','ext'],['混合痔','mixed']],
  term:[['未進入','terminal ileum not intubated'],['正常','terminal ileum unremarkable'],['輕微水腫','terminal ileum with mild mucosal edema'],
    ['阿弗他潰瘍','terminal ileum with aphthous ulcers'],['迴腸炎','ileitis with mucosal friability'],['狹窄','stricture of terminal ileum'],['逆流性迴腸炎','backwash ileitis']],
  colitis:[['輕度','mild'],['中度','moderate'],['重度','severe'],['缺血性','ischemic'],['憩室炎','diverti']],
  col:[['吻合口正常','anastomosis site unremarkable (post-op)'],['外部壓迫','external compression of colon']],
  rx:[['直腸炎','rectal proctitis']],
  fb:[['Snare','snare'],['Alligator','alligator forceps']],
  heal:[['Epinephrine','epi'],['Hemoclip','clip'],['Heater probe','heat'],['APC','apc']],
  inc:[['食物殘留','food stasis'],['清腸不佳','unsatisfied preparation'],['血液殘留','bloody content stasis'],['無法耐受','patient intolerance']],
  emr:[['EMR 術式說明','1']],
  allok:[['全部完整、已回收','1']],
  reco:[['等病理','pend'],['常規 5 年','r5'],['低風險 3 至 5 年','low'],['高風險 3 年','high'],['10 顆以上 1 年','p10'],['轉院','tr']],
  'l-kind':[['瘜肉','polyp'],['潰瘍','ulcer'],['黏膜下病灶','sml'],['疑似惡性','mal']],
  'l-cm':['0.2','0.3','0.4','0.5','0.6','0.8','1.0','1.2','1.5','2.0'].map(function(x){return [x,x];}),
  'l-paris':['0-Ip','0-Isp','0-Is','0-IIa','0-IIb','0-IIc','0-III'].map(function(x){return [x.slice(2),x];}),
  'l-nice':[['1','NICE 1'],['2','NICE 2'],['3','NICE 3']],
  'l-forrest':['Ia','Ib','IIa','IIb','IIc','III'].map(function(x){return [x,x];}),
  'l-tx':[['切片','biopsy'],['Bite-on-bite','bite-on-bite biopsy'],['Cold snare','cold snare polypectomy'],['Hot snare','hot snare polypectomy'],
    ['EMR','Endoscopic mucosal resection(EMR)'],['Jumbo forceps','en-bloc polypectomy (jumbo forceps)'],['未處理','none']],
  'l-hs':[['Hemoclip','hemostasis with hemoclip'],['注射','hemostasis with injection therapy'],['Heater probe','hemostasis with heater probe']],
  'l-full':[['完整','complete resection'],['不完整','incomplete resection']],
  'l-ret':[['回收','specimen retrieved'],['未回收','specimen not retrieved']]
};
var CFS_PARIS={'0-Ip':'pedunculated','0-Isp':'semi-pedunculated','0-Is':'sessile, broad-based','0-IIa':'Flat and elevated','0-IIb':'Flat','0-IIc':'Flat and depressed','0-III':'Excavated'};
var CFS_FORREST={Ia:'Spurting hemorrhage',Ib:'Oozing hemorrhage',IIa:'Nonbleeding visible vessel',IIb:'Adherent clot',IIc:'Flat pigmented spot',III:'Clean ulcer base'};
var CFS_HEMO={int1:'internal hemorrhoids (grade 1, non-prolapsing)',int2:'internal hemorrhoids (grade 2, prolapse with spontaneous reduction)',
  int3:'internal hemorrhoids (grade 3, prolapse requiring manual reduction)',int4:'internal hemorrhoids (grade 4, permanently prolapsed)',
  ext:'external hemorrhoids',mixed:'mixed hemorrhoids (internal and external components)'};
var CFS_COLITIS={mild:['mild colitis','Mild colitis'],moderate:['moderate colitis with mucosal edema and friability','Moderate colitis'],
  severe:['severe colitis with spontaneous bleeding and deep ulcers','Severe colitis'],
  ischemic:['Patchy, segmental areas of friable, edematous, and erythematous mucosa. Scattered hemorrhagic erosions or deeper linear ulcerations.','Ischemic colitis'],
  diverti:['diverticulitis changes','Diverticulitis']};
var CFS_MELANOSIS='distinct, dark brown to jet-black discoloration of the colonic mucosa, compatible with melanosis coli';
var CFS_EMR='Endoscopic mucosal resection(EMR) was performed with submucosal injection & lifting, followed by resection using a snare technique. There was no immediate complication.';
/* 追蹤間隔依國健署《大腸癌篩檢指引》2021，與 tools/edu-src/a5.html 衛教單一致 */
var CFS_RECO={
  pend:'Pending pathology report.',
  r5:'Routine colorectal cancer screening in 5 years (average risk).',
  low:'Low-risk adenoma(s) (1–2 adenomas, all <10 mm, without villous component or high-grade dysplasia): repeat colonoscopy in 3–5 years recommended.',
  high:'High-risk adenoma(s) (≥3 adenomas, any ≥10 mm, villous component, or high-grade dysplasia): repeat colonoscopy in 3 years recommended.',
  p10:'≥10 adenomas: repeat colonoscopy in 1 year recommended.',
  tr:'Transfer to hospital for further evaluation and management.'};
var CFS_TENT={low:'3–5 years',high:'3 years',p10:'1 year'};
var CFS_TIERS=['r5','low','high','p10'];
/* 各種類可用的處置；切除類才有「完整」「回收」 */
var CFS_CUT=['cold snare polypectomy','hot snare polypectomy','Endoscopic mucosal resection(EMR)','en-bloc polypectomy (jumbo forceps)'];
var CFS_KIND={
  polyp:{zh:'瘜肉',one:'polyp',many:'polyps',tx:['biopsy','none'].concat(CFS_CUT)},
  ulcer:{zh:'潰瘍',one:'ulcer',many:'ulcers',tx:['biopsy','none']},
  sml:{zh:'黏膜下病灶',one:'submucosal lesion',many:'submucosal lesions',tx:['biopsy','bite-on-bite biopsy','none']},
  mal:{zh:'疑似惡性',one:'suspicious malignancy',many:'suspicious malignancies',tx:['biopsy','none'].concat(CFS_CUT)}
};

/* ── 狀態 ── */
function cfsBlank(){
  return {ind:[],pre:[CFS_PREP[1],CFS_HYO],sed:'',b:['2','2','2'],bbOld:'',ins:'cecum',muc:[],hemo:'int2',hemoOld:'',term:[],colitis:[],col:[],rx:[],
    fb:'',heal:[],dose:{epi:'6',clipN:'1',heatJ:'30',apcW:'60',apcL:'1.5'},inc:[],emr:false,les:[],cur:-1,reco:{},manual:{}};
}
var CFS_TIME={'cfs-ins-time':'5','cfs-wd-time':'9'};   // 預設進鏡、退鏡分鐘數；view.html 的 value 要一致
var cfsS=cfsBlank(), cfsBlocked=false, cfsForce=false;   // cfsBlocked：剛擋過一次複製；cfsForce：按了「仍要複製」
// 剛開啟、還沒動過的畫面不列提醒
function cfsFresh(){
  return !cfsBlocked && JSON.stringify(cfsS)===JSON.stringify(cfsBlank()) &&
    ['cot-cprep','cot-term','cot-colon','cot-rectum','cot-polyp','cot-creco','ind-free-cfs','cfs-ins-time','cfs-wd-time'].every(function(id){ var e=gEl(id); return !e||e.value.trim()===(CFS_TIME[id]||''); });
}
function cfsPut(o){ Object.keys(cfsS).forEach(function(k){ delete cfsS[k]; }); Object.assign(cfsS,o); }
function cfsCut(l){ return CFS_CUT.indexOf(l.tx)>-1; }

/* 某一組目前選了哪些 */
function cfsPicked(k){
  var S=cfsS, L=S.les[S.cur]||{};
  if(/^bb\d$/.test(k)) return [S.b[+k.slice(2)]];
  if(k==='emr') return S.emr?['1']:[];
  if(k==='allok'){ var cut=S.les.filter(cfsCut); return cut.length&&cut.every(function(l){return l.full==='complete resection'&&l.ret==='specimen retrieved';})?['1']:[]; }
  if(k==='reco') return Object.keys(S.reco).filter(function(x){return S.reco[x];});
  if(k==='l-hs') return L.hs||[];
  if(k.indexOf('l-')===0) return [L[k.slice(2)]];
  return Array.isArray(S[k])?S[k]:[S[k]];
}
/* 這個選項現在不適用：停用，不隱藏，版面才不會跳 */
function cfsOff(k,v){
  var L=cfsS.les[cfsS.cur];
  if(k==='allok') return !cfsS.les.some(cfsCut);
  if(k.indexOf('l-')!==0) return false;
  if(!L) return true;
  if(k==='l-tx') return CFS_KIND[L.kind].tx.indexOf(v)<0;
  if(k==='l-hs') return L.kind==='sml';
  if(k==='l-full'||k==='l-ret') return !cfsCut(L);
  if(k==='l-paris'||k==='l-nice') return L.kind!=='polyp'&&L.kind!=='mal';
  if(k==='l-forrest') return L.kind!=='ulcer';
  return false;
}
function cfsFlip(a,v){ var i=a.indexOf(v); if(i<0) a.push(v); else a.splice(i,1); return i<0; }
function cfsKeepOnly(a,v,group){ group.forEach(function(x){ var i=a.indexOf(x); if(x!==v&&i>-1) a.splice(i,1); }); }

function cfsPick(k,v){
  var S=cfsS, L=S.les[S.cur], i;
  if(cfsOff(k,v)) return;
  if(/^bb\d$/.test(k)){ i=+k.slice(2); S.b[i]=S.b[i]===v?null:v; S.bbOld=''; }
  else if(k==='sed'||k==='ins'||k==='fb') S[k]=S[k]===v?'':v;
  else if(k==='hemo'){ S.hemo=S.hemo===v?'':v; S.hemoOld=''; }
  else if(k==='emr') S.emr=!S.emr;
  else if(k==='pre'){ if(cfsFlip(S.pre,v)&&CFS_PREP.indexOf(v)>-1) cfsKeepOnly(S.pre,v,CFS_PREP); }
  else if(k==='colitis'){ if(cfsFlip(S.colitis,v)&&/^(mild|moderate|severe)$/.test(v)) cfsKeepOnly(S.colitis,v,['mild','moderate','severe']); }
  else if(k==='term'){
    var solo=['terminal ileum not intubated','terminal ileum unremarkable'];
    if(cfsFlip(S.term,v)){ if(solo.indexOf(v)>-1) S.term=[v]; else cfsKeepOnly(S.term,v,solo); }
  }
  else if(k==='reco'){
    var on=!S.reco[v];
    if(CFS_TIERS.indexOf(v)>-1){ CFS_TIERS.forEach(function(t){ delete S.reco[t]; }); S.manual.tier=true; }
    if(v==='pend') S.manual.pend=true;
    if(on) S.reco[v]=true; else delete S.reco[v];
  }
  else if(k==='allok'){
    var all=cfsPicked('allok').length>0;
    S.les.filter(cfsCut).forEach(function(l){ l.full=all?'':'complete resection'; l.ret=all?'':'specimen retrieved'; });
  }
  else if(k==='l-hs') cfsFlip(L.hs,v);
  else if(k==='l-kind'){ L.kind=v; cfsFitKind(L); }
  else if(k.indexOf('l-')===0){ i=k.slice(2); L[i]=L[i]===v?'':v; if(i==='tx') cfsFitKind(L); }
  else cfsFlip(S[k],v);
}
// 換種類或處置後，不適用的分類、處置、切除結果一起清掉
function cfsFitKind(L){
  if(L.kind!=='polyp'&&L.kind!=='mal'){ L.paris=''; L.nice=''; }
  if(L.kind!=='ulcer') L.forrest='';
  if(L.kind==='sml') L.hs=[];
  if(CFS_KIND[L.kind].tx.indexOf(L.tx)<0) L.tx='';
  if(!cfsCut(L)){ L.full=''; L.ret=''; }
}
function cfsNewLesion(loc){ return {kind:'polyp',loc:loc,cm:'',paris:'',nice:'',forrest:'',tx:'',hs:[],full:'',ret:''}; }
function cfsUnset(l){ return !l.cm&&!l.paris&&!l.nice&&!l.forrest&&!l.tx&&!l.hs.length; }
function cfsAddAt(loc){
  var S=cfsS, L=S.les[S.cur];
  if(L&&!L.loc){ L.loc=loc; return; }   // 舊組合沒記部位的病灶，點圖補上
  // 同一段已有一顆還沒填：回到那一顆，不再加（點兩下會多出空白病灶，報告就一直有 __）
  for(var i=0;i<S.les.length;i++) if(S.les[i].loc===loc&&cfsUnset(S.les[i])){ S.cur=i; return; }
  S.les.push(cfsNewLesion(loc)); S.cur=S.les.length-1;
}

/* 依病灶預選「等病理」與追蹤間隔；手動點過的不再改。
   NICE 1 不是腺瘤，不算顆數也不看大小；全部都沒處理就不會有病理，不預選間隔。 */
function cfsAuto(){
  var S=cfsS;
  if(!S.manual.pend){ if(S.les.some(function(l){return l.tx&&l.tx!=='none';})) S.reco.pend=true; else delete S.reco.pend; }
  if(S.manual.tier) return;
  CFS_TIERS.forEach(function(t){ delete S.reco[t]; });
  var ls=S.les.filter(function(l){return l.kind==='polyp'&&(l.paris||l.nice)&&l.nice!=='NICE 1';});
  if(!ls.length||ls.every(function(l){return l.tx==='none';})) return;
  var big=ls.some(function(l){return parseFloat(l.cm)>=1;});
  S.reco[ls.length>=10?'p10':ls.length>=3||big?'high':'low']=true;
}

/* ── 大腸圖 ──
   SEG：[部位, 報告用字, 起點, 終點, 標籤固定位置]，起終點是沿著大腸走向的比例 */
var CFS_GUT='M62 254V118C62 78 82 62 112 62C140 62 150 80 170 80C190 80 200 62 228 62C258 62 278 78 278 118V178C278 226 262 242 236 236C204 228 214 190 188 190C168 190 170 210 170 226V286';
var CFS_SEG=[['盲腸','cecum',0,.065],['升結腸','A-colon',.065,.18],['肝彎','hepatic flexure',.18,.29],['橫結腸','T-colon',.29,.43],['脾彎','splenic flexure',.43,.54],
  ['降結腸','D-colon',.54,.61],['降乙交界','S-D junction',.61,.665,[248,0]],['乙狀結腸','S-colon',.665,.875],['直腸','rectum',.875,.95],['肛門','anus',.95,1]];
var cfsPath=null;
function cfsAt(r){ return cfsPath.getPointAtLength(cfsPath.getTotalLength()*r); }
function cfsMap(){
  if(!cfsPath){ cfsPath=document.createElementNS('http://www.w3.org/2000/svg','path'); cfsPath.setAttribute('d',CFS_GUT); }
  var len=cfsPath.getTotalLength(), segs='', names='';
  CFS_SEG.forEach(function(s){
    var a=len*s[2]+1, b=len*s[3]-1, m=cfsAt((s[2]+s[3])/2);
    segs+='<g class="cfs-seg" data-seg="'+s[1]+'" role="button" tabindex="0" aria-label="'+s[0]+'：新增病灶"><path d="'+CFS_GUT+'" stroke-dasharray="0 '+a.toFixed(1)+' '+(b-a).toFixed(1)+' '+len.toFixed(1)+'"/></g>';
    names+='<text x="'+(s[4]?s[4][0]:m.x.toFixed(1))+'" y="'+(m.y+5).toFixed(1)+'"'+(s[4]?' class="end"':'')+'>'+s[0]+'</text>';
  });
  return '<svg viewBox="8 10 324 284" role="group" aria-label="大腸圖">'+segs+'<g class="cfs-names">'+names+'</g><g id="cfs-pts"></g></svg>';
}
function cfsPoints(){
  return CFS_SEG.map(function(s){
    var here=[]; cfsS.les.forEach(function(l,i){ if(l.loc===s[1]) here.push(i); });
    return here.map(function(i,n){
      var r=s[2]+(s[3]-s[2])*(n+1)/(here.length+1), q=cfsAt(r), p=cfsAt(Math.max(0,r-.004)), t=cfsAt(Math.min(1,r+.004));
      var dx=t.x-p.x, dy=t.y-p.y, m=Math.sqrt(dx*dx+dy*dy)||1, x=(q.x+dy/m*40).toFixed(1), y=q.y-dx/m*40;
      return '<g class="cfs-pt'+(i===cfsS.cur?' on':'')+'" data-pt="'+i+'"><circle cx="'+x+'" cy="'+y.toFixed(1)+'" r="12"/><text x="'+x+'" y="'+(y+6).toFixed(1)+'">'+(i+1)+'</text></g>';
    }).join('');
  }).join('');
}
function cfsZh(loc){ var s=CFS_SEG.filter(function(x){return x[1]===loc;})[0]; return s?s[0]:'部位沒填'; }
function cfsZhOf(k,v){ var o=CFS_OPT[k].filter(function(x){return x[1]===v;})[0]; return o?o[0]:''; }

/* ── 畫面 ── */
function cfsBuild(){
  var pg=gEl('page-cfs'); if(!pg) return;
  pg.querySelectorAll('[data-cg]').forEach(function(box){
    var k=box.dataset.cg, only=box.dataset.only;
    box.innerHTML=CFS_OPT[k].filter(function(o){return !only||o[1]===only;}).map(function(o){
      return '<button type="button" class="ftag" data-ck="'+k+'" data-cv="'+escHtml(o[1])+'" aria-pressed="false">'+o[0]+'</button>';
    }).join('');
  });
  gEl('cfs-map').innerHTML=cfsMap();
}
function cfsSync(id,v){ var e=gEl(id); if(e&&e!==RD.activeElement&&e.value!==v) e.value=v; }   // 正在輸入的欄位不覆寫
function cfsDraw(){
  var pg=gEl('page-cfs'), S=cfsS, L=S.les[S.cur]; if(!pg) return;
  var got={};
  pg.querySelectorAll('[data-ck]').forEach(function(b){
    var k=b.dataset.ck, v=b.dataset.cv, on=(got[k]||(got[k]=cfsPicked(k))).indexOf(v)>-1;
    b.classList.toggle('sel-ok',on); b.setAttribute('aria-pressed',on?'true':'false'); b.disabled=cfsOff(k,v);
  });
  gEl('cfs-pts').innerHTML=cfsPoints();
  gEl('cfs-list').innerHTML=S.les.map(function(l,i){
    var bits=[l.cm&&l.cm+'cm',l.paris&&l.paris,l.nice,l.forrest&&'Forrest '+l.forrest,cfsZhOf('l-tx',l.tx)].concat(l.hs.map(function(h){return cfsZhOf('l-hs',h);})).filter(Boolean).join('・');
    return '<div class="cfs-li'+(i===S.cur?' on':'')+'"><button type="button" data-li="'+i+'" aria-pressed="'+(i===S.cur)+'"><b>'+(i+1)+'</b><span>'+cfsZh(l.loc)+' '+CFS_KIND[l.kind].zh+(bits?'・'+bits:'')+'</span></button>'+
      '<button type="button" class="cfs-del" data-del="'+i+'" aria-label="刪除第 '+(i+1)+' 顆">✕</button></div>';
  }).join('');
  var on=gEl('cfs-list').querySelector('.on'), box=gEl('cfs-list');
  if(on){ var t=on.offsetTop-box.offsetTop; if(t<box.scrollTop) box.scrollTop=t; else if(t+on.offsetHeight>box.scrollTop+box.clientHeight) box.scrollTop=t+on.offsetHeight-box.clientHeight; }
  gEl('cfs-ed').classList.toggle('off',!L);
  gEl('cfs-ed').classList.toggle('ulcer',!!L&&L.kind==='ulcer');
  gEl('cfs-ed-t').textContent=L?'第 '+(S.cur+1)+' 顆 '+cfsZh(L.loc):'點大腸圖新增病灶';
  gEl('cfs-lcm').disabled=!L;
  cfsSync('cfs-lcm',L&&L.cm||'');
  cfsSync('cfs-ins-cm',(S.ins.match(/^([\d.]+)cm level$/)||[])[1]||'');
  Object.keys(S.dose).forEach(function(k){ cfsSync('chemo-'+k,S.dose[k]); });
  var tot=S.b.indexOf(null)<0?S.b.reduce(function(a,x){return a+ +x;},0):null;
  gEl('cfs-bbs').textContent=S.bbOld?'':tot==null?'':'共 '+tot+' 分';
  var more=S.term.length||S.colitis.length||S.col.length||S.rx.length||S.fb||S.heal.length||S.inc.length||S.emr||['cprep','term','colon','rectum'].some(function(k){return gEl('cot-'+k).value.trim();});
  gEl('cfs-more-btn').classList.toggle('sel-ok',!!more);
  cfsMark();
}
function cfsChange(){ cfsAuto(); cfsDraw(); cfsAutoPreview(); }

/* ── 報告文字 ── */
function cfsTx(l){ return (l.tx&&l.tx!=='none'?['s/p '+l.tx]:[]).concat(l.hs.map(function(h){return 's/p '+h;})).join(', '); }
function cfsLesionText(l){
  var cm=(l.cm||'__')+'cm', at=' at '+(l.loc||'__'), p=l.paris, s;
  if(l.kind==='ulcer') s='One '+(l.forrest?'Forrest '+l.forrest+' ('+CFS_FORREST[l.forrest]+') ':'')+'ulcer around '+cm+at;
  else if(l.kind==='sml') s='One submucosal lesion '+cm+at;
  else if(l.kind==='mal'){ var c=[p&&'Paris '+p,l.nice].filter(Boolean).join(' '); s='One suspicious malignancy '+(c?'('+c+') ':'')+cm+at; }
  else s='One '+[cm,p&&'Paris '+p+' ('+CFS_PARIS[p]+')',l.nice].filter(Boolean).join(' ')+' polypoid lesion'+at;
  return [s,cfsTx(l),l.full,l.ret].filter(Boolean).join(', ');
}
function cfsIsRectal(l){ return l.loc==='rectum'||l.loc==='anus'; }
// 印象：同一種病灶合成一句，處置相同的部位寫在一起
function cfsImpLesions(ls,pre){
  var kinds=[];
  ls.forEach(function(l){ if(kinds.indexOf(l.kind)<0) kinds.push(l.kind); });
  return kinds.map(function(k){
    var mine=ls.filter(function(l){return l.kind===k;}), g=[];
    mine.forEach(function(l){
      var tx=cfsTx(l), x=g.filter(function(y){return y.tx===tx;})[0];
      if(!x) g.push(x={tx:tx,at:[]});
      if(x.at.indexOf(l.loc||'__')<0) x.at.push(l.loc||'__');
    });
    return pre+' '+(mine.length>1?CFS_KIND[k].many:CFS_KIND[k].one)+' '+g.map(function(x){
      var at=pre==='Rectal'&&x.at.join()==='rectum'?'':'at '+x.at.join(', ');   // Rectal 已經說了部位
      return [at,x.tx].filter(Boolean).join(' ');
    }).filter(Boolean).join('; ');
  });
}
function cfsPrepText(){
  var S=cfsS; if(S.bbOld) return S.bbOld;
  var seg='right '+(S.b[0]||'__')+', transverse '+(S.b[1]||'__')+', left '+(S.b[2]||'__');
  if(S.b.indexOf(null)>-1) return 'BBPS '+seg;
  var n=S.b.reduce(function(a,x){return a+ +x;},0);
  return (n>=8?'excellent':n>=6?'good':n>=3?'fair':'inadequate')+' (BBPS '+n+': '+seg+')'+(n<3?', repeat exam recommended':'');
}
/* 止血、異物、未完成：[發現, 印象] */
function cfsOthers(){
  var S=cfsS, d=S.dose, out=[], f=[], m=[];
  function has(k){ return S.heal.indexOf(k)>-1; }
  if(S.emr) out.push([CFS_EMR,'EMR']);
  if(S.fb) out.push(['The target was grasped by ('+S.fb+') following overtube insertion. It was retrieved successfully with the over tube method. The patient tolerated procedure well without immediate complication.','Foreign body retrieval']);
  if(has('epi')){ f.push('Epinephrine (1:10000, total '+(d.epi||'__')+'mL) was locally injected into the submucosa layer closing upon the bleeder.'); m.push('epinephrine injection'); }
  if(has('clip')){ var n=d.clipN||'__'; f.push(n==='1'?'Hemoclip was applied for the lesion.':n+' hemoclips were applied for the lesion.'); m.push(n==='1'?'hemoclip':'hemoclips'); }
  if(has('heat')){ f.push('Heater probe '+(d.heatJ||'__')+'J was used for thermocoagulation at oozing area.'); m.push('heater probe'); }
  if(has('apc')){ f.push('Argon-Plasma Coagulation(APC) probe at '+(d.apcW||'__')+'W power and '+(d.apcL||'__')+'L/min gas flow to the bleeder. Probe held close to the mucosal surface without direct contact.'); m.push('APC'); }
  if(f.length) out.push([f.join(' ')+' The patient tolerated procedure well without immediate complication.','Endoscopic hemostasis with '+m.join(' + ')]);
  if(S.inc.length){ var t='Incomplete colonoscopy due to '+S.inc.join(', ')+'.'; out.push([t,t]); }
  return out;
}
function cfsRecoLines(){
  var S=cfsS, out=[];
  if(S.reco.pend) out.push(CFS_RECO.pend);
  CFS_TIERS.forEach(function(k){ if(S.reco[k]) out.push(CFS_TENT[k]&&!(S.manual.pend&&!S.reco.pend)?'Tentative surveillance colonoscopy interval: '+CFS_TENT[k]+', to be confirmed after pathology report.':CFS_RECO[k]); });
  if(S.reco.tr) out.push(CFS_RECO.tr);
  return out;
}
var cfsGen=null;   // 最後一次寫進報告框的文字，用來判斷手動改過之後又選了別的
function cfsAutoPreview(){
  var out=gEl('cfs-rtxt'); if(!out||!gEl('cfs-more-btn')) return;
  cfsBlocked=false;
  out.value=cfsGen=cfsText(); delete cfsS.stale;
  gEl('cfs-rpt').classList.add('vis');
}
// 報告已手動改過，之後選的項目不會覆蓋上去
function cfsStale(){
  var now=cfsText();
  if(cfsGen==null){   // 草稿剛還原：照存檔時的狀態
    if(cfsS.stale) return true;
    cfsGen=now;
  }
  if(now!==cfsGen) cfsS.stale=true; else delete cfsS.stale;   // 記在 cfsS，跟著草稿存
  return !!cfsS.stale;
}
function cfsText(){
  var S=cfsS;
  function val(id){ return (gEl(id)||{value:''}).value.trim(); }
  function note(k){ return oneLine(val('cot-'+k)); }
  var chk=(gEl('cfs-ptchk')||{}).checked, n=val('cfs-n')||'—', d=val('cfs-d')||'—', doc=val('cfs-doc')||'—';
  var ind=S.ind.concat(val('ind-free-cfs')||[]).join('; ');
  var colL=S.les.filter(function(l){return !cfsIsRectal(l);}), recL=S.les.filter(cfsIsRectal);
  var nt=note('term'), nc=note('colon'), nr=note('rectum'), np=note('polyp'), others=cfsOthers();
  var hemo=S.hemoOld||CFS_HEMO[S.hemo]||'';
  var term=S.term.concat(nt||[]);
  var colon=colL.map(cfsLesionText).concat(S.colitis.map(function(k){return CFS_COLITIS[k][0];}),S.col,S.muc.map(function(k){return k==='melanosis'?CFS_MELANOSIS:k;}),nc||[]);
  var rectum=recL.map(cfsLesionText).concat(S.rx,hemo||[],nr||[]);
  var oth=others.map(function(x){return x[0];}).concat(np||[]);

  var imp=[].concat(
    joinSemi(S.term.filter(function(v){return !/^terminal ileum (not intubated|unremarkable)$/.test(v);}).concat(nt&&!isNormalText(nt)?[nt]:[]))||[],
    cfsImpLesions(colL,'Colon'),S.colitis.map(function(k){return CFS_COLITIS[k][1];}),S.col,S.muc.map(function(k){return k==='melanosis'?'Melanosis coli':k;}),nc||[],
    cfsImpLesions(recL,'Rectal'),S.rx,hemo||[],nr||[],
    others.map(function(x){return x[1];}),np||[]
  ).map(function(s){ var t=s.trim().replace(/[.!?]+$/,''); return t.charAt(0).toUpperCase()+t.slice(1); });

  var it=val('cfs-ins-time'), wt=val('cfs-wd-time');
  var time=[it&&'insertion time '+it+' min',wt&&'withdrawal time '+wt+' min'].filter(Boolean).join('; ');
  var np2=note('cprep'), rec=cfsRecoLines().concat(recoText(val('cot-creco'))||[]);
  var lines=['COLONOSCOPY (CFS) REPORT'];
  if(chk&&(n!=='—'||d!=='—'||doc!=='—')) lines.push(['Patient: '+n,'Date: '+d,'Physician: '+doc].join('  '));
  if(ind) lines.push('Indication: '+ind);
  lines.push('','PREPARATION & PROCEDURE INFORMATION:');
  if(S.pre.length) lines.push('* Pre-medication: '+CFS_OPT.pre.map(function(o){return o[1];}).filter(function(v){return S.pre.indexOf(v)>-1;}).join('; '));
  if(S.sed) lines.push('* Sedation: '+S.sed);
  lines.push('* Bowel preparation: '+cfsPrepText()+(np2?'; '+np2:''));
  if(S.ins) lines.push('* Insertion level: '+S.ins);
  if(time) lines.push('* Timing: '+time);
  lines.push('','FINDINGS:');
  var no=1;
  if(term.length) lines.push(no+++'. Terminal ileum: '+ensureDot(joinSemi(term)));
  lines.push(no+++'. Colon: '+(colon.length?ensureDot(joinSemi(colon)):'Colonic mucosa normal throughout.'));
  lines.push(no+++'. Rectum and Anus: '+(rectum.length?ensureDot(joinSemi(rectum)):'Rectum unremarkable.'));
  if(oth.length) lines.push(no+++'. Others: '+ensureDot(joinSemi(oth)));
  lines.push('','IMPRESSION:',imp.length?imp.join('. ')+'.':'No significant abnormality detected on colonoscopy.');
  if(rec.length) lines.push('','RECOMMENDATION:',rec.join(' '));
  return lines.join('\n');
}

/* ── 沒填的項目：req 會先擋複製，其他只提醒 ── */
function cfsMissing(){
  var S=cfsS, req=[], tip=[];
  function add(a,msg,go){ a.push({msg:msg,go:go,req:a===req}); }
  if(!S.bbOld&&S.b.indexOf(null)>-1) add(req,'清腸分數','bb'+S.b.indexOf(null));
  if(!S.ins) add(req,'到達位置','ins');
  if(!S.sed) add(req,'鎮靜','sed');
  S.les.forEach(function(l,i){
    var n='第 '+(i+1)+' 顆 '+cfsZh(l.loc)+'：', g=i+':';
    if(!l.loc) add(req,'第 '+(i+1)+' 顆：部位',g+'loc');
    if(!l.cm) add(req,n+'大小',g+'l-cm');
    if(!l.tx) add(req,n+'處置',g+'l-tx');
    if(l.kind==='polyp'||l.kind==='mal'){ if(!l.paris) add(tip,n+'Paris',g+'l-paris'); if(!l.nice) add(tip,n+'NICE',g+'l-nice'); }
    if(l.kind==='ulcer'&&!l.forrest) add(tip,n+'Forrest',g+'l-forrest');
    if(cfsCut(l)&&!l.full) add(tip,n+'是否完整切除',g+'l-full');
    if(cfsCut(l)&&!l.ret) add(tip,n+'是否回收',g+'l-ret');
  });
  if(!S.ind.length&&!gEl('ind-free-cfs').value.trim()) add(tip,'適應症','ind');
  if(!gEl('cfs-ins-time').value) add(tip,'進鏡時間','#cfs-ins-time');
  if(!gEl('cfs-wd-time').value) add(tip,'退鏡時間','#cfs-wd-time');
  return req.concat(tip);
}
/* 沒填的欄位加底色：只改底色，不動版面。其他顆的欄位不在畫面上，改標在清單那一列 */
function cfsMark(){
  var pg=gEl('page-cfs'); if(!pg) return;
  var want=[];
  if(!cfsFresh()&&!cfsEdited()) cfsMissing().forEach(function(x){
    var m=x.go.match(/^(\d+):(.+)$/), k=m?m[2]:x.go;
    if(m){
      var li=pg.querySelector('[data-li="'+m[1]+'"]'); if(li) want.push(li.parentNode);
      if(+m[1]!==cfsS.cur||k==='loc') return;
    }
    want.push(cfsSpot(k));
  });
  pg.querySelectorAll('.cfs-need').forEach(function(e){ if(want.indexOf(e)<0) e.classList.remove('cfs-need'); });
  want.forEach(function(e){ if(e) e.classList.add('cfs-need'); });
}
function cfsSpot(k){
  if(k.charAt(0)==='#') return gEl(k.slice(1)).closest('.cfs-num');
  var g=gEl('page-cfs').querySelector('[data-cg="'+k+'"]');
  return g&&(g.closest('.cfs-row')||g);
}
function cfsEdited(){ var r=gEl('cfs-rpt'); return !!r&&r.classList.contains('edited'); }
// 複製前：還有必填沒填就先不複製，列出「仍要複製」。手改過的報告不擋
function cfsHold(){
  if(cfsEdited()||cfsForce) return false;
  var n=cfsMissing().filter(function(x){return x.req;}).length; if(!n) return false;
  cfsBlocked=true; repWarn('cfs');
  rdToast('還有 '+n+' 項沒填，沒有複製','warn');
  return true;
}
function cfsGo(go){
  if(go==='force'){ cfsForce=true; try{ copyRpt('cfs-rtxt'); }finally{ cfsForce=false; } cfsBlocked=false; repWarn('cfs'); return; }
  var m=go.match(/^(\d+):(.+)$/), el;
  if(m){ cfsS.cur=+m[1]; cfsDraw(); go=m[2]; }
  if(go==='loc') el=gEl('cfs-map').querySelector('.cfs-seg');
  else el=go.charAt(0)==='#'?gEl(go.slice(1)):gEl('page-cfs').querySelector('[data-ck="'+go+'"]:not(:disabled)');
  if(!el) return;
  el.scrollIntoView({block:'nearest'}); el.focus({preventScroll:true});
  var row=el.closest('.cfs-row')||el.closest('.cfs-chips')||el;
  row.classList.add('cfs-ask'); setTimeout(function(){ row.classList.remove('cfs-ask'); },1600);
}

/* ── 操作 ── */
function cfsLive(e,sel){ var t=e.target.closest&&e.target.closest(sel); return t&&t.closest('#page-cfs')?t:null; }
/* 自填數字：接受 .3、0.3cm、0.3 公分、全形；大小欄另外接受 mm，換算成公分 */
function cfsNum(v,mm){
  var m=v.normalize('NFKC').trim().match(/^(\d*\.\d+|\d+)\s*(cm|公分|mm|毫米)?$/i); if(!m) return '';
  var n=m[1].charAt(0)==='.'?'0'+m[1]:m[1];
  if(/^(mm|毫米)$/i.test(m[2]||'')) return mm?String(+(n/10).toFixed(2)):'';
  return n;
}
function cfsAct(e){
  var t;
  if((t=cfsLive(e,'[data-ck]'))) cfsPick(t.dataset.ck,t.dataset.cv);
  else if((t=cfsLive(e,'[data-del]'))){
    var i=+t.dataset.del, S=cfsS; S.les.splice(i,1);
    if(S.cur>i||S.cur>=S.les.length) S.cur--;
  }
  else if((t=cfsLive(e,'[data-li],[data-pt]'))) cfsS.cur=+(t.dataset.li||t.dataset.pt);
  else if((t=cfsLive(e,'[data-seg]'))) cfsAddAt(t.dataset.seg);
  else return false;
  if(t.dataset.li!=null||t.dataset.pt!=null) cfsDraw(); else cfsChange();
  return true;
}
// 同一個選項或同一段連點兩下，第二下不算（不然選了又被取消）
var cfsLast='';
RD.addEventListener('click',function(e){
  var t=cfsLive(e,'[data-ck],[data-seg]'), k=t?(t.dataset.seg||t.dataset.ck+'|'+t.dataset.cv):'';
  if(k&&e.detail>1&&k===cfsLast) return;
  cfsLast=k; cfsAct(e);
});
RD.addEventListener('keydown',function(e){
  if((e.key!=='Enter'&&e.key!==' ')||e.isComposing||e.ctrlKey||!cfsLive(e,'[data-seg]')) return;
  e.preventDefault(); e.stopPropagation(); cfsAct(e);
});
RD.addEventListener('input',function(e){
  var t=cfsLive(e,'input,textarea'); if(!t) return;
  var id=t.id, num=cfsNum(t.value,id==='cfs-lcm'), L=cfsS.les[cfsS.cur];
  if(id==='cfs-lcm'){ if(L) L.cm=num; }
  else if(id==='cfs-ins-cm') cfsS.ins=num?num+'cm level':'';
  else if(/^chemo-/.test(id)) cfsS.dose[id.slice(6)]=num;
  else if(!/^(cot-|ind-free-cfs$|cfs-(ins|wd)-time$)/.test(id)) return;
  cfsChange();
});

/* ── 初始、清空、側欄 ── */
function cfsInit(){ cfsPut(cfsBlank()); cfsBuild(); cfsDraw(); cfsAutoPreview(); }
function cfsClear(){
  ['cot-cprep','cot-term','cot-colon','cot-rectum','cot-polyp','cot-creco','ind-free-cfs','cfs-rtxt','cfs-ins-time','cfs-wd-time'].forEach(function(id){ var e=gEl(id); if(e) e.value=CFS_TIME[id]||''; });
  var p=gEl('cfs-more-ws'); if(p) p.style.display='none';
  cfsInit();
  clearPatientBar('cfs');
  draftClear();
}
function cfsMore(){ panelFlip('cfs-more-ws'); }
function cfsScroll(id){
  var el=gEl('csec-'+id)||gEl(id);
  if(id==='term'||id==='polyp'){   // 這兩段在「更多」裡
    var b=gEl('cfs-more-btn'), p=gEl('cfs-more-ws');
    if(p.style.display==='none'||p.classList.contains('pop-min')) b.click();
    return;
  }
  if(el) el.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function cfsGenerate(){
  cfsAutoPreview();
  var out=gEl('cfs-rtxt'); repReveal(out);
  var bi=gEl('cfs-bi'), bt=gEl('cfs-bt');
  if(bi) bi.textContent='✓'; if(bt) bt.textContent='已更新';
  setTimeout(function(){ if(bi)bi.textContent='↻'; if(bt)bt.textContent='重新產生報告'; },1200);
}

/* ── 舊的常用組合（2026-12-30 以前存的）轉成新狀態 ──
   d 是舊畫面的欄位差異，v 是舊的狀態變數。對得上的全部轉，不更動存檔本身。 */
var CFS_OLD_TX={bx:'biopsy',bxbob:'bite-on-bite biopsy',emr:CFS_CUT[2],emb:CFS_CUT[3],csp:CFS_CUT[0],hsp:CFS_CUT[1]};
var CFS_OLD_HS={hemo1:'hemostasis with hemoclip',hemo2:'hemostasis with injection therapy',hemo3:'hemostasis with heater probe'};
function cfsFromOld(c){
  var v=c.v||{}, sel=v.cfsSel||{}, S=cfsBlank(), txt={};
  function arr(k){ return sel[k]||[]; }
  function known(k,x){ return CFS_OPT[k].some(function(o){return o[1]===x;}); }
  S.pre=arr('cprep').filter(function(x){return known('pre',x);});
  S.sed=arr('cprep').filter(function(x){return known('sed',x);})[0]||'performed without sedation';
  S.bbOld=arr('cprep').filter(function(x){return !known('pre',x)&&!known('sed',x);}).join('; ')||'adequate preparation';
  S.b=[null,null,null];
  S.ins=v.cfsInsLevel||'';
  var h=v.hemoSel||{}, picks=['mixed','int','ext'].filter(function(k){return h[k];}).concat(h.grade||[]);
  S.hemo='';
  if(picks.length===1&&picks[0]!=='int') S.hemo=picks[0].replace('gr','int');
  else S.hemoOld=picks.map(function(k){return k==='int'?'internal hemorrhoids':CFS_HEMO[k.replace('gr','int')];}).join('; ');
  S.term=arr('term').filter(function(x){return known('term',x);});
  arr('colon').forEach(function(x){ if(/melanosis coli/i.test(x)) S.muc.push('melanosis'); else if(known('muc',x)) S.muc.push(x); else if(known('col',x)) S.col.push(x); });
  S.colitis=[].concat(v.ccolitisGrade||[],v.ccolitisIschemic?'ischemic':[],v.ccolitisDiverti?'diverti':[]);
  S.rx=arr('rectum').filter(function(x){return known('rx',x);});
  S.emr=arr('polyp').some(function(x){return /^Endoscopic mucosal resection\(EMR\)/.test(x);});
  S.fb=v.cfbTool||'';
  S.heal=Object.keys(v.chemoOpts||{}).filter(function(k){return v.chemoOpts[k];});
  S.inc=(v.cincompReasons||[]).slice();
  function take(st,kind,rectal){
    ((st||{}).lesions||[]).forEach(function(o){
      var l=cfsNewLesion(o.loc||(rectal?'rectum':'')), p=o.procs||[];
      l.kind=kind; l.cm=o.cm||''; l.nice=o.nice||'';
      if(kind==='ulcer') l.forrest=o.grade||''; else l.paris=o.grade||'';
      p.forEach(function(x){ if(CFS_OLD_TX[x]) l.tx=l.tx||CFS_OLD_TX[x]; else if(CFS_OLD_HS[x]) l.hs.push(CFS_OLD_HS[x]); });
      cfsFitKind(l); S.les.push(l);
    });
  }
  var ml=v.cMlState||{};
  take(v.cpolypState,'polyp'); take(v.culcerState,'ulcer'); take(ml.csml,'sml'); take(ml.cmal,'mal');
  take(v.rpolypState,'polyp',true); take(v.rulcerState,'ulcer',true); take(ml.rsml,'sml',true); take(ml.rmal,'mal',true);
  S.cur=S.les.length-1;
  arr('creco').forEach(function(x){ Object.keys(CFS_RECO).forEach(function(k){ if(CFS_RECO[k]===x) S.reco[k]=true; }); });
  S.manual={pend:!!v.cfsPendManual||(!!S.reco.pend&&!S.les.length),tier:!!v.cfsRepeatManual||(!S.les.length&&CFS_TIERS.some(function(k){return S.reco[k];}))};

  (c.d||[]).forEach(function(x){
    var id=(x.s||'').split('|')[1]||'', a=x.a||{}, val=x.t!=null?x.t:a.value;
    if(/^SPAN\|/.test(x.s)&&known('ind',id)&&/(^| )sel( |$)/.test(a['class']||'')) S.ind.push(id);
    if(val==null) return;
    if(/^chemo-/.test(id)&&id.slice(6) in S.dose) S.dose[id.slice(6)]=val;
    else if(id==='cfs-ins-cm'){ if(val&&!S.ins) S.ins=val+'cm level'; }
    else if(/^(cot-|ind-free-cfs$|cfs-(ins|wd)-time$)/.test(id)) txt[id]=val;
  });
  cfsPut(S);
  txt=Object.assign({},CFS_TIME,txt);   // 舊組合沒改過時間就沒記，用現在的預設
  Object.keys(txt).forEach(function(id){ var e=gEl(id); if(e) e.value=txt[id]; });
  cfsAuto();
}
