/* ════════════════════════════════════════════════════════════════
   胃鏡（點上消化道圖）。在 app.js 之前、cfs.js 之後載入，寫法照 cfs.js，共用 cfsFlip、cfsKeepOnly、cfsNum、cfsSync、cfsTx、cfsCut。
   畫面只有一份狀態 egdS：點選項 → 改 egdS → egdDraw() 重畫 → egdAutoPreview() 重寫報告。
   「正常」不另外存：該段沒有任何異常選項、也沒有病灶時，就是正常。
   ════════════════════════════════════════════════════════════════ */

/* ── 選項：[畫面文字, 寫進報告的文字或代號] ── */
var EGD_PRE=['Simethicone 5mL PO','10% Lidocaine local spray','Hyoscine 20mg IV'];
function egdSame(a){ return a.map(function(x){return [x,x];}); }
var EGD_LOC3=[['上段','upper third'],['中段','mid third'],['下段','lower third']];
var EGD_STO=[['賁門','cardia'],['胃底','fundus'],['體上','high body'],['體中','mid body'],['體下','low body'],['胃角','angularis'],['胃竇','antrum'],['幽門','pylorus']];
var EGD_OPT={
  ind:[['健檢','health examination'],['上腹症狀','upper GI symptoms evaluation'],['潰瘍追蹤','follow-up of peptic ulcer'],['瘜肉追蹤','follow-up of gastric polyp'],
    ['除菌後追蹤','H. pylori eradication follow-up'],['胃癌篩檢','screening for gastric neoplasm'],['消化道出血','GI bleeding workup'],
    ['吞嚥困難','dysphagia evaluation'],['Barrett 追蹤',"Barrett's esophagus surveillance"]],
  pre:[['Simethicone',EGD_PRE[0]],['Lidocaine spray',EGD_PRE[1]],['Hyoscine',EGD_PRE[2]],['Lidocaine gel','2% Lidocaine gel for lubricant']],
  prep:[['良好','Adequate prep'],['尚可','Fair prep']],
  sed:[['無鎮靜','Without sedation'],['清醒鎮靜','Conscious sedation']],
  eso0:[['正常','1']],
  eso:[['輕微食道炎','mild'],['肝醣沉積','glyco'],['嗜伊紅性','eoe'],['Schatzki ring','ring'],['狹窄','stricture'],['食道蹼','web'],['Inlet patch','inlet'],['食道切除術後','esx']],
  la:['A','B','C','D'].map(function(x){return ['LA '+x,x];}),
  evar:egdSame(['F1','F2','F3']),
  caus:egdSame(['0','I','IIA','IIB','IIIA','IIIB','IV']),
  hsv:EGD_LOC3, can:EGD_LOC3,
  kodsi:egdSame(['I','II','III','IV']),
  ej:[['Barrett <3cm','b1'],['Barrett ≥3cm','b2'],['裂孔疝氣 <3cm','hh1'],['裂孔疝氣 ≥3cm','hh2'],['賁門閉合良好','close'],['ESEM＋切片','esem']],
  lumen:[['管腔正常','1']],
  sto0:[['黏膜正常','1']],
  sto:[['胃竇炎','antral'],['糜爛','erosion'],['腸化生＋切片','im'],['胃竇結節','nod'],['GAVE','gave'],['黃斑瘤＋切片','xan'],['門脈高壓','phg'],['異位胃黏膜','ectopic']],
  gtype:[['慢性','chronic'],['萎縮性','atrophic'],['膽汁逆流','bile'],['出血性','hem']],
  kt:egdSame(['C-1','C-2','C-3','O-1','O-2','O-3']),
  gvar:egdSame(['GOV1','GOV2','IGV1','IGV2']),
  angio:EGD_STO, rugae:EGD_STO.filter(function(o){return !/^(antrum|pylorus|angularis)$/.test(o[1]);}).concat([['胃竇','antrum']]),
  op:[["Billroth II",'BII'],['Roux-en-Y','ROUX']],
  duo0:[['正常','1']],
  duo:[['球部變形','deform'],['十二指腸炎','duodenitis'],['憩室 JPDD','jpdd']],
  rut:[['陽性','POSITIVE'],['陰性','negative']],
  fb:[['Snare','snare'],['Alligator','alligator forceps']],
  heal:[['Epinephrine','epi'],['Hemoclip','clip'],['Heater probe','heat'],['APC','apc']],
  band:[['橡皮筋結紮','1']],
  inc:[['食物殘留','food stasis'],['準備不佳','unsatisfied preparation'],['血液殘留','bloody content stasis'],['無法耐受','patient intolerance']],
  emr:[['EMR 術式說明','1']],
  reco:[['等病理','pend'],['常規追蹤','fu'],['除菌＋追蹤','hp'],['PPI＋8 週追蹤','ppi'],['Barrett 追蹤','bar'],['轉院','tr']],
  'l-kind':[['瘜肉','polyp'],['潰瘍','ulcer'],['黏膜下病灶','sml'],['黏膜病灶','eml'],['乳突瘤','pap'],['疑似惡性','mal']],
  'l-cm':egdSame(['0.2','0.3','0.4','0.5','0.6','0.8','1.0','1.2','1.5','2.0']),
  'l-wall':[['前壁','anterior wall'],['後壁','posterior wall'],['大彎','greater curvature side'],['小彎','lesser curvature side']],
  'l-paris':['0-Ip','0-Isp','0-Is','0-IIa','0-IIb','0-IIc','0-III'].map(function(x){return [x.slice(2),x];}),
  'l-forrest':egdSame(['Ia','Ib','IIa','IIb','IIc','III']),
  'l-form':[['半圈潰瘍','semi'],['進行性','adv'],['狹窄','steno'],['皺襞集中','inf']],
  'l-tx':[['切片','biopsy'],['Bite-on-bite','bite-on-bite biopsy'],['Cold snare','cold snare polypectomy'],['Hot snare','hot snare polypectomy'],
    ['EMR','Endoscopic mucosal resection(EMR)'],['Jumbo forceps','en-bloc polypectomy (jumbo forceps)'],['未處理','none']],
  'l-hs':[['Hemoclip','hemostasis with hemoclip'],['注射','hemostasis with injection therapy'],['Heater probe','hemostasis with heater probe']]
};
var EGD_PARIS={'0-Ip':'pedunculated','0-Isp':'semi-pedunculated','0-Is':'sessile, broad-based','0-IIa':'flat and elevated','0-IIb':'completely flat','0-IIc':'superficially depressed','0-III':'excavated/ulcerated'};
var EGD_ORGAN={eso:'Esophageal',sto:'Gastric',duo:'Duodenal'};
/* tx：可用處置；on：可用的器官 */
var EGD_KIND={
  polyp:{zh:'瘜肉',one:'polyp',many:'polyps',tx:['biopsy','none'].concat(CFS_CUT)},
  ulcer:{zh:'潰瘍',one:'ulcer',many:'ulcers',tx:['biopsy','none']},
  sml:{zh:'黏膜下病灶',one:'submucosal lesion',many:'submucosal lesions',tx:['biopsy','bite-on-bite biopsy','none']},
  eml:{zh:'黏膜病灶',one:'mucosal lesion',many:'mucosal lesions',tx:['biopsy','none'].concat(CFS_CUT),on:['eso']},
  pap:{zh:'乳突瘤',one:'papilloma',many:'papillomas',tx:['biopsy','none'].concat(CFS_CUT),on:['eso']},
  mal:{zh:'疑似惡性',one:'cancer',many:'cancer',tx:['biopsy','none'],on:['eso','sto']}
};

