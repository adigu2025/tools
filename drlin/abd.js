/* ════════════════════════════════════════════════════════════════
   腹部超音波（點腹部圖）。在 app.js 之前、cfs.js 之後載入，寫法照 egd.js，共用 cfsFlip、cfsKeepOnly、cfsNum、cfsSync。
   畫面只有一份狀態 abdS：點選項 → 改 abdS → abdDraw() 重畫 → abdAutoPreview() 重寫報告。
   「正常」不另外存：該組沒有異常、也沒有病灶時就是正常。手動取消的正常句記在 abdS.hide。
   ════════════════════════════════════════════════════════════════ */

/* ── 選項：每組 {值:[畫面文字, 發現, 印象]}。ok 是正常句；沒寫印象的，印象用發現那一句 ── */
var ABD_G={
  size:{ok:['大小正常','normal size'],large:['肝臟腫大','enlarged liver'],small:['肝臟縮小','small liver']},
  echo:{ok:['回音均質','homogeneous echotexture'],
    f1:['輕度脂肪肝','mild fatty liver (bright liver parenchyma with increased liver-kidney contrast)','Mild fatty liver'],
    f2:['中度脂肪肝','moderate fatty liver (bright liver parenchyma with increased liver-kidney contrast, far attenuation and obscured vessel)','Moderate fatty liver'],
    f3:['重度脂肪肝','severe fatty liver (bright liver parenchyma with increased liver-kidney contrast, far attenuation, obscured vessel, gallbladder and diaphragm)','Severe fatty liver'],
    cirr:['肝硬化','cirrhotic change with heterogeneous echotexture and irregular surface','Overt parenchymal liver disease, favor liver cirrhosis'],
    hetero:['肝實質病變','heterogeneous echotexture compatible with parenchymal liver disease','Parenchymal liver disease'],
    pld:['多囊肝','polycystic liver disease (PLD)']},
  foc:{ok:['無局部病灶','no focal lesion'],
    pvt:['門靜脈栓塞','hypoechogenic filling defect was noted in venous lumen with decreased blood flow on Doppler','Portal vein thrombosis']},
  gb:{ok:['膽囊正常','gallbladder normal'],
    acute:['急性膽囊炎','gallbladder wall thickening (>3 mm), wall edema, pericholecystic fluid, and gallstones, combined with a positive sonographic Murphy sign','Acute cholecystitis'],
    chronic:['慢性膽囊炎','thickened and hypoechoic gallbladder wall, and a contracted gallbladder','Gallbladder wall thickening favor chronic cholecystitis'],
    contr:['膽囊收縮','contracted gallbladder'],
    chol:['膽囊切除後','post-cholecystectomy (gallbladder absent)']},
  cbd:{ok:['膽管正常','CBD within normal limits'],dil:['總膽管擴張','dilated CBD (obstructive etiology suspected)'],
    ihd:['肝內膽管擴張','intrahepatic bile duct dilatation'],stone:['總膽管結石','choledocholithiasis']},
  pan:{ok:['正常','pancreas unremarkable'],gas:['腸氣遮蔽','pancreas not well visualized due to bowel gas'],fatty:['脂肪浸潤','fatty infiltration of pancreas'],
    mpd:['主胰管擴張','main pancreatic duct dilatation (>3mm), nature?'],
    acute:['急性胰臟炎','swollen, hypoechoic pancreas with little amount peripancreatic fluid','Acute pancreatitis'],
    chronic:['慢性胰臟炎','pancreatic calcification (chronic pancreatitis pattern)','Chronic pancreatitis']},
  spl:{ok:['正常','spleen normal in size and echotexture'],big:['脾臟腫大','splenomegaly'],acc:['副脾','accessory spleen'],inf:['脾梗塞','splenic infarction']},
  rk:{ok:['正常','right kidney unremarkable'],hydro:['水腎','right hydronephrosis'],small:['萎縮','right kidney small (chronic renal disease)']},
  lk:{ok:['正常','left kidney unremarkable'],hydro:['水腎','left hydronephrosis'],small:['萎縮','left kidney small (chronic renal disease)']},
  asc:{ok:['無腹水','no ascites'],small:['少量腹水','small amount of ascites'],large:['中大量腹水','moderate to large ascites']},
  aor:{ok:['主動脈正常','aorta normal caliber'],aaa:['主動脈瘤','abdominal aortic aneurysm']},
  oth:{ln:['後腹腔淋巴結腫大','retroperitoneal lymphadenopathy'],gas:['腸氣干擾','limited study due to overlying bowel gas'],habitus:['體型限制','limited study due to body habitus']}
};
var ABD_ONE=[['size',['large','small']],['echo',['f1','f2','f3']],['echo',['cirr','hetero']],['gb',['acute','chronic']],['pan',['acute','chronic']],['asc',['small','large']]];   // 同組只能留一個
var ABD_KEEP={foc:['pvt'],spl:['acc']};   // 選了也不取消正常句
var ABD_LES={foc:'liver',gb:'gb',pan:'pan',spl:'spl',rk:'rk',lk:'lk'};   // 有病灶就不正常的組
var ABD_SECS=[['liver','LIVER',['size','echo','foc'],'肝臟'],['gb','GALLBLADDER AND BILE DUCT',['gb','cbd'],'膽囊與膽管'],['pan','PANCREAS',['pan'],'胰臟'],
  ['spl','SPLEEN',['spl'],'脾臟'],['kid','KIDNEYS',['rk','lk'],'腎臟'],['aoth','OTHER FINDINGS',['asc','aor','oth'],'其他']];
