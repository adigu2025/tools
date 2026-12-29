/* 健檢報告：輸入畫面與判讀整合。檢驗項目、優品 PDF 擷取與單項判讀規則在 ../lab/lab.js（與減重報告共用）；報告排版在 report.js。
   畫面在 view.html（裝進 #checkup-host 的 shadow root），一律用 KD 找元素、KB 處理捲動，不可直接用 document。
   所有全域名稱都以 ck／CK 開頭，避免和同一頁的減重報告、臨床計算撞名。 */
const CK_DRAFT = 'checkup_draft_v1';

/* 提示訊息（取代 ckNotice()）：畫面底部浮出，不擋操作；字多就停留久一點，可按 × 關閉。
   同時有好幾則（例如一次上傳多個檔案）會往上疊。失敗類訊息左側加紅條。 */
function ckNotice(msg){
  const root = KD;
  let box = root.getElementById('k-notice');
  if(!box){
    box = Object.assign(document.createElement('div'), {id:'k-notice'});
    box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
    box.style.cssText = 'position:fixed; left:50%; bottom:24px; transform:translateX(-50%); z-index:9999; display:flex; flex-direction:column; gap:8px; align-items:center; width:min(560px, calc(100vw - 32px)); pointer-events:none;';
    root.appendChild(box);
  }
  const text = String(msg == null ? '' : msg);
  const err = /失敗|無法|錯誤|找不到|不是/.test(text);
  const item = document.createElement('div');
  item.style.cssText = 'pointer-events:auto; display:flex; gap:10px; align-items:flex-start; width:100%; box-sizing:border-box; padding:12px 14px 12px 16px; border-radius:12px; background:#152831; color:#fff; font-size:15px; line-height:1.6; white-space:pre-line; box-shadow:0 6px 24px rgba(21,40,49,.25);' + (err ? ' border-left:5px solid #E07A6E;' : '');
  const span = Object.assign(document.createElement('span'), {textContent: text});
  span.style.flex = '1';
  const x = Object.assign(document.createElement('button'), {type:'button', textContent:'×', title:'關閉'});
  x.setAttribute('aria-label', '關閉提示');
  x.style.cssText = 'flex:none; border:none; background:none; color:#fff; font-size:20px; line-height:1; cursor:pointer; padding:0 2px;';
  const close = ()=> item.remove();
  x.addEventListener('click', close);
  item.append(span, x); box.appendChild(item);
  setTimeout(close, Math.min(15000, Math.max(4500, text.length * 120)));
}

/* ---------- 資料 ----------
   CK.reports：上傳的檢驗報告（可多份），日期最新的是本次，其餘當作歷次比較。
   CK.manual：沒有 PDF 時手動輸入的檢驗列。PDF 轉出的頁面圖片只放記憶體（CK_PAGES），不存進暫存。 */
let CK = ckBlank();
const CK_PAGES = {};
function ckBlank(){ return {info:{}, body:{}, hx:{}, us:{}, mod:{}, att:[], fu:{}, fuAdd:[], comment:'', reports:[], manual:null, warn:null, hide:[]}; }

/* 舊存檔的家族史有各別癌症按鈕，現在合併成「癌症」＋自由輸入 */
const CK_OLD_FAM_CANCER = {gastric:'胃癌', crc:'大腸癌', liver:'肝癌', lung:'肺癌', breast:'乳癌'};
function ckMigrate(){
  // 超音波「補充說明」欄已拿掉（2026/11）：舊資料有內容就併進結論，甲狀腺多顆結節的說明放甲狀腺，其餘放其他超音波
  const us = CK.us = CK.us || {}, note = String(us.note || '').trim();
  if(note){
    const k = /甲狀腺/.test(note) ? 'thyImp' : 'othImp';
    if(!String(us[k] || '').includes(note)) us[k] = [String(us[k] || '').trim(), note].filter(Boolean).join('\n');
  }
  delete us.note;
  const hx = CK.hx = CK.hx || {}, fam = Array.isArray(hx.fam) ? hx.fam : [];
  const old = fam.filter(k=> CK_OLD_FAM_CANCER[k]);
  if(!old.length) return;
  hx.fam = fam.filter(k=> !CK_OLD_FAM_CANCER[k]);
  if(!hx.fam.includes('cancer')) hx.fam.push('cancer');
  hx.famCancer = [hx.famCancer, old.map(k=> CK_OLD_FAM_CANCER[k]).join('、')].filter(Boolean).join('、');
}
// 家族史有沒有某種癌症：勾了「癌症」且文字裡有對應字眼
function ckFamCancer(re){ return (CK.hx.fam || []).includes('cancer') && re.test(CK.hx.famCancer || ''); }