/* ── 固定片語：代號 → [發現, 印象]（印象空白＝不進印象） ── */
var EGD_ESO_OK='No obvious mucosa lesion nor mass along the lumen. The squamous columnar junction is at 40cm level from incisor.';
var EGD_SQ=' at squamous columnar junction ';
var EGD_LA={
  A:'Mucosal breaks < 5 mm'+EGD_SQ+'that do not extend between the tops of two mucosal folds.',
  B:'Mucosal breaks > 5 mm'+EGD_SQ+'that do not extend between the tops of two mucosal folds.',
  C:'Mucosal breaks'+EGD_SQ+'that are continuous between the tops of two mucosal folds but which involve less than 75% of the circumference.',
  D:'Mucosal breaks'+EGD_SQ+'which involve at least 75% of the circumference.'};
var EGD_ESO={
  mild:['Mild esophagitis without definite mucosal break.','Mild esophagitis'],
  glyco:['Multiple small whitish patches along the lumen, favor glycogenic acanthosis.','Esophageal glycogenic acanthosis'],
  eoe:['Inflamed esophagus with poor contraction, suspect eosinophilic esophagitis.','Eosinophilic esophagitis'],
  ring:['Schatzki ring','Schatzki ring'], stricture:['esophageal stricture','Esophageal stricture'], web:['esophageal web','Esophageal web']};
var EGD_VAR={F1:'tortuous',F2:'nodular',F3:'tumorous'};
var EGD_CAUS={'0':'Normal mucosa',I:'Edema and erythema of the mucosa',IIA:'Hemorrhage, erosions, blisters, superficial ulcers',IIB:'Circumferential lesions',
  IIIA:'Focal deep gray or brownish-black ulcers',IIIB:'Extensive deep gray or brownish-black ulcers',IV:'Perforation'};
var EGD_KODSI={I:'few raised white plaques up to 2mm',II:'multiple raised white plaques >2mm, without ulceration',III:'confluent, linear and nodular elevated plaques with ulceration',
  IV:'grade III + increased mucosa friability, occasional lumen narrowing'};
var EGD_EJ={
  b1:["suspected short-segment Barrett's esophagus (<3cm)","Barrett's short (<3cm)"], b2:["suspected long-segment Barrett's esophagus (≥3cm)","Barrett's long (≥3cm)"],
  hh1:['small hiatal hernia (<3cm)',''], hh2:['hiatal hernia (≥3cm)',''], close:['cardia closes well','']};
var EGD_LUMEN='Clear lumen with good contraction and insufflation.';
var EGD_GAS={
  antral:['Erythematous mucosa over antrum and body. No obvious ulcer nor mass.','Antral gastritis'],
  erosion:['Multiple scattered flat or raised erosions over reddish mucosa at antrum.','Gastric erosions'],
  im:['Reddish uneven mucosa with pitting and gyrus-like pattern under NBI, angularis and antrum, suspect intestinal metaplasia, s/p biopsy.','Chronic gastritis with suspicious intestinal metaplasia, s/p biopsy'],
  nod:['Reddish antral nodularity mucosal change (H. pylori-associated).','Antral nodularity (H. pylori)'],
  gave:['Erythematous radial stripes over the antrum and the pylorus, resembling the rind of a watermelon, compatible with gastric antral vascular ectasia.','Gastric antral vascular ectasia (GAVE)'],
  phg:['Snake-skin like mucosal pattern over antrum and low body.','Portal hypertensive gastropathy'],
  ectopic:['Pepper and salt like mucosal pattern with polyps formation at antrum, GC side, favor ectopic gastric mucosa.','Ectopic gastric mucosa'],
  chronic:['Reddish uneven mucosa over antrum and low body.','Chronic gastritis'],
  atrophic:['Thinning with discoloration mucosa over (antrum and low body) with increased visibility of vessels and loss of gastric folds after adequate inspiration.','Atrophic gastritis'],
  bile:['Much bile reflux with hyperemic mucosa over antrum and low body.','Bile reflux gastritis'],
  hem:['Reddish spots with much hematin clots and erythematous patches on mucosa over antrum and body.','Hemorrhagic gastritis']};
var EGD_GVAR={GOV1:'Tortuous gastric varices along the lesser curvature.',GOV2:'Tortuous gastric varices along the greater curvature extending toward the gastric fundus.',
  IGV1:'Tortuous isolated cluster of gastric varices in the gastric fundus.',IGV2:'Tortuous gastric varices occur in the other part than gastric fundus.'};
var EGD_OP={
  BII:['Status post subtotal gastrectomy. Some bile juice retained in the stomach. Reddish mucosa with edema over the remain stomach. Patent afferent & efferent loop. No mass or ulcer noted at the anastomosis site & saddle.',
    "Status post subtotal gastrectomy + Billroth's II anastomosis. Stoma gastritis."],
  ROUX:['Post radical gastrectomy with Roux-en-Y double tract reconstruction (esophagojejunostomy and gastrojejunostomy) with several retained stitches over anastomosis. The efferent loop is patent. The end of afferent loop can be reached.',
    'Status post radical gastrectomy with Roux-en-Y double tract reconstruction (esophagojejunostomy and gastrojejunostomy) with retained stitches.']};
var EGD_DUO_OK='No active mucosal lesion nor mass of the bulb. Negative findings of the proximal 2nd portion. (papilla not approachable)';
var EGD_DUO={
  deform:['Duodenal ulcer scar with bulb deformity.','Bulb deformity'], duodenitis:['Multiple reddish spots and erosions at bulb.','Duodenitis'],
  jpdd:['A diverticulum was noted near major papilla (with food stasis inside), favor juxtapapillary diverticulum.','Juxtapapillary diverticulum (JPDD)']};
var EGD_RECO={
  pend:'Pending pathology report.', fu:'Routine follow-up as clinically indicated.',
  hp:'H. pylori eradication therapy recommended. Follow-up EGD after treatment completion.',
  ppi:'PPI therapy recommended. Follow-up EGD in 8 weeks to assess healing.',
  bar:"Barrett's esophagus surveillance endoscopy recommended per guidelines.",
  tr:'Transfer to hospital for further evaluation and management.'};

/* ── 狀態 ── */
var EGD_LISTS=['ind','pre','eso','ej','sto','angio','rugae','duo','heal','inc'];
var EGD_ESEM=['hd','gej','scj','prox','c','m'];
var EGD_NOTES=['eot-esoph','eot-ej','eot-stomach','eot-duo','eot-eoth','eot-ereco','ind-free-egd'];
function egdBlank(){
  return {ind:[],pre:EGD_PRE.slice(),prep:'Adequate prep',sed:'Without sedation',eso:[],la:'',evar:'',caus:'',hsv:'',can:'',kodsi:'',ej:[],
    lumen:true,sto:[],gtype:'',kt:'',gvar:'',angio:[],rugae:[],op:'',duo:[],rut:'',inc:[],emr:false,fb:'',heal:[],band:false,
    dose:{epi:'6',clipN:'1',heatJ:'30',apcW:'60',apcL:'1.5',band:'3',opx:'',in1:'',in2:'',xan:'',hd:'',gej:'',scj:'',prox:'',c:'',m:''},
    les:[],cur:-1,reco:{},manual:{}};
}
var egdS=egdBlank(), egdBlocked=false, egdForce=false;
function egdFresh(){
  return !egdBlocked && JSON.stringify(egdS)===JSON.stringify(egdBlank()) && EGD_NOTES.every(function(id){ var e=gEl(id); return !e||!e.value.trim(); });
}
function egdPut(o){ Object.keys(egdS).forEach(function(k){ delete egdS[k]; }); Object.assign(egdS,o); }
function egdOrgan(loc){ var s=EGD_SEG.filter(function(x){return x[1]===loc;})[0]; return s?s[2]:''; }
function egdIn(org){ return egdS.les.filter(function(l){ return (egdOrgan(l.loc)||l.org||'sto')===org; }); }
function egdEsoAny(){ var S=egdS; return !!(S.eso.length||S.la||S.evar||S.caus||S.hsv||S.can||S.kodsi); }
function egdStoAny(){ var S=egdS; return !!(S.sto.length||S.gtype||S.gvar||S.angio.length||S.rugae.length); }
function egdNormal(org){
  if(egdIn(org).length) return false;
  return org==='eso'?!egdEsoAny():org==='sto'?!egdStoAny()&&!egdS.op:!egdS.duo.length&&!egdS.op;
}