var ABD_RECO={
  fu:['常規追蹤','Routine follow-up as clinically indicated.'],
  m6:['6 個月追蹤','Repeat abdominal ultrasound in 6 months for follow-up.'],
  m3:['3 個月追蹤','Repeat abdominal ultrasound in 3 months for follow-up.'],
  life:['脂肪肝生活調整','Lifestyle modification recommended for fatty liver management (diet, exercise, weight control).'],
  masld:['MASLD＋FIB-4','Clinical correlation for metabolic dysfunction-associated steatotic liver disease (MASLD) and fibrosis risk assessment (e.g., FIB-4) are suggested.'],
  hep:['B、C 肝監測','Regular hepatitis B/C surveillance with liver ultrasound and AFP every 6 months recommended.'],
  cirr:['肝硬化監測','Liver cirrhosis surveillance: repeat ultrasound and AFP in 6 months.'],
  refer:['轉診醫院','Transfer to hospital for further evaluation and management.']};

/* ── 病灶：名詞 [單數, 複數]，@ 是寫位置的地方（沒有就接在最後）；imp 是印象。cm 為 false 的不寫大小與數量 ── */
var ABD_KIND={
  cyst:{zh:'囊腫',on:['liver','pan','spl','rk','lk']}, hem:{zh:'血管瘤',on:['liver']}, calc:{zh:'鈣化',on:['liver','spl']},
  nod:{zh:'結節',on:['liver']}, mass:{zh:'腫塊',on:['liver','gb','pan','rk','lk']}, stone:{zh:'結石',on:['gb','rk','lk']},
  sludge:{zh:'膽沙',on:['gb'],flat:true}, polyp:{zh:'瘜肉',on:['gb']}, adm:{zh:'腺肌症',on:['gb'],flat:true}};
function abdRenal(s){ var c=s.charAt(0).toUpperCase()+s.slice(1); return {
  cyst:{f:[s+' renal cyst',s+' renal cysts'],i:[c+' renal cyst',c+' renal cysts']},
  stone:{f:[s+' renal stone',s+' renal stones'],i:[c+' renal stone',c+' renal stones']},
  mass:{f:[s+' renal mass',s+' renal masses'],i:[c+' renal mass',c+' renal masses'],at:true}}; }
// at：印象要寫大小與位置
var ABD_WORD={
  liver:{
    mass:{f:['tumor (suspicious for malignancy)','tumors (suspicious for malignancy)'],i:['Liver tumor','Liver tumors'],at:true,tail:' (suspicious for malignancy)'},
    nod:{f:['nodule','nodules'],i:['Liver nodule','Liver nodules'],at:true},
    cyst:{f:['simple cyst','simple cysts'],i:['Hepatic cyst','Hepatic cysts']},
    hem:{f:['hemangioma','hemangiomas'],i:['Hepatic hemangioma','Hepatic hemangiomas']},
    calc:{f:['calcification','calcifications'],i:['Hepatic calcification','Hepatic calcifications']}},
  gb:{
    stone:{f:['gallbladder stone@ with posterior acoustic shadowing','gallbladder stones@ with posterior acoustic shadowing'],i:['Cholelithiasis','Cholelithiasis']},
    sludge:{f:['gallbladder sludge'],i:['Gallbladder sludge','Gallbladder sludge']},
    polyp:{f:['gallbladder polyp','gallbladder polyps']},
    adm:{f:['focal gallbladder wall thickening@ with comet tail sign, compatible with gallbladder adenomyomatosis'],i:['Gallbladder adenomyomatosis','Gallbladder adenomyomatosis']},
    mass:{f:['suspicious gallbladder mass','suspicious gallbladder masses'],i:['Suspicious gallbladder mass','Suspicious gallbladder masses'],at:true}},
  pan:{
    cyst:{f:['pancreatic cystic lesion','pancreatic cystic lesions'],i:['Pancreatic cystic lesion','Pancreatic cystic lesions'],at:true},
    mass:{f:['pancreatic solid mass (malignancy cannot be excluded)','pancreatic solid masses (malignancy cannot be excluded)'],i:['Pancreatic solid mass','Pancreatic solid masses'],at:true}},
  spl:{cyst:{f:['splenic cyst','splenic cysts'],i:['Splenic cyst','Splenic cysts']},calc:{f:['splenic calcification','splenic calcifications'],i:['Splenic calcification','Splenic calcifications']}},
  rk:abdRenal('right'), lk:abdRenal('left')};
/* 瘜肉依最大顆分級；g 是舊組合沒記大小時的代號，畫面上不能選 */
var ABD_POLYP={p5:['less than 5mm','<5mm',0.4],p59:['5–9mm (surveillance recommended)','5–9mm, surveillance recommended',0.7],p10:['≥10mm (surgical consultation recommended)','≥10mm, surgical consultation recommended',1]};
var ABD_POS={liver:[['兩葉','both lobes']],gb:[['頸部','neck'],['體部','body'],['底部','fundus']],kid:[['上極','upper pole'],['中段','mid portion'],['下極','lower pole']]};