function ckGet(path){ return path.split('.').reduce((o, k)=> o == null ? undefined : o[k], CK); }
// 報告「提早就醫」：預設空白，醫師有填才印；「帶入常用文字」填入 CK_WARN_DEFAULT
const CK_WARN_DEFAULT = '胸痛、呼吸困難、單側肢體無力或說話不清楚，請立即就醫。\n解黑便、吐血、皮膚或眼白變黃，請盡快回診。';
function ckWarnText(){ return CK.warn == null ? '' : String(CK.warn); }
function ckSet(path, v){
  const ks = path.split('.'), last = ks.pop();
  const o = ks.reduce((o, k)=> (o[k] = o[k] || {}), CK);
  o[last] = v;
}
function ckEsc(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ckToday(){ const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
function ckAgeAt(birth, date){
  if(!birth || !date) return null;
  const b = new Date(birth + 'T00:00:00'), d = new Date(date + 'T00:00:00');
  let a = d.getFullYear() - b.getFullYear();
  if(d.getMonth() < b.getMonth() || (d.getMonth() === b.getMonth() && d.getDate() < b.getDate())) a--;
  return a;
}

/* ---------- 身體測量、超音波與衍生指標的判讀 ---------- */
function ckPatient(){
  const sex = CK.info.sex || '', age = ckNum(CK.info.age);
  return {sex, male: sex === 'M', female: sex === 'F', age, preg: CK.hx.preg || ''};
}
function ckBodyJudge(P){
  const b = CK.body, out = {};
  const h = ckNum(b.h), w = ckNum(b.w);
  if(h && w){
    const bmi = w / Math.pow(h / 100, 2);
    const g = kBmiGrade(bmi);
    out.bmi = {v: bmi, g, ...(bmi < 18.5 ? {cat:'體重過輕', adv:'underweight'} : bmi < 24 ? {cat:'正常'} : bmi < 27 ? {cat:'過重', adv:'weight'} : {cat:'肥胖', adv:'weight'})};
  }
  // 判讀標準在 ../kit/report-kit.js（kBmiGrade、kWaistGrade、kBpGrade、BODY_META），與減重報告同一份
  const wa = ckNum(b.waist);
  if(wa != null) out.waist = {v: wa, cut: kWaistCut(P.male), g: kWaistGrade(wa, P.male), adv: 'weight'};
  const s = ckNum(b.sbp), d = ckNum(b.dbp);
  if(s != null && d != null) out.bp = {s, d, g: kBpGrade(s, d), cat: kBpTxt(s, d), adv:'bp'};
  const meta = {};
  BODY_META(P.male).forEach(x=> meta[x.id.replace('t-', '')] = x);
  const gOf = (k, v)=> rGrade(v, meta[k].cuts);
  const fat = ckNum(b.fat);
  if(fat != null) out.fat = {v: fat, cut: meta.fat.cuts[0][0], g: gOf('fat', fat), adv:'weight'};
  const vf = ckNum(b.visceral);
  if(vf != null) out.visceral = {v: vf, g: gOf('visceral', vf), adv:'weight'};
  const smi = ckNum(b.smi);
  if(smi != null) out.smi = {v: smi, cut: meta.smi.cuts[0][0], g: gOf('smi', smi), adv:'smi'};
  const pa = ckNum(b.phaseangle);
  if(pa != null) out.phase = {v: pa, g: gOf('phaseangle', pa), adv:'phase'};
  const wt = ckNum(b.water);
  if(wt != null){ const lo = P.male ? 50 : 45, hi = P.male ? 65 : 60; out.water = {v: wt, lo, hi, g: gOf('water', wt)}; }
  const ba = ckNum(b.bodyage);
  if(ba != null) out.bodyage = {v: ba, g: P.age != null && ba > P.age ? 1 : 0};
  // 身體組成分型與訓練主軸：共用的分型規則
  if(out.bmi && typeof classifyExercisePhenotype === 'function'){
    try{
      const p = classifyExercisePhenotype(P.male ? 'M' : 'F', out.bmi.v, fat == null ? NaN : fat, smi == null ? NaN : smi, pa == null ? NaN : pa);
      const rx = typeof EXERCISE_PRESCRIPTIONS !== 'undefined' ? EXERCISE_PRESCRIPTIONS[p] : null;
      out.pheno = {t: p, focus: rx ? rx.focus : '', partial: smi == null || pa == null, hasComp: fat != null || smi != null || pa != null};
    }catch(e){}
  }
  return out;
}

// c：按下診斷按鈕時帶入「結論」欄的字句（醫師可再手動修改）
const CK_ABD = {
  normal:{t:'正常', g:0, c:'本次檢查未發現明顯異常。'},
  fatty1:{t:'輕度脂肪肝', g:1, adv:'fatty', c:'輕度脂肪肝。'}, fatty2:{t:'中度脂肪肝', g:2, adv:'fatty', c:'中度脂肪肝。'}, fatty3:{t:'重度脂肪肝', g:2, adv:'fatty', c:'重度脂肪肝。'},
  liverdz:{t:'慢性肝實質病變', g:1, adv:'usother', c:'肝臟實質回音不均，符合慢性肝實質病變。'},
  cirrhosis:{t:'疑似肝硬化', g:2, adv:'usother', c:'肝臟表面不規則、實質回音粗糙，疑似肝硬化。'},
  lcyst:{t:'肝囊腫', g:0, d:'單純囊腫屬良性變化', c:'肝囊腫。'},
  hemangioma:{t:'肝血管瘤', g:0, d:'屬良性腫瘤', adv:'hemangioma', c:'肝血管瘤。'},
  lnod:{t:'肝臟結節', g:1, adv:'usother', c:'肝臟結節。'},
  lcalc:{t:'肝內鈣化點', g:0, d:'多屬過去發炎留下的痕跡', c:'肝內鈣化點。'},
  gbstone:{t:'膽結石', g:1, adv:'gbstone', c:'膽結石。'}, gbpolyp:{t:'膽囊瘜肉', g:1, c:'膽囊瘜肉。'},
  gbsludge:{t:'膽泥', g:1, adv:'usother', c:'膽囊內膽泥。'},
  postchole:{t:'膽囊切除術後', g:0, c:'膽囊已切除。'},
  cbd:{t:'總膽管擴張', g:2, adv:'usother', c:'總膽管擴張，需排除阻塞原因。'},
  panfat:{t:'胰臟脂肪浸潤', g:0, c:'胰臟脂肪浸潤。'},
  panvis:{t:'胰臟受腸氣遮蔽', g:0, d:'胰臟觀察受限', c:'胰臟受腸氣遮蔽，觀察受限。'},
  pancyst:{t:'胰臟囊性病灶', g:1, adv:'usother', c:'胰臟囊性病灶。'},
  splmeg:{t:'脾臟腫大', g:1, adv:'usother', c:'脾臟腫大。'},
  accspl:{t:'副脾', g:0, d:'屬先天變異', c:'副脾。'},
  kstone:{t:'腎結石', g:1, adv:'kstone', c:'腎結石。'}, kcyst:{t:'腎囊腫', g:0, d:'單純囊腫屬良性變化', c:'腎囊腫。'},
  hydro:{t:'腎水腫', g:2, adv:'usother', c:'腎水腫。'},
  ascites:{t:'腹水', g:2, adv:'usother', c:'腹水。'},
  other:{t:'其他', g:1, adv:'usother', c:''}
};
const CK_THY = {
  normal:{t:'正常', g:0, c:'未發現甲狀腺結節。'}, nodule:{t:'甲狀腺結節', g:1, c:'甲狀腺結節。'},
  cyst:{t:'甲狀腺囊腫', g:0, d:'單純囊腫屬良性變化', adv:'thyus', c:'甲狀腺囊腫。'}, goiter:{t:'甲狀腺腫大', g:1, adv:'thyus', c:'甲狀腺腫大。'},
  atrophy:{t:'甲狀腺萎縮', g:1, adv:'thyus', c:'甲狀腺萎縮。'},
  hetero:{t:'甲狀腺實質回音不均', g:1, adv:'thyus', c:'甲狀腺實質回音不均。'},
  hashimoto:{t:'橋本氏甲狀腺炎型態', g:1, adv:'thyus', c:'甲狀腺實質回音不均且血流增加，符合橋本氏甲狀腺炎型態。'},
  graves:{t:'葛瑞夫茲病型態', g:1, adv:'thyus', c:'甲狀腺血流瀰漫性增加，符合葛瑞夫茲病（Graves disease）型態。'},
  postop:{t:'甲狀腺切除術後', g:0, c:'甲狀腺切除術後，甲狀腺床無特殊發現。'},
  lymph:{t:'頸部淋巴結腫大', g:1, adv:'thyother', c:'頸部淋巴結腫大。'},
  other:{t:'其他', g:1, adv:'thyother', c:''}
};
// 頸動脈超音波（加選模組）：診斷按鈕、發現與結論和腹部同一套做法
const CK_CAR = {
  normal:{t:'正常', g:0, c:'雙側頸動脈內膜中層厚度正常，未見明顯斑塊。'},
  imtb:{t:'內膜中層臨界增厚', g:1, adv:'plaque', c:'頸動脈內膜中層厚度臨界增厚（0.8 至 1.0 mm），心血管風險中等。'},
  imt:{t:'內膜中層增厚', g:1, adv:'plaque', c:'頸動脈內膜中層厚度增厚，代表已有亞臨床動脈硬化，心血管風險上升。'},
  plaque:{t:'有斑塊', g:1, adv:'plaque', c:'頸動脈粥狀硬化斑塊。'},
  softp:{t:'軟斑塊', g:1, adv:'plaque', c:'斑塊為富含脂質的軟斑塊。'},
  calcp:{t:'鈣化斑塊', g:1, adv:'plaque', c:'斑塊為鈣化斑塊。'},
  ulcer:{t:'斑塊表面不規則', g:2, adv:'carotidref', c:'斑塊表面不規則，疑似潰瘍。'},
  sten50:{t:'中度狹窄', g:2, adv:'carotid50', c:'頸動脈中度狹窄（50% 至 69%），建議血管專科評估。'},
  sten70:{t:'重度狹窄', g:2, adv:'carotid50', c:'頸動脈重度狹窄（70% 以上），建議盡速轉介血管專科。'},
  vhypo:{t:'椎動脈發育不全', g:0, c:'椎動脈發育不全，多屬先天變異。'},
  steal:{t:'椎動脈逆流', g:2, adv:'carotidref', c:'椎動脈逆流，疑似鎖骨下動脈竊血。'},
  other:{t:'其他', g:1, adv:'usother', c:''}
};

/* ---------- 超音波「發現」欄：每個器官固定一行 ----------
   器官行由幾段組成，沒有診斷的段落寫正常字句；診斷的 f 回傳 [器官, 段落, 字句]。
   段落 '*' 會取代整行的正常字句（例如沒選側別的腎結石），'+' 則接在正常字句後面。 */
const ckSide = (o, k)=> o[k + 'Side'] || '';
const ckKid = (word, verb)=> (o, k)=>{
  const v = ckSide(o, k), b = verb ? `雙側腎臟${verb}${word}` : `雙側腎${word}`;
  return v === 'r' ? ['kid', 'r', `右腎${verb}${word}`] : v === 'l' ? ['kid', 'l', `左腎${verb}${word}`] : ['kid', '*', v === 'b' ? b : `${verb}腎${word}`];
};
const ckCarSide = (slot, part, s)=> (o, k)=> [slot, part, ({r:'右側', l:'左側', b:'雙側'}[ckSide(o, k)] || '') + s];
// 只選斑塊型態、沒選「有斑塊」時，斑塊行不能還寫「未見斑塊」
const ckPlaqueType = s=> o=> ['plaque', (o.carotid || []).includes('plaque') ? '+' : '*', s];
// 狹窄來自斑塊：沒選「有斑塊」時，斑塊行一起改成「可見斑塊」
const ckStenosis = s=> (o, k)=>{
  const f = ckCarSide('flow', 'f', s)(o, k);
  return (o.carotid || []).includes('plaque') ? f : [f, ['plaque', 'p', '頸動脈可見斑塊']];
};
const CK_FIND = {
  abd:{
    fatty1:['liver', 'echo', '輕度脂肪肝，肝實質回音增強，肝腎對比增加'],
    fatty2:['liver', 'echo', '中度脂肪肝，肝實質回音增強，肝腎對比增加，深部回音衰減，肝內血管邊界模糊'],
    fatty3:['liver', 'echo', '重度脂肪肝，肝實質回音增強，肝腎對比增加，深部回音衰減，肝內血管、膽囊壁與橫膈邊界模糊'],
    liverdz:['liver', 'echo', '實質回音不均，符合慢性肝實質病變'],
    cirrhosis:['liver', 'echo', '表面不規則，實質回音粗糙不均，疑似肝硬化'],
    lcyst:['liver', 'les', '可見肝囊腫'],
    hemangioma: o=> ['liver', 'les', '可見肝血管瘤' + (ckNum(o.hemangioma) != null ? `，約 ${ckNum(o.hemangioma)} cm` : '')],
    lnod:['liver', 'les', '可見肝臟結節'],
    lcalc:['liver', 'les', '可見肝內鈣化點'],
    gbstone:['gb', 'gb', '膽囊內可見結石'],
    gbpolyp: o=> ['gb', 'gb', '膽囊可見瘜肉' + (ckNum(o.gbpolyp) != null ? `，約 ${ckNum(o.gbpolyp)} mm` : '')],
    gbsludge:['gb', 'gb', '膽囊內可見膽泥'],
    postchole:['gb', 'gb', '膽囊已切除'],
    cbd:['gb', 'cbd', '總膽管擴張'],
    panfat:['pan', 'p', '實質呈脂肪浸潤'],
    panvis:['pan', 'p', '因腸氣遮蔽，觀察受限'],
    pancyst:['pan', 'p', '可見囊性病灶'],
    splmeg:['spl', 's', '脾臟腫大'],
    accspl:['spl', '+', '另可見副脾'],
    kstone: ckKid('結石', '可見'),
    kcyst: ckKid('囊腫', '可見'),
    hydro: ckKid('水腫', ''),
    ascites:['oth', 'asc', '可見腹水'],
    other: o=> o.abdOther ? ['oth', '+', String(o.abdOther)] : null
  },
  thy:{
    nodule: o=>{
      const tr = +o.tirads || 0, cm = ckNum(o.nodSize);
      return ['nod', 'n', '可見甲狀腺結節' + (cm != null ? `，最大約 ${cm} cm` : '') + (tr ? `，ACR TI-RADS TR${tr}` : '')];
    },
    cyst:['gland', '+', '可見單純囊腫'],
    goiter:['gland', 'size', '甲狀腺腫大'],
    atrophy:['gland', 'size', '甲狀腺萎縮'],
    hetero:['gland', '+', '實質回音不均'],
    hashimoto:['gland', '+', '實質回音不均且血流增加，符合橋本氏甲狀腺炎型態'],
    graves:['gland', '+', '血流瀰漫性增加，符合葛瑞夫茲病型態'],
    postop:['gland', 'size', '已切除，甲狀腺床無特殊發現'],
    lymph:['lymph', 'l', '頸部淋巴結腫大'],
    other: o=> o.thyOther ? ['gland', '+', String(o.thyOther)] : null
  },
  car:{
    imtb:['imt', 'v', '臨界增厚（0.8 至 1.0 mm）'],
    imt:['imt', 'v', '增厚（大於 1.0 mm）'],
    plaque: ckCarSide('plaque', 'p', '頸動脈可見斑塊'),
    softp: ckPlaqueType('斑塊為富含脂質的軟斑塊'),
    calcp: ckPlaqueType('斑塊為鈣化斑塊'),
    ulcer: ckPlaqueType('斑塊表面不規則，疑似潰瘍'),
    sten50: ckStenosis('內頸動脈中度狹窄（50% 至 69%）'),
    sten70: ckStenosis('內頸動脈重度狹窄（70% 以上）'),
    vhypo: ckCarSide('vert', 'v', '椎動脈發育不全'),
    steal: ckCarSide('vert', 'v', '椎動脈逆流，疑似鎖骨下動脈竊血')
  }
};
const CK_USF = {
  abd:{obj:()=> CK.us, sel:'abd', T: CK_ABD, deps:/^us\.(abd|gbpolyp|hemangioma|abdOther|\w+Side)$/, slots:[
    ['liver', '肝臟', [['size', '大小正常'], ['echo', '實質回音均勻'], ['les', '未見局部病灶']]],
    ['gb', '膽囊與膽管', [['gb', '膽囊正常'], ['cbd', '總膽管管徑在正常範圍內']]],
    ['pan', '胰臟', [['p', '無特殊發現']]],
    ['spl', '脾臟', [['s', '大小與實質回音正常']]],
    ['kid', '腎臟', [['r', '右腎無特殊發現'], ['l', '左腎無特殊發現']]],
    ['oth', '其他', [['asc', '無腹水'], ['ao', '主動脈管徑正常']]]
  ]},
  thy:{obj:()=> CK.us, sel:'thy', T: CK_THY, deps:/^us\.(thy|tirads|nodSize|thyOther)$/, slots:[
    ['gland', '甲狀腺', [['size', '大小與形態正常']]],
    ['nod', '甲狀腺結節', [['n', '未發現甲狀腺結節']]],
    ['lymph', '頸部淋巴結', [['l', '無頸部淋巴結腫大']]]
  ]},
  car:{obj:()=> (CK.mod = CK.mod || {}), sel:'carotid', T: CK_CAR, deps:/^mod\.(carotid|imt|\w+Side)$/, slots:[
    ['imt', '內膜中層厚度（IMT）', [['v', '雙側在正常範圍內']]],
    ['plaque', '斑塊', [['p', '未見斑塊']]],
    ['flow', '血流與狹窄', [['f', '雙側頸動脈血流正常，無明顯狹窄']]],
    ['vert', '椎動脈', [['v', '雙側椎動脈血流正常']]]
  ], extra: o=> ckNum(o.imt) != null ? ['imt', '+', `最大 ${ckNum(o.imt)} mm`] : null}
};
// 依目前勾選產生各器官行：[[器官 id, 整行文字], ...]；sel 給空陣列就是預設正常內容
function ckUsLines(area, sel){
  const A = CK_USF[area], o = A.obj(), F = CK_FIND[area], ph = {};
  const put = r=>{ if(!r) return; (Array.isArray(r[0]) ? r : [r]).forEach(([slot, part, s])=>{ if(!s) return; ((ph[slot] = ph[slot] || {})[part] = ph[slot][part] || []).push(s); }); };
  (sel || o[A.sel] || []).forEach(k=>{ const f = F[k]; if(f) put(typeof f === 'function' ? f(o, k) : f); });
  if(A.extra) put(A.extra(o));
  return A.slots.map(([id, label, parts])=>{
    const P = ph[id] || {}, star = P['*'] || [], seg = [];
    parts.forEach(([pid, n])=>{ if(P[pid]) seg.push(...P[pid]); else if(!star.length) seg.push(n); });
    seg.push(...star, ...(P['+'] || []));
    return [id, label + '：' + seg.join(seg.some(s=> s.includes('，')) ? '；' : '，') + '。'];
  });
}
// 診斷或大小改了就更新發現欄：只換掉還是自動產生內容的行，醫師改過或刪掉的行不動
function ckUsFindSync(area, force){
  const A = CK_USF[area], o = A.obj(), key = area + 'Find', akey = area + 'Auto';
  const gen = ckUsLines(area), cur = String(o[key] || '');
  const auto = o[akey] || Object.fromEntries(ckUsLines(area, []));
  let out = gen.map(x=> x[1]);
  if(!force && cur.trim()){
    const lines = cur.split('\n');
    gen.forEach(([id, line])=>{
      const label = line.slice(0, line.indexOf('：') + 1);
      const i = lines.findIndex(l=> l.startsWith(label));
      if(i >= 0 && lines[i] === auto[id]) lines[i] = line;
    });
    out = lines;
  }
  o[key] = out.join('\n');
  o[akey] = Object.fromEntries(gen);
}
// 發現欄是不是還跟自動產生的一樣（重新產生前用來判斷要不要確認）
function ckUsFindEdited(area){
  const o = CK_USF[area].obj(), cur = String(o[area + 'Find'] || '').trim();
  return !!cur && cur !== ckUsLines(area).map(x=> x[1]).join('\n');
}
function ckUsDeps(path){ Object.keys(CK_USF).forEach(a=>{ if(CK_USF[a].deps.test(path)) ckUsFindSync(a); }); }
// 診斷按鈕增減時，同步結論欄：拿掉取消的字句、補上新選的字句，其餘手動輸入的文字保留
function ckUsImpSync(area, before, after){
  const A = CK_USF[area], o = A.obj(), key = area + 'Imp';
  let s = String(o[key] || '');
  // 有的結論是另一句的一部分（「甲狀腺結節。」在「未發現甲狀腺結節。」裡），比對前先把較長的那幾句遮起來
  const all = Object.values(A.T).map(x=> x.c).filter(Boolean);
  const masked = (c, fn)=>{
    const longer = all.filter(x=> x !== c && x.includes(c));
    longer.forEach((x, i)=> s = s.split(x).join('\u0000' + i + '\u0000'));
    const r = fn();
    longer.forEach((x, i)=> s = s.split('\u0000' + i + '\u0000').join(x));
    return r;
  };
  before.filter(k=> !after.includes(k)).forEach(k=>{ const c = A.T[k] && A.T[k].c; if(c) masked(c, ()=>{ s = s.split(c).join(''); }); });
  after.filter(k=> !before.includes(k)).forEach(k=>{ const c = A.T[k] && A.T[k].c; if(c && !masked(c, ()=> s.includes(c))) s += c; });
  o[key] = s.replace(/^\s+|\s+$/g, '');
}

// 超音波每個發現一筆：{area, t, g, d, adv}
function ckUsJudge(){
  const u = CK.us, out = [];
  (u.abd || []).forEach(k=>{
    const x = CK_ABD[k]; if(!x) return;
    let it = {area:'腹部', t: x.t, g: x.g, d: x.d || '', adv: x.adv || ''};
    if(k === 'gbpolyp'){
      const mm = ckNum(u.gbpolyp);
      if(mm == null) it = {...it, g:1, d:'請補上大小，追蹤間隔依大小決定', adv:'gbpolyp'};
      else if(mm >= 10) it = {...it, t:`膽囊瘜肉 ${mm} mm`, g:2, d:'達 10 mm 以上', adv:'gbpolyp10'};
      else if(mm > 5) it = {...it, t:`膽囊瘜肉 ${mm} mm`, g:1, d:'大於 5 mm、未達 10 mm', adv:'gbpolyp6'};
      else it = {...it, t:`膽囊瘜肉 ${mm} mm`, g:0, d:'5 mm 以下，6 個月後超音波確認大小', adv:'gbpolyp5'};
    }
    if(k === 'hemangioma' && ckNum(u.hemangioma) != null) it.t = `肝血管瘤 ${ckNum(u.hemangioma)} cm`;
    if(k === 'other') it.t = u.abdOther ? String(u.abdOther) : '其他發現';
    out.push(it);
  });
  (u.thy || []).forEach(k=>{
    const x = CK_THY[k]; if(!x) return;
    let it = {area:'甲狀腺', t: x.t, g: x.g, d: x.d || '', adv: x.adv || ''};
    if(k === 'nodule'){
      // ACR TI-RADS（2017）：依分級與最大徑決定穿刺或追蹤
      const tr = +u.tirads || 0, cm = ckNum(u.nodSize);
      it.t = `甲狀腺結節${tr ? ' TR' + tr : ''}${cm != null ? ' ' + cm + ' cm' : ''}`;
      const lim = {3:[2.5, 1.5], 4:[1.5, 1.0], 5:[1.0, .5]}[tr];
      if(!tr || cm == null) it = {...it, g:1, d:'請補上 TI-RADS 分級與大小', adv:'nodfu'};
      else if(tr <= 2) it = {...it, g:0, d:'良性特徵，不需要穿刺', adv:'nodfu'};
      else if(cm >= lim[0]) it = {...it, g:2, d:`依 TI-RADS，TR${tr} 達 ${lim[0]} cm 建議細針穿刺`, adv:'fna'};
      else if(cm >= lim[1]) it = {...it, g:1, d:`依 TI-RADS，TR${tr} 達 ${lim[1]} cm 建議超音波追蹤`, adv:'nodfu'};
      else if(tr >= 5) it = {...it, g:1, d:'未達 TI-RADS 追蹤大小（0.5 cm），但屬高度可疑特徵，建議 6 個月後超音波複查', adv:'nodfu'};
      else it = {...it, g:0, d:'未達 TI-RADS 追蹤大小', adv:'nodfu'};
    }
    if(k === 'other') it.t = u.thyOther ? String(u.thyOther) : '其他發現';
    out.push(it);
  });
  return out;
}

/* ---------- 貼上報告工具（adigu2025.github.io/report/）的英文超音波報告 ----------
   以報告標題切開腹部與甲狀腺，FINDINGS 的固定片語轉成勾選；大小是醫師自由輸入的備註，抓得到才帶入。
   回傳 {abd, thy, msg}；abd、thy 為 null 表示這次沒貼該部位。 */
function ckSizeOf(s, unit){
  // 「1.2 x 0.8 x 0.9 cm」取最大值；unit 是想要的單位（mm 或 cm）
  const m = /((?:\d+(?:\.\d+)?\s*[x×*]\s*)*\d+(?:\.\d+)?)\s*(mm|cm)\b/i.exec(s || '');
  if(!m) return null;
  const v = Math.max(...m[1].split(/[x×*]/i).map(parseFloat));
  const u = m[2].toLowerCase();
  return u === unit ? v : u === 'cm' ? Math.round(v * 100) / 10 : Math.round(v) / 10;
}
function ckParseUsText(text){
  const T = String(text || '').replace(/\r/g, '');
  const msg = [];
  const part = re=>{ const m = re.exec(T); if(!m) return null; const rest = T.slice(m.index + m[0].length); const end = rest.search(/(ABDOMINAL|THYROID) ULTRASOUND REPORT/i); return end < 0 ? rest : rest.slice(0, end); };
  const sec = (s, re)=>{ const m = re.exec(s); return m ? m[1] : ''; };
  let abd = null, thy = null;
  const A = part(/ABDOMINAL ULTRASOUND REPORT/i) || (/LIVER:|GALLBLADDER/i.test(T) && !/THYROID/i.test(T) ? T : null);
  if(A != null){
    const liver = sec(A, /LIVER:([^\n]*)/i), gb = sec(A, /GALLBLADDER[^:\n]*:([^\n]*)/i), kid = sec(A, /KIDNEYS:([^\n]*)/i);
    const imp = sec(A, /IMPRESSION:\s*\n?([^\n]*)/i);
    const list = [], u = {};
    if(/severe fatty liver/i.test(liver)) list.push('fatty3');
    else if(/moderate fatty liver/i.test(liver)) list.push('fatty2');
    else if(/mild fatty liver/i.test(liver)) list.push('fatty1');
    if(/gallbladder stone|cholelithiasis/i.test(gb + imp)) list.push('gbstone');
    if(/gallbladder polyp/i.test(gb)){
      list.push('gbpolyp');
      // 片語本身有「less than 5mm」「5–9mm」「≥10mm」，先拿掉再找醫師寫的大小
      const seg = gb.split(';').filter(x=> /polyp/i.test(x)).join(';').replace(/less than 5mm|5[–-]9mm|≥10mm/gi, '');
      const mm = ckSizeOf(seg, 'mm');
      if(mm != null) u.gbpolyp = String(mm);
      else if(/≥10mm/i.test(gb)) u.gbpolyp = '10';
      else msg.push('膽囊瘜肉沒有寫大小，請補上');
    }
    if(/hepatic cyst|simple cyst/i.test(liver)) list.push('lcyst');
    if(/hemangioma/i.test(liver)){
      list.push('hemangioma');
      const cm = ckSizeOf(liver.split(';').filter(x=> /hemangioma/i.test(x)).join(';'), 'cm');
      if(cm != null) u.hemangioma = String(cm);
    }
    if(/renal stone|nephrolith/i.test(kid)) list.push('kstone');
    if(/renal cyst/i.test(kid)) list.push('kcyst');
    // 印象裡沒有對應選項的項目，放進「其他」
    const known = /fatty liver|cholelithiasis|gallbladder polyp|hepatic cyst|hemangioma|renal (stone|cyst)|no significant|unremarkable/i;
    const other = imp.replace(/\.$/, '').split(/\.\s+|;\s*/).map(x=> x.trim()).filter(x=> x && !known.test(x));
    if(other.length){ list.push('other'); u.abdOther = other.join('；'); msg.push('有沒對應到選項的發現，已放進「其他」，請改成中文'); }
    abd = {list: list.length ? list : ['normal'], u};
  }
  const Th = part(/THYROID ULTRASOUND REPORT/i);
  if(Th != null){
    const gland = sec(Th, /THYROID GLAND:([^\n]*)/i);
    const list = [], u = {};
    const nods = [...Th.matchAll(/Nodule \d+:[^\n]*?size ([^;]*);[^\n]*?\(TR(\d)/gi)].map(m=> ({cm: ckSizeOf(m[1], 'cm'), tr: +m[2]}));
    if(nods.length){
      // 先挑處置最積極的（穿刺 > 追蹤 > 不需處理），再比分級與大小；TR4 0.9 cm 不如 TR3 1.8 cm 需要追蹤
      const act = n=>{ const lim = {3:[2.5, 1.5], 4:[1.5, 1.0], 5:[1.0, .5]}[n.tr]; return !lim || n.cm == null ? 0 : n.cm >= lim[0] ? 2 : n.cm >= lim[1] ? 1 : 0; };
      nods.sort((a, b)=> act(b) - act(a) || b.tr - a.tr || (b.cm || 0) - (a.cm || 0));
      list.push('nodule');
      u.tirads = String(nods[0].tr);
      if(nods[0].cm != null) u.nodSize = String(nods[0].cm); else msg.push('甲狀腺結節沒有寫大小，請補上');
      if(nods.length > 1){
        u.noteAdd = `甲狀腺共 ${nods.length} 顆結節，以上為最需要處理的一顆；其餘：` + nods.slice(1).map(n=> `TR${n.tr}${n.cm != null ? ' ' + n.cm + ' cm' : ''}`).join('、') + '。';
      }
    }
    if(/cystic lesion within the thyroid/i.test(Th)) list.push('cyst');
    if(/goiter|enlarged/i.test(gland)) list.push('goiter');
    thy = {list: list.length ? list : ['normal'], u};
  }
  return {abd, thy, msg};
}
function ckImportUs(text){
  const r = ckParseUsText(text);
  if(!r.abd && !r.thy) return {ok: false, msg: ['看不出是腹部或甲狀腺超音波報告，請貼上報告工具產生的完整英文報告（含 FINDINGS 與 IMPRESSION）']};
  const U = CK.us;
  const done = [];
  if(r.abd){
    ckUsImpSync('abd', U.abd || [], r.abd.list);
    U.abd = r.abd.list;
    ['gbpolyp', 'hemangioma', 'abdOther'].forEach(k=>{ if(r.abd.u[k] != null) U[k] = r.abd.u[k]; });
    ckUsFindSync('abd');
    done.push('腹部：' + r.abd.list.map(k=> CK_ABD[k].t).join('、'));
  }
  if(r.thy){
    ckUsImpSync('thy', U.thy || [], r.thy.list);
    U.thy = r.thy.list;
    ['tirads', 'nodSize'].forEach(k=>{ if(r.thy.u[k] != null) U[k] = r.thy.u[k]; });
    ckUsFindSync('thy');
    // 多顆結節：其餘幾顆的說明接在甲狀腺結論後面
    if(r.thy.u.noteAdd && !String(U.thyImp || '').includes(r.thy.u.noteAdd)) U.thyImp = (String(U.thyImp || '').trim() ? String(U.thyImp).trim() + '\n' : '') + r.thy.u.noteAdd;
    done.push('甲狀腺：' + r.thy.list.map(k=> CK_THY[k].t).join('、') + (U.tirads ? `（TR${U.tirads}${U.nodSize ? ' ' + U.nodSize + ' cm' : ''}）` : ''));
  }
  return {ok: true, done, msg: r.msg};
}

/* ---------- 附件：超音波、胃腸鏡、病理、TANITA 等報告 ----------
   PDF 有文字層就讀文字自動判讀，並把每頁轉成圖片附在報告最後；掃描檔或照片只附圖片，內容要手動輸入。
   CK.att 只存檔名與種類（會進暫存），圖片放 CK_PAGES，重新整理後要重新上傳。 */
const CK_ATT_KIND = {
  tanita:'TANITA 身體組成', us:'超音波報告', egd:'胃鏡報告', egdpath:'胃鏡病理報告', colon:'大腸鏡報告', colonpath:'大腸鏡病理報告',
  ecg:'心電圖', carotid:'頸動脈超音波報告', ldct:'低劑量肺部電腦斷層報告'
};
// 讀 PDF：pages 每頁圖片；lines 依 y 座標排成列（判讀英文報告用）；flat 每頁項目以空白串接（和減重報告的 TANITA 擷取同格式）
async function ckPdfRead(file){
  await ensurePdfjs();
  if(typeof pdfjsLib === 'undefined') throw new Error('PDF 元件載入失敗，請連網後重新整理');
  const pdf = await pdfjsLib.getDocument({data: await file.arrayBuffer()}).promise;
  const pages = [], lines = [], flat = [];
  for(let i = 1; i <= pdf.numPages; i++){
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    flat.push(tc.items.map(it=> it.str).join(' '));
    lines.push(...pdfTextLines(tc));
    const vp = page.getViewport({scale: 1.6});
    const cv = document.createElement('canvas');
    cv.width = vp.width; cv.height = vp.height;
    try{ await page.render({canvasContext: cv.getContext('2d'), viewport: vp, intent: 'print'}).promise; pages.push(cv.toDataURL('image/jpeg', .85)); }catch(e){ console.warn(e); }
  }
  return {pages, text: lines.join('\n'), flat: flat.join('\n')};
}
function ckReadImage(file){ return new Promise(r=>{ const fr = new FileReader(); fr.onload = ()=> r(fr.result); fr.onerror = ()=> r(''); fr.readAsDataURL(file); }); }

// 病理報告只取「診斷」段落放進摘要，表頭、檢體資料、肉眼與顯微描述都留在附件原文
function ckPathDx(text){
  const s = String(text || '');
  // 只認行首的「DIAGNOSIS：」，表頭的「臨床診斷 Clinical Diagnosis」「病理診斷與臨床診斷比較」不算
  const m = s.match(/(^|\n)[ \t]*(病理診斷|診斷結果|PATHOLOGIC(?:AL)? DIAGNOSIS|DIAGNOSIS)[ \t]*[:：]/i);
  if(!m) return '';
  let t = s.slice(m.index + m[0].length);
  const end = t.search(/\n\s*(GROSS|MICROSCOP|COMMENT|NOTE|肉眼|顯微|巨觀|備註|報告醫師|病理醫師|簽核)/i);
  if(end > 0) t = t.slice(0, end);
  t = t.trim();
  return t.length > 500 ? t.slice(0, 500) + '……' : t;
}
// 上傳後依種類判讀；回傳 {done:[], msg:[]}
function ckAttParse(kind, text, flat, fname){
  if(!String(text || '').trim()) return {done: [], msg: ['這個 PDF 沒有文字層（可能是掃描檔），已附在報告後面，內容請手動輸入']};
  if(kind === 'tanita') return ckImportTanita(flat || text, text, fname || '');
  if(kind === 'us'){ const r = ckImportUs(text); return r.ok ? r : {done: [], msg: ['讀不出超音波發現，已附在報告後面，請手動勾選']}; }
  if(kind === 'egd' || kind === 'colon'){ const r = ckImportScope(text, kind); return r.ok ? r : {done: [], msg: ['讀不出內視鏡發現，已附在報告後面，請手動勾選']}; }
  if(kind === 'egdpath' || kind === 'colonpath'){
    const k = kind === 'egdpath' ? 'egdPathNote' : 'colonPathNote';
    const dx = ckPathDx(text);
    if(dx && !String(CK.mod[k] || '').trim()) CK.mod[k] = dx;
    return ckImportPath(kind === 'egdpath' ? 'egd' : 'colon', text);
  }
  return {done: [], msg: []};
}
// 圖片與掃描檔：用 Tesseract.js 在瀏覽器裡辨識英文（圖片不會上傳到任何地方，只下載辨識引擎與英文字庫）
const CK_OCR_KINDS = ['us', 'egd', 'colon', 'egdpath', 'colonpath'];
let ckOcrLoad = null;
function ckEnsureOcr(){
  if(window.Tesseract) return Promise.resolve();
  return ckOcrLoad || (ckOcrLoad = new Promise((ok, no)=>{
    const s = document.createElement('script');
    // 與臨床計算用同一個網址，任一邊下載過，另一邊就直接用快取
    s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    s.onload = ok; s.onerror = ()=>{ ckOcrLoad = null; no(new Error('影像辨識元件載入失敗，請確認網路')); };
    document.head.appendChild(s);
  }));
}
// 辨識元件啟動要好幾秒，連續附加多份報告時沿用同一個；閒置 2 分鐘才關掉，釋放記憶體
let ckOcrWorker = null, ckOcrIdle = null;
async function ckOcr(srcs){
  await ckEnsureOcr();
  clearTimeout(ckOcrIdle);
  if(!ckOcrWorker) ckOcrWorker = Tesseract.createWorker('eng').catch(err=>{ ckOcrWorker = null; throw err; });
  const w = await ckOcrWorker;
  let t = '';
  try{ for(const s of srcs) t += (await w.recognize(s)).data.text + '\n'; }
  finally{
    ckOcrIdle = setTimeout(()=>{ const p = ckOcrWorker; ckOcrWorker = null; if(p) p.then(x=> x.terminate()).catch(()=>{}); }, 120000);
  }
  return t;
}
/* 優品報告的照片或截圖：用中英文影像辨識取得每個字的位置，再套和 PDF 同一套欄位判讀（lab/lab.js 的 ckParseRepLines）。
   影像辨識可能認錯小數點或數字，報告會標示「影像辨識」，數值要逐項和原始報告核對。 */
let ckLabOcrWorker = null, ckLabOcrIdle = null;
async function ckOcrLab(canvas){
  await ckEnsureOcr();
  clearTimeout(ckLabOcrIdle);
  // 與臨床計算同樣用 chi_tra＋eng，字庫下載過一次就由瀏覽器快取
  if(!ckLabOcrWorker) ckLabOcrWorker = Tesseract.createWorker(['chi_tra', 'eng']).catch(err=>{ ckLabOcrWorker = null; throw err; });
  const w = await ckLabOcrWorker;
  try{ return (await w.recognize(canvas)).data; }
  finally{
    ckLabOcrIdle = setTimeout(()=>{ const p = ckLabOcrWorker; ckLabOcrWorker = null; if(p) p.then(x=> x.terminate()).catch(()=>{}); }, 120000);
  }
}
// 放大到指定寬度、轉灰階，並擦掉表格的長橫線（橫線會讓小數點被吃掉）
function ckLabImgCanvas(src, target){
  return new Promise((ok, no)=>{
    const img = new Image();
    img.onload = ()=>{
      const k = Math.max(1, Math.min(4, target / img.naturalWidth));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.filter = 'grayscale(1)';
      g.drawImage(img, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height), p = d.data, min = Math.round(c.width / 25);
      for(let y = 0; y < c.height; y++){
        let run = 0; const row = y * c.width * 4;
        for(let x = 0; x <= c.width; x++){
          if(x < c.width && p[row + x * 4] < 170){ run++; continue; }
          if(run >= min) for(let j = x - run; j < x; j++){ const o = row + j * 4; p[o] = p[o + 1] = p[o + 2] = 255; }
          run = 0;
        }
      }
      g.putImageData(d, 0, 0);
      ok(c);
    };
    img.onerror = ()=> no(new Error('圖片無法開啟'));
    img.src = src;
  });
}
// 同一張圖用兩種放大倍率各辨識一次：兩次讀到相同數值才算數，不一致或只有一次讀到的項目標起來請特別核對。
// 影像辨識認錯數字（55 認成 59）時不會有任何徵兆，只有比對兩次結果才抓得到
async function ckParseImage(file){
  const src = await ckReadImage(file);
  if(!src) throw new Error('圖片無法讀取');
  const A = await ckOcrRep(src, 2000, file.name), B = await ckOcrRep(src, 2800, file.name);
  const [rep, other] = A.rows.length >= B.rows.length ? [A, B] : [B, A];
  const id = r=> r.key || r.code.replace(/\s+/g, '').toUpperCase();
  const om = new Map(other.rows.map(r=> [id(r), r]));
  const doubt = new Set();
  rep.rows.forEach(r=>{
    const o = om.get(id(r));
    const differ = o && (ckNum(o.raw) !== ckNum(r.raw) || (ckNum(r.raw) == null && o.raw !== r.raw));
    if(differ) r.raw = '';   // 兩次讀到不同數值：不知道哪個對，留空請手動填
    if(!String(r.raw || '').trim() || !o || differ) doubt.add(CK_LAB_BY[r.key] ? CK_LAB_BY[r.key][2] : r.code);
  });
  ['name', 'chart', 'sex', 'birth', 'age', 'date', 'orderDate', 'reportDate', 'sid'].forEach(k=>{ if(!rep[k] && other[k]) rep[k] = other[k]; });
  rep.unverified = rep.unverified || other.unverified;
  rep.doubt = [...doubt];
  return {rep, pages: [src]};
}
async function ckOcrRep(src, target, fname){
  const c = await ckLabImgCanvas(src, target);
  const data = await ckOcrLab(c);
  const k = 595 / c.width;   // 換算成 PDF 頁寬，欄位切點才能沿用
  const half = s=> s.replace(/[！-～]/g, ch=> String.fromCharCode(ch.charCodeAt(0) - 0xFEE0)).replace(/　/g, ' ');
  const cjk = /[一-鿿]/;
  const lines = (data.lines || []).map(l=>{
    const ws = (l.words || []).filter(w=> w.bbox && String(w.text || '').trim()).sort((a, b)=> a.bbox.x0 - b.bbox.x0);
    const h = l.bbox ? l.bbox.y1 - l.bbox.y0 : 30;
    // 中文常被拆成一個字一個字，相鄰的中文字併成同一段（表頭才找得到「中文名稱」）；英文與數字維持原本分段
    const items = [];
    ws.forEach(w=>{
      const s = half(String(w.text).trim()), last = items[items.length - 1];
      if(last && cjk.test(last.s.slice(-1)) && cjk.test(s[0]) && w.bbox.x0 - last.x1 < h * 0.6){
        last.s += s;
        last.x1 = w.bbox.x1;
      } else items.push({s, x0: w.bbox.x0, x1: w.bbox.x1});
    });
    return {y: -((l.bbox ? l.bbox.y0 + l.bbox.y1 : 0) / 2) * k, items: items.map(t=> ({s: t.s, x: t.x0 * k}))};
  }).filter(l=> l.items.length);
  const rep = {id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), file: fname, rows: [], unverified: false, ocr: true};
  ckParseRepLines(lines, rep, true, '', true);
  return rep;
}

async function ckAttach(kind, files){
  const box = KD.querySelector(`.k-att[data-att="${kind}"]`);
  const msgBox = box && box.querySelector('.k-amsg');
  const out = {done: [], msg: []};
  for(const f of [...files]){
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name), isImg = /^image\/(jpeg|png|webp)$/.test(f.type);
    if(!isPdf && !isImg){ out.msg.push(`${f.name} 不是 PDF 或圖片（JPG、PNG），已略過`); continue; }
    const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    try{
      let text = '', flat = '', ocr = false;
      if(isImg){
        CK_PAGES[id] = [await ckReadImage(f)];
      } else {
        const r = await ckPdfRead(f);
        CK_PAGES[id] = r.pages; text = r.text; flat = r.flat;
      }
      if(!text.trim() && CK_OCR_KINDS.includes(kind)){
        if(msgBox) msgBox.innerHTML = `<div><span class="g1">辨識中</span><span>${ckEsc(f.name)}：正在辨識圖片文字，約需 5 至 20 秒</span></div>`;
        try{ text = flat = await ckOcr(CK_PAGES[id]); ocr = true; }
        catch(err){ out.msg.push(`${f.name}：${err.message}，已附在報告後面，內容請手動輸入`); }
      }
      if(text.trim()){
        const p = ckAttParse(kind, text, flat, f.name);
        out.done.push(...p.done); out.msg.push(...p.msg);
        if(ocr) out.msg.push(`${f.name} 是用影像辨識讀出的文字，請逐項核對勾選結果`);
      } else if(isImg || ocr) out.msg.push(`${f.name} 讀不到文字，已附在報告後面；內容請手動輸入`);
      else if(!ocr) { const p = ckAttParse(kind, '', ''); out.msg.push(...p.msg); }
      CK.att.push({id, kind, name: f.name});
      ckPagesUnsaved = true;
    }catch(err){ console.error(err); out.msg.push(`${f.name} 讀取失敗：${err.message}`); }
  }
  ckSave();
  ckChanged();
  ckRenderAtt();
  if(msgBox) msgBox.innerHTML = out.done.map(t=> `<div><span class="g0">已帶入</span><span>${ckEsc(t)}</span></div>`).join('') +
    out.msg.map(t=> `<div><span class="g1">請確認</span><span>${ckEsc(t)}</span></div>`).join('');
}
function ckInitAtt(){
  KD.querySelectorAll('.k-att[data-att]').forEach(box=>{
    const kind = box.dataset.att;
    box.innerHTML = `<div class="k-adrop" tabindex="0"><b>${ckEsc(box.dataset.label || CK_ATT_KIND[kind])}</b></div>` +
      `<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" multiple hidden><div class="k-alist"></div><div class="k-find k-amsg"></div>`;
    const drop = box.querySelector('.k-adrop'), fi = box.querySelector('input');
    drop.addEventListener('click', ()=> fi.click());
    // 網頁版病理報告：Win＋Shift＋S 截圖後直接貼上
    drop.addEventListener('paste', e=>{
      const imgs = [...(e.clipboardData ? e.clipboardData.items : [])].filter(it=> it.kind === 'file' && /^image\//.test(it.type))
        .map((it, i)=> { const b = it.getAsFile(); return new File([b], `截圖${i ? i + 1 : ''}.png`, {type: b.type}); });
      if(imgs.length){ e.preventDefault(); ckAttach(kind, imgs); }
    });
    fi.addEventListener('change', ()=>{ ckAttach(kind, fi.files); fi.value = ''; });
    drop.addEventListener('dragover', e=>{ e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', ()=> drop.classList.remove('over'));
    drop.addEventListener('drop', e=>{ e.preventDefault(); drop.classList.remove('over'); ckAttach(kind, e.dataTransfer.files); });
    box.querySelector('.k-alist').addEventListener('click', e=>{
      const id = e.target.dataset && e.target.dataset.adel;
      if(!id) return;
      CK.att = CK.att.filter(a=> a.id !== id);
      delete CK_PAGES[id];
      // TANITA 全部移除後，下一份上傳的不論日期都可以帶入
      if(!CK.att.some(a=> a.kind === 'tanita')) delete CK.tanitaDate;
      ckDirty = true; ckSave(); ckRenderAtt();
    });
  });
}
function ckRenderAtt(){
  KD.querySelectorAll('.k-att[data-att]').forEach(box=>{
    const list = CK.att.filter(a=> a.kind === box.dataset.att);
    box.querySelector('.k-alist').innerHTML = list.map(a=>{
      const pg = CK_PAGES[a.id];
      return `<div class="k-aitem">${pg && pg[0] ? `<img src="${pg[0]}" alt="">` : ''}<span>${ckEsc(a.name)}${pg ? `（${pg.length} 頁）` : '（需重新上傳）'}</span><button data-adel="${a.id}">移除</button></div>`;
    }).join('');
  });
}

/* TANITA：和減重報告共用同一份判讀（tanitaParse，在 kit/report-kit.js），擷取結果是關鍵字比對，帶入後欄位要人工核對。
   帶入規則和減重報告相同：欄位空白、或目前的值本來就是上傳帶入的（CK.bodySrc 有記錄）才寫入，自己輸入或改過的值不覆蓋。
   有多份時以量測日期最新的為準（CK.tanitaDate 記錄已帶入那份的日期），比它舊的報告只附圖、不帶數值。
   姓名不從 TANITA 帶入：報表印的是「名 姓」順序，姓名維持從抽血報告帶入。 */
const CK_TANITA_KEY = {weight:'w', height:'h', fat:'fat', fatmass:'fatmass', muscle:'muscle', visceral:'visceral', water:'water', bmr:'bmr', bodyage:'bodyage', smi:'smi', phaseangle:'phaseangle'};
function ckImportTanita(flat, lineText, fname){
  if(typeof tanitaParse !== 'function') return {done: [], msg: ['減重報告的擷取元件沒有載入，請重新整理']};
  const date = tanitaDate(flat);
  if(date && CK.tanitaDate && date < CK.tanitaDate)
    return {done: [], msg: [`${fname} 的量測日期 ${date} 比已帶入的 TANITA（${CK.tanitaDate}）舊，只附在報告後面，數值沒有帶入`]};
  const {f} = tanitaParse(flat, lineText, CK.body.h, !(CK.bodySrc && CK.bodySrc.h));
  if(!Object.keys(f).length) return {done: [], msg: ['讀不到 TANITA 數值，已附在報告後面，請手動輸入']};
  // 帶入成功不顯示提示（和減重報告一致）：帶入的欄位標「上傳」，自己改過的欄位不覆蓋
  CK.bodySrc = CK.bodySrc || {};
  Object.keys(f).forEach(src=>{
    const k = CK_TANITA_KEY[src];
    if(!k) return;
    if(String(CK.body[k] == null ? '' : CK.body[k]).trim() && !CK.bodySrc[k]) return;
    CK.body[k] = String(f[src]);
    CK.bodySrc[k] = 'upload';
  });
  if(date) CK.tanitaDate = date;
  return {done: [], msg: []};
}

/* 報告工具的英文胃鏡（ESOPHAGOGASTRODUODENOSCOPY）與大腸鏡（COLONOSCOPY）報告：
   依 FINDINGS 與 IMPRESSION 的關鍵字勾選診斷與處置；病理要等病理報告。 */
function ckImportScope(text, only){
  const T = String(text || '').replace(/\r/g, '');
  const cut = re=>{ const m = re.exec(T); if(!m) return null; const rest = T.slice(m.index + m[0].length); const e = rest.search(/(ESOPHAGOGASTRODUODENOSCOPY|COLONOSCOPY) \(/i); return e < 0 ? rest : rest.slice(0, e); };
  let E = cut(/ESOPHAGOGASTRODUODENOSCOPY \(EGD\) REPORT/i), C = cut(/COLONOSCOPY \(CFS\) REPORT/i);
  // 沒有標題時（只貼了部分內容），依上傳位置或關鍵字判斷
  if(E == null && C == null){
    if(only === 'egd' || (!only && /esophag|stomach|duoden/i.test(T))) E = T;
    else if(only === 'colon' || (!only && /colon|rectum|cecum|sigmoid/i.test(T))) C = T;
  }
  const done = [], msg = [], M = CK.mod;
  const has = (s, re)=> re.test(s);
  if(E != null){
    const s = E, dx = [], proc = [];
    if(has(s, /reflux esophagitis|LA grade/i)) dx.push('gerd');
    if(has(s, /barrett/i)) dx.push('barrett');
    if(has(s, /hiatal hernia/i)) dx.push('hernia');
    if(has(s, /atrophic gastritis|atrophy/i)) dx.push('atrophy');
    if(has(s, /intestinal metaplasia/i)) dx.push('im');
    if(has(s, /erosive gastritis|erosions?\b/i)) dx.push('erosive');
    if(has(s, /gastritis/i) && !dx.some(k=> ['atrophy', 'im', 'erosive'].includes(k))) dx.push('gastritis');
    if(has(s, /gastric ulcer/i)) dx.push('ulcer');
    if(has(s, /duodenal ulcer/i)) dx.push('duoulcer');
    if(has(s, /duodenitis/i)) dx.push('duodenitis');
    if(has(s, /fundic gland polyp/i)) dx.push('fgp');
    else if(has(s, /gastric polyp|polypoid lesion/i)) dx.push('polyp');
    if(has(s, /malignan|carcinoma|cancer|borrmann|suspect.*tumor/i)) dx.push('tumor');
    if(has(s, /biopsy/i)) proc.push('biopsy');
    if(has(s, /CLO|rapid urease/i)) proc.push('clo');
    if(has(s, /polypectomy|EMR|mucosal resection/i)) proc.push('polypectomy');
    if(has(s, /hemostasis/i)) proc.push('hemostasis');
    M.egd = dx.length ? dx : (has(s, /no significant abnormality/i) ? ['normal'] : []);
    M.egdProc = proc;
    if(/CLO[^.\n]*positive/i.test(s)) M.clo = 'pos'; else if(/CLO[^.\n]*negative/i.test(s)) M.clo = 'neg';
    const imp = (/IMPRESSION:\s*\n?([^\n]*)/i.exec(s) || [])[1];
    if(imp && !String(M.egdNote || '').trim()) M.egdNote = imp.trim();
    if(M.egd.length) done.push('胃鏡：' + M.egd.map(k=> CK_EGD[k].t).join('、'));
    else msg.push('胃鏡沒有對應到選項，請手動勾選');
  }
  if(C != null){
    const s = C, dx = [], proc = [];
    if(has(s, /polypoid lesion|colon polyp|polyps?\b/i)) dx.push('polyp');
    if(has(s, /hemorrhoid/i)) dx.push('hemorrhoid');
    if(has(s, /diverticul/i)) dx.push('divert');
    if(has(s, /colitis/i)) dx.push('colitis');
    if(has(s, /malignan|carcinoma|cancer|suspect.*tumor/i)) dx.push('tumor');
    if(has(s, /biopsy/i)) proc.push('biopsy');
    if(has(s, /polypectomy/i)) proc.push('polypectomy');
    if(has(s, /EMR|mucosal resection/i)) proc.push('emr');
    if(has(s, /hemostasis/i)) proc.push('hemostasis');
    M.cDx = dx.length ? dx : (has(s, /no significant abnormality|unremarkable/i) ? ['normal'] : []);
    M.cProc = proc;
    if(/\b(poor|inadequate|fair)\b[^.\n]*(prep|bowel)|(prep|bowel)[^.\n]*\b(poor|inadequate)\b/i.test(s)) M.cPrep = 'poor';
    else if(/\b(good|excellent|adequate)\b[^.\n]*(prep|bowel)|(prep|bowel)[^.\n]*\b(good|excellent|adequate)\b|boston/i.test(s)) M.cPrep = 'good';
    // 每個瘜肉一句「One 0.6cm ... polypoid lesion」，數目與最大尺寸照抄，病理分類要等病理報告
    const sizes = [...s.matchAll(/One\s+(\d+(?:\.\d+)?)\s*cm[^\n;]*?polyp/gi)].map(m=> parseFloat(m[1]) * 10);
    if(sizes.length){ M.cNum = String(sizes.length); M.cSize = String(Math.max(...sizes)); }
    if(!dx.includes('polyp') && dx.length && !M.cHist) M.cHist = 'none';
    if(M.cDx.includes('normal') && !M.cHist) M.cHist = 'none';
    const imp = (/IMPRESSION:\s*\n?([^\n]*)/i.exec(s) || [])[1];
    if(imp && !String(M.colonNote || '').trim()) M.colonNote = imp.trim();
    if(M.cDx.length) done.push('大腸鏡：' + M.cDx.map(k=> CK_CDX[k].t).join('、') + (sizes.length ? `（瘜肉 ${sizes.length} 顆，最大 ${Math.max(...sizes)} mm）` : ''));
    else msg.push('大腸鏡沒有對應到選項，請手動勾選');
    if(dx.includes('polyp') && !M.cHist) msg.push('瘜肉的病理分類要等病理報告，追蹤間隔會在選好病理後算出');
  }
  return {ok: E != null || C != null, done, msg};
}

// 病理報告：中英文關鍵字勾選；同時有多種時，大腸取風險最高的一類決定追蹤間隔
// 病理關鍵字比對前的整理：從「診斷」段落開始（避開表頭的臨床診斷），
// 再依標點切成小段，丟掉含否定語的段落（NOT IDENTIFIED、NO EVIDENCE OF MALIGNANCY、陰性……）
function ckPathClean(text){
  let s = String(text || '').replace(/\r/g, '');
  const m = s.match(/(^|\n)[ \t]*(病理診斷|診斷結果|PATHOLOGIC(?:AL)? DIAGNOSIS|DIAGNOSIS)[ \t]*[:：]/i);
  if(m) s = s.slice(m.index);
  // 截圖辨識的斷行常把否定語和名詞拆在兩行，先跨行拿掉整個否定片語
  const term = '(malignan\\w*|carcinoma|lymphoma|dysplasia|metaplasia|atroph\\w*|helicobacter|h\\.?\\s*pylori|bacilli|organisms?)';
  s = s.replace(new RegExp(`\\b(no|not|negative for|without|absence of|free of)\\s+(evidence\\s+of\\s+)?[\\w\\s-]{0,30}?${term}`, 'gi'), ' ')
       .replace(new RegExp(`${term}[^.;。；]{0,40}?\\b(not (identified|seen|found|present)|absent|negative)\\b`, 'gi'), ' ');
  return s.split(/[.;,\n。；，]/).filter(c=> !/\b(no|not|negative|without|absent|absence|free of|rule out|r\/o)\b|無|未見|沒有|陰性|排除/i.test(c)).join('\n');
}
function ckImportPath(area, text){
  const raw = String(text || ''), M = CK.mod, done = [], msg = [];
  if(!raw.trim()) return {done, msg: ['病理內容是空的']};
  const s = ckPathClean(raw);
  if(area === 'egd'){
    const p = [];
    if(/chronic (active )?gastritis|慢性.*胃炎/i.test(s)) p.push('chronic');
    if(/(helicobacter|H\.?\s*pylori|HP)[^.\n]{0,40}(positive|present|identified|\(\+\))|幽門桿菌[^。\n]{0,10}(陽性|\(\+\)|存在)/i.test(s)) p.push('hp');
    if(/intestinal metaplasia|腸上皮化生/i.test(s)) p.push('im');
    if(/atroph|萎縮/i.test(s)) p.push('atrophy');
    if(/fundic gland polyp|胃底腺瘜肉/i.test(s)) p.push('fgp');
    if(/hyperplastic polyp|增生性瘜肉/i.test(s)) p.push('hyperplastic');
    if(/adenoma\b|腺瘤/i.test(s)) p.push('adenoma');
    if(/dysplasia|分化不良/i.test(s) && !/no dysplasia|negative for dysplasia|無分化不良/i.test(s)) p.push('dysplasia');
    if(/carcinoma|malignan|lymphoma|癌/i.test(s)) p.push('cancer');
    M.egdPath = p;
    if(p.length) done.push('胃鏡病理：' + p.map(k=> CK_EGDPATH[k].t).join('、')); else msg.push('胃鏡病理沒有對應到選項，請手動勾選');
  } else {
    const rank = [];
    if(/adenocarcinoma|carcinoma|malignan|癌/i.test(s)) rank.push('cancer');
    if(/sessile serrated[^.\n]*dysplasia|SSL[^.\n]*dysplasia|traditional serrated/i.test(s)) rank.push('ssldys');
    if(/villous|tubulovillous|high[- ]grade dysplasia|高度分化不良|高度異生|絨毛/i.test(s)) rank.push('advanced');
    if(/sessile serrated|SSA|SSL|無柄鋸齒/i.test(s)) rank.push('ssl');
    if(/tubular adenoma|管狀腺瘤/i.test(s)) rank.push('tubular');
    if(/hyperplastic polyp|增生性瘜肉/i.test(s)) rank.push('hyper');
    if(rank.length){ M.cHist = rank[0]; done.push('大腸鏡病理：' + {cancer:'癌', ssldys:'鋸齒狀病灶合併分化不良', advanced:'進行性腺瘤', ssl:'無柄鋸齒狀病灶', tubular:'管狀腺瘤', hyper:'增生性瘜肉'}[rank[0]]); }
    else msg.push('大腸鏡病理沒有對應到分類，請手動選擇');
    if(rank.length > 1) msg.push('病理有多種分類，已選風險最高的一類決定追蹤間隔');
  }
  return {done, msg};
}

// ESC：輸入框裡第一次按先離開欄位，再按一次回到「製作報告」選單；預覽開著時由 report.js 先關預覽
function ckOnEsc(e){
  if(e.key !== 'Escape' || e.defaultPrevented) return;
  if(KD.getElementById('k-ov')) return;
  const t = e.target;
  if(t && t.matches && t.matches('input, textarea, select')){ e.preventDefault(); t.blur(); KB.focus({preventScroll: true}); return; }
  if(typeof setRep === 'function'){ e.preventDefault(); setRep('home'); }
}

/* ---------- 加選模組 ----------
   PDF 沒有、但在「加選模組」手動填的檢驗值，補成檢驗列，判讀與報告表格照常處理。 */
const CK_MOD_ROWS = [['lpa', '<50'], ['apob', '<130'], ['hscrp', '<2.0'], ['hbsag', '陰性'], ['antihbs', '陽性'], ['antihcv', '陰性']];
function ckModRows(rows){
  const m = CK.mod || {}, out = [];
  CK_MOD_ROWS.forEach(([k, ref])=>{
    const v = String(m[k] == null ? '' : m[k]).trim();
    if(!v || rows.some(r=> r.key === k && String(r.raw || '').trim())) return;
    const x = CK_LAB_BY[k];
    out.push({key: k, code: '', zh: x[2], raw: v, ref, unit: /^[\d.]+$/.test(v) ? x[4] : '', sec: x[3], labFlag: '', manual: true});
  });
  return out;
}

/* 大腸鏡追蹤間隔：依國民健康署《大腸癌篩檢指引》（2021，台灣消化系醫學會撰寫）第柒章。
   低風險（1 至 2 顆腫瘤性瘜肉、都小於 10 mm、沒有絨毛狀成分或高度異生變化）3 至 5 年；
   高風險（3 顆以上、任一顆 10 mm 以上、絨毛狀成分或高度異生變化）3 年；10 顆以上 1 年。
   鋸齒狀病灶屬腫瘤性瘜肉，套用同樣的分級。沒有瘜肉或只有小的增生性瘜肉，回歸每 2 年糞便潛血檢查；
   一等親 60 歲前罹患大腸癌改為每 5 年大腸鏡。清腸不良依指引儘早重做。
   燈號：高風險與 10 顆以上列「異常」，低風險列「注意」；分片切除或清腸不佳至少「注意」，原本是「異常」的不降級。
   指引沒有涵蓋的大型增生性瘜肉與分片切除，依 2020 美國多學會大腸癌工作小組（USMSTF）。
   回傳 {t 間隔, g 燈號, when 建議分組, d 說明}；沒有填病理時回傳 null。 */
function ckColonNext(){
  const m = CK.mod || {}, h = m.cHist;
  if(!h) return null;
  const n = ckNum(m.cNum) || (h === 'none' ? 0 : 1), mm = ckNum(m.cSize) || 0;
  const fam = ckFamCancer(/大腸|結腸|直腸/);
  let t, g = 1, d = '';
  if(h === 'cancer') return {t:'轉介外科與腫瘤科', g:2, when:'now', d:'病理為癌，需要進一步分期與治療'};
  const neg = why=>{ if(fam){ t = '5 年'; d = why + '；一等親 60 歲前罹患大腸癌，每 5 年大腸鏡（60 歲以後罹患則與一般人相同）'; } else { t = '改為每 2 年糞便潛血檢查'; g = 0; d = why; } };
  if(h === 'none') neg('沒有瘜肉');
  else if(h === 'hyper'){ if(mm >= 10){ t = '3 至 5 年'; d = '增生性瘜肉達 10 mm 以上'; } else neg('小於 10 mm 的增生性瘜肉，不屬於腫瘤性瘜肉'); }
  else {
    const kind = h === 'ssl' || h === 'ssldys' ? '鋸齒狀病灶' : '腺瘤';
    if(n >= 10){ t = '1 年'; g = 2; d = kind + ' 10 顆以上'; }
    else if(h === 'advanced' || h === 'ssldys' || mm >= 10 || n >= 3){
      t = '3 年'; g = 2;
      d = '高風險：' + (h === 'advanced' ? '絨毛狀成分或高度異生變化' : h === 'ssldys' ? '鋸齒狀病灶合併分化不良' : mm >= 10 ? kind + '達 10 mm 以上' : kind + ' 3 顆以上');
    }
    else { t = '3 至 5 年'; d = '低風險：' + kind + ' 1 至 2 顆，皆小於 10 mm'; }
  }
  if(m.cPiece === 'yes'){ t = '6 個月'; g = Math.max(g, 1); d = '20 mm 以上分片切除，需要確認切除部位沒有殘留'; }
  else if(m.cPrep === 'poor'){ t = '盡快重做大腸鏡'; g = Math.max(g, 1); d = '腸道清潔不佳，可能有看不清楚的地方，指引建議儘早重新檢查'; }
  // 醫師修改的間隔優先，指引的理由仍保留在說明裡
  const ov = String(m.cNextOv || '').trim();
  if(ov){ d = (d ? d + '；' : '') + `指引建議 ${t}，醫師依個別狀況調整`; t = ov; }
  return {t, g, when: ckWhenOf(t), d, ov: !!ov};
}
// 由間隔文字推回建議分組：3 個月內、半年內、1 年、更久
function ckWhenOf(t){
  const s = String(t || ''), mo = s.match(/(\d+)\s*(?:至\s*\d+\s*)?個月/), yr = s.match(/^(\d+)/);
  if(/週|天|盡快|立即/.test(s)) return 'now';
  if(mo) return +mo[1] <= 3 ? 'm3' : +mo[1] <= 6 ? 'm6' : 'y1';
  if(/年/.test(s) && yr) return +yr[1] <= 1 ? 'y1' : 'long';
  return 'long';
}

// 胃腸鏡診斷選單（用語同報告工具的診斷書）、處置與病理
const CK_EGD = {
  normal:{t:'正常', g:0}, gerd:{t:'逆流性食道炎', g:1, adv:'gerd'}, barrett:{t:'巴瑞特食道', g:1, adv:'barrett'},
  hernia:{t:'食道裂孔疝氣', g:0}, gastritis:{t:'胃炎', g:0}, erosive:{t:'糜爛性胃炎', g:1, adv:'erosive'},
  atrophy:{t:'萎縮性胃炎', g:1, adv:'atrophy'}, im:{t:'胃炎併腸上皮化生', g:1, adv:'atrophy'},
  ulcer:{t:'胃潰瘍', g:2, adv:'ulcer'}, duoulcer:{t:'十二指腸潰瘍', g:2, adv:'ulcer'}, duodenitis:{t:'十二指腸炎', g:0},
  fgp:{t:'胃底腺瘜肉', g:0, d:'屬良性瘜肉'}, polyp:{t:'胃瘜肉', g:1, adv:'egdpolyp'},
  tumor:{t:'疑似腫瘤', g:2, adv:'egdtumor'}, other:{t:'其他', g:1, adv:'egdother'}
};
const CK_EGDPROC = {biopsy:'切片', clo:'幽門桿菌快速尿素酶檢查', polypectomy:'瘜肉切除', hemostasis:'止血'};
const CK_EGDPATH = {
  chronic:{t:'慢性胃炎', g:0}, hp:{t:'幽門桿菌陽性', g:2, adv:'hp'}, im:{t:'腸上皮化生', g:1, adv:'atrophy'},
  atrophy:{t:'萎縮性變化', g:1, adv:'atrophy'}, fgp:{t:'胃底腺瘜肉', g:0, d:'屬良性瘜肉'}, hyperplastic:{t:'增生性瘜肉', g:1, adv:'egdpolyp'},
  adenoma:{t:'腺瘤', g:2, adv:'egdadenoma'}, dysplasia:{t:'分化不良', g:2, adv:'egdadenoma'}, cancer:{t:'癌', g:2, adv:'egdtumor'}
};
const CK_CDX = {
  normal:{t:'正常', g:0}, polyp:{t:'大腸瘜肉', g:1}, hemorrhoid:{t:'痔瘡', g:0, adv:'hemorrhoid'}, divert:{t:'大腸憩室', g:0, adv:'divert'},
  colitis:{t:'大腸炎', g:1, adv:'colitis'}, tumor:{t:'疑似腫瘤', g:2, adv:'colontumor'}, other:{t:'其他', g:1, adv:'colonother'}
};
const CK_CPROC = {biopsy:'切片', polypectomy:'瘜肉切除', emr:'黏膜切除術（EMR）', hemostasis:'止血'};
// Lung-RADS v2022：分級、燈號、建議
const CK_LUNG = {
  '1':{g:0, d:'沒有結節，或結節有明確良性特徵', adv:'ldct12'}, '2':{g:0, d:'結節屬良性表現', adv:'ldct12'},
  '3':{g:1, d:'可能良性，建議 6 個月後追蹤', adv:'ldct6'}, '4A':{g:2, d:'可疑，建議 3 個月後追蹤', adv:'ldct3'},
  '4B':{g:2, d:'非常可疑，需要進一步檢查', adv:'ldct4b'}, '4X':{g:2, d:'非常可疑，需要進一步檢查', adv:'ldct4b'}
};

// 加選模組的判讀，每個發現一筆：{area, t, g, d, adv, note}
function ckModJudge(){
  const m = CK.mod || {}, out = [];
  if(m.ecg === 'normal') out.push({area:'心電圖', t:'正常', g:0});
  if(m.ecg === 'abn') out.push({area:'心電圖', t: m.ecgNote ? String(m.ecgNote) : '異常', g:1, adv:'ecg'});
  const ca = m.carotid || [], imt = ckNum(m.imt);
  if(ca.length || imt != null || String(m.carFind || m.carImp || '').trim()){
    const ks = ca.filter(k=> CK_CAR[k]);
    if(imt != null && imt >= 1.0 && !ks.includes('imt')) ks.push('imt');
    const w = ks.reduce((a, k)=> !a || CK_CAR[k].g > CK_CAR[a].g ? k : a, '');
    const g = w ? CK_CAR[w].g : 0, adv = w ? CK_CAR[w].adv || '' : '';
    out.push({area:'頸動脈超音波', t: (ks.map(k=> CK_CAR[k].t).join('、') || '已檢查') +(imt != null ? `（IMT ${imt} mm）` : ''), g, adv, note: m.carotidNote});
  }
  if(m.ubt === 'neg') out.push({area:'幽門桿菌', t:'碳 13 呼氣檢查陰性', g:0});
  if(m.ubt === 'pos') out.push({area:'幽門桿菌', t:'碳 13 呼氣檢查陽性' + (ckNum(m.ubtVal) != null ? `（DOB ${ckNum(m.ubtVal)}‰）` : ''), g:2, d:'有幽門桿菌感染，建議除菌治療', adv:'hp'});
  const colonDone = !!(m.cHist || (m.cDx || []).length);
  if(m.fit === 'neg') out.push({area:'糞便潛血', t:'陰性', g:0});
  if(m.fit === 'pos') out.push(colonDone ? {area:'糞便潛血', t:'陽性', g:1, d:'本次已完成大腸鏡，依大腸鏡結果追蹤'} : {area:'糞便潛血', t:'陽性', g:2, d:'需要安排大腸鏡檢查', adv:'fitpos'});
  // 胃腸鏡：每個區塊另記處置、摘要與病理原文（out.info），報告列在發現下方
  const info = {};
  const procTxt = (list, dict)=> (list || []).map(k=> dict[k]).filter(Boolean).join('、');
  (m.egd || []).forEach(k=>{
    const x = CK_EGD[k]; if(!x) return;
    out.push({area:'胃鏡', t: k === 'other' && String(m.egdOther || '').trim() ? String(m.egdOther).trim() : x.t, g: x.g, d: x.d || '', adv: x.adv || ''});
  });
  if((m.egdProc || []).includes('clo') && m.clo)
    out.push(m.clo === 'pos' ? {area:'胃鏡', t:'快速尿素酶檢查陽性', g:2, d:'有幽門桿菌感染，建議除菌治療', adv:'hp'} : {area:'胃鏡', t:'快速尿素酶檢查陰性', g:0});
  if((m.egd || []).length || m.egdNote || (m.egdProc || []).length){
    if(!out.some(u=> u.area === '胃鏡')) out.push({area:'胃鏡', t:'已檢查', g:0});
    info['胃鏡'] = {proc: procTxt(m.egdProc, CK_EGDPROC), note: m.egdNote};
  }
  (m.egdPath || []).forEach(k=>{
    const x = CK_EGDPATH[k]; if(!x) return;
    out.push({area:'胃鏡病理', t: x.t, g: x.g, d: x.d || '', adv: x.adv || ''});
  });
  if(String(m.egdPathNote || '').trim()){
    if(!out.some(u=> u.area === '胃鏡病理')) out.push({area:'胃鏡病理', t:'病理報告', g:0, d:'請見下方原文'});
    info['胃鏡病理'] = {note: m.egdPathNote};
  }
  const cn = ckColonNext();
  const cdx = (m.cDx || []).filter(k=> CK_CDX[k] && !(cn && (k === 'polyp' || k === 'normal')));
  if(cn){
    const hz = {none:'沒有瘜肉', hyper:'增生性瘜肉', tubular:'管狀腺瘤', advanced:'進行性腺瘤', ssl:'無柄鋸齒狀病灶', ssldys:'鋸齒狀病灶合併分化不良', cancer:'大腸癌'}[m.cHist];
    const num = ckNum(m.cNum), mm = ckNum(m.cSize);
    const t = hz + (m.cHist !== 'none' && (num || mm) ? `（${num ? num + ' 顆' : ''}${num && mm ? '，' : ''}${mm ? '最大 ' + mm + ' mm' : ''}）` : '');
    out.push({area:'大腸鏡', t, g: cn.g, d: `${cn.d}；下次大腸鏡：${cn.t}`, adv:'colon', colon: cn});
  }
  cdx.forEach(k=>{
    const x = CK_CDX[k];
    out.push({area:'大腸鏡', t: k === 'other' && String(m.cOther || '').trim() ? String(m.cOther).trim() : x.t, g: x.g, d: k === 'polyp' ? '病理分類要等病理報告，追蹤間隔之後再決定' : '', adv: x.adv || ''});
  });
  if(cn || cdx.length || m.colonNote || (m.cProc || []).length){
    if(!out.some(u=> u.area === '大腸鏡')) out.push({area:'大腸鏡', t:'已檢查', g:0});
    info['大腸鏡'] = {proc: procTxt(m.cProc, CK_CPROC) + (m.cPrep ? `${(m.cProc || []).length ? '；' : ''}腸道清潔${m.cPrep === 'good' ? '良好' : '不佳'}` : ''), note: m.colonNote};
  }
  if(String(m.colonPathNote || '').trim()) info['大腸鏡病理'] = {note: m.colonPathNote};
  if(m.ldct){
    const x = CK_LUNG[m.ldct];
    out.push({area:'低劑量肺部電腦斷層', t:'Lung-RADS ' + m.ldct, g: x.g, d: x.d, adv: x.adv, note: m.ldctNote});
  }
  out.info = info;
  return out;
}

/* ---------- 心血管風險：CK_PREVENT、ckPrevent、ckTwcccc 在 ../lab/lab.js ---------- */
// 心血管風險要用的輸入，全部從現有欄位取
function ckCvInputs(rows, P, body){
  const get = k=> { const r = rows.find(x=> x.key === k && String(x.raw || '').trim()); return r ? ckNum(r.raw) : null; };
  const dx = CK.hx.dx || [], med = CK.hx.med || [];
  const h = ckNum(CK.body.h), w = ckNum(CK.body.w);
  return {
    age: P.age, male: P.male, sexOk: P.male || P.female,
    tc: get('tc'), hdl: get('hdl'), ldl: get('ldl'), a1c: get('a1c'), glu: get('glu'),
    egfr: get('egfr') != null ? get('egfr') : get('mdrd'),
    sbp: body.bp ? body.bp.s : null, bmi: h && w ? w / Math.pow(h / 100, 2) : null,
    dm: dx.includes('dm') || med.includes('dm'), smoke: CK.hx.smoke === 'current',
    bptx: med.includes('bp'), statin: med.includes('statin'), cvd: dx.includes('cvd'), smokeSet: !!CK.hx.smoke
  };
}

/* ---------- 公費篩檢 ----------
   依國民健康署公告整理（2026 年 10 月）。只看年齡、性別、家族史與吸菸，不知道上次篩檢日期，所以寫成「符合資格」。
   tbc：新制或來源說法不一，醫師端標示待確認。 */
function ckPublic(P){
  const age = P.age, out = [];
  if(age == null) return out;
  const m = CK.mod || {}, smoke = CK.hx.smoke;
  const by = /^\d{4}/.test(CK.info.birth || '') ? +CK.info.birth.slice(0, 4) : null;
  const add = (t, rule, done, tbc)=> out.push({t, rule, done: done || '', tbc: !!tbc});
  if(age >= 30) add('成人預防保健', age >= 65 ? '65 歲以上每年 1 次' : age >= 40 ? '40 至 64 歲每 3 年 1 次' : '30 至 39 歲每 5 年 1 次');
  if((age >= 45 && age <= 74) || (age >= 40 && age < 45 && ckFamCancer(/大腸|結腸|直腸/)))
    add('糞便潛血檢查', age < 45 ? '一等親有大腸癌，40 至 44 歲每 2 年 1 次' : '45 至 74 歲每 2 年 1 次', (m.cHist || (m.cDx || []).length) ? '本次已做大腸鏡，依大腸鏡追蹤時程即可' : m.fit ? '本次已做' : '');
  if(P.female && age >= 40 && age <= 74) add('乳房攝影', '40 至 74 歲女性每 2 年 1 次');
  const betel = CK.hx.betel === 'current' || CK.hx.betel === 'former';
  if(age >= 30 && (smoke === 'current' || smoke === 'former' || betel)) add('口腔黏膜檢查', '30 歲以上吸菸或嚼檳榔（含已戒）每 2 年 1 次');
  if(age >= 45 && age <= 74) add('幽門桿菌糞便抗原檢查', '45 至 74 歲一生 1 次（2026 年起）', m.ubt ? '本次已做呼氣檢查' : '', true);
  const hepDone = m.hbsag || m.antihcv || ckCurrentRows().some(r=> (r.key === 'hbsag' || r.key === 'antihcv') && String(r.raw || '').trim());
  if(age <= 79 && ((by && by <= 1986) || (!by && age >= 40))) add('B、C 型肝炎篩檢', '民國 75 年以前出生、79 歲以下一生 1 次', hepDone ? '本次已驗' : '', true);
  const py = ckNum(CK.hx.packyears), quit = ckNum(CK.hx.quitYears);
  const famLung = ckFamCancer(/肺/) && ((P.female && age >= 40 && age <= 74) || (P.male && age >= 45 && age <= 74));
  const heavy = age >= 50 && age <= 74 && py != null && py >= 20 && (smoke === 'current' || (smoke === 'former' && quit != null && quit < 15));
  if(famLung || heavy) add('低劑量肺部電腦斷層', famLung ? '一等親有肺癌，每 2 年 1 次' : '吸菸 20 包年以上（戒菸未滿 15 年），每 2 年 1 次', m.ldct ? '本次已做' : '');
  return out;
}

/* ---------- 建議事項 ----------
   when：now 盡快回診、m3 三個月內、m6 半年內、y1 一年後（下次健檢）。同一類只列一次。 */
const CK_ADV = {
  sugar1:   {when:'m6', t:'減少含糖飲料與精緻澱粉，每週運動 150 分鐘，3 至 6 個月後複查糖化血色素。'},
  sugar2:   {when:'now', t:'請回診再驗一次血糖與糖化血色素，確認是否為糖尿病並討論治療。'},
  homa:     {when:'m6', t:'胰島素阻抗會隨減重與規律運動改善，3 至 6 個月後可複查。'},
  lipid:    {when:'m3', t:'減少油炸、肥肉與加工肉品，3 個月後複查血脂；是否需要用藥，會依心血管風險一起評估。'},
  tg500:    {when:'now', t:'三酸甘油酯過高有急性胰臟炎風險，請盡快回診討論用藥，並暫停飲酒。'},
  liver:    {when:'m3', t:'肝指數升高的原因包括脂肪肝、B／C 型肝炎、藥物與飲酒，請回診找原因，3 個月後複查。'},
  fib4:     {when:'m3', t:'FIB-4 落在無法判定的區間，建議做肝臟纖維化掃描（FibroScan）或超音波彈性檢查，確認肝臟硬度。'},
  fib4h:    {when:'now', t:'FIB-4 高於 2.67，晚期肝纖維化的可能性高，請回診做進一步評估。'},
  kidney:   {when:'m3', t:'請回診複查腎功能與尿液，並檢視目前服用的藥物。'},
  kidney1:  {when:'y1', t:'eGFR 60 至 89 屬輕度偏低，尿液檢查正常時不算慢性腎臟病。請每年追蹤腎功能與尿液，避免自行長期服用止痛藥。'},
  ua:       {when:'m6', t:'多喝水，減少含糖飲料、酒精與內臟類食物；有關節紅腫熱痛再評估用藥。'},
  cbc:      {when:'m3', t:'血球數值有異常，請回診了解原因，必要時加驗鐵質與維生素。'},
  thyroid:  {when:'m3', t:'請回診複查甲狀腺功能，確認是否需要治療。'},
  urine:    {when:'m3', t:'尿液檢查有陽性反應，請在非生理期複驗一次尿液；持續陽性再進一步檢查。'},
  preg:     {when:'now', t:'請先確認是否懷孕。確認之前，暫緩 X 光、電腦斷層與麻醉內視鏡檢查。'},
  tumor:    {when:'m3', t:'腫瘤標記升高的原因很多，發炎、吸菸與良性疾病都可能讓數值上升，請回診討論是否需要複驗或安排影像檢查。'},
  hbv:      {when:'m3', t:'B 型肝炎帶原者，請每 6 個月追蹤一次肝功能與腹部超音波。'},
  hcv:      {when:'m3', t:'C 肝抗體陽性，請回診驗 C 肝病毒量，確認是否需要治療。'},
  other:    {when:'m3', t:'其他檢驗有超出參考值的項目，請回診討論。'},
  weight:   {when:'m6', t:'體重目標是 3 至 6 個月先減 5%，再往 10% 前進，飲食與運動一起調整。'},
  underweight:{when:'m6', t:'體重過輕，建議增加蛋白質攝取與肌力訓練。'},
  bp:       {when:'m3', t:'請在家量血壓 7 天，早晚各量 2 次，帶紀錄回診確認是否為高血壓。'},
  fatty:    {when:'m6', t:'脂肪肝會隨減重改善，減少體重 7% 至 10% 效果最明顯，6 至 12 個月後追蹤肝功能與超音波。'},
  gbstone:  {when:'day', t:'沒有症狀的膽結石通常不需要處理；如果出現右上腹痛、發燒或黃疸，請盡快就醫。'},
  gbpolyp:  {when:'m6', t:'膽囊瘜肉的追蹤間隔依大小決定，請回診確認。'},
  gbpolyp5: {when:'m6', t:'5 mm 以下的膽囊瘜肉，先在 6 個月後做超音波確認大小沒有變化，之後再依大小決定追蹤間隔。'},
  gbpolyp6: {when:'m6', t:'大於 5 mm、未達 10 mm 的膽囊瘜肉，建議 6 個月後超音波追蹤，之後每年追蹤。'},
  gbpolyp10:{when:'now', t:'膽囊瘜肉達 10 mm 以上，建議轉介外科評估手術。'},
  hemangioma:{when:'y1', t:'肝血管瘤屬良性，建議下次健檢超音波確認大小穩定。'},
  kstone:   {when:'day', t:'腎結石請多喝水，每天尿量 2000 mL 以上；出現腰痛或血尿請就醫。'},
  nodfu:    {when:'m6', t:'甲狀腺結節建議 6 個月後超音波追蹤，比較大小與特徵。'},
  thyus:    {when:'m6', t:'甲狀腺超音波有變化，建議回診驗甲狀腺功能，並在 6 個月後超音波追蹤。'},
  thyother: {when:'m6', t:'甲狀腺或頸部超音波有其他發現，建議 6 個月後超音波追蹤。'},
  fna:      {when:'now', t:'甲狀腺結節建議安排細針穿刺，確認細胞性質。'},
  usother:  {when:'m3', t:'超音波有其他發現，請回診討論後續追蹤。'},
  lpa:      {when:'day', t:'Lp(a) 脂蛋白(a) 是一種主要由遺傳決定的膽固醇顆粒，一生驗一次即可；數值高的人，其他危險因子要控制得更嚴格，也建議一等親檢查。'},
  crp:      {when:'day', t:'hs-CRP 偏高代表血管有慢性發炎，戒菸、減重與規律運動可以降低；會和其他危險因子一起評估。'},
  crp10:    {when:'m3', t:'hs-CRP 明顯升高多半是急性發炎，感冒或受傷恢復 2 週後再驗一次才準確。'},
  hbvvac:   {when:'m6', t:'B 型肝炎表面抗體陰性，代表沒有保護力，可以接種 B 型肝炎疫苗。'},
  ebv:      {when:'m3', t:'EB 病毒抗體陽性和鼻咽癌有關，建議到耳鼻喉科做鼻咽內視鏡檢查。'},
  ecg:      {when:'m3', t:'心電圖有異常發現，請回診討論是否需要心臟超音波或轉介心臟科。'},
  plaque:   {when:'m3', t:'頸動脈有斑塊或內膜增厚，代表已有動脈硬化，血脂與血壓的控制目標要更嚴格。'},
  carotid50:{when:'now', t:'頸動脈狹窄 50% 以上，建議轉介神經內科或心臟科評估。'},
  carotidref:{when:'now', t:'頸動脈超音波有需要進一步評估的發現，建議轉介神經內科或心臟科。'},
  hp:       {when:'m3', t:'幽門桿菌陽性建議除菌治療，可以降低胃癌與潰瘍的風險；療程結束 4 週以上、並停用胃藥 2 週後，再做呼氣檢查確認除菌成功。'},
  fitpos:   {when:'now', t:'糞便潛血陽性，請安排大腸鏡檢查，不建議只重驗一次糞便。'},
  gerd:     {when:'m3', t:'逆流性食道炎可以先調整生活習慣：睡前 3 小時不進食、減少咖啡與油炸食物、控制體重；症狀明顯時再用藥。'},
  atrophy:  {when:'long', t:'萎縮性胃炎或腸上皮化生是胃癌的前驅變化，胃竇與胃體都有時建議每 3 年做一次胃鏡；有胃癌家族史，間隔再縮短。'},
  ulcer:    {when:'now', t:'消化性潰瘍需要用藥治療，並確認幽門桿菌；胃潰瘍在治療 8 至 12 週後要再做胃鏡確認癒合。'},
  egdpolyp: {when:'m3', t:'胃鏡瘜肉的追蹤依病理報告決定，請回診看病理結果。'},
  egdtumor: {when:'now', t:'胃鏡有疑似腫瘤的病灶，請盡快回診看病理報告並安排後續治療。'},
  egdother: {when:'m3', t:'胃鏡有其他發現，請回診討論後續追蹤。'},
  barrett:  {when:'long', t:'巴瑞特食道的追蹤依長度與病理決定：沒有分化不良時，長度小於 3 公分每 5 年、3 公分以上每 3 年做一次胃鏡（2022 年美國胃腸病學院 ACG 指引）。'},
  erosive:  {when:'m3', t:'糜爛性胃炎常和止痛藥、酒精與幽門桿菌有關，請減少止痛藥與飲酒，症狀持續請回診。'},
  egdadenoma:{when:'now', t:'胃腺瘤或分化不良屬於癌前病變，請回診討論是否需要內視鏡切除，以及之後的胃鏡追蹤時間。'},
  hemorrhoid:{when:'day', t:'痔瘡多數靠多喝水、多吃蔬菜與避免久坐久蹲就能改善；反覆出血或脫垂時，可以回診討論治療方式。'},
  divert:   {when:'day', t:'大腸憩室多數沒有症狀，不需要治療；如果出現左下腹痛合併發燒或血便，請盡快就醫。'},
  colitis:  {when:'m3', t:'大腸鏡看到發炎變化，請回診看切片結果，確認發炎的原因。'},
  colontumor:{when:'now', t:'大腸鏡看到疑似腫瘤的病灶，請盡快回診看病理報告並安排後續治療。'},
  colonother:{when:'m3', t:'大腸鏡有其他發現，請回診討論後續追蹤。'},
  smi:      {when:'m6', t:'四肢骨骼肌量偏低，建議每週 2 至 3 次阻力訓練，每餐都要有足夠的蛋白質，減重時更要保留肌肉。'},
  phase:    {when:'m6', t:'相位角偏低常和肌肉品質或營養狀態不佳有關，建議增加蛋白質攝取並規律肌力訓練，3 至 6 個月後再量一次。'},
  ldct12:   {when:'y1', t:'低劑量肺部電腦斷層結果屬低風險，依 Lung-RADS 建議 12 個月後追蹤（公費篩檢為每 2 年 1 次）。'},
  ldct6:    {when:'m6', t:'肺部結節屬 Lung-RADS 3，建議 6 個月後再做一次低劑量電腦斷層。'},
  ldct3:    {when:'m3', t:'肺部結節屬 Lung-RADS 4A，建議 3 個月後追蹤低劑量電腦斷層，必要時安排正子攝影。'},
  ldct4b:   {when:'now', t:'肺部結節屬 Lung-RADS 4B 以上，請轉介胸腔科，安排進一步影像或切片。'},
};
const CK_WHEN = {now:'盡快回診', w2:'2 週內', m1:'1 個月內', m3:'3 個月內', m6:'半年內', y1:'下次健檢', long:'長期追蹤', day:'平時注意', c:'自訂時間'};
// 追蹤計畫每項建議前面的主題，讓病人一眼找到是哪一項；醫師自行新增的項目沒有主題
const CK_ADV_T = {sugar1:'血糖', sugar2:'血糖', homa:'胰島素阻抗', lipid:'血脂', tg500:'三酸甘油酯', liver:'肝功能', fib4:'肝纖維化', fib4h:'肝纖維化', kidney:'腎功能', kidney1:'腎功能', ua:'尿酸',
  cbc:'血球', thyroid:'甲狀腺功能', urine:'尿液', preg:'懷孕檢查', tumor:'腫瘤標記', hbv:'B 型肝炎', hcv:'C 型肝炎', other:'其他檢驗', weight:'體重', underweight:'體重', bp:'血壓',
  fatty:'脂肪肝', gbstone:'膽結石', gbpolyp:'膽囊瘜肉', gbpolyp5:'膽囊瘜肉', gbpolyp6:'膽囊瘜肉', gbpolyp10:'膽囊瘜肉', hemangioma:'肝血管瘤', kstone:'腎結石', nodfu:'甲狀腺結節', fna:'甲狀腺結節',
  thyus:'甲狀腺', thyother:'甲狀腺', usother:'超音波', lpa:'Lp(a)', crp:'hs-CRP', crp10:'hs-CRP', hbvvac:'B 肝疫苗', ebv:'EB 病毒', ecg:'心電圖', plaque:'頸動脈', carotid50:'頸動脈', carotidref:'頸動脈',
  hp:'幽門桿菌', fitpos:'糞便潛血', gerd:'胃食道逆流', atrophy:'胃黏膜變化', ulcer:'消化性潰瘍', egdpolyp:'胃瘜肉', egdtumor:'胃鏡', egdother:'胃鏡', barrett:'巴瑞特食道', erosive:'糜爛性胃炎', egdadenoma:'胃腺瘤',
  hemorrhoid:'痔瘡', divert:'大腸憩室', colitis:'大腸發炎', colontumor:'大腸鏡', colon:'大腸鏡', colonother:'大腸鏡', smi:'肌肉量', phase:'相位角',
  ldct12:'肺部電腦斷層', ldct6:'肺部電腦斷層', ldct3:'肺部電腦斷層', ldct4b:'肺部電腦斷層', yearly:'年度健檢'};
/* 優先處理事項的先後：異常在前；同一級裡先列需要盡快回診的，再列和癌症、肝病、心血管有關的，
   生活習慣調整為主的排後面。沒列到的照報告原本順序 */
const CK_PRI = ['ldct3', 'colon', 'hp', 'ldct6', 'fib4', 'hbv', 'hcv', 'plaque', 'ecg', 'tumor', 'ebv', 'kidney', 'thyroid', 'bp', 'sugar2', 'sugar1', 'homa', 'lipid', 'weight', 'liver', 'fatty', 'nodfu', 'gbpolyp6', 'gbpolyp', 'atrophy', 'cbc', 'ua', 'kidney1'];
function ckPriRank(x){
  if(/糞便潛血/.test(x.html)) return -.5;
  if(x.adv && CK_ADV[x.adv] && CK_ADV[x.adv].when === 'now') return -1;
  const i = CK_PRI.indexOf(x.adv);
  return i < 0 ? CK_PRI.length : i;
}
// 判讀確認用的識別文字：不看空格與 µ／u 的寫法差異，舊紀錄取消勾選的項目才對得上
function ckFinKey(s){ return String(s || '').replace(/\s/g, '').replace(/µ/g, 'u'); }
// 追蹤時程分組：依 CK_WHEN 的順序；「自訂時間」用醫師打的文字當標題，同樣文字放在同一組，排在最後
// 日期由健檢日期推算，印在分組標題下方（盡快、長期、自訂不推算）
function ckPlanGroups(list){
  const base = CK.info.date || ckToday();
  const sub = {w2:()=> `約 ${rAddDays(base, 14)} 前`, m1:()=> `約 ${rAddMonths(base, 1)} 前`, m3:()=> `約 ${rAddMonths(base, 3)} 前`,
    m6:()=> `約 ${rAddMonths(base, 6)} 前`, y1:()=> `約 ${rAddMonths(base, 12).slice(0, 7)}`};
  const out = [];
  Object.keys(CK_WHEN).forEach(w=>{
    const items = list.filter(a=> a.when === w);
    if(!items.length) return;
    if(w !== 'c'){ out.push({w, label: CK_WHEN[w], sub: sub[w] && typeof rAddMonths === 'function' ? sub[w]() : '', list: items}); return; }
    const labels = [];
    items.forEach(a=>{ const l = String(a.wl || '').trim() || '其他追蹤'; if(!labels.includes(l)) labels.push(l); });
    labels.forEach(l=> out.push({w, label: l, sub: '', list: items.filter(a=> (String(a.wl || '').trim() || '其他追蹤') === l)}));
  });
  return out;
}
// 常用的追蹤項目，按一下加入（加入後一樣可以改）
const CK_FU_QUICK = [
  {when:'w2', t:'2 週內回診看完整報告，討論異常的項目。'},
  {when:'m1', t:'1 個月後回診，確認調整生活習慣或用藥後的變化。'},
  {when:'m3', t:'3 個月後回診，複查這次異常的抽血項目。'},
  {when:'m6', t:'半年後追蹤腹部超音波。'},
];

/* ---------- 彙整：本次檢驗、歷次、所有判讀 ---------- */
function ckSortedReports(){ return [...CK.reports].sort((a, b)=> (b.date || '').localeCompare(a.date || '')); }
function ckCurrentRows(){
  const reps = ckSortedReports();
  if(reps.length) return reps[0].rows;
  return CK.manual || [];
}
// 某一項在歷次報告裡最近的一筆（比本次早）
function ckPrev(key, code){
  const reps = ckSortedReports().slice(1);
  for(const rp of reps){
    const r = rp.rows.find(x=> key ? x.key === key : x.code === code);
    if(r && String(r.raw || '').trim()) return {raw: r.raw, date: rp.date};
  }
  return null;
}
function ckCollect(){
  const P = ckPatient();
  const base = ckCurrentRows().map(ckScaleFix);
  const rows = [...base, ...ckModRows(base)].map(r=> ({...r, j: ckJudge(r, P), flag: ckFlag(r)}));
  const body = ckBodyJudge(P);
  const us = ckUsJudge();
  const mod = ckModJudge();
  const fib4 = ckFib4(rows, P);
  const cvIn = ckCvInputs(rows, P, body);
  const cv = {inp: cvIn, prevent: ckPrevent(cvIn), tw: ckTwcccc(cvIn)};
  const pub = ckPublic(P);
  const findings = [];
  const add = (g, html, adv)=> { if(g >= 1) findings.push({g, html, adv}); };
  if(body.bmi) add(body.bmi.g, `<b>BMI ${body.bmi.v.toFixed(1)}</b>，屬${body.bmi.cat}`, body.bmi.adv);
  if(body.waist) add(body.waist.g, `<b>腰圍 ${body.waist.v} 公分</b>，達${P.male ? '男' : '女'}性腹部肥胖標準 ${body.waist.cut} 公分`, 'weight');
  if(body.bp) add(body.bp.g, `<b>血壓 ${body.bp.s}/${body.bp.d} mmHg</b>，${body.bp.cat}`, 'bp');
  rows.forEach(r=>{
    if(r.j.g < 1) return;
    // 同時有 CKD-EPI 與 MDRD 兩個腎絲球過濾率時，結果同級只列前者
    if(r.key === 'mdrd' && rows.some(x=> x.key === 'egfr' && x.j.g >= r.j.g)) return;
    const name = r.key && CK_LAB_BY[r.key] ? CK_LAB_BY[r.key][2] : (r.zh || r.code);
    const unit = /^ratio$/i.test(r.unit || '') ? '' : r.unit === '%' ? '%' : r.unit ? ' ' + (typeof kUnit === 'function' ? kUnit(r.unit) : r.unit) : '';
    add(r.j.g, `<b>${ckEsc(name)}${/）$/.test(name) ? '' : ' '}${ckEsc(r.raw)}${ckEsc(unit)}</b>，${r.j.d}`, r.j.adv);
  });
  if(fib4 && fib4.v != null) add(fib4.g, `<b>FIB-4 ${fib4.v.toFixed(2)}</b>，${fib4.d}`, fib4.adv);
  if(body.fat) add(body.fat.g, `<b>體脂肪率 ${body.fat.v}%</b>，達${P.male ? '男' : '女'}性偏高標準 ${body.fat.cut}%`, 'weight');
  if(body.visceral) add(body.visceral.g, `<b>內臟脂肪等級 ${body.visceral.v}</b>，${body.visceral.g === 2 ? '過高' : '偏高'}`, 'weight');
  if(body.smi) add(body.smi.g, `<b>四肢骨骼肌指數 ${body.smi.v} kg/m²</b>，低於${P.male ? '男' : '女'}性肌少症切點 ${body.smi.cut}`, 'smi');
  if(body.phase) add(body.phase.g, `<b>相位角 ${body.phase.v}°</b>，低於 4.5°`, 'phase');
  us.forEach(u=> add(u.g, `<b>${u.area}超音波：${ckEsc(u.t)}</b>${u.d ? '，' + u.d : ''}`, u.adv));
  mod.forEach(u=> add(u.g, `<b>${u.area}：${ckEsc(u.t)}</b>${u.d ? '，' + u.d : ''}`, u.adv));
  findings.forEach((x, i)=> x.i = i);
  findings.forEach(x=> x.p = ckPriRank(x));
  findings.sort((a, b)=> b.g - a.g || a.p - b.p || a.i - b.i);
  // 判讀確認：醫師在「判讀重點」取消勾選的項目不印在報告上，也不產生建議。
  // 以「項目＋數值」當識別（例如「BMI 27.5」），數值改了就要重新確認
  const hide = (CK.hide || []).map(ckFinKey);
  findings.forEach(x=>{ x.key = x.html.replace(/<[^>]+>/g, '').split('，')[0]; x.off = hide.includes(ckFinKey(x.key)); });
  const findingsAll = findings.slice();
  findings.splice(0, findings.length, ...findingsAll.filter(x=> !x.off));
  // 建議事項：異常與注意項目的建議，依時間分組，同類只列一次
  const advSeen = new Set(), advice = [];
  // B 肝帶原者表面抗體本來就是陰性，不建議打疫苗
  if(rows.some(r=> r.key === 'hbsag' && r.j.g >= 1)) advSeen.add('hbvvac');
  // 肌酸酐或尿素氮偏高時已建議 3 個月內回診複查腎功能，不再另列「每年追蹤」
  if(findings.some(x=> x.adv === 'kidney')) advSeen.add('kidney1');
  const push = key=>{ if(key && CK_ADV[key] && !advSeen.has(key)){ advSeen.add(key); advice.push({key, ...CK_ADV[key]}); } };
  findings.forEach(x=> push(x.adv));
  us.forEach(u=>{ if(u.g < 1) push(u.adv); });
  mod.forEach(u=>{ if(u.g < 1 && u.adv !== 'colon') push(u.adv); });
  // 大腸鏡間隔每個人不同，建議文字依結果產生
  const colon = mod.find(u=> u.colon);
  if(colon){
    const c = colon.colon;
    const t = c.ov ? '' : /轉介/.test(c.t) ? '大腸鏡病理為癌，請盡快回診討論轉介與治療。'
      : /糞便潛血/.test(c.t) ? `依這次大腸鏡結果（${c.d}），之後改為每 2 年做一次糞便潛血檢查。`
      : /^盡快/.test(c.t) ? `依這次大腸鏡結果（${c.d}），建議${c.t}。` : '';
    advice.push({key:'colon', when: c.when, t: t || `依這次大腸鏡結果（${c.d}），下次大腸鏡建議在 ${c.t}${/內$|後$/.test(c.t) ? '' : '後'}。`});
  }
  advice.push({key:'yearly', when:'y1', t:'明年同一時間再安排一次健檢，和這次的數值比較。'});
  // 醫師修改：CK.fu[key] 改時間或文字、off 不列入；CK.fuAdd 是自行新增的項目
  const fu = CK.fu || {};
  advice.forEach(a=>{
    a.auto = {when: a.when, t: a.t};
    const o = fu[a.key]; if(!o) return;
    if(o.when && CK_WHEN[o.when]) a.when = o.when;
    if(a.when === 'c') a.wl = String(o.wl || '');
    if(String(o.t || '').trim()) a.t = o.t.trim();
    if(o.off) a.off = true;
    a.edited = a.when !== a.auto.when || a.t !== a.auto.t || !!a.off;
  });
  (CK.fuAdd || []).forEach((x, i)=> advice.push({key:'add' + i, add: i, when: CK_WHEN[x.when] ? x.when : 'm3', wl: String(x.wl || ''), t: String(x.t || '').trim(), off: !!x.off, edited: true}));
  const reps = ckSortedReports();
  return {P, rows, body, us, mod, fib4, cv, pub, findings, findingsAll, adviceAll: advice, advice: advice.filter(a=> !a.off && a.t), reports: reps, current: reps[0] || null};
}

/* ---------- 畫面 ---------- */
function ckEl(id){ return KD.getElementById(id); }

function ckInitOpts(){
  KD.querySelectorAll('.k-opts[data-k]').forEach(box=>{
    box.innerHTML = box.dataset.opts.split('|').map(p=>{
      const i = p.indexOf(':');
      return `<button type="button" class="k-opt" data-v="${ckEsc(p.slice(0, i))}" aria-pressed="false">${ckEsc(p.slice(i + 1))}</button>`;
    }).join('');
    box.addEventListener('click', e=>{
      const b = e.target.closest('.k-opt'); if(!b) return;
      const path = box.dataset.k, v = b.dataset.v;
      if(box.dataset.multi){
        let cur = Array.isArray(ckGet(path)) ? [...ckGet(path)] : [];
        const excl = box.dataset.excl;
        // data-groups：「a,b,c;d,e」同一組只能選一個，按了新的就取消同組其他的（例如脂肪肝三級）
        const rival = (box.dataset.groups || '').split(';').map(g=> g.split(',')).filter(g=> g.includes(v)).flat();
        if(cur.includes(v)) cur = cur.filter(x=> x !== v);
        else cur = v === excl ? [v] : [...cur.filter(x=> x !== excl && !rival.includes(x)), v];
        const ua = {'us.abd':'abd', 'us.thy':'thy', 'mod.carotid':'car'}[path];
        if(ua) ckUsImpSync(ua, Array.isArray(ckGet(path)) ? ckGet(path) : [], cur);
        ckSet(path, cur);
      } else {
        ckSet(path, ckGet(path) === v ? '' : v);
      }
      ckUsDeps(path);
      ckChanged();
    });
  });
}

function ckRenderFields(){
  KD.querySelectorAll('input[data-k], textarea[data-k]').forEach(el=>{
    const v = el.dataset.k === 'warn' ? ckWarnText() : ckGet(el.dataset.k);
    const s = v == null ? '' : String(v);
    if(el.value !== s && KD.activeElement !== el) el.value = s;
    el.classList.toggle('has-val', !!el.value);
    if(el.tagName === 'TEXTAREA') ckGrow(el);
    // 身體測量：上傳帶入的欄位標「上傳」
    const m = /^body\.(\w+)$/.exec(el.dataset.k), lab = el.closest('.k-f') && el.closest('.k-f').firstElementChild;
    if(m && lab){
      const on = !!(CK.bodySrc && CK.bodySrc[m[1]] && el.value), tag = lab.querySelector('.k-src');
      if(on && !tag) lab.insertAdjacentHTML('beforeend', '<b class="k-src" title="由上傳的報告擷取，請核對">上傳</b>');
      else if(!on && tag) tag.remove();
    }
  });
  KD.querySelectorAll('.k-opts[data-k]').forEach(box=>{
    const v = ckGet(box.dataset.k);
    box.querySelectorAll('.k-opt').forEach(b=>{
      const on = Array.isArray(v) ? v.includes(b.dataset.v) : v === b.dataset.v;
      b.setAttribute('aria-pressed', String(on));
    });
  });
  KD.querySelectorAll('[data-show]').forEach(el=>{
    const [path, val] = el.dataset.show.split(':');
    const v = ckGet(path);
    el.hidden = !(Array.isArray(v) ? v.includes(val) : v === val);
  });
  // data-show-not：有選擇、且不是指定值時才顯示
  KD.querySelectorAll('[data-show-not]').forEach(el=>{
    const [path, val] = el.dataset.showNot.split(':');
    const v = ckGet(path);
    el.hidden = !v || v === val;
  });
  ckEl('k-row-preg').hidden = CK.info.sex !== 'F';
}
function ckGrow(t){ t.style.height = 'auto'; t.style.height = (t.scrollHeight + 3) + 'px'; }

function ckRenderFiles(){
  const reps = ckSortedReports();
  ckEl('k-files').innerHTML = reps.map((r, i)=> `<div class="k-file">
    <span class="tag${i === 0 ? ' cur' : ''}">${i === 0 ? '本次' : '歷次'}</span>
    <span class="meta"><b>${ckEsc(r.date || '日期不明')}</b>${ckEsc(r.name || '')}　病歷號 ${ckEsc(r.chart || '—')}　${r.rows.length} 項${r.unverified ? '　<span class="g2">未審核</span>' : ''}${r.ocr ? `　<span class="g2">影像辨識，姓名與數值請逐項核對${r.doubt && r.doubt.length ? '；特別注意 ' + ckEsc(r.doubt.join('、')) : ''}</span>` : ''}${CK_PAGES[r.id] ? '' : '　（原始報告圖片需重新上傳）'}</span>
    <button class="del" data-del="${r.id}">移除</button></div>`).join('');
  const charts = [...new Set(reps.map(r=> r.chart).filter(Boolean))];
  const w = ckEl('k-warn-id');
  w.hidden = charts.length <= 1;
  w.textContent = charts.length > 1 ? `上傳的報告病歷號不一致（${charts.join('、')}），請確認是不是同一位病人。` : '';
  const u = ckEl('k-warn-unv');
  u.hidden = !(reps[0] && reps[0].unverified);
  u.textContent = '本次報告標示「未審核」，檢驗所審核後數值可能修正，正式交給病人前請以審核後的報告為準。';
}

function ckRenderLab(){
  const box = ckEl('k-lab-box');
  const P = ckPatient();
  const rows = ckCurrentRows();
  if(!rows.length){ box.innerHTML = ''; return; }
  const hasPrev = ckSortedReports().length > 1;
  let sec = null, html = '';
  rows.forEach((r, i)=>{
    if(r.sec !== sec){ sec = r.sec; html += `<tr class="sec"><td colspan="${hasPrev ? 5 : 4}">${ckEsc(sec || '其他')}</td></tr>`; }
    const rf = ckRefFix(r), j = ckJudge(rf, P), f = ckFlag(rf);
    const pv = hasPrev ? ckPrev(r.key, r.code) : null;
    html += `<tr><td class="nm">${ckEsc(r.zh || (CK_LAB_BY[r.key] || [])[2] || r.code)}<small>${ckEsc(r.code)}</small></td>` +
      `<td class="v"><input type="text" data-row="${i}" value="${ckEsc(r.raw)}"> <span class="${f === 'H' ? 'g2' : 'g0'}">${f === 'H' ? '↑' : f === 'L' ? '↓' : ''}</span> <small style="color:var(--k-faint)">${ckEsc(r.unit || '')}</small></td>` +
      (hasPrev ? `<td class="prev">${pv ? ckEsc(pv.raw) + ' <small>' + ckEsc(pv.date.slice(0, 7)) + '</small>' : '—'}</td>` : '') +
      `<td class="ref">${ckEsc(rf.ref || '')}</td>` +
      `<td class="g ${j.g < 0 ? 'gna' : 'g' + j.g}">${j.pill || (j.g < 0 ? '—' : ['正常', '注意', '異常'][j.g])}</td></tr>`;
  });
  box.innerHTML = `<table class="k-lab"><thead><tr><th>項目</th><th>本次</th>${hasPrev ? '<th>上次</th>' : ''}<th>參考區間</th><th>判讀</th></tr></thead><tbody>${html}</tbody></table>`;
}

function ckRenderFind(){
  const d = ckCollect();
  const box = ckEl('k-find');
  if(!d.findingsAll.length){ box.innerHTML = ''; }
  else box.innerHTML = '' +
    d.findingsAll.map(x=> `<div class="${x.off ? 'off' : ''}"><span class="g${x.g}">${x.g === 2 ? '異常' : '注意'}</span><span>${x.html}</span>` +
      `<label class="k-fin"><input type="checkbox" data-fin="${ckEsc(x.key)}"${x.off ? '' : ' checked'}> 列入報告</label></div>`).join('');
  if(d.fib4 && d.fib4.miss) box.insertAdjacentHTML('beforeend', `<div><span class="gna">提醒</span><span>FIB-4 無法計算：缺${d.fib4.miss.join('、')}。</span></div>`);
  const b = d.body.bmi;
  ckEl('k-bmi').innerHTML = b ? `BMI <b>${b.v.toFixed(1)}</b>　<span class="g${b.g}">${b.cat}</span>` : '';
  const cn = ckColonNext();
  ckEl('k-colon-next').innerHTML = cn ? `下次大腸鏡：<b>${ckEsc(cn.t)}</b>　<span class="g${cn.g}">${ckEsc(cn.d)}</span>` : '';
  ckRenderCv(d);
  ckRenderPub(d);
  ckRenderPlan(d);
}

const ckPct = v=> (Math.round(v * 1000) / 10).toFixed(1) + '%';
function ckRenderCv(d){
  const {prevent: pv, tw, inp} = d.cv;
  const why = x=> x.na ? x.na : x.miss ? `缺${x.miss.join('、')}，無法計算。` : x.range ? `超出模型適用範圍：${x.range.join('、')}。` : '';
  const pvHtml = why(pv) ? `<p class="k-note">${ckEsc(why(pv))}</p>` :
    `<table><tr><td>10 年總心血管疾病</td><td class="n">${ckPct(pv.cvd10)}</td></tr><tr><td>10 年動脈硬化心血管疾病</td><td class="n">${ckPct(pv.ascvd10)}</td></tr>` +
    (pv.cvd30 != null ? `<tr><td>30 年總心血管疾病</td><td class="n">${ckPct(pv.cvd30)}</td></tr><tr><td>30 年動脈硬化心血管疾病</td><td class="n">${ckPct(pv.ascvd30)}</td></tr>` : '') +
    `</table><p class="k-note">${pv.model === 'HbA1c' ? '使用含 HbA1c 的模型' : '沒有 HbA1c，使用基本模型'}。糖尿病${inp.dm ? '有' : '無'}、吸菸${inp.smoke ? '有' : '無'}、降壓藥${inp.bptx ? '有' : '無'}、降血脂藥${inp.statin ? '有' : '無'}（依病史欄位）。</p>`;
  const P = tw.parts;
  const twHtml = why(tw) ? `<p class="k-note">${ckEsc(why(tw))}</p>` :
    `<table><tr><td>10 年冠心病風險</td><td class="n">${ckPct(tw.risk)}</td></tr><tr><td>總分</td><td class="n">${tw.pts} 分</td></tr></table>` +
    `<p class="k-note">年齡 ${P.age}、性別 ${P.sex}、BMI ${P.bmi}、收縮壓 ${P.sbp}、LDL ${P.ldl}、HDL ${P.hdl}、吸菸 ${P.smoke}。` +
    `<span class="k-tbc">待確認</span> 原表收縮壓另有一列「&lt; 110 → 5 分」與第一列矛盾，目前採 0 至 4 分。</p>`;
  let warn = '';
  if(!inp.dm && ((inp.a1c != null && inp.a1c >= 6.5) || (inp.glu != null && inp.glu >= 126)))
    warn = '<p class="k-note warn">血糖已達糖尿病診斷值，但病史沒有勾選糖尿病；計算時視為沒有糖尿病。</p>';
  ckEl('k-cv').innerHTML = `<div class="k-cvg"><div><h4>PREVENT<small>美國心臟學會 2023</small></h4>${pvHtml}</div><div><h4>TwCCCC<small>台灣心臟學會 2023</small></h4>${twHtml}</div></div>${warn}`;
}
function ckRenderPub(d){
  const box = ckEl('k-pub');
  if(d.P.age == null){ box.innerHTML = ''; return; }
  box.innerHTML = d.pub.length ? `<table class="k-pubt">${d.pub.map(x=> `<tr><td>${x.t}${x.tbc ? '<span class="k-tbc">待確認</span>' : ''}</td><td>${x.rule}${x.done ? `<br><small>${ckEsc(x.done)}</small>` : ''}</td></tr>`).join('')}</table>` +
    '<p class="k-note">只依年齡、性別、家族史與吸菸判斷，間隔從上次篩檢起算；病人實際資格以健保卡查詢紀錄為準。</p>'
    : '<div class="k-empty" style="display:block">依目前資料，沒有符合資格的公費篩檢。</div>';
}

// 追蹤時程：每一項預設勾選「列入」，可取消、可改時間分組與文字；時間選「自訂時間」可自己打標題
// 依時間分組排序，畫面順序與報告相同；正在打字時不重畫，避免游標跳走
function ckRenderPlan(d){
  const box = ckEl('k-plan');
  if(box.contains(KD.activeElement)) return;
  const sel = (v)=> `<select data-f="when">${Object.entries(CK_WHEN).map(([k, t])=> `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  const order = Object.keys(CK_WHEN);
  const rows = d.adviceAll.map((a, i)=> ({a, i})).sort((x, y)=> order.indexOf(x.a.when) - order.indexOf(y.a.when) || x.i - y.i).map(x=> x.a);
  box.innerHTML = `<table class="k-plan">${rows.map(a=> `<tr data-key="${a.key}"${a.add != null ? ` data-add="${a.add}"` : ''} class="${a.off ? 'off' : ''}">` +
    `<td style="width:76px"><label class="k-on"><input type="checkbox" data-f="on"${a.off ? '' : ' checked'}><span>${a.off ? '不列入' : '列入'}</span></label></td>` +
    `<td style="width:132px">${sel(a.when)}` +
      (a.when === 'c' ? `<input type="text" data-f="wl" class="k-wl" value="${ckEsc(a.wl || '')}" aria-label="自訂時間標題">` : '') +
      (a.edited && a.add == null ? '<br><span class="k-mod">已修改</span>' : '') + `</td>` +
    `<td><textarea data-f="t">${ckEsc(a.t)}</textarea></td>` +
    `<td style="width:84px"><div class="k-pa">` +
    (a.add != null ? '<button data-f="del">刪除</button>' : (a.edited ? '<button data-f="reset">恢復預設</button>' : '')) +
    `</div></td></tr>`).join('')}</table>`;
}
function ckInitPlan(){
  const box = ckEl('k-plan');
  const upd = (tr, f)=>{
    if(tr.dataset.add != null){ const x = CK.fuAdd[+tr.dataset.add]; f(x); }
    else { const k = tr.dataset.key; CK.fu = CK.fu || {}; CK.fu[k] = CK.fu[k] || {}; f(CK.fu[k]); }
  };
  box.addEventListener('input', e=>{
    const tr = e.target.closest('tr[data-key]'), f = e.target.dataset.f; if(!tr || (f !== 't' && f !== 'wl')) return;
    upd(tr, o=> o[f] = e.target.value); ckChanged();
  });
  box.addEventListener('change', e=>{
    const tr = e.target.closest('tr[data-key]'), f = e.target.dataset.f; if(!tr) return;
    if(f === 'when') upd(tr, o=> o.when = e.target.value);
    else if(f === 'on') upd(tr, o=> o.off = !e.target.checked);
    else if(f !== 't' && f !== 'wl') return;
    e.target.blur(); ckChanged();
  });
  box.addEventListener('focusout', ()=> setTimeout(()=>{ if(!box.contains(KD.activeElement)) ckRenderFind(); }, 0));
  box.addEventListener('click', e=>{
    const b = e.target.closest('button[data-f]'); if(!b) return;
    const tr = b.closest('tr[data-key]');
    if(b.dataset.f === 'del') CK.fuAdd.splice(+tr.dataset.add, 1);
    else if(b.dataset.f === 'reset') delete CK.fu[tr.dataset.key];
    ckChanged();
  });
  const focusAdd = ()=>{ const ta = box.querySelector(`tr[data-add="${CK.fuAdd.length - 1}"] textarea`); if(ta) ta.focus(); };
  ckEl('k-plan-add').addEventListener('click', ()=>{
    CK.fuAdd = CK.fuAdd || []; CK.fuAdd.push({when:'m3', t:''}); ckChanged(); focusAdd();
  });
  const quick = ckEl('k-plan-quick');
  quick.innerHTML = CK_FU_QUICK.map((q, i)=> `<button class="k-btn ghost sm" data-i="${i}">${ckEsc(q.t.replace(/。$/, ''))}</button>`).join('');
  quick.addEventListener('click', e=>{
    const b = e.target.closest('button[data-i]'); if(!b) return;
    CK.fuAdd = CK.fuAdd || []; CK.fuAdd.push(Object.assign({}, CK_FU_QUICK[+b.dataset.i])); ckChanged();
  });
  ckEl('k-plan-reset').addEventListener('click', ()=>{
    if(!Object.keys(CK.fu || {}).length && !(CK.fuAdd || []).length) return;
    if(!confirm('會清掉追蹤時程的所有修改與新增項目，回到依檢查結果產生的內容，確定嗎？')) return;
    CK.fu = {}; CK.fuAdd = []; ckChanged();
  });
}
const CK_SCOPE_KEYS = /^(egd\w*|clo|cDx|cProc|cPrep|cPiece|cHist|cNum|cSize|cOther|cNextOv|colon\w*)$/;
function ckRenderNav(){
  const has = {
    upload: CK.reports.length > 0 || !!(CK.manual && CK.manual.length) || CK.att.length > 0,
    info: !!(CK.info.name && CK.info.sex && CK.info.age),
    body: !!(CK.body.h && CK.body.w),
    hx: !!CK.hx.smoke,
    lab: ckCurrentRows().some(r=> String(r.raw || '').trim()),
    us: !!((CK.us.abd || []).length || (CK.us.thy || []).length || ['abdFind', 'abdImp', 'thyFind', 'thyImp', 'othFind', 'othImp'].some(k=> String(CK.us[k] || '').trim())),
    // 胃腸鏡的欄位也存在 CK.mod，算加選模組時要排除，否則只填胃腸鏡，加選模組也會亮綠點
    mod: Object.entries(CK.mod || {}).some(([k, v])=> !CK_SCOPE_KEYS.test(k) && (Array.isArray(v) ? v.length : String(v || '').trim())),
    scope: Object.entries(CK.mod || {}).some(([k, v])=> CK_SCOPE_KEYS.test(k) && k !== 'cNextOv' && (Array.isArray(v) ? v.length : String(v || '').trim())),
    cv: (()=>{ const c = ckCollect().cv; return c.prevent.cvd10 != null || c.tw.risk != null; })(),
    pub: ckNum(CK.info.age) != null,
    plan: !!(Object.keys(CK.fu || {}).length || (CK.fuAdd || []).length),
    comment: !!String(CK.comment || '').trim()
  };
  KD.querySelectorAll('.k-nav a[data-sec]').forEach(a=> a.classList.toggle('done', !!has[a.dataset.sec]));
}

function ckRenderAll(){ ckRenderFields(); ckRenderFiles(); ckRenderLab(); ckRenderFind(); ckRenderNav(); ckRenderAtt(); }

let ckSaveTimer = null;
function ckSave(){
  clearTimeout(ckSaveTimer);
  ckSaveTimer = setTimeout(ckSaveNow, 400);
}
let ckDraftPending = false;
function ckSaveNow(){
  clearTimeout(ckSaveTimer); ckSaveTimer = null;
  if(ckDraftPending) return;
  // 空白的不留草稿；有內容時記下存檔時間，工作台用它判斷新開時「製作報告」要不要直接進健檢報告
  try{
    if(JSON.stringify(Object.assign(ckBlank(), CK)) === JSON.stringify(ckBlank())) localStorage.removeItem(CK_DRAFT);
    else localStorage.setItem(CK_DRAFT, JSON.stringify(Object.assign({}, CK, {savedAt: new Date().toISOString()})));
  }catch(e){}
}
// 打完字 0.4 秒內就關頁，還沒存的立刻存；工作台「全部清除」重新載入時不存，免得清掉的資料又寫回去
window.addEventListener('pagehide', ()=>{ if(ckSaveTimer && !window.HUB_RELOADING) ckSaveNow(); });
/* ---------- 病人紀錄與備份（做法與減重報告相同） ----------
   按「儲存紀錄」存成一筆，放在這台電腦的瀏覽器（checkup_records_v1）；原始報告圖片太大，不存進紀錄。
   匯出備份：所有紀錄＋目前畫面上這位病人的原始報告圖片。app 標記為 muzi-checkup，和減重的備份（muzi-weight）互不相認。
   舊版備份（version 1，一位病人一個檔）仍可匯入。 */
const CK_RECORDS = 'checkup_records_v1';
const CK_BACKUP_AT = 'checkup_backup_at';
function ckLoadRecords(){
  try{ const r = JSON.parse(localStorage.getItem(CK_RECORDS)); return Array.isArray(r) ? r : []; }catch(e){ return []; }
}
function ckPersistRecords(list){
  try{ localStorage.setItem(CK_RECORDS, JSON.stringify(list)); return true; }
  catch(e){ ckNotice('儲存失敗：' + e.message + '\n瀏覽器儲存空間可能已滿，請先匯出備份並刪除舊紀錄。'); return false; }
}
function ckRecKey(ck){ const i = ck.info || {}; return [i.name || '', i.birth || '', i.date || ''].map(s=> String(s).trim()).join('||'); }
function ckRecLabel(ck){
  const i = ck.info || {};
  return (String(i.name || '').trim() || '（未填姓名）') + (i.birth ? '（' + i.birth + '）' : '') + '｜' + (i.date || '未填日期');
}
// 有沒有填過東西（和草稿判斷相同：和空白資料不一樣就算有）
function ckHasData(){ return JSON.stringify(CK) !== JSON.stringify(ckBlank()); }
let ckDirty = false;
function ckSaveRecord(){
  if(!String(CK.info.name || '').trim()){ ckNotice('請先在「基本資料」填寫姓名，再儲存紀錄。'); return; }
  const list = ckLoadRecords(), key = ckRecKey(CK);
  const i = list.findIndex(r=> r.key === key);
  const rec = {key, label: ckRecLabel(CK), savedAt: new Date().toISOString(), ck: JSON.parse(JSON.stringify(CK))};
  if(i >= 0){
    if(!confirm('已有同姓名、同生日與同檢查日期的紀錄：\n' + rec.label + '\n\n要覆蓋更新嗎？')) return;
    list[i] = rec;
  }else list.unshift(rec);
  if(!ckPersistRecords(list)) return;
  ckDirty = false;
  ckRenderRecords();
  ckToast('已儲存 ' + rec.label);
}
function ckLoadRecord(key){
  const rec = ckLoadRecords().find(r=> r.key === key);
  if(!rec){ ckNotice('找不到該筆紀錄'); return; }
  if(ckDirty && ckHasData() && !confirm('目前畫面上的資料還沒儲存，載入其他紀錄會覆蓋掉。要繼續嗎？')) return;
  ckReset(Object.assign(ckBlank(), JSON.parse(JSON.stringify(rec.ck))));
  ckToast('已載入 ' + rec.label + '。紀錄不含原始報告檔，要附在報告後面請重新上傳。');
}
function ckDeleteRecord(key){
  const list = ckLoadRecords(), rec = list.find(r=> r.key === key);
  if(!rec || !confirm('確定刪除這筆紀錄？\n' + rec.label + '\n\n刪除後無法復原。')) return;
  ckPersistRecords(list.filter(r=> r.key !== key));
  ckRenderRecords();
}
// 換成另一位病人的資料（空白或載入的紀錄）：上傳的圖片一起清掉，免得附到別人的報告後面
function ckReset(ck){
  clearTimeout(ckSaveTimer);
  const bar = KD.querySelector('.k-draft');
  if(bar){ ckDraftPending = false; bar.remove(); }
  CK = ck;
  Object.keys(CK_PAGES).forEach(k=> delete CK_PAGES[k]);
  ckPagesUnsaved = false;
  ckDirty = false;
  ckMigrate();
  ckSaveNow();
  ckRenderAll();
  KB.scrollTo(0, 0);
}
function ckNewPatient(){
  if(ckDirty && ckHasData() && !confirm('目前的資料還沒儲存成紀錄，清空後就找不回來。要開始下一位病人嗎？')) return;
  if(ckPagesUnsaved && Object.keys(CK_PAGES).length && !confirm('上傳的原始報告圖片還沒匯出備份，清空後要重新上傳。要繼續嗎？')) return;
  ckReset(ckBlank());
  // 工作台頂端的臨床計算 BMI 標籤一起收起來，免得看到上一位的數值
  if(window.hubPatientReset) window.hubPatientReset();
}
function ckToast(msg){
  const box = ckEl('k-rec-msg');
  if(!box) return;
  box.textContent = msg; box.hidden = false;
  clearTimeout(ckToast.t); ckToast.t = setTimeout(()=> box.hidden = true, 6000);
}
function ckRenderRecords(){
  const box = ckEl('k-records');
  if(!box) return;
  const list = ckLoadRecords();
  let t = null;
  try{ t = localStorage.getItem(CK_BACKUP_AT); }catch(e){}
  const at = t ? new Date(t) : null, days = at && !isNaN(at) ? Math.floor((Date.now() - at) / 86400000) : null;
  const st = ckEl('k-backup');
  st.textContent = days === null ? '這台電腦還沒有匯出過備份。' : '上次匯出備份：' + at.toLocaleDateString('zh-TW') + '（' + (days === 0 ? '今天' : days + ' 天前') + '）';
  // 有紀錄卻超過兩週沒備份，用紅字提醒（與減重報告相同）
  st.style.color = list.length && (days === null || days >= 14) ? 'var(--k-red)' : '';
  if(!list.length){ box.innerHTML = ''; return; }
  box.innerHTML = '<table class="k-rec"><tr><th>病人｜檢查日期</th><th>儲存時間</th><th></th></tr>' + list.map(r=>{
    const d = new Date(r.savedAt), ts = isNaN(d) ? '' : d.toLocaleDateString('zh-TW') + ' ' + d.toLocaleTimeString('zh-TW', {hour:'2-digit', minute:'2-digit'});
    return `<tr><td>${ckEsc(r.label)}</td><td>${ckEsc(ts)}</td><td class="act"><button type="button" class="k-btn ghost sm" data-rec="load" data-key="${ckEsc(r.key)}">載入</button>` +
      `<button type="button" class="k-btn ghost sm danger" data-rec="del" data-key="${ckEsc(r.key)}">刪除</button></td></tr>`;
  }).join('') + '</table>';
}
// 原始報告圖片只在記憶體裡（不進暫存），重新整理或關掉就要重新上傳。
// 有圖片、而且上傳後還沒匯出備份時，離開前提醒；工作台「全部清除」重新載入時（HUB_RELOADING）不提醒
let ckPagesUnsaved = false;
window.addEventListener('beforeunload', e=>{
  if(!ckPagesUnsaved || window.HUB_RELOADING || !Object.keys(CK_PAGES).length) return;
  e.preventDefault();
  e.returnValue = '';
});
function ckExport(){
  const list = ckLoadRecords();
  if(!list.length && !ckHasData()){ ckNotice('目前沒有紀錄可以匯出。'); return; }
  ckPagesUnsaved = false;
  const pages = {};
  [...CK.reports, ...CK.att].forEach(x=>{ if(CK_PAGES[x.id]) pages[x.id] = CK_PAGES[x.id]; });
  // current：匯出時畫面上的病人（含還沒按儲存的內容），原始報告圖片屬於這一位
  const data = {app:'muzi-checkup', version:2, exportedAt:new Date().toISOString(), records:list, current: ckHasData() ? CK : null, pages};
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], {type:'application/json'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = '健檢紀錄備份_' + ckToday() + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=> URL.revokeObjectURL(url), 2000);
  try{ localStorage.setItem(CK_BACKUP_AT, new Date().toISOString()); }catch(e){}
  ckRenderRecords();
}
async function ckImport(input){
  const file = input.files && input.files[0];
  input.value = '';
  if(!file) return;
  let data;
  try{ data = JSON.parse(await file.text()); }
  catch(e){ ckNotice('無法讀取這個檔案，請確認是健檢報告匯出的備份檔（.json）。'); return; }
  const v1 = data && data.app === 'muzi-checkup' && data.ck && typeof data.ck === 'object';
  const v2 = data && data.app === 'muzi-checkup' && Array.isArray(data.records);
  if(!v1 && !v2){
    ckNotice(data && data.app === 'muzi-weight' ? '這是減重報告的備份檔，請到減重報告匯入。' : '這不是健檢報告的備份檔。');
    return;
  }
  // 紀錄合併：備份裡沒有的新增；兩邊都有的保留儲存時間較新的一份。本機紀錄不會被刪除
  const incoming = v2 ? data.records.filter(r=> r && typeof r.key === 'string' && r.ck && typeof r.ck === 'object')
    : (String((data.ck.info || {}).name || '').trim() ? [{key: ckRecKey(data.ck), label: ckRecLabel(data.ck), savedAt: data.exportedAt || new Date().toISOString(), ck: data.ck}] : []);
  const list = ckLoadRecords();
  let added = 0, updated = 0;
  incoming.forEach(r=>{
    const i = list.findIndex(x=> x.key === r.key);
    if(i < 0){ list.push(r); added++; }
    else if(new Date(r.savedAt) > new Date(list[i].savedAt)){ list[i] = r; updated++; }
  });
  list.sort((a, b)=> String(b.savedAt).localeCompare(String(a.savedAt)));
  if(incoming.length && !ckPersistRecords(list)) return;
  ckRenderRecords();
  // 匯出時畫面上的那一位（含原始報告圖片）可以直接載回畫面
  const cur = v1 ? data.ck : data.current;
  const msg = '匯入完成：新增 ' + added + ' 筆，更新 ' + updated + ' 筆紀錄。';
  if(cur && typeof cur === 'object'){
    const who = String((cur.info || {}).name || '').trim() || '未填姓名的資料';
    const n = Object.keys(data.pages || {}).length;
    if(confirm(msg + '\n\n要把備份裡「' + who + '」' + (n ? '（含原始報告圖片）' : '') + '載入畫面嗎？' + (ckHasData() ? '目前畫面上的資料會被取代。' : ''))){
      ckReset(Object.assign(ckBlank(), cur));
      Object.assign(CK_PAGES, data.pages || {});
      ckRenderAll();
    }
    return;
  }
  ckNotice(msg);
}

function ckChanged(opts){
  ckDirty = true;
  ckSave();
  ckRenderFields();
  if(!opts || !opts.keepLab) ckRenderLab();
  ckRenderFind();
  ckRenderNav();
}

/* ---------- 上傳 ---------- */
async function ckAddFiles(files){
  const isImg = f=> /^image\/(jpeg|png|webp)$/.test(f.type);
  const list = [...files].filter(f=> f.type === 'application/pdf' || /\.pdf$/i.test(f.name) || isImg(f));
  if(!list.length){ ckNotice('請選擇優品醫事檢驗所的報告（PDF、JPG 或 PNG）。'); return; }
  const drop = ckEl('k-drop'), orig = drop.innerHTML;
  drop.innerHTML = '<b>讀取中…</b>';
  for(const f of list){
    try{
      if(isImg(f)) drop.innerHTML = `<b>影像辨識中…</b>${ckEsc(f.name)}：辨識兩次互相比對，約需 20 至 60 秒（第一次使用要先下載中文字庫）`;
      const {rep, pages} = isImg(f) ? await ckParseImage(f) : await ckParsePdf(f);
      if(!rep.rows.length){
        ckNotice(isImg(f) ? `${f.name} 辨識不出檢驗項目。請確認照片有拍到「檢驗項目、中文名稱、結果、參考區間」這一列表頭，而且拍正、不反光；仍不行請改用 PDF 或手動輸入。`
                       : `${f.name} 讀不到檢驗項目，可能不是優品的報告格式，請改用手動輸入。`);
        continue;
      }
      // 同一份報告（檢體編號相同）重複上傳時取代舊的
      CK.reports = CK.reports.filter(r=> !(rep.sid && r.sid === rep.sid));
      CK.reports.push(rep);
      CK_PAGES[rep.id] = pages;
      ckPagesUnsaved = true;
    }catch(err){
      console.error(err);
      ckNotice(`${f.name} 讀取失敗：${err.message}`);
    }
  }
  drop.innerHTML = orig;
  // 至少讀進一份報告才清掉手動輸入的檢驗值；全部讀取失敗時，保留原本手動輸入的內容
  if(CK.reports.length) CK.manual = null;
  ckDirty = true;
  // 基本資料以本次（日期最新）的報告帶入，已經填過的欄位不覆蓋
  const cur = ckSortedReports()[0];
  if(cur){
    const fill = (k, v)=>{ if(v && !CK.info[k]) CK.info[k] = v; };
    fill('name', cur.name); fill('chart', cur.chart); fill('sex', cur.sex); fill('birth', cur.birth); fill('date', cur.orderDate || cur.date);   // 檢查日期用開單日期，沒有才用收件日期
    // 年齡和報告上的檢查日期用同一天算
    if(!CK.info.age){ const a = ckAgeAt(cur.birth, CK.info.date || cur.date); CK.info.age = a != null ? String(a) : (cur.age || ''); }
  }
  ckSave();
  ckRenderAll();
}

/* ---------- 啟動 ---------- */
(function ckInit(){
  // 有草稿先問要不要接續（和減重報告一樣），不直接帶入，免得下一位病人打開就看到上一位的資料
  let draft = null;
  try{
    const s = JSON.parse(localStorage.getItem(CK_DRAFT));
    if(s && typeof s === 'object') delete s.savedAt;
    if(s && typeof s === 'object' && JSON.stringify(Object.assign(ckBlank(), s)) !== JSON.stringify(ckBlank())) draft = s;
  }catch(e){}
  ckInitOpts();
  ckInitAtt();
  KD.addEventListener('keydown', ckOnEsc);

  KD.addEventListener('input', e=>{
    const el = e.target;
    if(el.dataset.k){
      ckSet(el.dataset.k, el.value);
      ckUsDeps(el.dataset.k);
      // 自己改過上傳帶入的數值：取消「上傳」標記，之後再上傳也不會覆蓋
      const bk = /^body\.(\w+)$/.exec(el.dataset.k);
      if(bk && e.isTrusted && CK.bodySrc) delete CK.bodySrc[bk[1]];
      // 出生日期或檢查日期改了，重算年齡
      if(el.dataset.k === 'info.birth' || el.dataset.k === 'info.date'){
        const a = ckAgeAt(CK.info.birth, CK.info.date);
        const ag = KD.querySelector('[data-k="info.age"]');
        if(a != null){ CK.info.age = String(a); if(ag) ag.value = a; }
        // 出生日期清空：年齡一起清掉，報告才不會出現「出生日期 --」卻印著舊年齡
        else if(el.dataset.k === 'info.birth' && !String(CK.info.birth || '').trim()){ CK.info.age = ''; if(ag) ag.value = ''; }
      }
      if(el.tagName === 'TEXTAREA') ckGrow(el);
      el.classList.toggle('has-val', !!el.value);
      ckChanged();
    } else if(el.dataset.row != null){
      const rows = ckCurrentRows(), r = rows[+el.dataset.row];
      if(r){ r.raw = el.value; ckDirty = true; ckSave(); ckRenderFind(); ckRenderNav(); }
    }
  });
  // 檢驗值改完離開欄位時，才重畫表格（↑↓ 與判讀），輸入中不打斷
  KD.addEventListener('change', e=>{
    if(e.target.dataset.row == null) return;
    const r = ckCurrentRows()[+e.target.dataset.row];
    if(r){ const raw = ckScaleFix(r).raw; if(raw !== r.raw){ r.raw = raw; ckChanged(); } }
    ckRenderLab();
  });
  // 數字欄位：點進去全選、Enter 跳下一格、滾輪不改數值
  KD.addEventListener('focusin', e=>{ if(e.target.matches('input[type=number], input[type=text]')) setTimeout(()=> e.target.select(), 0); });
  KD.addEventListener('keydown', e=>{
    if(e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || !e.target.matches('input')) return;
    e.preventDefault();
    const all = [...KD.querySelectorAll('input:not([type=file]), textarea')].filter(x=> x.offsetParent);
    const n = all[all.indexOf(e.target) + 1];
    if(n) n.focus();
  });
  // 以前是滾輪一動就讓欄位失去焦點，但筆電觸控板捲到欄位後還會慣性送出滾輪事件，
  // 剛點進去的欄位馬上被踢出來，看起來像「點不進去」。改成擋下預設動作（不改數值）、自己捲頁，焦點留著
  KD.addEventListener('wheel', e=>{
    if(!e.target.matches('input[type=number]') || KD.activeElement !== e.target) return;
    e.preventDefault();
    KB.scrollBy({top: e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? KB.clientHeight : 1)});
  }, {passive:false});

  KD.querySelectorAll('.k-nav a[data-sec]').forEach(a=> a.addEventListener('click', ()=>{
    const s = ckEl('k-sec-' + a.dataset.sec);
    if(s) KB.scrollTo({top: s.offsetTop - 16, behavior: 'smooth'});
  }));

  const drop = ckEl('k-drop'), fi = ckEl('k-file');
  drop.addEventListener('click', ()=> fi.click());
  // 截圖（Win＋Shift＋S）點一下框框後直接貼上
  drop.addEventListener('paste', e=>{
    const imgs = [...(e.clipboardData ? e.clipboardData.items : [])].filter(it=> it.kind === 'file' && /^image\//.test(it.type))
      .map((it, i)=> { const b = it.getAsFile(); return new File([b], `截圖${i ? i + 1 : ''}.png`, {type: b.type}); });
    if(imgs.length){ e.preventDefault(); ckAddFiles(imgs); }
  });
  fi.addEventListener('change', ()=>{ ckAddFiles(fi.files); fi.value = ''; });
  drop.addEventListener('dragover', e=>{ e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', ()=> drop.classList.remove('over'));
  drop.addEventListener('drop', e=>{ e.preventDefault(); drop.classList.remove('over'); ckAddFiles(e.dataTransfer.files); });
  ckEl('k-files').addEventListener('click', e=>{
    const id = e.target.dataset && e.target.dataset.del;
    if(!id) return;
    CK.reports = CK.reports.filter(r=> r.id !== id);
    delete CK_PAGES[id];
    ckDirty = true; ckSave(); ckRenderAll();
  });
  ckEl('k-lab-manual').addEventListener('click', ()=>{
    if(CK.reports.length && !confirm('已經有上傳的報告。改成手動輸入會清掉上傳的報告，確定嗎？')) return;
    CK.reports = [];
    CK.manual = CK_MANUAL_KEYS.map(k=>{
      const x = CK_LAB_BY[k], rf = CK_MANUAL_REF[k];
      const ref = Array.isArray(rf) ? rf[CK.info.sex === 'F' ? 1 : 0] : (rf || '');
      return {key: k, code: '', zh: x[2], raw: '', ref, unit: x[4], sec: x[3], labFlag: ''};
    });
    ckDirty = true; ckSave(); ckRenderAll();
  });
  ckInitPlan();
  ckEl('k-warn-reset').addEventListener('click', ()=>{ if(String(CK.warn || '').trim() && !confirm('會取代目前的提早就醫內容，確定嗎？')) return; CK.warn = CK_WARN_DEFAULT; ckChanged(); });
  ckEl('k-draft').addEventListener('click', ()=>{
    if(String(CK.comment || '').trim() && !confirm('會取代目前的醫師評語，確定嗎？')) return;
    CK.comment = ckDraftComment(ckCollect());
    ckRenderFields(); ckSave(); ckRenderNav();
  });
  KD.querySelectorAll('[data-us-normal]').forEach(b=> b.addEventListener('click', ()=>{
    const a = b.dataset.usNormal;
    if(ckUsFindEdited(a) && !confirm('發現欄有手動修改過的內容，重新產生會取代，確定嗎？')) return;
    ckUsFindSync(a, true);
    ckRenderFields(); ckChanged();
  }));
  ckEl('k-us-import').addEventListener('click', ()=>{
    const ta = ckEl('k-us-paste'), box = ckEl('k-us-msg');
    if(((CK.us.abd || []).length || (CK.us.thy || []).length) && !confirm('會取代目前超音波的勾選，確定嗎？')) return;
    const r = ckImportUs(ta.value);
    box.innerHTML = (r.done || []).map(t=> `<div><span class="g0">已帶入</span><span>${ckEsc(t)}</span></div>`).join('') +
      r.msg.map(t=> `<div><span class="${r.ok ? 'g1' : 'g2'}">${r.ok ? '請確認' : '無法帶入'}</span><span>${ckEsc(t)}</span></div>`).join('');
    if(r.ok){ ta.value = ''; ckChanged(); }
  });
  const showMsg = (box, r)=>{
    box.innerHTML = (r.done || []).map(t=> `<div><span class="g0">已帶入</span><span>${ckEsc(t)}</span></div>`).join('') +
      (r.msg || []).map(t=> `<div><span class="g1">請確認</span><span>${ckEsc(t)}</span></div>`).join('');
  };
  ckEl('k-scope-import').addEventListener('click', ()=>{
    const ta = ckEl('k-scope-paste');
    if(((CK.mod.egd || []).length || (CK.mod.cDx || []).length) && !confirm('會取代目前胃腸鏡的勾選，確定嗎？')) return;
    const r = ckImportScope(ta.value);
    if(!r.ok) r.msg = ['看不出是胃鏡或大腸鏡報告，請貼上報告工具產生的完整英文報告'];
    showMsg(ckEl('k-scope-msg'), r);
    if(r.ok){ ta.value = ''; ckChanged(); }
  });
  KD.querySelectorAll('[data-path-read]').forEach(b=> b.addEventListener('click', ()=>{
    const area = b.dataset.pathRead;
    const r = ckImportPath(area, CK.mod[area === 'egd' ? 'egdPathNote' : 'colonPathNote']);
    const box = KD.querySelector(`.k-att[data-att="${area}path"] .k-amsg`);
    if(box) showMsg(box, r);
    ckChanged();
  }));
  ckEl('k-line').addEventListener('click', ()=> ckLinePreview());
  ckEl('k-preview').addEventListener('click', ()=> ckPreview());
  ckEl('k-print').addEventListener('click', ()=> ckPrint());
  ckEl('k-export').addEventListener('click', ckExport);
  ckEl('k-save').addEventListener('click', ckSaveRecord);
  ckEl('k-new').addEventListener('click', ckNewPatient);
  ckEl('k-records').addEventListener('click', e=>{
    const b = e.target.closest('[data-rec]'); if(!b) return;
    if(b.dataset.rec === 'load') ckLoadRecord(b.dataset.key); else ckDeleteRecord(b.dataset.key);
  });
  ckRenderRecords();
  // 判讀確認：取消勾選的項目記在 CK.hide，報告與建議都不列
  ckEl('k-find').addEventListener('change', e=>{
    const c = e.target.closest('[data-fin]'); if(!c) return;
    CK.hide = (CK.hide || []).filter(k=> ckFinKey(k) !== ckFinKey(c.dataset.fin));
    if(!c.checked) CK.hide.push(c.dataset.fin);
    ckChanged({keepLab: true});
  });
  ckEl('k-import').addEventListener('click', ()=> ckEl('k-import-file').click());
  ckEl('k-import-file').addEventListener('change', e=> ckImport(e.target));

  ckRenderAll();
  if(draft){
    const who = [draft.info && draft.info.name, draft.info && draft.info.date].filter(x=> String(x || '').trim()).map(ckEsc).join('，');
    const bar = document.createElement('div');
    bar.className = 'k-draft';
    bar.innerHTML = `<span>偵測到未完成的健檢報告草稿${who ? `（${who}）` : ''}，要接續填寫嗎？</span>` +
      '<button type="button" class="k-btn sm" data-d="load">載入草稿</button><button type="button" class="k-btn ghost sm" data-d="drop">捨棄</button>';
    // 還沒選「載入」或「捨棄」之前不寫入暫存，先打字也不會把舊草稿蓋掉
    ckDraftPending = true;
    bar.addEventListener('click', e=>{
      const b = e.target.closest('[data-d]'); if(!b) return;
      ckDraftPending = false;
      if(b.dataset.d === 'load'){ CK = Object.assign(ckBlank(), draft); ckMigrate(); ckSave(); ckRenderAll(); }
      else { try{ localStorage.removeItem(CK_DRAFT); }catch(err){} ckSaveNow(); }
      bar.remove();
    });
    KB.insertBefore(bar, KB.querySelector('.k-wrap'));
  }
})();