function egdPicked(k){
  var S=egdS, L=S.les[S.cur]||{};
  if(k==='eso0'||k==='sto0'||k==='duo0') return egdNormal(k.slice(0,3))?['1']:[];
  if(k==='lumen'||k==='emr'||k==='band') return S[k]?['1']:[];
  if(k==='reco') return Object.keys(S.reco).filter(function(x){return S.reco[x];});
  if(k==='l-hs') return L.hs||[];
  if(k.indexOf('l-')===0) return [L[k.slice(2)]];
  return Array.isArray(S[k])?S[k]:[S[k]];
}
/* 現在不適用的選項：停用，不隱藏，版面才不會跳 */
function egdOff(k,v){
  var S=egdS, L=S.les[S.cur], org;
  if(k==='eso0') return egdIn('eso').length>0;
  if(k==='sto0'||k==='duo0') return !!S.op||egdIn(k.slice(0,3)).length>0;
  if(k==='kt') return S.gtype!=='atrophic';
  if(k.indexOf('l-')!==0) return false;
  if(!L) return true;
  org=egdOrgan(L.loc)||L.org||'';
  if(k==='l-kind') return !!EGD_KIND[v].on&&EGD_KIND[v].on.indexOf(org)<0;
  if(k==='l-wall') return org!=='sto';
  if(k==='l-tx') return EGD_KIND[L.kind].tx.indexOf(v)<0;
  if(k==='l-hs') return L.kind==='sml';
  if(k==='l-paris') return L.kind!=='polyp'&&L.kind!=='eml';
  if(k==='l-forrest') return L.kind!=='ulcer';
  if(k==='l-form') return L.kind!=='mal'||(v==='steno'&&org!=='eso')||(v==='inf'&&org!=='sto');
  return false;
}
function egdClearSto(){ var S=egdS; S.sto=[]; S.gtype=S.kt=S.gvar=''; S.angio=[]; S.rugae=[]; }

function egdPick(k,v){
  var S=egdS, L=S.les[S.cur], i;
  if(egdOff(k,v)) return;
  if(k==='prep'||k==='sed') S[k]=v;                       // 一定有一個，不能取消
  else if(k==='lumen'||k==='emr'||k==='band') S[k]=!S[k];
  else if(k==='eso0'){ S.eso=[]; S.la=S.evar=S.caus=S.hsv=S.can=S.kodsi=''; }
  else if(k==='sto0') egdClearSto();
  else if(k==='duo0') S.duo=[];
  else if(k==='op'){
    S.op=S.op===v?'':v;
    if(S.op){ egdClearSto(); S.ej=[]; S.duo=[]; }
    S.lumen=!S.op;
  }
  else if(k==='ej'){ if(cfsFlip(S.ej,v)) [['b1','b2','esem'],['hh1','hh2']].forEach(function(g){ if(g.indexOf(v)>-1) cfsKeepOnly(S.ej,v,g); }); }
  else if(k==='la'){ S.la=S.la===v?'':v; if(S.la) cfsKeepOnly(S.eso,'',['mild']); }
  else if(k==='eso'){ if(cfsFlip(S.eso,v)&&v==='mild') S.la=''; }
  else if(k==='gtype'){ S.gtype=S.gtype===v?'':v; if(S.gtype!=='atrophic') S.kt=''; }
  else if(k==='reco'){ if(v==='pend') S.manual.pend=true; if(S.reco[v]) delete S.reco[v]; else S.reco[v]=true; }
  else if(k==='l-hs') cfsFlip(L.hs,v);
  else if(k==='l-kind'){ L.kind=v; egdFitKind(L); }
  else if(k.indexOf('l-')===0){ i=k.slice(2); L[i]=L[i]===v?'':v; if(i==='form') egdFitKind(L); }
  else if(EGD_LISTS.indexOf(k)>-1) cfsFlip(S[k],v);
  else S[k]=S[k]===v?'':v;
}
/* 換種類後，不適用的欄位一起清掉。惡性的大小與第二個距離只有部分型態用得到 */
function egdUse(l){
  var eso=(egdOrgan(l.loc)||l.org)==='eso', m=l.kind==='mal';
  return {cm:!m||l.form==='inf'||!l.form, lv:eso&&!(m&&l.form==='semi'), lv2:eso&&m&&l.form==='adv'};
}
function egdFitKind(L){
  if(L.kind!=='polyp'&&L.kind!=='eml') L.paris='';
  if(L.kind!=='ulcer') L.forrest='';
  if(L.kind!=='mal') L.form='';
  if(L.kind==='sml') L.hs=[];
  if(EGD_KIND[L.kind].tx.indexOf(L.tx)<0) L.tx='';
  var u=egdUse(L); if(!u.cm) L.cm=''; if(!u.lv) L.lv=''; if(!u.lv2) L.lv2='';
}
function egdNewLesion(loc){ return {kind:'polyp',loc:loc,wall:'',cm:'',lv:'',lv2:'',paris:'',forrest:'',form:'',tx:'',hs:[]}; }
function egdUnset(l){ return !l.wall&&!l.cm&&!l.lv&&!l.lv2&&!l.paris&&!l.forrest&&!l.form&&!l.tx&&!l.hs.length; }
function egdAddAt(loc){
  var S=egdS, L=S.les[S.cur], i;
  // 舊組合沒記部位的病灶，點同一個器官補上
  if(L&&!L.loc&&(!L.org||L.org===egdOrgan(loc))){ L.loc=loc; return; }
  for(i=0;i<S.les.length;i++) if(S.les[i].loc===loc&&egdUnset(S.les[i])){ S.cur=i; return; }
  S.les.push(egdNewLesion(loc)); S.cur=S.les.length-1;
}
/* 有切片或切除就預選「等病理」；手動點過的不再改 */
function egdAuto(){
  var S=egdS; if(S.manual.pend) return;
  var bx=S.les.some(function(l){return l.tx&&l.tx!=='none';})||S.hsv||S.can||S.kodsi||S.rugae.length||S.ej.indexOf('esem')>-1||S.sto.indexOf('im')>-1||S.sto.indexOf('xan')>-1;
  if(bx) S.reco.pend=true; else delete S.reco.pend;
}

/* ── 上消化道圖 ──
   [部位, 報告用字, 器官, 輪廓, 標籤 x, y, 編號起點 x, y, 往右 1 或往左 -1, 可用長度] */