function abdPairs(o){ return Object.keys(o).map(function(k){return [o[k][0],k];}); }
var ABD_OPT={
  ind:[['健檢','health examination'],['上腹痛','refractory epigastric pain'],['慢性肝炎追蹤','chronic hepatitis follow up'],['肝指數異常','abnormal liver enzymes'],
    ['肝硬化追蹤','liver cirrhosis follow-up'],['膽結石評估','gallstone evaluation'],['黃疸','jaundice workup'],['腹部腫塊','abdominal mass'],['腫瘤指數上升','tumor marker elevation']],
  reco:abdPairs(ABD_RECO),
  'l-kind':Object.keys(ABD_KIND).map(function(k){return [ABD_KIND[k].zh,k];}),
  'l-cm':['0.3','0.5','0.8','1','1.5','2','3'].map(function(x){return [x,x];}),
  'l-multi':[['單顆','one'],['多顆','multi']],
  'l-echo':[['低回音','hypoechoic'],['等回音','isoechoic'],['高回音','hyperechoic'],['混合','mixed-echoic']],
  'l-pos':ABD_POS.liver.concat(ABD_POS.gb,ABD_POS.kid)};
Object.keys(ABD_G).forEach(function(g){ ABD_OPT[g]=abdPairs(ABD_G[g]); });

/* ── 狀態 ── */
var ABD_NOTES=['aot-liver','aot-gb','aot-pan','aot-spl','aot-kid','aot-aoth','aot-areco','ind-free-abd'];
function abdBlank(){
  var o={ind:[]}; Object.keys(ABD_G).forEach(function(g){ o[g]=[]; });
  return Object.assign(o,{hide:{},les:[],cur:-1,reco:{}});
}
var abdS=abdBlank(), abdBlocked=false, abdForce=false;
function abdFresh(){
  return !abdBlocked && JSON.stringify(abdS)===JSON.stringify(abdBlank()) && ABD_NOTES.every(function(id){ var e=gEl(id); return !e||!e.value.trim(); });
}
function abdPut(o){ Object.keys(abdS).forEach(function(k){ delete abdS[k]; }); Object.assign(abdS,o); }
function abdOrgan(loc){ var s=ABD_SEG.filter(function(x){return x[1]===loc;})[0]; return s?s[2]:''; }
function abdOrgOf(l){ return abdOrgan(l.loc)||l.org||'liver'; }
function abdIn(org){ return abdS.les.filter(function(l){ return abdOrgOf(l)===org; }); }
function abdBad(g){ return abdS[g].filter(function(v){ return (ABD_KEEP[g]||[]).indexOf(v)<0; }); }   // 會取消正常句的異常
function abdNormal(g){ return !!ABD_G[g].ok&&!abdS.hide[g]&&!abdBad(g).length&&!(ABD_LES[g]&&abdIn(ABD_LES[g]).length); }

function abdPicked(k){
  var S=abdS, L=S.les[S.cur]||{};
  if(k==='reco') return Object.keys(S.reco).filter(function(x){return S.reco[x];});
  if(k==='l-multi') return S.les[S.cur]?[L.multi?'multi':'one']:[];
  if(k.indexOf('l-')===0) return [L[k.slice(2)]];
  return S[k].concat(ABD_G[k]&&abdNormal(k)?['ok']:[]);
}
function abdHasEcho(l){ return abdOrgOf(l)==='liver'&&(l.kind==='nod'||l.kind==='mass'); }
function abdHasPos(l,v){ var o=abdOrgOf(l); return (ABD_POS[o==='rk'||o==='lk'?'kid':o]||[]).some(function(x){return x[1]===v;})&&l.kind!=='sludge'; }
/* 現在不適用的選項：停用，不隱藏，版面才不會跳 */
function abdOff(k,v){
  var S=abdS, L=S.les[S.cur];
  if(k==='gb'&&v!=='chol'&&S.gb.indexOf('chol')>-1) return true;
  if(v==='ok') return !!ABD_LES[k]&&abdIn(ABD_LES[k]).length>0;
  if(k.indexOf('l-')!==0) return false;
  if(!L) return true;
  if(k==='l-kind') return ABD_KIND[v].on.indexOf(abdOrgOf(L))<0;
  if(k==='l-cm'||k==='l-multi') return !!ABD_KIND[L.kind].flat;
  if(k==='l-echo') return !abdHasEcho(L);
  return !abdHasPos(L,v);
}
function abdPick(k,v){
  var S=abdS, L=S.les[S.cur], i;
  if(abdOff(k,v)) return;
  if(k==='ind') cfsFlip(S.ind,v);
  else if(k==='reco'){
    if(S.reco[v]) delete S.reco[v];
    else { if(['fu','m6','m3'].indexOf(v)>-1) ['fu','m6','m3'].forEach(function(x){ delete S.reco[x]; }); S.reco[v]=true; }
  }
  else if(k==='l-kind'){ L.kind=v; abdFitKind(L); }
  else if(k==='l-multi') L.multi=v==='multi';
  else if(k.indexOf('l-')===0){ i=k.slice(2); L[i]=L[i]===v?'':v; }
  else if(v==='ok'){
    if(abdBad(k).length){ S[k]=S[k].filter(function(x){return abdBad(k).indexOf(x)<0;}); delete S.hide[k]; }
    else if(S.hide[k]) delete S.hide[k];
    else S.hide[k]=true;
  }
  else if(cfsFlip(S[k],v)){
    ABD_ONE.forEach(function(o){ if(o[0]===k&&o[1].indexOf(v)>-1) cfsKeepOnly(S[k],v,o[1]); });
    if((ABD_KEEP[k]||[]).indexOf(v)<0) delete S.hide[k];
    if(k==='gb'&&v==='chol'){
      S.gb=['chol'];
      S.les=S.les.filter(function(l){return abdOrgOf(l)!=='gb';}); S.cur=S.les.length-1;
    }
  }
}
/* 換種類後，不適用的欄位一起清掉 */
function abdFitKind(L){
  delete L.g; delete L.word;
  if(ABD_KIND[L.kind].flat){ L.cm=''; L.multi=false; }
  if(!abdHasEcho(L)) L.echo='';
  if(L.pos&&!abdHasPos(L,L.pos)) L.pos='';
}
function abdNewLesion(loc){ return {kind:abdOrgan(loc)==='gb'?'stone':'cyst',loc:loc,cm:'',multi:false,echo:'',pos:'',note:''}; }
function abdUnset(l){ return !l.cm&&!l.multi&&!l.echo&&!l.pos&&!l.note&&!l.g; }
function abdAddAt(loc){
  var S=abdS, L=S.les[S.cur], i;
  if(abdOrgan(loc)==='gb'&&S.gb.indexOf('chol')>-1) return;
  // 舊組合沒記部位的病灶，點同一個器官補上
  if(L&&!L.loc&&L.org===abdOrgan(loc)){ L.loc=loc; return; }
  for(i=0;i<S.les.length;i++) if(S.les[i].loc===loc&&abdUnset(S.les[i])){ S.cur=i; return; }
  S.les.push(abdNewLesion(loc)); S.cur=S.les.length-1;
}

