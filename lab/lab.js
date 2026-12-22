/* 共用檢驗判讀：健檢報告與減重報告都用這一份（項目定義、優品 PDF 擷取、參考區間與判讀規則）。
   工作台在減重報告之前載入，健檢 checkup/app.js 與減重 weight/app.js 直接呼叫這裡的 ck 開頭函式。
   改判讀規則時兩邊報告同時生效，不要在任一邊另外複製一套。 */
function ckNum(s){
  const m = String(s == null ? '' : s).replace(/,/g, '').match(/^\s*[<>≦≧≤≥]?\s*(-?\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : null;
}
// 民國日期（115/10/27、083/09/28）轉成 2026-10-27
function ckRoc(s){
  const m = /(\d{2,3})\/(\d{1,2})\/(\d{1,2})/.exec(s || '');
  return m ? `${+m[1] + 1911}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
}

/* ---------- 檢驗項目 ----------
   re 比對檢驗所的英文代碼（去掉空白、轉大寫後）。zh 是報告上的中文名；sec 是手動輸入時的分組。
   沒有列在這裡的項目照樣會顯示，判讀改用檢驗所的參考區間。 */
const CK_LAB = [
  ['ast',    /^S?-?GOT|^AST/,            'AST（GOT）',      '肝臟功能', 'U/L'],
  ['alt',    /^S?-?GPT|^ALT/,            'ALT（GPT）',      '肝臟功能', 'U/L'],
  ['tc',     /^CHOLESTEROL$|^T-?CHO/,    '總膽固醇',         '血脂肪',   'mg/dL'],
  ['tg',     /^TRIGLYCERIDE|^TG$/,       '三酸甘油酯',       '血脂肪',   'mg/dL'],
  ['hdl',    /^HDL/,                     '高密度膽固醇',     '血脂肪',   'mg/dL'],
  ['ldl',    /^LDL/,                     '低密度膽固醇',     '血脂肪',   'mg/dL'],
  ['ratio',  /^CHO\/HDL|^TC\/HDL/,       '總膽固醇／HDL',    '血脂肪',   ''],
  ['nonhdl', /^NON-?HDL/,                '非高密度膽固醇',   '血脂肪',   'mg/dL'],
  ['glu',    /^GLUCOSE|^AC$/,            '飯前血糖',         '血糖代謝', 'mg/dL'],
  ['a1c',    /^HBA1C/,                   '糖化血色素',       '血糖代謝', '%'],
  ['ins',    /^INSULIN/,                 '胰島素',           '血糖代謝', 'uU/mL'],
  ['homa',   /^HOMA/,                    '胰島素阻抗指數',   '血糖代謝', ''],
  ['bun',    /^BUN/,                     '尿素氮',           '腎臟功能', 'mg/dL'],
  ['cr',     /^CREATININE|^CRE?$/,       '肌酸酐',           '腎臟功能', 'mg/dL'],
  ['mdrd',   /^MDRD/,                    '腎絲球過濾率（MDRD）', '腎臟功能', 'mL/min/1.73m²'],
  ['egfr',   /^CKD-?EPI|^EGFR/,          '腎絲球過濾率',     '腎臟功能', 'mL/min/1.73m²'],
  ['ua',     /^URICACID|^UA$/,           '尿酸',             '腎臟功能', 'mg/dL'],
  ['wbc',    /^WBC/,                     '白血球',           '血液常規', '/µL'],
  ['rbc',    /^RBC/,                     '紅血球',           '血液常規', '10⁶/µL'],
  ['hgb',    /^HGB|^HB$/,                '血色素',           '血液常規', 'g/dL'],
  ['hct',    /^HCT/,                     '血球容積比',       '血液常規', '%'],
  ['mcv',    /^MCV/,                     '平均紅血球容積',   '血液常規', 'fL'],
  ['mch',    /^MCH$/,                    '平均紅血球血紅素量', '血液常規', 'pg'],
  ['mchc',   /^MCHC/,                    '平均紅血球血紅素濃度', '血液常規', 'g/dL'],
  ['plt',    /^PLATELET|^PLT/,           '血小板',           '血液常規', '10³/µL'],
  ['tsh',    /^TSH/,                     '甲狀腺刺激素',     '甲狀腺',   'µIU/mL'],
  ['ft4',    /^FREET4|^FT4/,             '游離甲狀腺素',     '甲狀腺',   'ng/dL'],
  ['uapp',   /^APPEARANCE/,              '尿液外觀',         '尿液',     ''],
  ['uph',    /^PH$/,                     '尿液酸鹼度',       '尿液',     ''],
  ['uglu',   /^U-?GLUCOSE/,              '尿糖',             '尿液',     ''],
  ['upro',   /^U-?PROTEIN/,              '尿蛋白',           '尿液',     ''],
  ['ubil',   /^BILIRUBIN$|^U-?BIL/,      '尿膽紅素',         '尿液',     ''],
  ['uro',    /^UROBILINOGEN/,            '尿膽素原',         '尿液',     ''],
  ['uket',   /^KETONE/,                  '尿酮體',           '尿液',     ''],
  ['usg',    /^SPECIFICGRAVITY|^SG$/,    '尿比重',           '尿液',     ''],
  ['uob',    /^OCCULTBLOOD|^U-?OB/,      '尿潛血',           '尿液',     ''],
  ['ule',    /^U-?LEUKOCYTE/,            '尿液白血球酯酶',   '尿液',     ''],
  ['unit',   /^NITRITE/,                 '亞硝酸鹽',         '尿液',     ''],
  ['urbc',   /^URINERBC/,                '尿沉渣紅血球',     '尿液',     '/HPF'],
  ['uwbc',   /^URINEWBC/,                '尿沉渣白血球',     '尿液',     '/HPF'],
  ['uepi',   /^EPITHELIUM/,              '上皮細胞',         '尿液',     '/HPF'],
  ['ubact',  /^BACTERIA/,                '細菌',             '尿液',     '/HPF'],
  ['ucrys',  /^CRYSTAL/,                 '結晶體',           '尿液',     '/HPF'],
  ['ucast',  /^CAST/,                    '圓柱體',           '尿液',     '/LPF'],
  ['lpa',    /^LP\(?A\)?/,               'Lp(a) 脂蛋白(a)',  '心血管風險', 'mg/dL'],
  ['apob',   /^APO-?B/,                  'ApoB',             '心血管風險', 'mg/dL'],
  ['hscrp',  /^HS-?CRP|^CRP/,            'hs-CRP',           '心血管風險', 'mg/L'],
  ['scc',    /^SCC/,                     'SCC',              '腫瘤標記', 'ng/mL'],
  ['cyfra',  /CYFRA/,                    'Cyfra 21-1',       '腫瘤標記', 'ng/mL'],
  ['ca724',  /^CA-?72-?4/,               'CA 72-4',          '腫瘤標記', 'U/mL'],
  ['progrp', /PRO-?GRP/,                 'ProGRP',           '腫瘤標記', 'pg/mL'],
  ['ebv',    /EB.*VCA|^EBV|^VCA/,        'EB 病毒抗體（VCA-IgA）', '腫瘤標記', ''],
  ['ca125',  /^CA-?125/,                 'CA 125',           '腫瘤標記', 'U/mL'],
  ['ca153',  /^CA-?15-?3/,               'CA 15-3',          '腫瘤標記', 'U/mL'],
  ['ca199',  /^CA-?19-?9/,               'CA 19-9',          '腫瘤標記', 'U/mL'],
  ['bhcg',   /HCG/,                      'β-HCG',            '腫瘤標記', 'mIU/mL'],
  ['afp',    /^AFP/,                     'AFP',              '腫瘤標記', 'ng/mL'],
  ['cea',    /^CEA/,                     'CEA',              '腫瘤標記', 'ng/mL'],
  ['fpsa',   /^FREE-?PSA|^F-?PSA/,       'free-PSA',         '腫瘤標記', 'ng/mL'],
  ['psa',    /PSA/,                      'PSA',              '腫瘤標記', 'ng/mL'],
  ['hbsag',  /HBSAG/,                    'B 肝表面抗原',     '肝炎篩檢', ''],
  ['antihbs',/ANTI-?HBS/,                'B 肝表面抗體',     '肝炎篩檢', ''],
  ['antihcv',/ANTI-?HCV/,                'C 肝抗體',         '肝炎篩檢', ''],
];
const CK_LAB_BY = Object.fromEntries(CK_LAB.map(x=> [x[0], x]));
// 手動輸入時列出的常用項目（基礎套組，減重報告的手動欄位也用這份參考區間）
const CK_MANUAL_KEYS = ['ast','alt','tc','tg','hdl','ldl','glu','a1c','bun','cr','egfr','ua','wbc','hgb','plt','tsh','ft4'];
// 手動輸入時的參考區間，照優品報告上的數值；[男, 女]
const CK_MANUAL_REF = {
  ast:['≦50','≦35'], alt:['≦50','≦35'], tc:'<200', tg:'<150', hdl:['>40','>50'], ldl:'<130', glu:'70-99', a1c:'<5.7',
  bun:'6-20', cr:['0.7-1.20','0.5-0.90'], egfr:'≧90', ua:['3.4-7.0','2.4-5.7'], wbc:'4000-11000', hgb:['13-17','12-16'],
  plt:'140-440', tsh:'0.270-4.20', ft4:'0.92-1.68'
};

function ckKeyOf(code){
  const c = String(code || '').toUpperCase().replace(/\s+/g, '');
  const hit = CK_LAB.find(([, re])=> re.test(c));
  return hit ? hit[0] : '';
}

/* ---------- 優品 PDF 擷取 ----------
   報告每一列的欄位位置固定：項目代碼、中文名稱、結果（後面可能接 ↑↓）、參考區間、單位。
   先把文字依 y 座標排成列，再依表頭各欄的 x 座標切開；不靠字串距離猜，所以不會抓錯欄。 */
async function ckParsePdf(file){
  await ensurePdfjs();
  if(typeof pdfjsLib === 'undefined') throw new Error('PDF 元件載入失敗，請連網後重新整理');
  const pdf = await pdfjsLib.getDocument({data: await file.arrayBuffer()}).promise;
  const rep = {id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), file: file.name, rows: [], unverified: false};
  const pages = [];
  let raw = '';
  let sec = '';
  for(let i = 1; i <= pdf.numPages; i++){
    const page = await pdf.getPage(i);
    // 原始報告圖片（附在報告最後）。intent 'print' 不等 requestAnimationFrame，分頁在背景時也畫得出來；畫不出來不影響擷取
    try{
      const vp = page.getViewport({scale: 1.5});
      const cv = document.createElement('canvas');
      cv.width = vp.width; cv.height = vp.height;
      await page.render({canvasContext: cv.getContext('2d'), viewport: vp, intent: 'print'}).promise;
      pages.push(cv.toDataURL('image/jpeg', .85));
    }catch(err){ console.warn('PDF 頁面圖片產生失敗', err); }

    const tc = await page.getTextContent();
    const items = tc.items.filter(t=> t.str && t.str.trim()).map(t=> ({s: t.str.trim(), x: t.transform[4], y: t.transform[5]}));
    const lines = [];
    items.sort((a, b)=> b.y - a.y).forEach(t=>{
      const ln = lines.find(l=> Math.abs(l.y - t.y) <= 3);
      if(ln) ln.items.push(t); else lines.push({y: t.y, items: [t]});
    });
    lines.forEach(l=> l.items.sort((a, b)=> a.x - b.x));
    // 原始文字（減重報告的關鍵字擷取用，和以前逐頁串起來的格式相同）
    raw += tc.items.map(it=> it.str).join(' ') + '\n';
    sec = ckParseRepLines(lines, rep, i === 1, sec);
  }
  return {rep, pages, text: raw};
}

/* 一頁報告的逐列判讀。lines 由上往下排，每列 items 由左往右排，x 以 PDF 頁寬 595 為準。
   PDF 與照片、截圖的影像辨識（checkup/app.js 的 ckParseImage）共用這一段；fuzzy 為影像辨識，表頭關鍵字放寬。
   回傳目前所在的檢驗分組，跨頁時接著用。 */
function ckParseRepLines(lines, rep, first, sec, fuzzy){
    const text = l=> l.items.map(t=> t.s).join(' ');
    const all = lines.map(text).join('\n');
    if(/未審核/.test(all)) rep.unverified = true;

    if(first){
      let flat = all.replace(/[ 　]+/g, '');
      if(fuzzy) flat = flat.replace(/:/g, '：');
      const g = re=> { const m = re.exec(flat); return m ? m[1] : ''; };
      rep.name = g(/姓名：(\S+?)(?=檢驗報告單|性別|開單日期|收件日期|報告日期|$)/m);
      rep.chart = g(/病歷號碼：(\d+)/);
      rep.sid = g(/檢體編號：(\d+)/);
      const sx = g(/性別：(男|女)/);
      rep.sex = sx === '男' ? 'M' : sx === '女' ? 'F' : '';
      rep.birth = ckRoc(g(/出生日期：(\d{2,3}\/\d{1,2}\/\d{1,2})/));
      rep.age = g(/年齡：(\d+)歲/);
      rep.date = ckRoc(g(/收件日期：(\d{2,3}\/\d{1,2}\/\d{1,2})/)) || ckRoc(g(/開單日期：(\d{2,3}\/\d{1,2}\/\d{1,2})/));
      // 開單日期：減重與健檢報告的「檢查日期」用這一天；rep.date（收件日期）仍用來排歷年報告的先後
      rep.orderDate = ckRoc(g(/開單日期：(\d{2,3}\/\d{1,2}\/\d{1,2})/)) || rep.date;
      rep.reportDate = ckRoc(g(/報告日期：(\d{2,3}\/\d{1,2}\/\d{1,2})/));
    }

    // 影像辨識常把表頭認錯一兩個字（項目→項日、結果→早打、單位→時位），所以改認「中文名稱」「參考區間」和兩者之間的那一欄
    const fz = {zh: /^中|中文|名稱|文名/, ref: /^參|參考|區間/, unit: /^單|單位|^位/};
    const isHead = l=>{
      const t = text(l).replace(/\s+/g, '');
      return /檢驗項目/.test(t) || (fuzzy && fz.zh.test(t) && fz.ref.test(t));
    };
    const hi = lines.findIndex(isHead);
    if(hi < 0) return sec;
    const H = lines[hi].items;
    const colX = (re, after)=> { const t = H.find(t=> t.x > (after == null ? -Infinity : after) && re.test(t.s.replace(/\s+/g, ''))); return t ? t.x : null; };
    let xZh, xVal, xRef, xUnit;
    if(fuzzy){
      xZh = colX(fz.zh); xRef = colX(fz.ref, xZh);
      // 結果欄：中文名稱與參考區間之間的第一段中文
      const v = H.find(t=> xZh != null && xRef != null && t.x > xZh + 20 && t.x < xRef - 20 && /[一-鿿]/.test(t.s));
      xVal = v ? v.x : null;
      xUnit = colX(fz.unit, xRef);
    } else {
      xZh = colX(/中文/); xVal = colX(/結果/); xRef = colX(/參考/); xUnit = colX(/單位/);
    }
    if(xZh == null || xVal == null || xRef == null) return sec;
    // 影像辨識的字框位置會偏移幾點，欄界多留一點空間
    const pad = fuzzy ? 12 : 0;
    const bZh = xZh - 25 - pad, bVal = xVal - 20 - pad, bRef = xRef - 22, bUnit = xUnit == null ? Infinity : xUnit - 20;

    for(let j = hi + 1; j < lines.length; j++){
      const l = lines[j], t = text(l);
      // 參考區間裡也會出現「（見報告說明）」，所以只認「[[ 報告說明 ]]」這個段落標題
      if(/\[\[\s*報告說明|列印日期|檢體種類/.test(t)) break;
      if(/^[-─=\s]+$/.test(t)) continue;
      if(l.items.length === 1 && l.items[0].x < bZh && /[一-鿿]/.test(t)){ sec = t.replace(/\s+/g, ''); continue; }
      const col = (a, b)=> l.items.filter(it=> it.x >= a && it.x < b).map(it=> it.s).join(' ').trim();
      let code = col(-Infinity, bZh);
      let zh = col(bZh, bVal), val = col(bVal, bRef);
      let ref = col(bRef, bUnit);
      const unit = col(bUnit, Infinity);
      if(!code) continue;
      if(fuzzy){
        // 影像辨識：表格下方的報告說明、拆成好幾段的分組標題、底線與空白造成的雜訊
        if(/報告說明/.test(t.replace(/\s+/g, '')) && !/見/.test(t)) break;
        if(!/[A-Za-z]/.test(code)){ if(/[一-鿿]/.test(code) && !val) sec = t.replace(/\s+/g, ''); continue; }
        val = val.replace(/(\d)\.\s+(\d)/g, '$1.$2').replace(/^[_|｜\s]+/, '').trim();
        const vm = /^([<>≦≧]?\s*-?\d+(?:\.\d+)?)\s*([↑↓])?/.exec(val);
        // 只取結果欄開頭的數值；數值對不對由 ckParseImage 比對兩次辨識決定
        if(vm) val = vm[1].replace(/\s+/g, '') + (vm[2] ? ' ' + vm[2] : '');
        else if(/\d/.test(val)){ const m = /-?\d+(?:\.\d+)?/.exec(val); val = m ? m[0] : ''; }
        else if(!/^(\(?[+-]+\)?|neg\w*|pos\w*|normal|trace|clear|yellow|陰性|陽性|正常)/i.test(val)) val = '';
        if(!val && !zh) continue;
        code = code.replace(/^HbA[lI|]c/i, 'HbA1c');
        ref = ref.replace(/(\d)\.\s+(\d)/g, '$1.$2').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
        if(!/^[<>≦≧≤≥]|^\d/.test(ref)) ref = '';   // 「≦」「≧」認不出來時寧可留空，判讀改用內建標準
        // 參考區間的「≦」常被認錯，有內建參考區間的項目改用內建的（和優品報告上的一樣）
        const mr = CK_MANUAL_REF[ckKeyOf(code)];
        if(mr && (!Array.isArray(mr) || rep.sex)) ref = Array.isArray(mr) ? mr[rep.sex === 'F' ? 1 : 0] : mr;
      }
      // 中文名稱太長時會和結果黏成同一段文字（例如「平均紅血球血紅素量 30.1」）
      if(!val){ const m = /^(.*\S)\s+([<>≦≧]?-?\d[\d.,]*|\([+-]+\))$/.exec(zh); if(m){ zh = m[1]; val = m[2]; } }
      const fm = /\s*([↑↓])\s*$/.exec(val);
      const flag = fm ? (fm[1] === '↑' ? 'H' : 'L') : '';
      if(fm) val = val.slice(0, fm.index).trim();
      rep.rows.push({key: ckKeyOf(code), code, zh, raw: val, ref, unit, sec, labFlag: flag});
    }
    return sec;
}

/* ---------- 參考區間與判讀 ---------- */
// 檢驗所的參考區間字串 → 上下限（≦50、<130 (見報告說明)、>40、70-99、4.0-5.5）
function ckRefRange(ref){
  const s = String(ref || '').replace(/\(.*?\)|（.*?）/g, '').trim();
  let m;
  if((m = /^(-?\d+(?:\.\d+)?)\s*[-~～]\s*(-?\d+(?:\.\d+)?)/.exec(s))) return {lo: +m[1], hi: +m[2]};
  if((m = /^[<≦≤]\s*(\d+(?:\.\d+)?)/.exec(s))) return {hi: +m[1], strict: /^</.test(s)};
  if((m = /^[>≧≥]\s*(\d+(?:\.\d+)?)/.exec(s))) return {lo: +m[1], strict: /^>/.test(s)};
  return null;
}
// 數值改過之後，↑↓ 要依參考區間重新算；參考區間看不懂時才沿用檢驗所標的
function ckFlag(r){
  const v = ckNum(r.raw), rg = ckRefRange(r.ref);
  if(v == null || !rg) return r.labFlag || '';
  if(rg.hi != null && (rg.strict ? v >= rg.hi : v > rg.hi)) return 'H';
  if(rg.lo != null && (rg.strict && rg.hi == null ? v <= rg.lo : v < rg.lo)) return 'L';
  return '';
}
/* 優品報告的腎絲球過濾率參考值印「≧60」，判讀以 90 為正常下限，參考區間也換成 90，↓ 才會一致。
   只報「>60」的看不出有沒有到 90，參考區間維持 60。 */
function ckEgfrOnly60(raw){ return /^\s*[>≧≥]/.test(String(raw || '')) && ckNum(raw) < 90; }
function ckRefFix(r){
  if(r.key !== 'egfr' && r.key !== 'mdrd') return r;
  const ref = ckEgfrOnly60(r.raw) ? '≧60' : '≧90';
  return r.ref === ref ? r : Object.assign({}, r, {ref});
}
/* 白血球、血小板換成和參考區間相同的單位：填 7.8（10³/µL）而參考區間是 4000 至 11000 時換成 7800，
   血小板填 240000 而參考區間是 140 至 440 時換成 240。檢驗所本來就用另一種單位的不動。 */
function ckScaleFix(r){
  r = ckRefFix(r);
  const v = ckNum(r.raw), rg = ckRefRange(r.ref);
  if(v == null || !rg || rg.hi == null) return r;
  const k = r.key === 'wbc' && v > 0 && v < 100 && rg.hi > 1000 ? 1000 : r.key === 'plt' && v >= 5000 && rg.hi < 2000 ? .001 : 0;
  return k ? Object.assign({}, r, {raw: String(Math.round(v * k))}) : r;
}
function ckNeg(raw){ return /^\s*(\(?\s*-\s*\)?|neg(ative)?|normal|陰性|clear|nil)\s*$/i.test(String(raw || '')); }

/* 每一列的判讀：g 0 正常、1 注意、2 異常、-1 沒有數值；d 是一句說明；adv 是建議分類（見 CK_ADV）；
   pill 可改寫燈號文字（例如 β-HCG 的「需確認」）。 */
function ckJudge(r, P){
  const v = ckNum(r.raw), f = ckFlag(r), hiLo = f === 'H' ? '偏高' : '偏低';
  const R = (g, d, adv, pill)=> ({g, d: d || '', adv: adv || '', pill});
  const isQual = !/\d/.test(String(r.raw || ''));
  if(!String(r.raw || '').trim()) return R(-1);
  switch(r.key){
    case 'glu':
      if(v == null) break;
      return v < 100 ? R(0) : v < 126 ? R(1, '高於 100，屬糖尿病前期範圍', 'sugar1') : R(2, '達 126 以上，需要再驗一次確認是否為糖尿病', 'sugar2');
    case 'a1c':
      if(v == null) break;
      return v < 5.7 ? R(0) : v < 6.5 ? R(1, '介於 5.7 至 6.4，屬糖尿病前期範圍', 'sugar1') : R(2, '達 6.5 以上，達糖尿病診斷值', 'sugar2');
    case 'homa':
      if(v == null) break;
      return v <= 1.4 ? R(0) : R(1, v >= 2 ? '胰島素阻抗明顯' : '輕微胰島素阻抗', 'homa');
    case 'ins': return f ? R(1, hiLo, 'homa') : R(0);
    case 'tc':
      if(v == null) break;
      return v < 200 ? R(0) : v < 240 ? R(1, '高於 200', 'lipid') : R(2, '達 240 以上', 'lipid');
    case 'tg':
      if(v == null) break;
      return v < 150 ? R(0) : v < 200 ? R(1, '高於 150', 'lipid') : v < 500 ? R(2, '達 200 以上', 'lipid') : R(2, '達 500 以上，有急性胰臟炎風險', 'tg500');
    case 'hdl': {
      if(v == null) break;
      const cut = P.male ? 40 : 50;
      return v < cut ? R(1, `低於${P.male ? '男' : '女'}性建議值 ${cut}`, 'lipid') : R(0);
    }
    case 'ldl':
      if(v == null) break;
      return v < 130 ? R(0) : v < 160 ? R(1, '高於 130', 'lipid') : v < 190 ? R(2, '達 160 以上', 'lipid') : R(2, '達 190 以上，需要評估家族性高膽固醇血症', 'lipid');
    case 'nonhdl':
      if(v == null) break;
      return v < 160 ? R(0) : v < 190 ? R(1, '高於 160', 'lipid') : R(2, '達 190 以上', 'lipid');
    case 'ratio': return v != null && v >= 5 ? R(1, '高於 5', 'lipid') : R(0);
    case 'ast': case 'alt': {
      if(v == null) break;
      const rg = ckRefRange(r.ref), uln = rg && rg.hi != null ? rg.hi : 40;
      return v <= uln ? R(0) : v <= uln * 3 ? R(1, `高於正常上限 ${uln}`, 'liver') : R(2, `超過正常上限 3 倍（${uln * 3}）`, 'liver');
    }
    case 'egfr': case 'mdrd':
      if(v == null) break;
      // 有的檢驗所只報「>60」，看不出有沒有到 90，不列注意；「<60」則一定是異常
      if(v >= 60 && ckEgfrOnly60(r.raw)) return R(0);
      if(v < 60 || (v === 60 && /^\s*</.test(r.raw))) return R(2, v < 45 ? '低於 45，腎功能中度以上下降' : '低於 60，腎功能輕中度下降', 'kidney');
      return v < 90 ? R(1, '低於 90，腎功能輕度偏低', 'kidney1') : R(0);
    case 'cr': case 'bun': return f === 'H' ? R(1, '偏高', 'kidney') : R(0);
    case 'ua': return f === 'H' ? (v >= 9 ? R(2, '達 9 以上', 'ua') : R(1, '偏高', 'ua')) : R(0);
    case 'hgb': {
      if(v == null) break;
      const lo = P.male ? 13 : 12;
      return v < 10 ? R(2, '低於 10，貧血需要找原因', 'cbc') : v < lo ? R(1, `低於 ${lo}，輕度貧血`, 'cbc') : f === 'H' ? R(1, '偏高', 'cbc') : R(0);
    }
    case 'plt':
      if(v == null) break;
      return v < 100 ? R(2, '低於 100', 'cbc') : f ? R(1, hiLo, 'cbc') : R(0);
    case 'wbc': case 'rbc': case 'hct': case 'mcv': case 'mch': case 'mchc':
      return f ? R(1, hiLo, 'cbc') : R(0);
    case 'tsh':
      if(v == null) break;
      return (v > 10 || v < 0.1) ? R(2, v > 10 ? '明顯偏高' : '明顯偏低', 'thyroid') : f ? R(1, hiLo, 'thyroid') : R(0);
    case 'ft4': return f ? R(1, hiLo, 'thyroid') : R(0);
    case 'uglu': case 'upro': case 'uob': case 'ule': case 'unit': case 'uket': case 'ubil':
      return isQual ? (ckNeg(r.raw) ? R(0) : R(1, '陽性', 'urine')) : (f ? R(1, hiLo, 'urine') : R(0));
    case 'uapp': return /clear|清/i.test(r.raw) ? R(0) : R(1, '外觀異常', 'urine');
    case 'uro': return (isQual && !ckNeg(r.raw) && !/normal|0\.1/i.test(r.raw)) ? R(1, '陽性', 'urine') : R(0);
    case 'urbc': case 'uwbc': case 'uepi': case 'ubact': case 'ucrys': case 'ucast':
      return f || (isQual && !ckNeg(r.raw)) ? R(1, '偏高', 'urine') : R(0);
    case 'bhcg': {
      if(!f && !(v > 5)) return R(0);
      if(P.female && P.age != null && P.age >= 12 && P.age <= 55){
        if(P.preg === 'yes') return R(0, '與懷孕相符', '', '懷孕中');
        return R(2, '育齡女性此數值升高，最常見的原因是懷孕，請先確認', 'preg', '需確認');
      }
      return R(2, '升高，需要進一步檢查', 'tumor');
    }
    case 'lpa': {
      if(v == null) break;
      const cut = /nmol/i.test(r.unit || '') ? 125 : 50;
      return v >= cut ? R(1, `達 ${cut} 以上，屬遺傳性的心血管風險因子`, 'lpa') : R(0);
    }
    case 'apob':
      if(v == null) break;
      return v >= 130 ? R(1, '達 130 以上', 'lipid') : R(0);
    case 'hscrp': {
      if(v == null) break;
      const mgl = /mg\/dL/i.test(r.unit || '') ? v * 10 : v;
      return mgl > 10 ? R(1, '超過 10 mg/L，多半是急性發炎或感染，建議身體恢復後複驗', 'crp10') : mgl >= 2 ? R(1, '達 2 mg/L 以上，屬心血管風險的加重因子', 'crp') : R(0);
    }
    case 'ebv':
      return (isQual ? !(ckNeg(r.raw) || /\(-\)|陰/.test(r.raw)) : f === 'H') ? R(1, '陽性，建議耳鼻喉科檢查鼻咽', 'ebv') : R(0);
    case 'antihbs': {
      const pos = v != null ? v >= 10 : !(ckNeg(r.raw) || /\(-\)|陰|</.test(r.raw));
      return pos ? R(0, '有保護力') : R(1, '沒有保護力，可考慮接種 B 型肝炎疫苗', 'hbvvac', '無抗體');
    }
    case 'afp': case 'cea': case 'psa': case 'fpsa': case 'scc': case 'cyfra': case 'ca724': case 'progrp': case 'ca125': case 'ca153': case 'ca199':
      return f === 'H' ? R(1, '高於參考值，單一數值不代表罹癌，需要和醫師討論', 'tumor') : R(0);
    case 'hbsag': return ckNeg(r.raw) || /\(-\)|陰|<|non/i.test(r.raw) ? R(0) : R(1, '陽性，代表 B 型肝炎帶原', 'hbv');
    case 'antihcv': return ckNeg(r.raw) || /\(-\)|陰|<|non/i.test(r.raw) ? R(0) : R(1, '陽性，需要再驗病毒量確認', 'hcv');
  }
  if(r.sec && /癌|腫瘤/.test(r.sec) && f === 'H') return R(1, '高於參考值，單一數值不代表罹癌，需要和醫師討論', 'tumor');
  if(isQual) return ckNeg(r.raw) || !r.ref || String(r.raw).trim() === String(r.ref).trim() ? R(0) : R(1, '與參考值不同', 'other');
  return f ? R(1, hiLo, 'other') : R(0);
}

// 長條圖的刻度與分區（[上限, 等級]），只給常用項目
function ckBarDef(key, P, r){
  const I = Infinity;
  switch(key){
    case 'glu':    return {scale:[60, 150], cuts:[[100, 0], [126, 1], [I, 2]]};
    case 'a1c':    return {scale:[4, 8],    cuts:[[5.7, 0], [6.5, 1], [I, 2]]};
    case 'homa':   return {scale:[0, 5],    cuts:[[1.45, 0], [I, 1]]};
    case 'tc':     return {scale:[100, 300],cuts:[[200, 0], [240, 1], [I, 2]]};
    case 'tg':     return {scale:[0, 400],  cuts:[[150, 0], [200, 1], [I, 2]]};
    case 'hdl':    return {scale:[20, 100], cuts:[[P.male ? 40 : 50, 1], [I, 0]]};
    case 'ldl':    return {scale:[50, 220], cuts:[[130, 0], [160, 1], [I, 2]]};
    case 'nonhdl': return {scale:[80, 250], cuts:[[160, 0], [190, 1], [I, 2]]};
    case 'ast': case 'alt': {
      const rg = ckRefRange(r && r.ref), u = rg && rg.hi != null ? rg.hi : 40;
      return {scale:[0, u * 4], cuts:[[u + 1e-9, 0], [u * 3 + 1e-9, 1], [I, 2]]};
    }
    case 'egfr': case 'mdrd': return r && ckEgfrOnly60(r.raw) ? null : {scale:[15, 130], cuts:[[60, 2], [90, 1], [I, 0]]};
  }
  return null;
}

// FIB-4 = 年齡 × AST ÷（血小板 × √ALT），血小板單位 10⁹/L（＝ 10³/uL）；65 歲以上低切點改用 2.0
function ckFib4(rows, P){
  const get = k=> { const r = rows.find(x=> x.key === k); return r ? ckNum(r.raw) : null; };
  const ast = get('ast'), alt = get('alt'), plt = get('plt'), age = P.age;
  if(ast == null && alt == null) return null;
  // 填 0 或負數（例如誤植）一樣當作缺值，否則會算出 NaN 或無限大，還被判成「正常」
  const ok = x=> x != null && x > 0;
  const miss = [!ok(age) && '年齡', !ok(ast) && 'AST', !ok(alt) && 'ALT', !ok(plt) && '血小板'].filter(Boolean);
  if(miss.length) return {miss};
  const v = age * ast / (plt * Math.sqrt(alt));
  const low = age >= 65 ? 2.0 : 1.3;
  const g = v > 2.67 ? 2 : v >= low ? 1 : 0;
  return {v, g, low, young: age < 35, adv: g === 2 ? 'fib4h' : g === 1 ? 'fib4' : '',
    d: g === 2 ? '高於 2.67，晚期纖維化的可能性高，建議回診做進一步評估' :
       g === 1 ? `介於 ${low} 至 2.67，無法判定，建議做肝臟纖維化掃描（FibroScan）或超音波彈性檢查` :
       `低於 ${low}，晚期纖維化的可能性低`};
}


/* ---------- 心血管風險 ----------
   PREVENT（AHA 2023，Khan SS 等，Circulation 2024;149:430-449）：係數取自 preventr 套件（含 2026-10-14 勘誤後的 HbA1c 項順序），
   以 preventr 範例驗證：女 50 歲、SBP 160 服降壓藥、TC 200、HDL 45、糖尿病、不吸菸、eGFR 90、BMI 35
   → 10 年總心血管 14.7%、ASCVD 9.2%，30 年 53.0%、35.4%。
   心衰竭（hf）只用基本模型，是唯一用到 BMI 的方程式，BMI 適用 18.5 至 39.9。係數取自 EBMcalc PREVENT 計算器的程式碼，
   與 pyprevent 套件逐項比對一致，只有女性 10 年糖尿病項不同（EBMcalc 1.038346，pyprevent 寫成 1.0）。
   以同一位 preventr 範例病人驗證：10 年心衰竭 8.1%、30 年 39.0%，採 1.038346 才吻合。
   每組係數順序：age、(30 年才有 age²)、nonHDL、HDL、SBP<110、SBP≥110、DM、吸菸、BMI<30、BMI≥30、eGFR<60、eGFR≥60、
   降壓藥、statin、降壓藥×SBP、statin×nonHDL、age×(nonHDL、HDL、SBP、DM、吸菸、BMI、eGFR)、(HbA1c 模型：HbA1c 無 DM、有 DM、缺值)、常數。 */
const CK_PREVENT = {
  b10:{
    f_cvd:  [0.7939329,0.0305239,-0.1606857,-0.2394003,0.3600781,0.8667604,0.5360739,0,0,0.6045917,0.0433769,0.3151672,-0.1477655,-0.0663612,0.1197879,-0.0819715,0.0306769,-0.0946348,-0.27057,-0.078715,0,-0.1637806,-3.307728],
    m_cvd:  [0.7688528,0.0736174,-0.0954431,-0.4347345,0.3362658,0.7692857,0.4386871,0,0,0.5378979,0.0164827,0.288879,-0.1337349,-0.0475924,0.150273,-0.0517874,0.0191169,-0.1049477,-0.2251948,-0.0895067,0,-0.1543702,-3.031168],
    f_ascvd:[0.719883,0.1176967,-0.151185,-0.0835358,0.3592852,0.8348585,0.4831078,0,0,0.4864619,0.0397779,0.2265309,-0.0592374,-0.0395762,0.0844423,-0.0567839,0.0325692,-0.1035985,-0.2417542,-0.0791142,0,-0.1671492,-3.819975],
    m_ascvd:[0.7099847,0.1658663,-0.1144285,-0.2837212,0.3239977,0.7189597,0.3956973,0,0,0.3690075,0.0203619,0.2036522,-0.0865581,-0.0322916,0.114563,-0.0300005,0.0232747,-0.0927024,-0.2018525,-0.0970527,0,-0.1217081,-3.500655],
    f_hf:   [0.8998235,0,0,-0.4559771,0.3576505,1.038346,0.583916,-0.0072294,0.2997706,0.7451638,0.0557087,0.3534442,0,-0.0981511,0,0,0,-0.0946663,-0.3581041,-0.1159453,-0.003878,-0.1884289,-4.310409],
    m_hf:   [0.8972642,0,0,-0.6811466,0.3634461,0.923776,0.5023736,-0.0485841,0.3726929,0.6926917,0.0251827,0.2980922,0,-0.0497731,0,0,0,-0.1289201,-0.3040924,-0.1401688,0.0068126,-0.1797778,-3.946391]
  },
  b30:{
    f_cvd:  [0.5503079,-0.0928369,0.0409794,-0.1663306,-0.1628654,0.3299505,0.6793894,0.3196112,0,0,0.1857101,0.0553528,0.2894,-0.075688,-0.056367,0.1071019,-0.0751438,0.0301786,-0.0998776,-0.3206166,-0.1607862,0,-0.1450788,-1.318827],
    m_cvd:  [0.4627309,-0.0984281,0.0836088,-0.1029824,-0.2140352,0.2904325,0.5331276,0.2141914,0,0,0.1155556,0.0603775,0.232714,-0.0272112,-0.0384488,0.134192,-0.0511759,0.0165865,-0.1101437,-0.2585943,-0.1566406,0,-0.1166776,-1.148204],
    f_ascvd:[0.4669202,-0.0893118,0.1256901,-0.1542255,-0.0018093,0.322949,0.6296707,0.268292,0,0,0.100106,0.0499663,0.1875292,0.0152476,-0.0276123,0.0736147,-0.0521962,0.0316918,-0.1046101,-0.2727793,-0.1530907,0,-0.1299149,-1.974074],
    m_ascvd:[0.3994099,-0.0937484,0.1744643,-0.120203,-0.0665117,0.2753037,0.4790257,0.1782635,0,0,-0.0218789,0.0602553,0.1421182,0.0135996,-0.0218265,0.1013148,-0.0312619,0.020673,-0.0920935,-0.2159947,-0.1548811,0,-0.0712547,-1.736444],
    f_hf:   [0.6254374,-0.0983038,0,0,-0.3919241,0.3142295,0.8330787,0.3438651,0.0594874,0.2525536,0.2981642,0.0667159,0.333921,0,-0.0893177,0,0,0,-0.0974299,-0.404855,-0.1982991,-0.0035619,-0.1564215,-2.205379],
    m_hf:   [0.5681541,-0.1048388,0,0,-0.4761564,0.30324,0.6840338,0.2656273,0.0833107,0.26999,0.2541805,0.0638923,0.2583631,0,-0.0391938,0,0,0,-0.1269124,-0.3273572,-0.2043019,-0.0182831,-0.1342618,-1.95751]
  },
  a10:{
    f_cvd:  [0.7858178,0.0194438,-0.1521964,-0.2296681,0.3465777,0.5366241,0.5411682,0,0,0.5931898,0.0472458,0.3158567,-0.1535174,-0.0687752,0.1054746,-0.0761119,0.0307469,-0.0905966,-0.2241857,-0.080186,0,-0.1667286,0.1338348,0.1622409,-0.0142496,-3.306162],
    m_cvd:  [0.7699177,0.0605093,-0.0888525,-0.417713,0.3288657,0.4759471,0.4385663,0,0,0.5334616,0.0206431,0.2917524,-0.1383313,-0.0482622,0.1393796,-0.0463501,0.0205926,-0.1037717,-0.1737697,-0.0915839,0,-0.1637039,0.13159,0.1295185,-0.0128373,-3.040901],
    f_ascvd:[0.7111831,0.106797,-0.1425745,-0.0736824,0.3480844,0.5112951,0.4880292,0,0,0.4754997,0.0438132,0.2259093,-0.0648872,-0.0437645,0.0697082,-0.0506382,0.0327475,-0.0996442,-0.1924338,-0.0803539,0,-0.1682586,0.1339055,0.1596461,0.0015678,-3.838746],
    m_ascvd:[0.7064146,0.1532267,-0.1082166,-0.2675288,0.3173809,0.432604,0.3958842,0,0,0.3665014,0.0250243,0.2061158,-0.0899988,-0.0334959,0.1034168,-0.0255406,0.0247538,-0.0917441,-0.1499195,-0.098089,0,-0.1305231,0.1157161,0.1288303,-0.0010001,-3.51835]
  },
  a30:{
    f_cvd:  [0.5343493,-0.0952314,0.0298124,-0.1578451,-0.1504488,0.3173368,0.4314738,0.3209399,0,0,0.1771435,0.0582828,0.2888947,-0.0795886,-0.0600438,0.0920598,-0.0696108,0.0308807,-0.0954051,-0.2763408,-0.1623944,0,-0.1430514,0.0940543,0.1116486,-0.0024798,-1.341059],
    m_cvd:  [0.4519873,-0.101624,0.0700456,-0.0968005,-0.1923527,0.2827043,0.3417152,0.2105272,0,0,0.1113291,0.0640135,0.2334248,-0.0299421,-0.0393204,0.1228854,-0.0463737,0.0184599,-0.1085744,-0.2208049,-0.1577978,0,-0.1179375,0.0768169,0.0777295,0.0092204,-1.180767],
    f_ascvd:[0.4555574,-0.0903501,0.1148321,-0.1458754,0.0089323,0.3139029,0.386281,0.2714309,0,0,0.0930987,0.0532216,0.1862181,0.0106964,-0.0329713,0.0583609,-0.0463273,0.0324717,-0.1004777,-0.2266944,-0.1541859,0,-0.1286005,0.0875827,0.1126417,0.0124356,-2.011533],
    m_ascvd:[0.3883267,-0.0958114,0.1613374,-0.1144418,-0.0474338,0.2691281,0.2859773,0.1759553,0,0,-0.0242898,0.0644523,0.142874,0.0115062,-0.02333,0.0899664,-0.0275478,0.022573,-0.090802,-0.1771894,-0.1548847,0,-0.0732754,0.0591089,0.0821158,0.0179755,-1.777708]
  }
};
function ckPrevent(I){
  if(I.cvd) return {na:'已有心血管疾病，屬次級預防，不適用風險預測'};
  const miss = [!I.sexOk && '性別', I.age == null && '年齡', I.tc == null && '總膽固醇', I.hdl == null && 'HDL', I.sbp == null && '收縮壓', I.egfr == null && 'eGFR', !I.smokeSet && '吸菸狀態'].filter(Boolean);
  if(miss.length) return {miss};
  const out = [[I.age, 30, 79, '年齡'], [I.sbp, 90, 180, '收縮壓'], [I.tc, 130, 320, '總膽固醇'], [I.hdl, 20, 100, 'HDL'], [I.egfr, 15, 140, 'eGFR']]
    .filter(([v, lo, hi])=> v < lo || v > hi).map(([v, lo, hi, n])=> `${n} ${Math.round(v * 10) / 10}（適用 ${lo} 至 ${hi}）`);
  if(out.length) return {range: out};
  const useA1c = I.a1c != null && I.a1c >= 4.5 && I.a1c <= 15;
  const bmi = I.bmi || 25;     // BMI 只影響心衰竭模型，總心血管與 ASCVD 的係數都是 0
  const a = (I.age - 55) / 10, nh = (I.tc - I.hdl) * 0.02586 - 3.5, hd = (I.hdl * 0.02586 - 1.3) / 0.3;
  const sl = (Math.min(I.sbp, 110) - 110) / 20, sg = (Math.max(I.sbp, 110) - 130) / 20;
  const bl = (Math.min(bmi, 30) - 25) / 5, bg = (Math.max(bmi, 30) - 30) / 5;
  const el = (Math.min(I.egfr, 60) - 60) / -15, eg = (Math.max(I.egfr, 60) - 90) / -15;
  const dm = I.dm ? 1 : 0, sm = I.smoke ? 1 : 0, bp = I.bptx ? 1 : 0, st = I.statin ? 1 : 0;
  const run = (yr, ev)=>{
    const a1 = useA1c && ev !== 'hf';
    const x = [a, nh, hd, sl, sg, dm, sm, bl, bg, el, eg, bp, st, bp * sg, st * nh, a * nh, a * hd, a * sg, a * dm, a * sm, a * bg, a * el];
    if(yr === 30) x.splice(1, 0, a * a);
    if(a1) x.push(dm ? 0 : I.a1c - 5.3, dm ? I.a1c - 5.3 : 0, 0);
    x.push(1);
    const c = CK_PREVENT[(a1 ? 'a' : 'b') + yr][(I.male ? 'm_' : 'f_') + ev];
    const s = x.reduce((t, v, i)=> t + v * c[i], 0);
    return Math.exp(s) / (1 + Math.exp(s));
  };
  const r = {model: useA1c ? 'HbA1c' : '基本', cvd10: run(10, 'cvd'), ascvd10: run(10, 'ascvd')};
  if(I.age <= 59){ r.cvd30 = run(30, 'cvd'); r.ascvd30 = run(30, 'ascvd'); }
  // 心衰竭：沒有身高體重或 BMI 超出 18.5 至 39.9 就不算，總心血管與 ASCVD 照常
  if(I.bmi == null) r.hfNa = '缺少身高體重';
  else if(I.bmi < 18.5 || I.bmi > 39.9) r.hfNa = `BMI ${Math.round(I.bmi * 10) / 10} 超出模型適用範圍（18.5 至 39.9）`;
  else { r.hf10 = run(10, 'hf'); if(I.age <= 59) r.hf30 = run(30, 'hf'); }
  return r;
}
/* TwCCCC：2023 台灣心臟學會慢性冠心症指引 Table 7（源自竹山社區世代，Chien KL 等，Int J Cardiol 2012;157:263-8），預測 10 年冠心病風險。
   原表收縮壓欄另有一列「< 110 → 5 分」與第一列矛盾，本工具採 0 至 4 分，待對照原始論文確認。 */
const CK_TW_RISK = [0, .001, .001, .001, .001, .002, .003, .003, .005, .006, .008, .011, .014, .019, .025, .033, .044, .058, .076, .099, .129, .168, .216, .276, .349];
function ckTwcccc(I){
  if(I.cvd) return {na:'已有心血管疾病，屬次級預防，不適用風險預測'};
  if(I.age != null && I.age < 35) return {na:'TwCCCC 適用 35 歲以上'};
  const miss = [!I.sexOk && '性別', I.age == null && '年齡', I.bmi == null && '身高體重', I.sbp == null && '收縮壓', I.ldl == null && 'LDL', I.hdl == null && 'HDL', !I.smokeSet && '吸菸狀態'].filter(Boolean);
  if(miss.length) return {miss};
  const p = {
    age: Math.min(8, Math.max(0, Math.floor((I.age - 35) / 5))),
    sex: I.male ? 3 : 0,
    bmi: I.bmi < 22 ? 0 : I.bmi < 26 ? 1 : 2,
    sbp: I.sbp < 110 ? 0 : I.sbp < 130 ? 1 : I.sbp < 150 ? 2 : I.sbp < 160 ? 3 : 4,
    ldl: I.ldl < 90 ? 0 : I.ldl < 150 ? 1 : 2,
    hdl: I.hdl < 30 ? 5 : I.hdl < 40 ? 4 : I.hdl < 60 ? 3 : I.hdl < 70 ? 2 : I.hdl < 80 ? 1 : 0,
    smoke: I.smoke ? 2 : 0
  };
  const pts = Object.values(p).reduce((a, b)=> a + b, 0);
  return {pts, parts: p, risk: CK_TW_RISK[Math.min(24, pts)]};
}