var EGD_SEG=[
  ['上','upper third','eso','M127 4H163V29H127Z',145,22,112,17,-1,90],
  ['中','mid third','eso','M127 31H163V56H127Z',145,49,112,44,-1,90],
  ['下','lower third','eso','M127 58H163V82H127Z',145,76,112,71,-1,90],
  ['賁門','cardia','sto','M127 84H163L199 99L188 117L150 115Q139 98 127 84Z',166,108,121,98,-1,99],
  ['胃底','fundus','sto','M164 82Q174 32 223 28Q269 32 274 87L200 98Z',224,72,288,60,1,60],
  ['體上','high body','sto','M200 100L274 89Q278 104 277 117L158 133L151 117L189 119Z',224,117,292,103,1,56],
  ['體中','mid body','sto','M159 135L277 119Q277 135 271 151H164Z',222,145,292,133,1,56],
  ['體下','low body','sto','M200 153H270Q261 178 236 194L187 175Z',227,175,288,164,1,60],
  ['胃角','angularis','sto','M164 153H198L185 175L150 169Q161 163 164 153Z',176,170,146,146,-1,60],
  ['胃竇','antrum','sto','M150 171L185 177L235 196Q190 214 140 211L113 206V171Q134 173 150 171Z',150,197,130,224,1,110],
  ['幽門','pylorus','sto','M77 173L111 171V206L77 203Z',94,194,94,157,-1,0],
  ['球部','bulb','duo','M75 172V204Q58 212 46 208L20 206Q18 176 40 166Q60 162 75 172Z',49,192,64,148,-1,50],
  ['D2','2nd portion','duo','M20 208L46 210Q54 211 56 220V240H20Z',38,231,70,224,1,34]];
function egdMap(){
  var segs='', names='';
  EGD_SEG.forEach(function(s){
    segs+='<g class="cfs-seg egd-seg" data-eseg="'+s[1]+'" role="button" tabindex="0" aria-label="'+egdZh(s[1])+'：新增病灶"><path d="'+s[3]+'"/></g>';
    names+='<text x="'+s[4]+'" y="'+s[5]+'">'+s[0]+'</text>';
  });
  return '<svg viewBox="0 2 350 240" role="group" aria-label="上消化道圖">'+segs+'<g class="cfs-names">'+names+'</g><g id="egd-pts"></g></svg>';
}
function egdPoints(){
  return EGD_SEG.map(function(s){
    var here=[]; egdS.les.forEach(function(l,i){ if(l.loc===s[1]) here.push(i); });
    var gap=here.length>1?Math.min(24,s[9]/(here.length-1)):0;
    return here.map(function(i,n){
      var x=(s[6]+s[8]*gap*n).toFixed(1);
      return '<g class="cfs-pt'+(i===egdS.cur?' on':'')+'" data-ept="'+i+'"><circle cx="'+x+'" cy="'+s[7]+'" r="11"/><text x="'+x+'" y="'+(s[7]+6)+'">'+(i+1)+'</text></g>';
    }).join('');
  }).join('');
}
function egdZh(loc){
  var s=EGD_SEG.filter(function(x){return x[1]===loc;})[0];
  return !s?'部位沒填':s[2]==='eso'?'食道'+s[0]+'段':s[1]==='bulb'?'十二指腸球部':s[1]==='2nd portion'?'十二指腸第二部分':s[0];
}
function egdZhOf(k,v){ var o=EGD_OPT[k].filter(function(x){return x[1]===v;})[0]; return o?o[0]:''; }

/* ── 畫面 ── */
function egdBuild(){
  var pg=gEl('page-egd'); if(!pg) return;
  pg.querySelectorAll('[data-eg]').forEach(function(box){
    var k=box.dataset.eg, only=box.dataset.only, skip=box.dataset.skip;   // only、skip：同一組分兩處放
    function inList(s,v){ return s.split(' ').indexOf(v)>-1; }
    box.innerHTML=EGD_OPT[k].filter(function(o){return (!only||inList(only,o[1]))&&(!skip||!inList(skip,o[1]));}).map(function(o){
      return '<button type="button" class="ftag" data-ek="'+k+'" data-ev="'+escHtml(o[1])+'" aria-pressed="false">'+o[0]+'</button>';
    }).join('');
  });
  gEl('egd-map').innerHTML=egdMap();
}
function egdDraw(){
  var pg=gEl('page-egd'), S=egdS, L=S.les[S.cur]; if(!pg) return;
  var got={}, more=gEl('egd-more-ws'), moreOn=false;
  pg.querySelectorAll('[data-ek]').forEach(function(b){
    var k=b.dataset.ek, v=b.dataset.ev, on=(got[k]||(got[k]=egdPicked(k))).indexOf(v)>-1;
    b.classList.toggle('sel-ok',on); b.setAttribute('aria-pressed',on?'true':'false'); b.disabled=egdOff(k,v);
    if(on&&more.contains(b)) moreOn=true;
  });
  gEl('egd-pts').innerHTML=egdPoints();
  gEl('egd-list').innerHTML=S.les.map(function(l,i){
    var bits=[egdZhOf('l-wall',l.wall),l.cm&&l.cm+'cm',l.paris,l.forrest&&'Forrest '+l.forrest,egdZhOf('l-form',l.form),egdZhOf('l-tx',l.tx)].concat(l.hs.map(function(h){return egdZhOf('l-hs',h);})).filter(Boolean).join('・');
    return '<div class="cfs-li'+(i===S.cur?' on':'')+'"><button type="button" data-eli="'+i+'" aria-pressed="'+(i===S.cur)+'"><b>'+(i+1)+'</b><span>'+egdZh(l.loc)+' '+EGD_KIND[l.kind].zh+(bits?'・'+bits:'')+'</span></button>'+
      '<button type="button" class="cfs-del" data-edel="'+i+'" aria-label="刪除第 '+(i+1)+' 顆">✕</button></div>';
  }).join('');
  var box=gEl('egd-list'), on=box.querySelector('.on');
  if(on){ var t=on.offsetTop-box.offsetTop; if(t<box.scrollTop) box.scrollTop=t; else if(t+on.offsetHeight>box.scrollTop+box.clientHeight) box.scrollTop=t+on.offsetHeight-box.clientHeight; }
  var ed=gEl('egd-ed'), u=L?egdUse(L):{};
  ed.classList.toggle('off',!L); ed.classList.toggle('ulcer',!!L&&L.kind==='ulcer'); ed.classList.toggle('mal',!!L&&L.kind==='mal');
  gEl('egd-ed-t').textContent=L?'第 '+(S.cur+1)+' 顆 '+egdZh(L.loc):'點圖新增病灶';
  ['cm','lv','lv2'].forEach(function(k){ gEl('egd-l'+k).disabled=!u[k]; cfsSync('egd-l'+k,L&&L[k]||''); });
  pg.querySelectorAll('[data-ek="l-cm"]').forEach(function(b){ b.disabled=!u.cm; });
  Object.keys(S.dose).forEach(function(k){ cfsSync('egdn-'+k,S.dose[k]); });
  if(gEl('eot-eoth').value.trim()) moreOn=true;
  gEl('egd-more-btn').classList.toggle('sel-ok',moreOn);
  egdMark();
}
function egdChange(){ egdAuto(); egdDraw(); egdAutoPreview(); }