/* ── 腹部圖（病人右側在左邊）──
   [圖上文字, 部位, 器官, 輪廓, 標籤 x, y, 編號起點 x, y, 往右 1 或往左 -1, 可用長度] */
var ABD_SEG=[
  ['S7','S7','liver','M8 72Q8 24 62 12V72Z',42,38,20,58,1,28],
  ['S8','S8','liver','M64 12Q92 4 122 6V72H64Z',93,30,80,55,1,28],
  ['S4','S4','liver','M124 6Q152 6 178 12V72H124Z',151,30,138,55,1,28],
  ['S2','S2','liver','M180 13Q222 22 246 50Q242 64 230 72H180Z',202,38,196,58,1,28],
  ['S6','S6','liver','M8 74H62V140Q34 146 20 128Q9 108 8 74Z',37,94,28,118,1,22],
  ['S5','S5','liver','M64 74H122V128Q94 138 64 140Z',93,94,80,117,1,28],
  ['S1','S1','liver','M124 74H178V108Q150 118 124 120Z',138,101,164,95,1,0],
  ['S3','S3','liver','M180 74H228Q214 96 180 108Z',193,95,216,89,1,18],
  ['膽囊','gb','gb','M130 126Q150 122 155 146Q158 178 138 187Q117 187 114 164Q115 138 130 126Z',135,164,102,160,-1,24],
  ['頭','pancreatic head','pan','M162 152Q162 130 184 128H196V176Q166 180 162 152Z',180,159,172,193,1,20],
  ['體','pancreatic body','pan','M198 127L246 118V158L198 173Z',222,151,218,183,1,20],
  ['尾','pancreatic tail','pan','M248 118L298 110Q310 124 296 136L248 156Z',274,138,264,166,1,16],
  ['脾','spl','spl','M290 18Q336 22 340 64Q338 96 312 100Q296 84 292 62Q280 40 290 18Z',316,66,276,88,-1,18],
  ['右腎','rk','rk','M40 158Q66 158 66 186Q60 197 66 210Q66 236 40 236Q14 236 14 197Q14 158 40 158Z',39,203,80,212,1,72],
  ['左腎','lk','lk','M310 158Q284 158 284 186Q290 197 284 210Q284 236 310 236Q336 236 336 197Q336 158 310 158Z',311,203,270,212,-1,72]];
function abdZh(loc){
  var s=ABD_SEG.filter(function(x){return x[1]===loc;})[0];
  return !s?'部位沒填':s[2]==='liver'?'肝 '+s[0]:s[2]==='pan'?'胰'+s[0]:s[0];
}
function abdMap(){
  var segs='', names='';
  ABD_SEG.forEach(function(s){
    segs+='<g class="cfs-seg egd-seg" data-aseg="'+s[1]+'" role="button" tabindex="0" aria-label="'+abdZh(s[1])+'：新增病灶"><path d="'+s[3]+'"/></g>';
    names+='<text x="'+s[4]+'" y="'+s[5]+'">'+s[0]+'</text>';
  });
  return '<svg viewBox="0 2 350 240" role="group" aria-label="腹部超音波圖">'+segs+'<g class="cfs-names">'+names+'</g><g id="abd-pts"></g></svg>';
}
function abdPoints(){
  return ABD_SEG.map(function(s){
    var here=[]; abdS.les.forEach(function(l,i){ if(l.loc===s[1]) here.push(i); });
    var gap=here.length>1?Math.min(24,s[9]/(here.length-1)):0;
    return here.map(function(i,n){
      var x=(s[6]+s[8]*gap*n).toFixed(1);
      return '<g class="cfs-pt'+(i===abdS.cur?' on':'')+'" data-apt="'+i+'"><circle cx="'+x+'" cy="'+s[7]+'" r="11"/><text x="'+x+'" y="'+(s[7]+6)+'">'+(i+1)+'</text></g>';
    }).join('');
  }).join('');
}