/* ── 報告文字 ── */
function egdAt(l){ return [l.loc||'__',l.wall].filter(Boolean).join(', '); }
function egdLesionText(l){
  var cm=(l.cm||'__')+'cm', eso=(egdOrgan(l.loc)||l.org)==='eso', lv=l.lv||'__', at=' at '+egdAt(l)+(eso&&l.lv?' ('+l.lv+'cm level)':''), p=l.paris, s;
  if(l.kind==='ulcer') s='One '+(l.forrest?'Forrest '+l.forrest+' ('+CFS_FORREST[l.forrest]+') ':'')+'ulcer around '+cm+at;
  else if(l.kind==='sml') s='One '+cm+' submucosal lesion with intact overlying mucosa'+at;
  else if(l.kind==='eml') s='One '+cm+(p?' Paris '+p:'')+' mucosal lesion with discoloration'+at;
  else if(l.kind==='pap') s='One '+cm+' whitish and wart-like projection polyp at esophagus, '+lv+'cm from incisor, favor papilloma';
  else if(l.kind==='mal'){
    if(l.form==='semi') s='One semi-circumferential ulcerative lesion with easy contact bleeding'+at;
    else if(l.form==='adv'&&eso) s='Long segment, ulcerative, punch-out esophageal tumor occupying 75% of the circumference, extending from '+lv+'cm level from incisor, cause lumen stenosis at '+(l.lv2||'__')+'cm level';
    else if(l.form==='adv') s='Large ulcerative mass with irregular border'+at+', suspect advanced gastric cancer';
    else if(l.form==='steno') s='Stenotic esophageal tumor at '+lv+'cm from incisor, scope could not pass';
    else if(l.form==='inf') s='One '+cm+' mucosal lesion with fold convergence and central depression'+at+', suspect malignancy Borrmann type 3';
    else s='One '+cm+' __ lesion'+at+', suspect malignancy';
  }
  else s='One '+cm+(p?' Paris '+p+' ('+EGD_PARIS[p]+')':'')+' polypoid lesion'+at;
  return [s,cfsTx(l)].filter(Boolean).join(', ');
}
function egdAnd(a){ return a.length>1?a.slice(0,-1).join(', ')+' and '+a[a.length-1]:a[0]; }
// 印象：同一種病灶合成一句，分級與處置都相同的部位寫在一起
function egdImpLesions(org){
  var ls=egdIn(org), kinds=[];
  ls.forEach(function(l){ if(kinds.indexOf(l.kind)<0) kinds.push(l.kind); });
  return kinds.map(function(k){
    var mine=ls.filter(function(l){return l.kind===k;}), g=[];
    mine.forEach(function(l){
      var tx=cfsTx(l), id=l.forrest+'|'+tx, x=g.filter(function(y){return y.id===id;})[0];
      if(!x) g.push(x={id:id,f:l.forrest,tx:tx,at:[]});
      if(!x.at.some(function(y){return y[0]===(l.loc||'__')&&y[1]===l.wall;})) x.at.push([l.loc||'__',l.wall]);
    });
    return EGD_ORGAN[org]+' '+(mine.length>1?EGD_KIND[k].many:EGD_KIND[k].one)+' '+g.map(function(x){
      // 只有一處用逗號接壁位；多處改用括號，逗號留給分隔部位
      var at=egdAnd(x.at.map(function(y){ return !y[1]?y[0]:x.at.length>1?y[0]+' ('+y[1]+')':y.join(', '); }));
      return [x.f&&'Forrest ('+x.f+')','at '+at,x.tx].filter(Boolean).join(' ');
    }).join('; ');
  });
}
/* 各段的 [發現, 印象] */
function egdTextEso(){
  var S=egdS, d=S.dose, out=[];
  function has(k){ return S.eso.indexOf(k)>-1; }
  if(has('esx')) out.push(['Status post partial esophagectomy with suture stitches retention and anastomosis site at '+(d.opx||'__')+'cm from incisor.','Status post partial esophagectomy with gastric pulled-up']);
  if(S.la) out.push([EGD_LA[S.la],'Reflux esophagitis LA grade '+S.la]);
  Object.keys(EGD_ESO).forEach(function(k){ if(has(k)) out.push(EGD_ESO[k]); });
  if(S.evar) out.push(['Varices, '+EGD_VAR[S.evar]+', color blue, location inferior, without red color sign, without active bleeding.','Esophageal varices ('+S.evar+')']);
  if(S.caus) out.push(['Esophageal caustic injury, Zargar classification grade '+S.caus+': '+EGD_CAUS[S.caus]+'.','Esophageal caustic injury (Zargar grade '+S.caus+')']);
  if(S.hsv) out.push(['Several circumferential ulcers at '+S.hsv+' esophagus, suspect atypical infection related (ex HSV, CMV), s/p biopsy.','Atypical infection (HSV/CMV), s/p biopsy']);
  if(S.can||S.kodsi) out.push(['Multiple small white plaques'+(S.kodsi?' ('+EGD_KODSI[S.kodsi]+')':'')+' along the '+(S.can||'__')+' esophageal lumen, suspect esophageal candidiasis, s/p biopsy.',"Esophageal candidiasis, KODSI's grade "+(S.kodsi||'__')+', s/p biopsy']);
  if(has('inlet')) out.push(['One '+(d.in1||'__')+'cm salmon-colored mucosa patch at '+(d.in2||'__')+'cm level from incisor, favor ectopic gastric mucosa.','Esophageal cervical inlet patch']);
  return out;
}
function egdTextEj(){
  var S=egdS, d=S.dose, out=[];
  Object.keys(EGD_EJ).forEach(function(k){ if(S.ej.indexOf(k)>-1) out.push(EGD_EJ[k]); });
  if(S.ej.indexOf('esem')>-1) out.push(['The hiatus diaphragmaticus is at '+(d.hd||'__')+'cm level.\nThe gastroesophageal junction is at '+(d.gej||'__')+'cm level.\nThe displacement of squamocolumnar junction is at '+(d.scj||'__')+
    'cm level.\nThe most proximal circumferential extent of suspect columnar metaplasia is at '+(d.prox||'__')+'cm level.\nBiopsy was taken under NBI guidance.',
    'Endoscopically suspected esophageal (columnar) metaplasia, Prague C'+(d.c||'__')+'M'+(d.m||'__')+', s/p biopsy under NBI guidance']);
  return out;
}
function egdTextSto(){
  var S=egdS, out=[];
  if(S.op) out.push(EGD_OP[S.op]);
  if(S.gtype){
    var g=EGD_GAS[S.gtype].slice();
    if(S.kt){ g[0]=g[0].replace(/\.$/,'')+'; endoscopic atrophic border Kimura-Takemoto '+S.kt+' ('+(S.kt.charAt(0)==='C'?'closed':'open')+' type).'; g[1]+=' (Kimura-Takemoto '+S.kt+')'; }
    out.push(g);
  }
  ['antral','erosion','im','nod'].forEach(function(k){ if(S.sto.indexOf(k)>-1) out.push(EGD_GAS[k]); });
  if(S.angio.length) out.push(['Round reddish mucosal vasculature lesions at '+egdAnd(S.angio)+', suspect angiodysplastic lesion.','Angiodysplastic lesion, '+egdAnd(S.angio)]);
  if(S.gvar) out.push([EGD_GVAR[S.gvar],'Gastric varices, '+S.gvar]);
  if(S.rugae.length) out.push(['Giant gastric rugae over '+egdAnd(S.rugae)+' was noted under full insufflation, r/o infiltrative disease, s/p biopsy.','Giant gastric rugae, r/o infiltrative disease (r/o adenocarcinoma or lymphoma), post biopsy']);
  if(S.sto.indexOf('gave')>-1) out.push(EGD_GAS.gave);
  if(S.sto.indexOf('xan')>-1) out.push(['Small '+(S.dose.xan||'__')+'cm yellow nodules in the gastric fundus, s/p biopsy.','Gastric xanthoma s/p biopsy']);
  ['phg','ectopic'].forEach(function(k){ if(S.sto.indexOf(k)>-1) out.push(EGD_GAS[k]); });
  return out;
}
function egdTextOth(){
  var S=egdS, d=S.dose, out=[], f=[], m=[], ok='The patient tolerated procedure well without immediate complication.', n;
  function has(k){ return S.heal.indexOf(k)>-1; }
  if(S.rut) out.push(['Rapid Urease Test for H. pylori: '+S.rut+'.','Rapid Urease Test: '+S.rut]);
  if(S.emr) out.push([CFS_EMR,'EMR']);
  if(S.fb) out.push(['The target was grasped by ('+S.fb+') following overtube insertion. It was retrieved successfully with the over tube method. '+ok,'Foreign body retrieval']);
  if(has('epi')){ f.push('Epinephrine (1:10000, total '+(d.epi||'__')+'mL) was locally injected into the submucosa layer closing upon the bleeder.'); m.push('epinephrine injection'); }
  if(has('clip')){ n=d.clipN||'__'; f.push(n==='1'?'Hemoclip was applied for the lesion.':n+' hemoclips were applied for the lesion.'); m.push(n==='1'?'hemoclip':'hemoclips'); }
  if(has('heat')){ f.push('Heater probe '+(d.heatJ||'__')+'J was used for thermocoagulation at oozing area.'); m.push('heater probe'); }
  if(has('apc')){ f.push('Argon-Plasma Coagulation(APC) probe at '+(d.apcW||'__')+'W power and '+(d.apcL||'__')+'L/min gas flow to the bleeder. Probe held close to the mucosal surface without direct contact.'); m.push('APC'); }
  if(f.length) out.push([f.join(' ')+' '+ok,'Endoscopic hemostasis with '+m.join(' + ')]);
  if(S.band){ n=d.band||'__'; out.push(['I applied '+n+' rubber band'+(n==='1'?'':'s')+' to the target lesion by Speedband Superview Super 7 multiple-band ligator device. '+ok,'Band ligation therapy']); }
  if(S.inc.length) out.push(['Incomplete study due to '+S.inc.join(', ')+'.','Incomplete study']);
  return out;
}
var egdGen=null;   // 最後一次寫進報告框的文字，用來判斷手動改過之後又選了別的
function egdAutoPreview(){
  var out=gEl('egd-rtxt'); if(!out||!gEl('egd-more-btn')) return;
  egdBlocked=false;
  out.value=egdGen=egdText(); delete egdS.stale;
  gEl('egd-rpt').classList.add('vis');
}
function egdStale(){
  var now=egdText();
  if(egdGen==null){ if(egdS.stale) return true; egdGen=now; }
  if(now!==egdGen) egdS.stale=true; else delete egdS.stale;
  return !!egdS.stale;
}
function egdText(){
  var S=egdS;
  function val(id){ return (gEl(id)||{value:''}).value.trim(); }
  function note(k){ return oneLine(val('eot-'+k)); }
  function col(a,i){ return a.map(function(x){return x[i];}).filter(Boolean); }
  var chk=(gEl('egd-ptchk')||{}).checked, n=val('egd-n')||'—', d=val('egd-d')||'—', doc=val('egd-doc')||'—';
  var ind=S.ind.concat(val('ind-free-egd')||[]).join('; ');
  var te=egdTextEso(), tj=egdTextEj(), ts=egdTextSto(), td=S.duo.map(function(k){return EGD_DUO[k];}), to=egdTextOth();
  var ne=note('esoph'), nj=note('ej'), ns=note('stomach'), nd=note('duo'), no=note('eoth');
  var hasD=td.length||egdIn('duo').length||nd;

  // ESEM 會另外寫鱗柱狀上皮交界的位置，正常句的 40cm 就不再寫，免得前後不一
  var esoOk=S.ej.indexOf('esem')>-1?EGD_ESO_OK.split('. ')[0]+'.':EGD_ESO_OK;
  var eso=(egdNormal('eso')?[esoOk]:[]).concat(col(te,0),egdIn('eso').map(egdLesionText),ne||[]);
  var ej=col(tj,0).concat(nj||[]);
  var sto=(S.lumen?[EGD_LUMEN]:[]).concat(egdNormal('sto')?['stomach mucosa normal']:[],col(ts,0),egdIn('sto').map(egdLesionText),ns||[]);
  if(!S.lumen&&egdNormal('sto')) sto[0]='Stomach mucosa normal. No ulcer or mass';
  var duo=S.op&&!hasD?[]:(egdNormal('duo')?[EGD_DUO_OK]:[]).concat(col(td,0),egdIn('duo').map(egdLesionText),nd||[]);
  var oth=col(to,0).concat(no||[]);

  var imp=[].concat(col(te,1),egdImpLesions('eso'),ne||[],col(tj,1),nj&&!isNormalText(nj)?[nj]:[],
    col(ts,1),egdImpLesions('sto'),ns||[],col(td,1),egdImpLesions('duo'),nd||[],col(to,1),no||[]
  ).map(function(s){ var t=s.trim().replace(/[.!?]+$/,''); return t.charAt(0).toUpperCase()+t.slice(1); });

  var rec=Object.keys(EGD_RECO).filter(function(k){return S.reco[k];}).map(function(k){return EGD_RECO[k];}).concat(recoText(val('eot-ereco'))||[]);
  var lines=['ESOPHAGOGASTRODUODENOSCOPY (EGD) REPORT'];
  if(chk&&(n!=='—'||d!=='—'||doc!=='—')) lines.push(['Patient: '+n,'Date: '+d,'Physician: '+doc].join('  '));
  if(ind) lines.push('Indication: '+ind);
  lines.push('','PREPARATION:');
  if(S.pre.length) lines.push('* Pre-medication: '+EGD_OPT.pre.map(function(o){return o[1];}).filter(function(v){return S.pre.indexOf(v)>-1;}).join('; '));
  lines.push('* Preparation: '+[S.prep,S.sed].join('; '),'','FINDINGS:');
  var i=1;
  [['Esophagus',eso],['Esophago-gastric junction',ej],['Stomach',sto],['Duodenum',duo],['Others',oth]].forEach(function(x){
    if(x[1].length) lines.push(i+++'. '+x[0]+': '+ensureDot(joinSemi(x[1])));
  });
  lines.push('','IMPRESSION:',imp.length?imp.join('. ')+'.':'No significant abnormality detected on upper endoscopy.');
  if(rec.length) lines.push('','RECOMMENDATION:',rec.join(' '));
  return lines.join('\n');
}

/* ── 沒填的項目：req 會先擋複製，其他只提醒 ── */
function egdMissing(){
  var S=egdS, d=S.dose, req=[], tip=[];
  function add(a,msg,go){ a.push({msg:msg,go:go,req:a===req}); }
  function num(k,msg){ if(!d[k]) add(req,msg,'#egdn-'+k); }
  if(S.eso.indexOf('esx')>-1) num('opx','吻合口距門齒');
  if(S.eso.indexOf('inlet')>-1){ num('in1','Inlet patch 大小'); num('in2','Inlet patch 距門齒'); }
  if(S.can&&!S.kodsi) add(req,'念珠菌 KODSI 分級','kodsi');
  if(S.kodsi&&!S.can) add(req,'念珠菌部位','can');
  if(S.ej.indexOf('esem')>-1) [['hd','橫膈裂孔'],['gej','胃食道交界'],['scj','鱗柱交界'],['prox','環狀近端'],['c','Prague C'],['m','Prague M']].forEach(function(x){ num(x[0],'ESEM '+x[1]); });
  if(S.sto.indexOf('xan')>-1) num('xan','黃斑瘤大小');
  if(S.angio.indexOf('__')>-1) add(req,'血管病灶部位','angio');
  if(S.rugae.indexOf('__')>-1) add(req,'皺襞粗大部位','rugae');
  if(S.heal.indexOf('epi')>-1) num('epi','Epinephrine 劑量');
  if(S.heal.indexOf('clip')>-1) num('clipN','Hemoclip 個數');
  if(S.heal.indexOf('heat')>-1) num('heatJ','Heater probe 焦耳');
  if(S.heal.indexOf('apc')>-1){ num('apcW','APC 瓦數'); num('apcL','APC 流量'); }
  if(S.band) num('band','橡皮筋條數');
  S.les.forEach(function(l,i){
    var n='第 '+(i+1)+' 顆 '+egdZh(l.loc)+'：', g=i+':', u=egdUse(l), org=egdOrgan(l.loc);
    if(!l.loc) add(req,'第 '+(i+1)+' 顆：部位',g+'loc');
    if(l.kind==='mal'&&!l.form) add(req,n+'型態',g+'l-form');
    if(u.cm&&!l.cm) add(req,n+'大小',g+'#egd-lcm');
    if(!l.lv&&(l.kind==='pap'||(l.kind==='mal'&&u.lv&&l.form))) add(req,n+'距門齒',g+'#egd-llv');
    if(u.lv2&&!l.lv2) add(req,n+'狹窄處距門齒',g+'#egd-llv2');
    if(!l.tx) add(req,n+'處置',g+'l-tx');
    if(org==='sto'&&!l.wall&&l.loc!=='pylorus') add(tip,n+'壁位',g+'l-wall');
    if((l.kind==='polyp'||l.kind==='eml')&&!l.paris) add(tip,n+'Paris',g+'l-paris');
    if(l.kind==='ulcer'&&!l.forrest) add(tip,n+'Forrest',g+'l-forrest');
  });
  if(S.gtype==='atrophic'&&!S.kt) add(tip,'萎縮範圍 Kimura','kt');
  if(!S.ind.length&&!gEl('ind-free-egd').value.trim()) add(tip,'適應症','ind');
  return req.concat(tip);
}
/* 沒填的欄位加底色：只改底色，不動版面。其他顆的欄位不在畫面上，改標在清單那一列 */
function egdMark(){
  var pg=gEl('page-egd'); if(!pg) return;
  var want=[];
  if(!egdFresh()&&!egdEdited()) egdMissing().forEach(function(x){
    var m=x.go.match(/^(\d+):(.+)$/), k=m?m[2]:x.go;
    if(m){
      var li=pg.querySelector('[data-eli="'+m[1]+'"]'); if(li) want.push(li.parentNode);
      if(+m[1]!==egdS.cur||k==='loc') return;
    }
    want.push(egdSpot(k));
  });
  pg.querySelectorAll('.cfs-need').forEach(function(e){ if(want.indexOf(e)<0) e.classList.remove('cfs-need'); });
  want.forEach(function(e){ if(e) e.classList.add('cfs-need'); });
}
function egdSpot(k){
  if(k.charAt(0)==='#') return k==='#egd-lcm'?gEl('egd-lcm').closest('.cfs-row'):gEl(k.slice(1)).closest('.cfs-num');
  var g=gEl('page-egd').querySelector('[data-eg="'+k+'"]');
  return g&&(g.closest('.cfs-row')||g);
}
function egdEdited(){ var r=gEl('egd-rpt'); return !!r&&r.classList.contains('edited'); }
// 複製前：還有必填沒填就先不複製，列出「仍要複製」。手改過的報告不擋
function egdHold(){
  if(egdEdited()||egdForce) return false;
  var n=egdMissing().filter(function(x){return x.req;}).length; if(!n) return false;
  egdBlocked=true; repWarn('egd');
  rdToast('還有 '+n+' 項沒填，沒有複製','warn');
  return true;
}
function egdMoreOpen(){ var p=gEl('egd-more-ws'); if(p.style.display==='none'||p.classList.contains('pop-min')) gEl('egd-more-btn').click(); }
function egdGo(go){
  if(go==='force'){ egdForce=true; try{ copyRpt('egd-rtxt'); }finally{ egdForce=false; } egdBlocked=false; repWarn('egd'); return; }
  var m=go.match(/^(\d+):(.+)$/), el;
  if(m){ egdS.cur=+m[1]; egdDraw(); go=m[2]; }
  if(go==='loc') el=gEl('egd-map').querySelector('.egd-seg');
  else el=go.charAt(0)==='#'?gEl(go.slice(1)):gEl('page-egd').querySelector('[data-ek="'+go+'"]:not(:disabled)');
  if(!el) return;
  if(gEl('egd-more-ws').contains(el)) egdMoreOpen();
  el.scrollIntoView({block:'nearest'}); el.focus({preventScroll:true});
  var row=el.closest('.cfs-row')||el.closest('.cfs-chips')||el;
  row.classList.add('cfs-ask'); setTimeout(function(){ row.classList.remove('cfs-ask'); },1600);
}