function abdZhOf(k,v){ var o=ABD_OPT[k].filter(function(x){return x[1]===v;})[0]; return o?o[0]:''; }

/* ── 畫面 ── */
function abdBuild(){
  var pg=gEl('page-abd'); if(!pg) return;
  pg.querySelectorAll('[data-ag]').forEach(function(box){
    var k=box.dataset.ag, only=box.dataset.only, skip=box.dataset.skip;   // only、skip：同一組分兩處放
    function inList(s,v){ return s.split(' ').indexOf(v)>-1; }
    box.innerHTML=ABD_OPT[k].filter(function(o){return (!only||inList(only,o[1]))&&(!skip||!inList(skip,o[1]));}).map(function(o){
      return '<button type="button" class="ftag" data-ak="'+k+'" data-av="'+escHtml(o[1])+'" aria-pressed="false">'+o[0]+'</button>';
    }).join('');
  });
  gEl('abd-map').innerHTML=abdMap();
}
function abdDraw(){
  var pg=gEl('page-abd'), S=abdS, L=S.les[S.cur]; if(!pg) return;
  var got={};
  pg.querySelectorAll('[data-ak]').forEach(function(b){
    var k=b.dataset.ak, v=b.dataset.av, on=(got[k]||(got[k]=abdPicked(k))).indexOf(v)>-1;
    b.classList.toggle('sel-ok',on); b.setAttribute('aria-pressed',on?'true':'false'); b.disabled=abdOff(k,v);
  });
  gEl('abd-pts').innerHTML=abdPoints();
  gEl('abd-list').innerHTML=S.les.map(function(l,i){
    var bits=[l.cm&&l.cm+'cm',l.multi&&'多顆',abdZhOf('l-echo',l.echo),abdZhOf('l-pos',l.pos),l.note&&escHtml(l.note)].filter(Boolean).join('・');
    return '<div class="cfs-li'+(i===S.cur?' on':'')+'"><button type="button" data-ali="'+i+'" aria-pressed="'+(i===S.cur)+'"><b>'+(i+1)+'</b><span>'+abdZh(l.loc)+' '+ABD_KIND[l.kind].zh+(bits?'・'+bits:'')+'</span></button>'+
      '<button type="button" class="cfs-del" data-adel="'+i+'" aria-label="刪除第 '+(i+1)+' 顆">✕</button></div>';
  }).join('');
  var box=gEl('abd-list'), on=box.querySelector('.on');
  if(on){ var t=on.offsetTop-box.offsetTop; if(t<box.scrollTop) box.scrollTop=t; else if(t+on.offsetHeight>box.scrollTop+box.clientHeight) box.scrollTop=t+on.offsetHeight-box.clientHeight; }
  var ed=gEl('abd-ed'), flat=!L||!!ABD_KIND[L.kind].flat;
  ed.classList.toggle('off',!L);
  gEl('abd-ed-t').textContent=L?'第 '+(S.cur+1)+' 顆 '+abdZh(L.loc):'點圖新增病灶';
  gEl('abd-lcm').disabled=flat; gEl('abd-lnote').disabled=!L;
  ['cm','note'].forEach(function(k){ cfsSync('abd-l'+k,L&&L[k]||''); });
  pg.querySelectorAll('.egd-seg').forEach(function(g){ g.classList.toggle('off',g.dataset.aseg==='gb'&&S.gb.indexOf('chol')>-1); });
  abdMark();
}
function abdChange(){ abdDraw(); abdAutoPreview(); }