/* ── 操作 ── */
function egdLive(e,sel){ var t=e.target.closest&&e.target.closest(sel); return t&&t.closest('#page-egd')?t:null; }
function egdAct(e){
  var t, S=egdS, look=false;
  if((t=egdLive(e,'[data-ek]'))) egdPick(t.dataset.ek,t.dataset.ev);
  else if((t=egdLive(e,'[data-edel]'))){
    var i=+t.dataset.edel; S.les.splice(i,1);
    if(S.cur>i||S.cur>=S.les.length) S.cur--;
  }
  else if((t=egdLive(e,'[data-eli],[data-ept]'))){ S.cur=+(t.dataset.eli||t.dataset.ept); look=true; }
  else if((t=egdLive(e,'[data-eseg]'))) egdAddAt(t.dataset.eseg);
  else return;
  if(look) egdDraw(); else egdChange();
}
var egdLast='';   // 同一個選項或同一段連點兩下，第二下不算
RD.addEventListener('click',function(e){
  var t=egdLive(e,'[data-ek],[data-eseg]'), k=t?(t.dataset.eseg||t.dataset.ek+'|'+t.dataset.ev):'';
  if(k&&e.detail>1&&k===egdLast) return;
  egdLast=k; egdAct(e);
});
RD.addEventListener('keydown',function(e){
  if((e.key!=='Enter'&&e.key!==' ')||e.isComposing||e.ctrlKey||!egdLive(e,'[data-eseg]')) return;
  e.preventDefault(); e.stopPropagation(); egdAct(e);
});
RD.addEventListener('input',function(e){
  var t=egdLive(e,'input,textarea'); if(!t) return;
  var id=t.id, m=id.match(/^egd-l(cm|lv|lv2)$/), L=egdS.les[egdS.cur];
  if(m){ if(L) L[m[1]]=cfsNum(t.value,m[1]==='cm'); }
  else if(/^egdn-/.test(id)){
    egdS.dose[id.slice(5)]=cfsNum(t.value,false);
    if(EGD_ESEM.indexOf(id.slice(5))>-1&&t.value.trim()&&egdS.ej.indexOf('esem')<0) egdPick('ej','esem');   // 先填數字也算選了 ESEM
  }
  else if(EGD_NOTES.indexOf(id)<0) return;
  egdChange();
});

/* ── 初始、清空、側欄 ── */
function egdInit(){ egdPut(egdBlank()); egdBuild(); egdDraw(); egdAutoPreview(); }
function egdClear(){
  EGD_NOTES.concat('egd-rtxt').forEach(function(id){ var e=gEl(id); if(e) e.value=''; });
  var p=gEl('egd-more-ws'); if(p) p.style.display='none';
  egdInit();
  clearPatientBar('egd');
  draftClear();
}
function egdMore(){ panelFlip('egd-more-ws'); }
function egdScroll(id){
  if(id==='eoth'){ egdMoreOpen(); return; }   // 其他處置在「更多」裡
  var el=gEl('esec-'+id); if(el) el.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function egdGenerate(){
  egdAutoPreview();
  repReveal(gEl('egd-rtxt'));
  var bi=gEl('egd-bi'), bt=gEl('egd-bt');
  if(bi) bi.textContent='✓'; if(bt) bt.textContent='已更新';
  setTimeout(function(){ if(bi)bi.textContent='↻'; if(bt)bt.textContent='重新產生報告'; },1200);
}

/* ── 舊的常用組合（egdSel 那一套變數）轉成 egdS ── */
var EGD_OLD_PRE={'Simethicone (20mg/mL) 5mL PO':EGD_PRE[0],'Hyoscine (Scopolamine) 20mg IV slowly':EGD_PRE[2]};
var EGD_OLD_ML={eulcer:['eso','ulcer'],epolyp:['eso','polyp'],esml:['eso','sml'],eeml:['eso','eml'],ulcer:['sto','ulcer'],gpolyp:['sto','polyp'],gsml:['sto','sml'],
  dulcer:['duo','ulcer'],dpolyp:['duo','polyp'],dsml:['duo','sml']};
function egdFromOld(c){
  var v=c.v||{}, sel=v.egdSel||{}, S=egdBlank(), txt={}, old={};
  function arr(k){ return sel[k]||[]; }
  function known(k,x){ return EGD_OPT[k].some(function(o){return o[1]===x;}); }
  function has(k,re){ return arr(k).some(function(x){return re.test(x);}); }
  function pickText(k,map,to){ Object.keys(map).forEach(function(id){ if(arr(k).indexOf(map[id][0])>-1) to.push(id); }); }
  function third(x){ return (String(x||'').match(/upper|mid|lower/)||[''])[0].replace(/.+/,'$& third'); }
  (c.d||[]).forEach(function(x){
    var id=(x.s||'').split('|')[1]||'', a=x.a||{}, val=x.t!=null?x.t:a.value;
    if(/^SPAN\|/.test(x.s)&&known('ind',id)&&/(^| )sel( |$)/.test(a['class']||'')) S.ind.push(id);
    if(val==null) return;
    old[id]=val;
    if(EGD_NOTES.indexOf(id)>-1) txt[id]=val;
  });
  function num(key,id){ if(old[id]!=null) S.dose[key]=old[id]; }

  S.pre=arr('prep').map(function(x){return EGD_OLD_PRE[x]||x;}).filter(function(x){return known('pre',x);});
  if(has('prep',/^fair/i)) S.prep='Fair prep';
  if(has('prep',/conscious sedation/i)) S.sed='Conscious sedation';

  pickText('esoph',EGD_ESO,S.eso);
  if(has('esoph',/^__ESOPHX__/)){ S.eso.push('esx'); num('opx','esophx-cm'); }
  if(has('esoph',/^__INLET__/)){ S.eso.push('inlet'); num('in1','inlet-cm1'); num('in2','inlet-cm2'); }
  Object.keys(EGD_LA).forEach(function(k){ if(arr('esoph').indexOf(EGD_LA[k])>-1) S.la=k; });
  if(!S.la&&EGD_LA[v.laGrade]) S.la=v.laGrade;
  S.evar=v.varicesForm||''; S.caus=v.causticGrade||'';
  if(v.eatypType==='hcmv') S.hsv=third(v.hcmvLoc)||'__';
  if(v.eatypType==='cand'){ S.can=third(v.candLoc)||(v.kodsiGradeC?'':'__'); S.kodsi=v.kodsiGradeC||''; }

  pickText('ej',EGD_EJ,S.ej);
  if(has('ej',/^__ESEM__/)){ S.ej.push('esem'); EGD_ESEM.forEach(function(k){ num(k,'esem-'+k); }); }

  S.op=v.spopType||'';
  S.lumen=!S.op&&has('stomach',/^Clear lumen/);
  ['antral','erosion','im','nod','gave','phg','ectopic'].forEach(function(k){ if(arr('stomach').indexOf(EGD_GAS[k][0])>-1) S.sto.push(k); });
  if(has('stomach',/^__XANTH__/)){ S.sto.push('xan'); num('xan','xanth-cm'); }
  S.gtype=v.oGastType==='hemorrhagic'?'hem':v.oGastType||'';
  arr('stomach').forEach(function(x){ var m=x.match(/Kimura-Takemoto ([CO]-\d)/); if(m) S.kt=m[1]; });
  S.gvar=v.gvarType||'';
  ['angio','rugae'].forEach(function(k){ if((v.vascSel||{})[k]) S[k]=[(old[k+'-loc']||'').trim()||'__']; });

  pickText('duo',EGD_DUO,S.duo);
  S.rut=v.rutResult||''; S.inc=(v.incompReasons||[]).slice(); S.fb=v.efbTool||'';
  S.emr=has('eoth',/^Endoscopic mucosal resection\(EMR\)/);
  S.band=has('eoth',/rubber band/); num('band','eband-n');
  S.heal=Object.keys(v.ehemoOpts||{}).filter(function(k){return v.ehemoOpts[k];});
  ['epi','clipN','heatJ','apcW','apcL'].forEach(function(k){ num(k,'ehemo-'+k); });

  // 病灶。舊部位可能是自由輸入，對不到圖上的部位就保留原字，org 記是哪個器官
  function add(org,kind,o){
    var l=Object.assign(egdNewLesion(''),{kind:kind,org:org},o); egdFitKind(l); S.les.push(l);
  }
  var ml=v.egdMlState||{};
  Object.keys(EGD_OLD_ML).forEach(function(id){
    ((ml[id]||{}).lesions||[]).forEach(function(o){
      var t='', hs=[], k=EGD_OLD_ML[id];
      (o.procs||[]).forEach(function(x){ if(CFS_OLD_TX[x]) t=t||CFS_OLD_TX[x]; else if(CFS_OLD_HS[x]) hs.push(CFS_OLD_HS[x]); });
      var g=o.grade||'';
      add(k[0],k[1],{loc:o.loc||'',wall:k[0]==='sto'?o.loc2||'':'',cm:o.cm||'',lv:k[0]==='eso'?o.cm2||'':'',paris:EGD_PARIS[g]?g:'',forrest:CFS_FORREST[g]?g:'',tx:t,hs:hs});
    });
  });
  (v.papilItems||[]).forEach(function(o){ add('eso','pap',{cm:o.cm||'',lv:o.lv||'',tx:'biopsy'}); });
  if(v.ecaType) add('eso','mal',{form:v.ecaType,tx:'biopsy',loc:v.ecaType==='semi'?old['eca-loc1']||'':'',
    lv:v.ecaType==='adv'?old['eca-cm1']||'':old['eca-loc3']||'',lv2:old['eca-cm2']||''});
  if(v.gcaType) add('sto','mal',{form:v.gcaType,tx:'biopsy',loc:old[{semi:'gca-loc1',adv:'gca-loc2',inf:'ginf-loc'}[v.gcaType]]||'',cm:old['ginf-cm']||''});
  S.cur=S.les.length-1;

  arr('ereco').forEach(function(x){ Object.keys(EGD_RECO).forEach(function(k){ if(EGD_RECO[k]===x) S.reco[k]=true; }); });
  S.manual={pend:true};   // 組合存的建議是使用者自己定的，不再自動改
  egdPut(S);
  Object.keys(txt).forEach(function(id){ var e=gEl(id); if(e) e.value=txt[id]; });
}