/* ── 報告文字 ── */
function abdLow(s){ return s.trim().replace(/[.!?]+$/,''); }
function abdWord(l,i){ var w=ABD_WORD[abdOrgOf(l)][l.kind].f[i]; return l.word==='mass'?w.replace('tumors','masses').replace('tumor','mass'):w; }
function abdPlace(l){   // 位置：兩葉取代肝段；腎、膽囊的器官名已在名詞裡
  if(l.pos==='both lobes') return ' in both lobes';
  var o=abdOrgOf(l), a=o==='liver'||o==='pan'?l.loc:l.pos;
  return a?' at '+a:'';
}
function abdLesionText(l){
  var flat=ABD_KIND[l.kind].flat, w=abdWord(l,l.multi&&!flat?1:0), at=abdPlace(l), s;
  if(l.g&&!l.cm) w+=' '+ABD_POLYP[l.g][0];
  w=w.indexOf('@')>-1?w.replace('@',at):w+at;
  s=(flat?'':l.multi?'Multiple ':'One '+(l.cm?l.cm+'cm ':''))+(l.echo?l.echo+' ':'')+w+(l.multi&&l.cm?', up to '+l.cm+'cm':'');
  return [s,oneLine(l.note)].filter(Boolean).join(' ');
}
function abdAnd(a){ return a.length>1?a.slice(0,-1).join(', ')+' and '+a[a.length-1]:a[0]; }
function abdPolypImp(ls){
  var many=ls.length>1||ls[0].multi, top=null;
  function size(l){ return l.cm?+l.cm:l.g?ABD_POLYP[l.g][2]:0; }
  ls.forEach(function(l){ if(!top||size(l)>size(top)) top=l; });
  var n=size(top), t=!n?'':!top.cm?ABD_POLYP[top.g][1]:top.cm+'cm'+(n>=1?', surgical consultation recommended':n>=0.5?', surveillance recommended':'');
  return 'Gallbladder polyp'+(many?'s':'')+(t?' ('+(many?'largest ':'')+t+')':'');
}
function abdKindImp(org,k){
  var ls=abdIn(org).filter(function(l){return l.kind===k;}), w=ABD_WORD[org][k], s, at;
  if(!ls.length) return [];
  if(k==='polyp') return [abdPolypImp(ls)];
  s=w.i[ls.length>1||ls[0].multi?1:0];
  if(ls[0].word==='mass') s=s.replace('tumors','masses').replace('tumor','mass');
  if(w.at){
    at=ls.map(function(l){ return ((l.cm?(l.multi?'up to ':'')+l.cm+'cm':'')+abdPlace(l)).trim(); }).filter(Boolean);
    if(at.length) s+=', '+abdAnd(at);
  }
  return [s+(w.tail||'')];
}
function abdImps(g,only){ return Object.keys(ABD_G[g]).filter(function(v){return v!=='ok'&&abdS[g].indexOf(v)>-1&&(!only||only.indexOf(v)>-1);}).map(function(v){return ABD_G[g][v][2]||ABD_G[g][v][1];}); }
function abdFinds(g){ return Object.keys(ABD_G[g]).filter(function(v){return v==='ok'?abdNormal(g):abdS[g].indexOf(v)>-1;}).map(function(v){return ABD_G[g][v][1];}); }
function abdNote(k){ return oneLine((gEl('aot-'+k)||{value:''}).value); }
/* 各段的發現。肝臟的病灶與門靜脈寫在「無局部病灶」之前 */
function abdFind(sec){
  var out=[];
  ABD_SECS.filter(function(x){return x[0]===sec;})[0][2].forEach(function(g){
    var f=abdFinds(g); if(g==='foc'&&abdNormal(g)) f.push(f.shift());
    out=out.concat(f,ABD_LES[g]?abdIn(ABD_LES[g]).map(abdLesionText):[]);
  });
  return out.concat(abdNote(sec)||[]);
}
function abdImp(sec){
  var out=[];
  function les(org,ks){ ks.forEach(function(k){ out=out.concat(abdKindImp(org,k)); }); }
  function opt(g,only){ out=out.concat(abdImps(g,only)); }
  if(sec==='liver'){ les('liver',['mass','nod']); opt('foc'); opt('echo'); les('liver',['cyst','hem','calc']); opt('size'); }
  else if(sec==='gb'){ les('gb',['stone','sludge']); opt('gb',['acute','chronic']); les('gb',['polyp','adm','mass']); opt('cbd'); opt('gb',['contr','chol']); }
  else if(sec==='pan'){ opt('pan',['acute','chronic']); les('pan',['mass','cyst']); opt('pan',['gas','fatty','mpd']); }
  else if(sec==='spl'){ les('spl',['cyst','calc']); opt('spl'); }
  else if(sec==='kid') ['rk','lk'].forEach(function(o){ les(o,['mass','cyst','stone']); opt(o); });
  else { opt('asc'); opt('aor'); opt('oth'); }
  return out.concat(abdNote(sec).split(';').filter(function(s){return s.trim()&&!isNormalText(s);}))
    .map(function(s){ var t=abdLow(s); return t.charAt(0).toUpperCase()+t.slice(1); });
}
var abdGen=null;   // 最後一次寫進報告框的文字，用來判斷手動改過之後又選了別的
function abdAutoPreview(){
  var out=gEl('abd-rtxt'); if(!out||!gEl('abd-pts')) return;
  abdBlocked=false;
  out.value=abdGen=abdText(); delete abdS.stale;
  gEl('abd-rpt').classList.add('vis');
}
function abdStale(){
  var now=abdText();
  if(abdGen==null){ if(abdS.stale) return true; abdGen=now; }
  if(now!==abdGen) abdS.stale=true; else delete abdS.stale;
  return !!abdS.stale;
}
function abdText(){
  var S=abdS, i=1, imp=[];
  function val(id){ return (gEl(id)||{value:''}).value.trim(); }
  var chk=(gEl('abd-ptchk')||{}).checked, n=val('abd-n')||'—', d=val('abd-d')||'—', doc=val('abd-doc')||'—';
  var ind=S.ind.concat(val('ind-free-abd')||[]).join('; ');
  var rec=Object.keys(ABD_RECO).filter(function(k){return S.reco[k];}).map(function(k){return ABD_RECO[k][1];}).concat(recoText(val('aot-areco'))||[]);
  var lines=['ABDOMINAL ULTRASOUND REPORT'];
  if(chk&&(n!=='—'||d!=='—'||doc!=='—')) lines.push(['Patient: '+n,'Date: '+d,'Physician: '+doc].join('  '));
  if(ind) lines.push('Indication: '+ind);
  lines.push('','FINDINGS:');
  ABD_SECS.forEach(function(x){
    var f=abdFind(x[0]); if(f.length) lines.push(i+++'. '+x[1]+': '+ensureDot(joinSemi(f)));
    imp=imp.concat(abdImp(x[0]));
  });
  lines.push('','IMPRESSION:',imp.length?imp.join('. ')+'.':'No significant abnormality detected on this examination.');
  if(rec.length) lines.push('','RECOMMENDATION:',rec.join(' '));
  return lines.join('\n');
}

/* ── 沒填的項目：req 會先擋複製，其他只提醒 ── */
function abdMissing(){
  var S=abdS, req=[], tip=[];
  function add(a,msg,go){ a.push({msg:msg,go:go,req:a===req}); }
  function on(g,v){ return S[g].indexOf(v)>-1; }
  ABD_SECS.forEach(function(x){ if(x[0]!=='aoth'&&!abdFind(x[0]).length) add(req,x[3]+'沒有描述',x[2][0]); });
  S.les.forEach(function(l,i){
    var n='第 '+(i+1)+' 顆 '+abdZh(l.loc)+'：', g=i+':', o=abdOrgOf(l);
    if(!l.loc&&!l.note&&!l.pos) add(req,'第 '+(i+1)+' 顆：部位',g+'loc');
    if(!ABD_KIND[l.kind].flat&&!l.cm&&!l.g&&!/\d\s*(cm|mm|公分)/i.test(l.note)) add(l.kind==='calc'?tip:req,n+'大小',g+'#abd-lcm');
  });
  if(!S.ind.length&&!gEl('ind-free-abd').value.trim()) add(tip,'適應症','ind');
  var big=S.les.some(function(l){return l.kind==='mass'||(l.kind==='polyp'&&(+l.cm>=1||l.g==='p10'));})||on('foc','pvt')||S.cbd.length||on('aor','aaa')||on('gb','acute')||on('pan','acute');
  if(big&&!Object.keys(S.reco).length&&!gEl('aot-areco').value.trim()) add(tip,'重要異常還沒選建議','reco');
  return req.concat(tip);
}
/* 沒填的欄位加底色：只改底色，不動版面。其他顆的欄位不在畫面上，改標在清單那一列 */
function abdMark(){
  var pg=gEl('page-abd'); if(!pg) return;
  var want=[];
  if(!abdFresh()&&!abdEdited()) abdMissing().forEach(function(x){
    var m=x.go.match(/^(\d+):(.+)$/), k=m?m[2]:x.go;
    if(m){
      var li=pg.querySelector('[data-ali="'+m[1]+'"]'); if(li) want.push(li.parentNode);
      if(+m[1]!==abdS.cur||k==='loc') return;
    }
    want.push(abdSpot(k));
  });
  pg.querySelectorAll('.cfs-need').forEach(function(e){ if(want.indexOf(e)<0) e.classList.remove('cfs-need'); });
  want.forEach(function(e){ if(e) e.classList.add('cfs-need'); });
}
function abdSpot(k){
  if(k.charAt(0)==='#') return k==='#abd-lcm'?gEl('abd-lcm').closest('.cfs-row'):gEl(k.slice(1)).closest('.cfs-num');
  var g=gEl('page-abd').querySelector('[data-ag="'+k+'"]');
  return g&&(g.closest('.cfs-row')||g);
}
function abdEdited(){ var r=gEl('abd-rpt'); return !!r&&r.classList.contains('edited'); }
// 複製前：還有必填沒填就先不複製，列出「仍要複製」。手改過的報告不擋
function abdHold(){
  if(abdEdited()||abdForce) return false;
  var n=abdMissing().filter(function(x){return x.req;}).length; if(!n) return false;
  abdBlocked=true; repWarn('abd');
  rdToast('還有 '+n+' 項沒填，沒有複製','warn');
  return true;
}
function abdGo(go){
  if(go==='force'){ abdForce=true; try{ copyRpt('abd-rtxt'); }finally{ abdForce=false; } abdBlocked=false; repWarn('abd'); return; }
  var m=go.match(/^(\d+):(.+)$/), el;
  if(m){ abdS.cur=+m[1]; abdDraw(); go=m[2]; }
  if(go==='loc') el=gEl('abd-map').querySelector('.egd-seg');
  else el=go.charAt(0)==='#'?gEl(go.slice(1)):gEl('page-abd').querySelector('[data-ak="'+go+'"]:not(:disabled)');
  if(!el) return;
  el.scrollIntoView({block:'nearest'}); el.focus({preventScroll:true});
  var row=el.closest('.cfs-row')||el.closest('.cfs-chips')||el;
  row.classList.add('cfs-ask'); setTimeout(function(){ row.classList.remove('cfs-ask'); },1600);
}

/* ── 操作 ── */
function abdLive(e,sel){ var t=e.target.closest&&e.target.closest(sel); return t&&t.closest('#page-abd')?t:null; }
function abdAct(e){
  var t, S=abdS, look=false;
  if((t=abdLive(e,'[data-ak]'))) abdPick(t.dataset.ak,t.dataset.av);
  else if((t=abdLive(e,'[data-adel]'))){
    var i=+t.dataset.adel; S.les.splice(i,1);
    if(S.cur>i||S.cur>=S.les.length) S.cur--;
  }
  else if((t=abdLive(e,'[data-ali],[data-apt]'))){ S.cur=+(t.dataset.ali||t.dataset.apt); look=true; }
  else if((t=abdLive(e,'[data-aseg]'))) abdAddAt(t.dataset.aseg);
  else return;
  if(look) abdDraw(); else abdChange();
}
var abdLast='';   // 同一個選項或同一段連點兩下，第二下不算
RD.addEventListener('click',function(e){
  var t=abdLive(e,'[data-ak],[data-aseg]'), k=t?(t.dataset.aseg||t.dataset.ak+'|'+t.dataset.av):'';
  if(k&&e.detail>1&&k===abdLast) return;
  abdLast=k; abdAct(e);
});
RD.addEventListener('keydown',function(e){
  if((e.key!=='Enter'&&e.key!==' ')||e.isComposing||e.ctrlKey||!abdLive(e,'[data-aseg]')) return;
  e.preventDefault(); e.stopPropagation(); abdAct(e);
});
RD.addEventListener('input',function(e){
  var t=abdLive(e,'input,textarea'); if(!t) return;
  var id=t.id, L=abdS.les[abdS.cur];
  if(id==='abd-lcm'){ if(L) L.cm=cfsNum(t.value,true); }
  else if(id==='abd-lnote'){ if(L) L.note=t.value; }
  else if(ABD_NOTES.indexOf(id)<0) return;
  abdChange();
});

/* ── 初始、清空、側欄 ── */
function abdInit(){ abdPut(abdBlank()); abdBuild(); abdDraw(); abdAutoPreview(); }
function abdClear(){
  ABD_NOTES.concat('abd-rtxt').forEach(function(id){ var e=gEl(id); if(e) e.value=''; });
  abdInit();
  clearPatientBar('abd');
  draftClear();
}
function abdScroll(id){
  var el=gEl('asec-'+id); if(el) el.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function abdGenerate(){
  abdAutoPreview();
  repReveal(gEl('abd-rtxt'));
  var bi=gEl('abd-bi'), bt=gEl('abd-bt');
  if(bi) bi.textContent='✓'; if(bt) bt.textContent='已更新';
  setTimeout(function(){ if(bi)bi.textContent='↻'; if(bt)bt.textContent='重新產生報告'; },1200);
}

/* ── 舊的常用組合（aS、abdPlusItems 那一套變數）轉成 abdS ── */
var ABD_OLD={Lcyst:['liver','cyst'],Lhem:['liver','hem'],Lnod:['liver','nod'],Lmass:['liver','mass'],Lcalc:['liver','calc'],Pancyst:['pan','cyst'],Panmass:['pan','mass'],
  Splcyst:['spl','cyst'],Splcalc:['spl','calc'],Rkcyst:['rk','cyst'],Rkstone:['rk','stone'],Rkmass:['rk','mass'],Lkcyst:['lk','cyst'],Lkstone:['lk','stone'],Lkmass:['lk','mass']};
function abdFromOld(c){
  var v=c.v||{}, old=v.aS||{}, S=abdBlank(), txt={}, plus=v.abdPlusItems||{};
  function add(org,kind,o){
    var l=Object.assign(abdNewLesion(''),{kind:kind,org:org,note:oneLine(o.note)},abdOrgan(org)?{loc:org}:{});
    if(kind==='nod') l.echo=(o.echo||'').replace(/^(hypo|iso|hyper)-/,'$1');
    if(kind==='mass'&&o.type==='mass') l.word='mass';
    if(ABD_POLYP[o.type]) l.g=o.type;
    S.les.push(l);
  }
  function opt(g,x){ if(S[g].indexOf(x)<0) S[g].push(x); }
  (c.d||[]).forEach(function(x){
    var id=(x.s||'').split('|')[1]||'', a=x.a||{}, val=x.t!=null?x.t:a.value;
    if(/^SPAN\|/.test(x.s)&&ABD_OPT.ind.some(function(o){return o[1]===id;})&&/(^| )sel( |$)/.test(a['class']||'')) S.ind.push(id);
    if(val!=null&&ABD_NOTES.indexOf(id)>-1) txt[id]=val;
  });
  ABD_SECS.forEach(function(x){ x[2].forEach(function(g){
    Object.keys(ABD_G[g]).forEach(function(k){ if(k!=='ok'&&(old[x[0]]||{})[ABD_G[g][k][1]]) opt(g,k); });
  }); });
  if({mild:1,moderate:1,severe:1}[v.fattyGrade]) opt('echo',{mild:'f1',moderate:'f2',severe:'f3'}[v.fattyGrade]);
  if(v.gbCholType) opt('gb',v.gbCholType);
  if(v.panitisType) opt('pan',v.panitisType);
  if((plus.Lpvt||[]).length) opt('foc','pvt');
  Object.keys(ABD_OLD).forEach(function(id){ (plus[id]||[]).forEach(function(o){ add(ABD_OLD[id][0],ABD_OLD[id][1],o); }); });
  (v.gbStoneItems||[]).forEach(function(o){ if(o.type) add('gb',o.type,o); });
  (v.gbPolyItems||[]).forEach(function(o){ if(o.type) add('gb',ABD_POLYP[o.type]?'polyp':o.type==='sm'?'mass':'adm',o); });
  S.cur=S.les.length-1;
  (v.abdRecoSel||[]).forEach(function(x){ Object.keys(ABD_RECO).forEach(function(k){ if(ABD_RECO[k][1]===x) S.reco[k]=true; }); });
  abdPut(S);
  // 舊組合取消過的正常句要保持取消。整段都空的除外：舊版會自己補正常句
  ABD_SECS.forEach(function(x){
    var o=old[x[0]]||{}, any=Object.keys(o).some(function(k){return o[k];})||(txt['aot-'+x[0]]||'').trim()||
      x[2].some(function(g){return S[g].length||(ABD_LES[g]&&abdIn(ABD_LES[g]).length);});
    if(any) x[2].forEach(function(g){ if(abdNormal(g)&&!o[ABD_G[g].ok[1]]) abdS.hide[g]=true; });
  });
  Object.keys(txt).forEach(function(id){ var e=gEl(id); if(e) e.value=txt[id]; });
}
