// ============================================================
// 減重評估報告（2026-10 改版）
// 架構參考國內外高階健檢報告：封面 → 目錄與閱讀方式 → 評估總結（醫師評語、優先處理事項、
// 各系統燈號）→ 分章結果（數值、參考值、位置條、判讀）→ 治療與生活處方 → 追蹤計畫 → 附錄。
//
// 換頁不交給瀏覽器：在列印視窗裡把內容一段一段放進固定高度的 A4 頁面，實際量高度判斷放不放得下。
// 放不下就整段移到下一頁；只有比半頁還高的段落，才會在表格列與列、段落與段落之間拆開並標「（續）」。
// 文字不會從一行中間切斷，版型也不會因為內容溢出而跑掉。
// 數值的取用順序：上傳或實測的數值優先，沒有時才用公式估算，並在報告上標示來源。
// ============================================================


// ---------- 取值與判讀 ----------
function rS(id){ const e = WD.getElementById(id); return e ? String(e.value == null ? '' : e.value).trim() : ''; }
function rN(id){ const v = parseFloat(rS(id)); return isNaN(v) ? null : v; }
function rMale(){ return rS('p-gender') === 'M'; }
function rUp(id){ return (typeof FIELD_SRC !== 'undefined' && FIELD_SRC[id] === 'upload') ? '上傳' : ''; }

// ---------- 判讀標準 ----------
// 判讀標準在 forms/forms.js（LAB_META），健康紀錄表也用同一份
function rLabMeta(){ return LAB_META(rMale()); }
// eGFR：檢驗單有數值就用檢驗值，沒有才依肌酸酐估算
function rLabValue(k){
  const v = rN('lab-' + k);
  if(v != null) return {v, src: rUp('lab-' + k)};
  if(k === 'egfr' && typeof egfrEstimate === 'function'){
    const e = egfrEstimate();
    if(e != null) return {v: Math.round(e), src:'估算'};
  }
  return {v:null, src:''};
}
function rBodyMeta(){ return BODY_META(rMale()); }
// 上一次的身體測量：先找已儲存的上一筆紀錄（同姓名、同生日、檢查日期較早，wPrevState），
// 沒有再用「歷次身體組成」追蹤表裡日期早於這次的最近一列
function rPrevBody(){
  const st = collectState(), num = v=> { v = parseFloat(v); return isNaN(v) ? null : v; };
  const ps = wPrevState(st);
  if(ps) return {date: ps['p-date'], w: num(ps['b-weight']), waist: num(ps['b-waist']), fat: num(ps['t-fat']), visceral: num(ps['t-visceral']), muscle: num(ps['t-muscle'])};
  const date = String(st['p-date'] || '');
  const r = (trackData.body || [])
    .filter(x=> x.date && num(x.weight) != null && (!date || String(x.date).trim() < date))
    .sort((a, b)=> String(b.date).localeCompare(String(a.date)))[0];
  return r ? {date: String(r.date).trim(), w: num(r.weight), waist: num(r.waist), fat: num(r.fat), visceral: num(r.visceral), muscle: num(r.muscle)} : null;
}

// ---------- 評估資料整理（報告各章共用） ----------
function rCollect(){
  const male = rMale();
  const h = rN('b-height'), w = rN('b-weight');
  const bmi = (h && w) ? w / Math.pow(h / 100, 2) : null;
  const d = {male, h, w, bmi, age: rN('p-age')};
  d.gBmi = kBmiGrade(bmi);
  d.bmiCat = bmi == null ? '' : bmiCategory(bmi).label;
  d.waist = rN('b-waist');
  d.waistCut = kWaistCut(male);
  d.gWaist = kWaistGrade(d.waist, male);
  d.sbp = rN('b-sbp'); d.dbp = rN('b-dbp');
  d.gBp = kBpGrade(d.sbp, d.dbp);
  d.lab = {};
  rLabMeta().forEach(x=>{
    if(!x.k) return;
    const lv = rLabValue(x.k);
    d.lab[x.k] = Object.assign({}, x, lv, {g: rGrade(lv.v, x.cuts)});
  });
  d.body = {};
  rBodyMeta().forEach(x=>{
    const v = rN(x.id);
    let g = rGrade(v, x.cuts);
    if(x.id === 't-bodyage' && v != null && d.age != null) g = v > d.age ? 1 : 0;
    d.body[x.id] = Object.assign({}, x, {v, g, src: rUp(x.id)});
  });
  const fatty = rS('us-fatty');
  d.fatty = fatty;
  d.gFatty = !fatty ? -1 : fatty === '無脂肪肝' ? 0 : fatty === '輕度脂肪肝' ? 1 : 2;
  const thy = rS('us-thyroid');
  d.thyUs = thy;
  d.gThyUs = !thy ? -1 : thy === '無異常' ? 0 : 1;
  const ms = ['ms-waist', 'ms-glucose', 'ms-bp', 'ms-tg', 'ms-hdl'];
  d.msCount = ms.filter(id=> chk(id)).length;
  const hb = rN('ms-hba1c');
  d.msHba1c = hb != null && hb >= 5.7 && hb <= 6.4;
  // 代謝症候群只看五項（符合 3 項以上）；HbA1c 5.7 至 6.4 屬糖尿病前期，另外列出，不算進代謝症候群
  d.msPositive = d.msCount >= 3;
  // 只有 BMI 達標、其他都沒測時不列判定表
  const msBmiOnly = d.msCount === 1 && chk('ms-waist') && d.bmi != null && d.bmi >= 27;
  d.msAny = (d.msCount > 0 && !msBmiOnly) || hb != null || ['b-waist', 'b-sbp', 'lab-ac', 'lab-tg', 'lab-hdl'].some(id=> rS(id));
  // 睡眠：問卷沒有勾任何一題、也沒手動輸入分數時，視為未評估（系統自動加的年齡、性別、BMI 分數不單獨成立）
  const sbAnswered = STOPBANG_ITEMS.some(it=> chk(it.id)) || chk('sb-neck') || rS('stopbang-manual') !== '';
  d.sb = sbAnswered ? calcStopBang() : null;
  d.sbItems = STOPBANG_ITEMS.filter(it=> chk(it.id)).map(it=> it.label).concat(chk('sb-neck') ? ['頸圍超過 40 公分'] : []);
  d.gSb = d.sb == null ? -1 : d.sb >= 5 ? 2 : d.sb >= 3 ? 1 : 0;
  const phq = calcPhq9();
  d.phq = phq;
  d.gPhq = !phq ? -1 : (phq.item9 >= 1 || phq.total >= 10) ? 2 : phq.total >= 5 ? 1 : 0;
  // 血液常規、尿液、BUN、free T4（app.js 的 wLabRows，判讀規則在 lab/lab.js）與 FIB-4
  d.extra = typeof wLabRows === 'function' ? wLabRows() : [];
  d.fib4 = typeof wFib4 === 'function' ? wFib4() : null;
  d.cv = typeof wCv === 'function' ? wCv() : null;
  return d;
}

function rScreeningLists(){
  const sc = [];
  // PCOS、荷爾蒙避孕藥只和女性有關，男性就算之前勾過也不列
  const fOnly = id=> rMale() && (id === 'sc-pcos' || id === 'med-hormone');
  [['sc-thyroid','甲狀腺功能低下'],['sc-cushing','庫欣氏症候群'],['sc-pcos','多囊性卵巢症候群'],['sc-hypothal','下視丘病灶'],
   ['sc-gh','生長激素缺乏症'],['sc-hypogonad','性腺功能低下症'],['sc-genetic','遺傳性肥胖症候群']].forEach(([id, t])=>{ if(chk(id) && !fOnly(id)) sc.push(t); });
  if(chk('sc-other')) sc.push(otherLabel('sc-other-text'));
  const meds = [];
  [['med-steroid','類固醇'],['med-psych','抗精神病藥／抗憂鬱藥'],['med-insulin','胰島素'],['med-bb','乙型阻斷劑'],
   ['med-antiepileptic','抗癲癇藥物'],['med-hormone','荷爾蒙避孕藥'],['med-antihistamine','抗組織胺藥物'],['med-chemo','化療藥物']].forEach(([id, t])=>{ if(chk(id) && !fOnly(id)) meds.push(t); });
  if(chk('med-other')) meds.push(otherLabel('med-other-text'));
  return {sc, meds};
}

/* 飲食與活動習慣：選項帶入的一行是「一、運動習慣（肌肉與心肺刺激…）：有氧與重訓兼顧：每週 2 至 3 次…」，
   報告拆成「運動習慣｜有氧與重訓兼顧，換行接說明」，括號裡的術語不印；醫師自己寫的行照原文 */
function rHabitRows(text){
  return String(text || '').split('\n').map(l=> l.trim()).filter(Boolean).map(l=>{
    const m = /^[一二三四五六七八九十]、([^（：]+)(?:（[^）]*）)?：(.+)$/.exec(l);
    if(!m) return `<tr class="ru"><td colspan="2">${rBr(l.replace(/^[•・]\s*/, ''), 36)}</td></tr>`;
    const k = m[2].indexOf('：');
    return `<tr class="ru"><th>${wEsc(m[1])}</th><td>` + (k > 0 ? `<b>${wEsc(m[2].slice(0, k))}</b><br>${rBr(m[2].slice(k + 1), 27)}` : rBr(m[2], 27)) + `</td></tr>`;
  }).join('');
}

// 優先處理事項：所有判讀為「注意」「異常」的項目，異常在前
function rFindings(d){
  const f = [];
  const add = (g, html)=>{ if(g >= 1) f.push({g, html}); };
  if(d.bmi != null) add(d.gBmi, `<b>BMI ${d.bmi.toFixed(1)}</b>，屬${d.bmiCat}`);
  if(d.waist != null) add(d.gWaist, `<b>腰圍 ${d.waist} 公分</b>，達${d.male ? '男' : '女'}性腹部肥胖標準 ${d.waistCut} 公分`);
  if(d.gBp >= 1) add(d.gBp, `<b>血壓 ${d.sbp}/${d.dbp} mmHg</b>，${kBpTxt(d.sbp, d.dbp)}`);
  if(d.msPositive) add(2, `<b>符合代謝症候群</b>（五項指標符合 ${d.msCount} 項）`);
  const L = d.lab;
  // HbA1c 只填在代謝症候群頁、檢驗頁沒有數值時，仍列出糖尿病前期
  if(L.hba1c.v == null && d.msHba1c) add(1, `<b>HbA1c ${rN('ms-hba1c')}%</b>，屬糖尿病前期範圍`);
  if(L.hba1c.v != null) add(L.hba1c.g, `<b>HbA1c ${L.hba1c.v}%</b>，${L.hba1c.v >= 6.5 ? '達糖尿病診斷值' : '屬糖尿病前期範圍'}`);
  if(L.ac.v != null) add(L.ac.g, `<b>空腹血糖 ${L.ac.v} mg/dL</b>，${L.ac.v >= 126 ? '達糖尿病診斷值' : '高於正常值'}`);
  ['ldl', 'tg', 'tcho'].forEach(k=>{ if(L[k].v != null) add(L[k].g, `<b>${L[k].zh} ${L[k].v} mg/dL</b>，偏高`); });
  if(L.hdl.v != null) add(L.hdl.g, `<b>HDL-C ${L.hdl.v} mg/dL</b>，低於${d.male ? '男' : '女'}性建議值 ${d.male ? 40 : 50}`);
  ['alt', 'ast'].forEach(k=>{ if(L[k].v != null) add(L[k].g, `<b>${k.toUpperCase()} ${L[k].v} U/L</b>，${L[k].g === 2 ? '超過正常上限 3 倍' : '高於正常上限'}`); });
  if(d.gFatty >= 1) add(d.gFatty, `<b>腹部超音波：${wEsc(d.fatty)}</b>`);
  if(L.egfr.v != null) add(L.egfr.g, `<b>eGFR ${L.egfr.v}</b>${L.egfr.src === '估算' ? '（估算）' : ''}，${L.egfr.g === 2 ? '腎功能下降，用藥與飲食需調整' : '低於 90，腎功能輕度偏低，建議每年追蹤'}`);
  if(L.cr.v != null && L.egfr.g < 2) add(L.cr.g, `<b>肌酸酐 ${L.cr.v} mg/dL</b>，偏高`);
  if(L.ua.v != null) add(L.ua.g, `<b>尿酸 ${L.ua.v} mg/dL</b>，偏高`);
  if(L.tsh.v != null) add(L.tsh.g, `<b>TSH ${L.tsh.v} μIU/mL</b>，偏${L.tsh.v > 4 ? '高' : '低'}，需評估甲狀腺功能`);
  // 血液常規、尿液、BUN、free T4 與 FIB-4（判讀與健檢報告相同）
  d.extra.forEach(r=>{ if(r.j.g >= 1) add(r.j.g, `<b>${wEsc(r.zh || r.code)} ${wEsc(r.raw)}${r.unit ? ' ' + wEsc(kUnit(r.unit)) : ''}</b>，${wEsc(r.j.d || '與參考值不同')}`); });
  if(d.fib4 && d.fib4.v != null) add(d.fib4.g, `<b>FIB-4 ${d.fib4.v.toFixed(2)}</b>，${d.fib4.d}`);
  if(d.gThyUs >= 1) add(1, `<b>甲狀腺超音波：${wEsc(d.thyUs)}</b>，使用腸泌素類藥物前需確認性質`);
  const B = d.body;
  if(B['t-fat'].v != null) add(B['t-fat'].g, `<b>體脂肪率 ${B['t-fat'].v}%</b>，達${d.male ? '男' : '女'}性偏高標準 ${d.male ? 25 : 30}%`);
  if(B['t-visceral'].v != null) add(B['t-visceral'].g, `<b>內臟脂肪等級 ${B['t-visceral'].v}</b>，${B['t-visceral'].g === 2 ? '過高' : '偏高'}`);
  if(B['t-smi'].v != null) add(B['t-smi'].g, `<b>SMI ${B['t-smi'].v} kg/m²</b>，低於肌少症切點，減重時需保留肌肉`);
  if(B['t-phaseangle'].v != null) add(B['t-phaseangle'].g, `<b>相位角 ${B['t-phaseangle'].v}°</b>，偏低`);
  if(d.sb != null) add(d.gSb, `<b>STOP-BANG ${d.sb} 分</b>，睡眠呼吸中止症${d.gSb === 2 ? '高' : '中'}風險，建議安排睡眠檢查`);
  if(d.phq){
    if(d.phq.item9 >= 1) add(2, `<b>PHQ-9 第 9 題有作答</b>，需進一步評估自殺風險並轉介身心科`);
    else add(d.gPhq, `<b>PHQ-9 ${d.phq.total} 分</b>，${d.phq.severity}憂鬱症狀`);
  }
  const {sc, meds} = rScreeningLists();
  const listLine = (head, list)=> `<b>${wEsc(head)}</b>：${rBr(list.join('、'), 32)}`;
  if(sc.length) add(1, listLine('次發性肥胖待排除', sc));
  if(meds.length) add(1, listLine('可能影響體重的藥物', meds));
  return f.map((x, i)=> Object.assign(x, {i})).sort((a, b)=> b.g - a.g || a.i - b.i);
}

// ---------- 各章內容 ----------
function rChSummary(d){
  const blocks = [];
  const comment = rS('doc-comment');
  if(comment) blocks.push(rBlock('醫師綜合評語', 'PHYSICIAN SUMMARY', `<div class="memo"><div class="rich ru-host">${rRich(comment, 36)}</div></div>`, {split:true}));
  const nv = rNextVisit(rFuRows(), 'NEXT VISIT');
  if(nv) blocks.push(nv);

  const f = rFindings(d);

  const L = d.lab, B = d.body;
  const val = (v, unit, pre)=> v == null ? '<span class="na">未測</span>' : `${pre ? pre + ' ' : ''}${v}${unit ? `<small> ${unit}</small>` : ''}`;
  // 一格有多個指標時，顯示判讀最差的那一項（同等級取排在前面的），數值才會和燈號對得上
  const worst = list=>{
    const have = list.filter(x=> x.has);
    if(!have.length) return {v: val(null), g: -1};
    const top = have.reduce((a, b)=> b.g > a.g ? b : a);
    return {v: top.html, g: top.g};
  };
  const labItem = (k, pre, unit)=> ({has: L[k].v != null, g: L[k].g, html: val(L[k].v, unit, pre)});
  const tiles = [
    {k:'體位',     v: d.bmi == null ? val(null) : `BMI ${d.bmi.toFixed(1)}`, g: d.gBmi, s: d.bmiCat},
    Object.assign({k:'腹部脂肪'}, worst([{has: d.waist != null, g: d.gWaist, html: val(d.waist, 'cm', '腰圍')}, {has: B['t-visceral'].v != null, g: B['t-visceral'].g, html: val(B['t-visceral'].v, '', '內臟脂肪')}])),
    {k:'血壓',     v: (d.sbp != null && d.dbp != null) ? `${d.sbp}/${d.dbp}<small> mmHg</small>` : val(null), g: d.gBp},
    Object.assign({k:'血糖'}, worst([labItem('hba1c', 'HbA1c', '%'), labItem('ac', 'AC', 'mg/dL')])),
    Object.assign({k:'血脂'}, worst([labItem('ldl', 'LDL'), labItem('tg', 'TG'), labItem('hdl', 'HDL'), labItem('tcho', 'TC')])),
    Object.assign({k:'肝臟'}, worst([labItem('alt', 'ALT', 'U/L'), labItem('ast', 'AST', 'U/L'), {has: !!d.fatty, g: d.gFatty, html: wEsc(d.fatty)}])),
    Object.assign({k:'腎臟'}, worst([labItem('egfr', 'eGFR'), labItem('cr', 'Cr', 'mg/dL')])),
    Object.assign({k:'甲狀腺'}, worst([labItem('tsh', 'TSH'), {has: !!d.thyUs, g: d.gThyUs, html: wEsc(d.thyUs)}])),
    {k:'睡眠',     v: d.sb != null ? `${d.sb}<small> / 8 分</small>` : '<span class="na">未評估</span>', g: d.gSb},
    {k:'情緒',     v: d.phq ? `${d.phq.total}<small> / 27 分</small>` : '<span class="na">未評估</span>', g: d.gPhq},
  ];
  blocks.push(rBlock('健康指標總覽', 'AT A GLANCE',
    `<div class="tiles">${tiles.map(t=> `<div class="tile"><div class="k">${t.k}</div><div class="v">${t.v}</div><div>${rPill(t.g)}</div></div>`).join('')}</div>` +
    `<p class="note-line">睡眠為 STOP-BANG 分數，情緒為 PHQ-9 分數。</p>`));

  // 這次比上次：回診的病人第一頁就看得到變化
  const prev = rPrevBody();
  if(prev){
    const now = {w: d.w, waist: d.waist, fat: B['t-fat'].v, visceral: B['t-visceral'].v, muscle: B['t-muscle'].v};
    // up：數值變大是好事（肌肉量），其餘變小是好事
    const items = [['w', '體重', 'kg'], ['waist', '腰圍', 'cm'], ['fat', '體脂肪率', '%'], ['visceral', '內臟脂肪', ''], ['muscle', '肌肉量', 'kg', true]]
      .filter(([k])=> now[k] != null && prev[k] != null);
    if(items.length){
      const fx = v=> (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');
      const cmp = `<div class="tiles cmp">${items.map(([k, label, u, up])=>{
        const diff = now[k] - prev[k], same = Math.abs(diff) < .05;
        const good = !same && (up ? diff > 0 : diff < 0), bad = !same && !good;
        const txt = same ? '持平' : `${diff < 0 ? '減' : '增'} ${fx(Math.abs(diff))}${u ? ' ' + u : ''}`;
        return `<div class="tile"><div class="k">${label}</div><div class="v">${fx(now[k])}${u ? `<small> ${u}</small>` : ''}</div>` +
          `<div class="dl${good ? ' good' : bad ? ' bad' : ''}">${txt}</div></div>`;
      }).join('')}</div>`;
      const pct = d.w != null && prev.w ? (d.w - prev.w) / prev.w * 100 : null;
      blocks.push(rBlock('這次比上次', '', cmp +
        `<p class="note-line">上次檢查：${rDateZh(prev.date)}${pct != null && Math.abs(pct) >= .05 ? `。體重${pct < 0 ? '減少' : '增加'} ${Math.abs(pct).toFixed(1)}%` : ''}。</p>`));
    }
  }

  if(d.w != null && d.h){
    const hM = d.h / 100;
    const tgt = rN('b-target-weight');
    const bmiOf = w=> (w / (hM * hM)).toFixed(1);
    let goal;
    if(d.bmi >= 24){
      const endW = tgt != null ? tgt : 24 * hM * hM;
      const pct = (d.w - endW) / d.w * 100;
      // 目標體重比減 5% 或減 10% 還重時，那一階段不列，時間軸才不會倒退
      const st = [['目前', d.w, '']];
      if(d.w * .95 > endW) st.push(['第一階段　減 5%', d.w * .95, '']);
      if(d.w * .90 > endW) st.push(['第二階段　減 10%', d.w * .90, '']);
      st.push([tgt != null ? '目標體重' : '長期參考　BMI 24', endW, 'end']);
      if(endW >= d.w) goal = `<p>目標體重 ${endW.toFixed(1)} kg 不低於目前體重 ${d.w.toFixed(1)} kg，請確認「目標體重」欄位。</p>`;
      else goal = `<div class="goal n${st.length}">${st.map(([l, w, c])=> `<div class="st ${c}"><div class="pt"></div><div class="lbl">${l}</div>` +
        `<div class="w">${w.toFixed(1)}<small>kg</small></div><div class="b">BMI ${bmiOf(w)}</div></div>`).join('')}</div>` +
        `<p class="note-line">${tgt != null ? `目標體重需減少約 ${pct.toFixed(1)}%。<br>` : ''}<span class="mark">3 至 6 個月先減 5%，再往 10% 前進</span>；<br>減重 5% 以上，血糖、血壓、血脂與脂肪肝就會開始改善。</p>`;
    } else if(d.bmi < 18.5){
      goal = `<p>目前 BMI ${d.bmi.toFixed(1)}，屬體重過輕（低於 18.5）。<br>不建議減重，應增加熱量與蛋白質攝取，配合肌力訓練。</p>`;
    } else {
      goal = `<p>目前 BMI ${d.bmi.toFixed(1)}，已在正常範圍（18.5 至 24）。<br>建議以維持體重、增加肌肉量為主。</p>`;
    }
    blocks.push(rBlock('減重目標', 'WEIGHT GOAL', goal));
  }
  blocks.push(f.length ? rFindBlock(f) : rBlock('優先處理事項', '', '<div class="empty">本次評估沒有判讀為「注意」或「異常」的項目。</div>'));
  return blocks;
}

function rChBody(d){
  const blocks = [];
  if(d.bmi != null){
    const gauge = rBmiGauge(d.bmi);
    const hM = d.h / 100;
    blocks.push(rBlock('身體質量指數', 'BODY MASS INDEX',
      `<div class="bmi-top"><div class="big">${d.bmi.toFixed(1)}<small>kg/m²</small></div><div style="padding-bottom:6px">${rPill(d.gBmi, d.bmiCat)}</div>` +
      `<div class="facts"><span>身高</span><b>${d.h} cm</b><span>體重</span><b>${d.w} kg${rSrc(rUp('b-weight'))}</b>` +
      `<span>標準體重</span><b>${(18.5 * hM * hM).toFixed(1)} 至 ${(24 * hM * hM).toFixed(1)} kg</b><span>理想體重（BMI 22）</span><b>${(22 * hM * hM).toFixed(1)} kg</b></div></div>` +
      gauge));
  }
  const rows = [];
  rows.push(['腰圍', 'Waist', d.waist == null ? null : d.waist, 'cm', (d.male ? '< 90' : '< 80'), d.gWaist, d.waist == null ? '' : rBar(d.waist, [60, 130], [[d.waistCut, 0], [Infinity, 2]])]);
  rows.push(['血壓', 'Blood Pressure', (d.sbp != null && d.dbp != null) ? `${d.sbp}/${d.dbp}` : null, 'mmHg', '< 130/80', d.gBp, '']);
  const hr = rN('b-hr');
  if(hr != null) rows.push(['心跳', 'Heart Rate', hr, '次/分', '60 至 100', hr < 50 || hr > 110 ? 2 : (hr < 60 || hr > 100 ? 1 : 0), '']);
  const tgt = rN('b-target-weight');
  rows.push(['目標體重', 'Target Weight', tgt, 'kg', '', -2, tgt != null && d.w ? `<span class="small muted">需減少 ${((d.w - tgt) / d.w * 100).toFixed(1)}%</span>` : '']);
  blocks.push(rBlock('體位與血壓', 'ANTHROPOMETRICS',
    `<table class="rt"><colgroup><col style="width:28%"><col style="width:19%"><col style="width:15%"><col style="width:25%"><col style="width:13%"></colgroup>` +
    `<thead><tr><th>項目</th><th>結果</th><th>參考值</th><th>位置</th><th class="c">判讀</th></tr></thead><tbody>` +
    rows.map(([zh, en, v, u, ref, g, bar])=> `<tr><td>${zh}<span class="en">${en}</span></td>` +
      `<td class="n">${v == null ? '<span class="na">未測</span>' : `${v}<span class="u">${u}</span>`}</td><td class="ref">${kRange(ref)}</td><td>${bar}</td>` +
      `<td class="c">${g === -2 ? '' : rPill(v == null ? -1 : g)}</td></tr>`).join('') + `</tbody></table>`));

  const B = d.body;
  const any = Object.values(B).some(x=> x.v != null) || rN('t-bmr') != null;
  if(any){
    const list = rBodyMeta();
    const trs = list.map(x=>{
      const r = B[x.id];
      const v = r.v == null ? '<span class="na">未測</span>' : `${r.v}<span class="u">${x.u}</span>${rSrc(r.src)}`;
      const ref = x.id === 't-bodyage' && d.age != null ? `實際 ${d.age} 歲` : x.ref;
      return `<tr class="ru"><td>${x.zh}<span class="en">${x.en}</span></td><td class="n">${v}</td><td class="ref">${kRange(ref)}</td>` +
        `<td>${r.v == null ? '' : rBar(r.v, x.scale, x.cuts)}</td><td class="c">${(x.cuts || x.id === 't-bodyage') ? rPill(r.v == null ? -1 : r.g) : ''}</td></tr>`;
    });
    const bmr = rN('t-bmr');
    trs.push(`<tr class="ru"><td>基礎代謝量<span class="en">BMR</span></td><td class="n">${bmr == null ? '<span class="na">未測</span>' : `${bmr}<span class="u">kcal</span>${rSrc(rUp('t-bmr') || '實測')}`}</td><td class="ref"></td><td></td><td></td></tr>`);
    let pheno = '';
    try{
      if(d.bmi != null){
        const p = classifyExercisePhenotype(d.male ? 'M' : 'F', d.bmi, B['t-fat'].v == null ? NaN : B['t-fat'].v, B['t-smi'].v == null ? NaN : B['t-smi'].v, B['t-phaseangle'].v == null ? NaN : B['t-phaseangle'].v);
        const rx = EXERCISE_PRESCRIPTIONS[p];
        pheno = `<div class="pheno tail"><span class="muted">身體組成分型</span><b>${wEsc(p)}</b></div>` + (rx ? `<p class="note-line tail" style="margin-top:2px">${rBr('訓練主軸：' + rx.focus, 42)}</p>` : '');
      }
    }catch(e){}
    blocks.push(rBlock('身體組成分析', 'BODY COMPOSITION',
      `<table class="rt"><colgroup><col style="width:28%"><col style="width:19%"><col style="width:15%"><col style="width:25%"><col style="width:13%"></colgroup>` +
      `<thead><tr><th>項目</th><th>結果</th><th>參考值</th><th>位置</th><th class="c">判讀</th></tr></thead><tbody class="ru-host">${trs.join('')}</tbody></table>` +
      pheno + (rS('body-note') ? `<p class="note-line tail">${rLines('備註：' + rS('body-note'), 42)}</p>` : ''), {split:true}));
  }

  const rowsB = (trackData.body || []).filter(r=> TRACK_COLS.body.some(([k])=> k !== 'date' && String(r[k] || '').trim()));
  if(rowsB.length){
    // 本次數值還沒加進歷次紀錄時，報告自己補上這一列（不寫回紀錄），表格與折線圖才會走到這一次
    const today = rS('p-date');
    if(today && d.w != null && !rowsB.some(r=> String(r.date || '').trim() === today)) rowsB.push({
      date: today, weight: d.w, bmi: d.bmi == null ? '' : d.bmi.toFixed(1), waist: rS('b-waist'), muscle: rS('t-muscle'), fat: rS('t-fat'), visceral: rS('t-visceral'),
      bp: d.sbp != null && d.dbp != null ? d.sbp + '/' + d.dbp : ''});
    const recent = rowsB.slice().sort((a, b)=> String(a.date || '').localeCompare(String(b.date || ''))).slice(-8);
    const cols = TRACK_COLS.body.filter(([k])=> k === 'date' || recent.some(r=> String(r[k] || '').trim()));
    const chart = trackChartSvg('body', 'weight', '體重變化（kg）', 516, 206, rowsB);
    blocks.push(rBlock('歷次身體組成', 'TRENDS',
      `<table class="rt track"><thead><tr>${cols.map(([, l])=> `<th>${wEsc(l)}</th>`).join('')}</tr></thead><tbody class="ru-host">` +
      recent.map(r=> `<tr class="ru">${cols.map(([k])=> `<td>${String(r[k] || '').trim() ? wEsc(k === 'date' ? String(r[k]).trim().slice(2) : r[k]) : '<span class="na">—</span>'}</td>`).join('')}</tr>`).join('') +
      `</tbody></table>` + (rowsB.length > recent.length ? `<p class="note-line tail">共 ${rowsB.length} 筆紀錄，列出最近 ${recent.length} 筆。</p>` : '') +
      (chart ? `<div class="chart tail">${chart}</div>` : ''), {split:true}));
  }
  return blocks;
}

function rChLab(d){
  const blocks = [];
  const meta = rLabMeta();
  const anyLab = meta.some(x=> x.k && d.lab[x.k].v != null) || d.extra.some(e=> e.key === 'bun' || e.key === 'ft4');
  if(anyLab){
    let trs = '';
    meta.forEach(x=>{
      if(x.grp){ trs += `<tr class="grp ru keep"><td colspan="5">${x.grp}</td></tr>`; return; }
      const r = d.lab[x.k];
      const flag = r.v == null ? '' : (typeof labFlag === 'function' ? labFlag(x.k, r.v) : '');
      const v = r.v == null ? '<span class="na">未檢驗</span>' :
        `${r.v}${flag ? `<span class="arrow ${flag}">${flag === 'hi' ? '↑' : '↓'}</span>` : ''}<span class="u">${x.u}</span>${rSrc(r.src)}`;
      trs += `<tr class="ru"><td>${x.zh}<span class="en">${x.en}</span></td><td class="n">${v}</td><td class="ref">${kRange(x.ref)}</td>` +
        `<td>${rBar(r.v, x.scale, x.cuts)}</td><td class="c">${x.cuts ? rPill(r.v == null ? -1 : r.g) : ''}</td></tr>`;
      // BUN、free T4 不在共用的 LAB_META（健康紀錄表也用那份），接在同組最後；判讀用 lab/lab.js
      const ex = x.k === 'ua' ? 'bun' : x.k === 'tsh' ? 'ft4' : '';
      const er = ex && d.extra.find(e=> e.key === ex);
      if(er) trs += `<tr class="ru"><td>${wEsc(er.zh)}<span class="en">${ex === 'bun' ? 'BUN' : 'free T4'}</span></td>` +
        `<td class="n">${wEsc(er.raw)}${er.flag === 'H' ? '<span class="arrow hi">↑</span>' : er.flag === 'L' ? '<span class="arrow lo">↓</span>' : ''}<span class="u">${wEsc(kUnit(er.unit))}</span></td>` +
        `<td class="ref">${wEsc(kRange(er.ref))}</td><td></td><td class="c">${rPill(er.j.g, er.j.pill)}</td></tr>`;
    });
    blocks.push(rBlock('血液檢驗', 'LABORATORY',
      `<table class="rt"><colgroup><col style="width:28%"><col style="width:19%"><col style="width:15%"><col style="width:25%"><col style="width:13%"></colgroup>` +
      `<thead><tr><th>項目</th><th>結果</th><th>參考值</th><th>位置</th><th class="c">判讀</th></tr></thead><tbody class="ru-host">${trs}</tbody></table>` +
      `<p class="note-line tail">參考值為一般成人標準，實際判讀以檢驗單位的參考範圍為準。${d.lab.egfr.src === '估算' ? '<br>eGFR 標示「估算」者，是依肌酸酐、年齡、性別以 CKD-EPI 2021 公式計算。' : ''}</p>` +
      (rS('lab-note') ? `<p class="note-line tail">${rLines('備註：' + rS('lab-note'), 42)}</p>` : ''), {split:true}));
  }

  // 血液常規與尿液：逐列判讀與健檢報告相同（lab/lab.js 的 ckJudge）。
  // 尿液和健檢報告一樣只列有異常的項目與酸鹼度、比重，其餘合併成一行
  const cbcUa = d.extra.filter(r=> r.key !== 'bun' && r.key !== 'ft4');
  if(cbcUa.length){
    let trs = '';
    const tr = r=>{
      const ar = r.flag === 'H' ? '<span class="arrow hi">↑</span>' : r.flag === 'L' ? '<span class="arrow lo">↓</span>' : '';
      return `<tr class="ru"><td>${wEsc(r.zh || r.code)}${r.code ? `<span class="en">${wEsc(r.code)}</span>` : ''}</td>` +
        `<td class="n">${wEsc(r.raw)}${ar}${r.unit ? `<span class="u">${wEsc(kUnit(r.unit))}</span>` : ''}</td>` +
        `<td class="ref">${wEsc(kRange(String(r.ref || '').replace(/\s*[（(]見(報告)?說明[)）]/g, '')))}</td>` +
        `<td class="c">${rPill(r.j.g, r.j.pill)}</td></tr>`;
    };
    const groups = [];
    cbcUa.forEach(r=>{ let g = groups.find(x=> x.name === r.grp); if(!g){ g = {name: r.grp, rows: []}; groups.push(g); } g.rows.push(r); });
    groups.forEach(g=>{
      trs += `<tr class="grp ru keep"><td colspan="4">${wEsc(g.name === '尿液' ? '尿液檢查' : g.name)}</td></tr>`;
      const isUrine = g.name === '尿液';
      const show = isUrine ? g.rows.filter(r=> r.j.g >= 1 || /^(uph|usg)$/.test(r.key)) : g.rows;
      trs += show.map(tr).join('');
      const rest = isUrine ? g.rows.filter(r=> !show.includes(r)) : [];
      if(rest.length) trs += `<tr class="ru"><td colspan="4">${rBr(rest.map(r=> r.zh || r.code).join('、') + `，共 ${rest.length} 項皆正常。`, 32)}</td></tr>`;
    });
    blocks.push(rBlock('血液常規與尿液', 'CBC & URINALYSIS',
      `<table class="rt"><colgroup><col style="width:34%"><col style="width:24%"><col style="width:26%"><col style="width:16%"></colgroup>` +
      `<thead><tr><th>項目</th><th>結果</th><th>參考區間</th><th class="c">判讀</th></tr></thead><tbody class="ru-host">${trs}</tbody></table>` +
      `<p class="note-line tail">${rBr('紅血球與血色素看有沒有貧血，白血球與發炎、感染有關，血小板和凝血功能有關。尿液的糖、蛋白、潛血有陽性反應時，建議在非生理期複驗一次。', 44)}</p>`, {split:true}));
  }
  // 算得出來才放：AST、ALT、血小板缺任何一項就不放
  if(d.fib4 && d.fib4.v != null){
    const F = d.fib4;
    const inner = `<div class="big-row"><div class="fib-v">${F.v.toFixed(2)}</div><div style="padding-bottom:3px">${rPill(F.g)}</div></div>` +
      rBar(F.v, [0, 4], [[F.low, 0], [2.67, 1], [Infinity, 2]], 516) +
      `<p class="note-line">${rBr(`這次數值${F.d}。`, 40)}<br>${rBr(rFib4Note(F), 40)}<br>` +
      `${rBr('脂肪肝會隨體重下降逐步改善，但每個人的變化幅度不同，追蹤抽血時我會再算一次。', 40)}</p>`;
    blocks.push(rBlock('肝纖維化指數<br>FIB-4', 'FIB-4 INDEX', inner));
  }

  if(d.msAny){
    const sug = (typeof msSuggestions === 'function') ? msSuggestions() : {};
    const items = [['ms-waist', '腰圍或 BMI 偏高', '腰圍男 ≥ 90／女 ≥ 80 cm，或 BMI ≥ 27'], ['ms-bp', '血壓偏高', '≥ 130/85 mmHg，或已服藥（國健署標準）'],
      ['ms-glucose', '空腹血糖偏高', '≥ 100 mg/dL，或已服藥'], ['ms-tg', '三酸甘油酯偏高', '≥ 150 mg/dL，或已服藥'], ['ms-hdl', 'HDL-C 偏低', '男 < 40／女 < 50 mg/dL，或已服藥']];
    // 本次數值：標準已寫在左欄，這裡只列數值
    const lab = k=> rN('lab-' + k);
    const vals = {
      'ms-waist': [d.waist != null ? `腰圍 ${d.waist} cm` : '', d.bmi != null ? `BMI ${d.bmi.toFixed(1)}` : ''].filter(Boolean).join('<br>'),
      'ms-bp': (d.sbp != null && d.dbp != null) ? `${d.sbp}/${d.dbp} mmHg` : '',
      'ms-glucose': lab('ac') != null ? `${lab('ac')} mg/dL` : '',
      'ms-tg': lab('tg') != null ? `${lab('tg')} mg/dL` : '',
      'ms-hdl': lab('hdl') != null ? `${lab('hdl')} mg/dL` : '',
    };
    const trs = items.map(([id, zh, crit])=>
      `<tr class="ru"><td>${zh}<span class="en">${rBr(crit, 16)}</span></td><td class="n" style="font-size:12.5px; font-weight:500">${vals[id] || '<span class="na">未測</span>'}</td><td class="c">${chk(id) ? rPill(2, '符合') : rPill(0, '未符合')}</td></tr>`
    ).join('');
    const hb = rN('ms-hba1c');
    blocks.push(rBlock('代謝症候群判定', 'METABOLIC SYNDROME',
      `<table class="rt"><colgroup><col style="width:46%"><col style="width:36%"><col style="width:18%"></colgroup>` +
      `<thead><tr><th>指標</th><th>本次數值</th><th class="c">判定</th></tr></thead><tbody class="ru-host">${trs}</tbody></table>` +
      `<p class="note-line tail">五項中符合三項以上即成立。<br>共符合 <b>${d.msCount}</b>／5 項${hb != null ? `；HbA1c ${hb}%${d.msHba1c ? '，屬糖尿病前期' : ''}` : ''}。　結果：${d.msPositive ? rPill(2, '符合代謝症候群') : rPill(0, '未達診斷標準')}</p>` +
      '', {split:true}));
  }

  const rowsL = (trackData.lab || []).filter(r=> TRACK_COLS.lab.some(([k])=> k !== 'date' && String(r[k] || '').trim()));
  if(rowsL.length){
    const recent = rowsL.slice().sort((a, b)=> String(a.date || '').localeCompare(String(b.date || ''))).slice(-8);
    const cols = TRACK_COLS.lab.filter(([k])=> k === 'date' || recent.some(r=> String(r[k] || '').trim()));
    const cell = (k, v)=>{
      v = String(v || '').trim();
      if(!v) return '<td><span class="na">—</span></td>';
      if(k === 'date') return `<td>${wEsc(v.slice(2))}</td>`;
      const f = labFlag(k, v);
      return `<td>${wEsc(v)}${f ? `<span class="arrow ${f}">${f === 'hi' ? '↑' : '↓'}</span>` : ''}</td>`;
    };
    blocks.push(rBlock('歷次檢驗', 'TRENDS',
      `<table class="rt track"><thead><tr>${cols.map(([, l])=> `<th>${wEsc(l)}</th>`).join('')}</tr></thead><tbody class="ru-host">` +
      recent.map(r=> `<tr class="ru">${cols.map(([k])=> cell(k, r[k])).join('')}</tr>`).join('') + `</tbody></table>` +
      (rowsL.length > recent.length ? `<p class="note-line tail">共 ${rowsL.length} 筆紀錄，列出最近 ${recent.length} 筆。</p>` : ''), {split:true}));
  }

  const us = [];
  us.push(['腹部超音波', 'Abdominal Sonography', rS('us-fatty'), rS('us-text'), d.gFatty]);
  us.push(['甲狀腺超音波', 'Thyroid Sonography', rS('us-thyroid'), rS('us-thyroid-text'), d.gThyUs]);
  const usDone = us.filter(x=> x[2]);
  if(usDone.length) blocks.push(rBlock('影像檢查', 'IMAGING',
    `<table class="rt"><colgroup><col style="width:26%"><col style="width:60%"><col style="width:14%"></colgroup>` +
    `<thead><tr><th>檢查</th><th>結果與所見</th><th class="c">判讀</th></tr></thead><tbody class="ru-host">` +
    usDone.map(([zh, en, v, t, g])=> `<tr class="ru"><td>${zh}<span class="en">${en}</span></td><td>${v ? `<b>${wEsc(v)}</b>` : '<span class="na">未檢查</span>'}${t ? `<div class="small muted">${rLines(t, 24)}</div>` : ''}</td><td class="c">${rPill(v ? g : -1, v ? null : '未檢查')}</td></tr>`).join('') +
    `</tbody></table>`, {split:true}));
  return blocks;
}

function rChHistory(d){
  const blocks = [];
  const {sc, meds} = rScreeningLists();
  const kv = (rows)=> `<table class="rt kv"><tbody class="ru-host">${rows.filter(Boolean).map(([k, v])=> `<tr class="ru"><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
  const withNote = (list, none)=> list.length ? rBr(list.join('、'), 27) : `<span class="muted">${none}</span>`;
  const secBlock = rBlock('次發性肥胖<br>與藥物因素', 'SECONDARY CAUSES', kv([
    ['次發性肥胖篩檢', withNote(sc, '未發現')],
    ['藥物性因素', withNote(meds, '無')],
  ]), {split:true});

  const diet = stripHeaderLine(rS('diet-habit-text'), CATEGORY_TEXT_HEADERS['diet-habit-text']);
  const act = stripHeaderLine(rS('activity-habit-text'), CATEGORY_TEXT_HEADERS['activity-habit-text']);
  const life = [['飲食習慣', diet], ['活動習慣', act]].filter(x=> x[1].trim())
    .map(([t, s])=> `<tr class="grp ru keep"><td colspan="2">${t}</td></tr>` + rHabitRows(s)).join('');
  if(life) blocks.push(rBlock('飲食與活動習慣', 'LIFESTYLE', `<table class="rt kv"><colgroup><col style="width:148px"><col></colgroup><tbody class="ru-host">${life}</tbody></table>`, {split:true}));

  const motiv = rS('motiv-score');
  // 男性不列生育計畫
  // 順序跟製作介面一致：睡眠、情緒評估之後才是家族史、生育計畫與動機
  const famAny = rS('fam-note') || (!d.male && rS('preg-plan')) || motiv || rS('motiv-support');
  const famBlock = famAny && (rBlock(d.male ? '家族史與動機' : '家族史、<br>生育計畫與動機', 'BACKGROUND', kv([
    ['家族史', rS('fam-note') ? rLines(rS('fam-note'), 27) : '<span class="muted">未記錄</span>'],
    !d.male && ['生育計畫', rS('preg-plan') ? rBr(wPregText(), 27) : '<span class="muted">未評估</span>'],
    ['減重意願與準備度', motiv ? `<b>${wEsc(motiv)}</b> / 10` : '<span class="muted">未評估</span>'],
    ['社會支持', rS('motiv-support') ? rBr(rS('motiv-support'), 27) : '<span class="muted">未記錄</span>'],
  ]), {split:true}));

  const sbHtml = d.sb == null
    ? '<div class="empty">未填寫 STOP-BANG 問卷。</div>'
    : `<div class="scale-row"><div class="score">STOP-BANG 分數<b>${d.sb}<small style="font-size:13px; color:#77716A"> / 8</small></b>${rPill(d.gSb, ['低風險', '中風險', '高風險'][d.gSb])}</div>` +
      rScale(d.sb, 9, [[3, 0, '0 至 2 低風險'], [5, 1, '3 至 4 中風險'], [9, 2, '5 至 8 高風險']], 340) + `</div>` +
      `<div class="items">${d.sbItems.length ? '問卷勾選：<br>' + d.sbItems.map(t=> '・' + wEsc(t)).join('<br>') : '問卷各題皆未勾選。'}<br>BMI、年齡與性別由本次資料自動計分。</div>`;
  if(d.sb != null) blocks.push(rBlock('睡眠評估', 'SLEEP APNEA SCREENING', sbHtml));

  const phqHtml = !d.phq
    ? '<div class="empty">未完成 PHQ-9 量表。</div>'
    : `<div class="scale-row"><div class="score">PHQ-9 總分<b>${d.phq.total}<small style="font-size:13px; color:#77716A"> / 27</small></b>${rPill(d.gPhq, d.phq.severity)}</div>` +
      rScale(d.phq.total, 28, [[5, 0, '0 至 4 無明顯'], [10, 1, '5 至 9 輕度'], [28, 2, '10 以上 中度至重度']], 340) + `</div>` +
      (d.phq.item9 >= 1 ? `<p class="warn">第 9 題（傷害自己的念頭）有作答，<br>建議立即評估自殺風險並轉介身心科。</p>` : '');
  if(d.phq) blocks.push(rBlock('情緒評估', 'MOOD SCREENING', phqHtml));
  if(famBlock) blocks.push(famBlock);

  const cm = rRichBlock('共病症', 'COMORBIDITIES', rS('cm-note'));
  if(cm) blocks.push(cm);
  // 次發性原因沒有勾任何一項、這一章其他項目也都沒填，代表還沒評估，不印「未發現」
  if(blocks.length || sc.length || meds.length) blocks.unshift(secBlock);
  return blocks;
}

function rChPlan(d){
  const blocks = [];
  const tx = getTxChoices();
  const onMed = tx.some(k=> k !== 'lifestyle');
  const tiers = [
    ['第一階', '生活型態介入', '飲食調整、運動、行為改變、睡眠管理。<br>所有人都需要，貫穿全程。', 'BMI ≥ 24，或腰圍超標'],
    ['第二階', '藥物治療', '以腸泌素類藥物為主，搭配生活型態調整。<br>BMI 24 至 27、腰圍超標且有共病者，<br>先調整生活 3 至 6 個月，未達標再評估。', 'BMI ≥ 30，<br>或 BMI ≥ 27 合併共病'],
    ['第三階', '內視鏡輔助減重', '胃內肉毒桿菌注射、胃內水球置放、內視鏡縮胃術。<br>自費項目，需完整說明效果、風險與費用。', '維持劑量約 3 個月，<br>減重未達 5%，或無法用藥'],
    ['第四階', '減重手術', '袖狀胃切除、胃繞道，轉介外科評估。', 'BMI ≥ 37.5，<br>或 BMI ≥ 32.5 合併嚴重共病'],
  ];
  // 本次在哪一階：醫師在「治療分層流程」點選的優先，沒點就用系統預設（app.js 的 wTier）
  const cur = (typeof wTier === 'function' ? wTier() : (onMed ? 2 : (tx.length ? 1 : 0))) - 1;
  blocks.push(rBlock('治療階梯', 'TREATMENT PATHWAY',
    `<div class="ladder">${tiers.map(([n, h, p, w], i)=> `<div class="tier${i === cur ? ' on' : ''}"><div><div class="n">${n}${i === cur ? '<span class="now">本次</span>' : ''}</div><h5>${h}</h5><div class="when">${w}</div></div><p>${p}</p></div>`).join('')}</div>` +
    `<p class="note-line">${rBr('肥胖治療採階梯式進行，每一階都建立在生活型態調整上；符合手術條件者可直接轉介評估。', 34)}</p>`));

  const eduText = rS('tx-edu');
  // 沒選治療、也沒有用藥說明時整段不印
  if(tx.length || eduText) blocks.push(rBlock('本次用藥建議', 'MEDICATION',
    (tx.length ? `<p style="margin-bottom:${eduText ? 12 : 0}px"><span class="pill g1" style="margin-right:12px">本次選擇</span><b style="color:#1F262A">${wEsc(txChoiceText())}</b></p>` : '') +
    (eduText ? `<div class="rich ru-host">${rRich(eduText, 39.5)}</div>` : ''), {split:true}));

  const c = typeof computeCalorie === 'function' ? computeCalorie() : null;
  if(c && !c.error){
    const pk = c.proteinG * 4, fk = c.fatG * 9, ck = Math.max(0, c.carbG * 4), tot = pk + fk + ck || 1;
    blocks.push(rBlock('熱量與營養素', 'ENERGY & MACRONUTRIENTS',
      `<div class="kcal"><div><div class="k">基礎代謝率 BMR</div><div class="v">${Math.round(c.bmr)}<small>kcal</small></div><div class="s">${c.bmrSrc === 'measured' ? 'TANITA 實測' + (rUp('t-bmr') ? '（上傳）' : '') : 'Mifflin-St Jeor 公式估算'}</div></div>` +
      `<div><div class="k">每日總消耗 TDEE</div><div class="v">${Math.round(c.tdee)}<small>kcal</small></div><div class="s">${rBr(c.palLabel || '', 14)}</div></div>` +
      `<div class="main"><div class="k">建議每日攝取</div><div class="v">${Math.round(c.target)}<small>kcal</small></div><div class="s">${rBr(c.goalLabel || '', 14)}</div></div></div>` +
      `<div class="macro"><i style="width:${(pk / tot * 100).toFixed(1)}%; background:#24292B"></i><i style="width:${(fk / tot * 100).toFixed(1)}%; background:#C9A15E"></i><i style="width:${(ck / tot * 100).toFixed(1)}%; background:#DDD6C9"></i></div>` +
      `<div class="macro-lg"><div><span class="sw" style="background:#24292B"></span>蛋白質<b>${Math.round(c.proteinG)} g</b><span class="small muted">${c.perKg} g/kg<br>${rBr(c.refLabel, 14)}</span></div>` +
      `<div><span class="sw" style="background:#C9A15E"></span>脂肪<b>${Math.round(c.fatG)} g</b><span class="small muted">總熱量 25%</span></div>` +
      `<div><span class="sw" style="background:#DDD6C9"></span>碳水化合物<b>${Math.round(c.carbG)} g</b><span class="small muted">其餘熱量</span></div></div>` +
      ((c.safetyNote || c.macroNote) ? `<p class="warn">${[c.safetyNote, c.macroNote].filter(Boolean).map(t=> rBr(t, 40)).join('<br>')}</p>` : '')));
  } else if(c && c.bmr){
    blocks.push(rBlock('熱量與營養素', 'ENERGY & MACRONUTRIENTS',
      `<div class="kcal"><div><div class="k">基礎代謝率 BMR</div><div class="v">${Math.round(c.bmr)}<small>kcal</small></div><div class="s">${c.bmrSrc === 'measured' ? 'TANITA 實測' : 'Mifflin-St Jeor 公式估算'}</div></div></div>` +
      `<p class="note-line">尚未設定活動量與減重速度，<br>未計算每日熱量建議。</p>`));
  }

  const ex = rRichBlock('運動處方', 'EXERCISE PRESCRIPTION', rS('ex-text'));
  if(ex) blocks.push(ex);
  const diet = rRichBlock('飲食建議', 'NUTRITION GUIDANCE', rS('edu-text').split(EDU_PROTEIN_OLD).join(eduProteinLine()));
  if(diet) blocks.push(diet);
  return blocks;
}

// 追蹤時程（畫面「回診與追蹤時程」勾選的項目）轉成 report-kit 的 rFuBlock 格式；評估總結的「下次回診」也用這一份
function rFuRows(base){
  base = base || rS('p-date') || todayLocal();
  const lines = (s, n)=> String(s || '').split('\n').map(t=> t.trim()).filter(Boolean).map(t=> rBr(t, n));
  return wFuItems().filter(x=> x.on && (String(x.w).trim() || String(x.h).trim() || String(x.t).trim())).map(x=>{
    const [w0, ...wSub] = String(x.w || '').split('\n').map(t=> t.trim()).filter(Boolean);
    const dt = wFuDate(x.d, base), isQ = x.d === 'q36';
    const t = lines(x.t, 21).join('<br>');
    return {when: w0 || '', subs: wSub.concat(dt && isQ && !wSub.includes(dt) ? [dt] : []), date: dt && !isQ && !wSub.includes(dt) ? dt : '',
      h: lines(x.h, 20).join('<br>'), what: t ? [t] : []};
  });
}

function rChFollow(d){
  const blocks = [];
  const base = rS('p-date') || todayLocal();
  // 項目來自畫面「回診與追蹤時程」：勾選的才印；時間第一行是大字，第二行起與推算日期印成小字
  const rows = rFuRows(base);
  const fu = rFuBlock(rows, 'FOLLOW-UP SCHEDULE', rows.some(r=> r.date) ? '日期由檢查日期推算，實際回診以預約為準。' : '');
  if(fu) blocks.push(fu);

  const psy = [];
  if(chk('psy-refer')) psy.push('建議轉介身心科或心理諮商');
  if(chk('psy-support')) psy.push('已建立支持系統（家人、朋友、定期回診）');
  if(psy.length){
    blocks.push(rBlock('心理支持<br>與復胖預防', 'SUPPORT',
      `<div class="rich ru-host">${psy.map(t=> `<div class="li ru">${rBr(t, 35)}</div>`).join('')}</div>`, {split:true}));
  }
  // 文字由 wWarnText() 提供：依用藥與性別產生。醫師另外寫的提醒在「追蹤備註與提早就醫提醒」，印在回診時程下方
  // 醫師在「追蹤備註與提早就醫提醒」寫的內容排在這一框的最前面，跟自動產生的提醒印在一起
  const warn = rS('track-note').split('\n').concat(wWarnText().split('\n')).map(t=> t.trim()).filter(Boolean);
  if(warn.length) blocks.push(rCallout('提早就醫', warn.map(t=> `<div class="li ru">${rBr(t, 34)}</div>`).join(''), true)
    .replace('class="rb callout', 'class="rb keep-prev callout'));   // 不讓這一框單獨落在下一頁
  return blocks;
}

function rChAppendix(){
  // 說明文字已依標點手動斷行（每行一個完整意思），不再交給 rBr 自動切
  const g = [
    ['BMI 身體質量指數', '體重（公斤）÷ 身高（公尺）²。<br>國民健康署成人標準：18.5 至 24 為正常，24 至 27 為過重，27 以上為肥胖。'],
    ['腰圍', '男性 90 公分、女性 80 公分以上為腹部肥胖，與內臟脂肪及代謝疾病風險相關。'],
    ['BMR 基礎代謝率', '維持生命所需的最低熱量。<br>有 TANITA 實測值時採用實測值，沒有時以 Mifflin-St Jeor 公式估算。'],
    ['TDEE 每日總消耗', '基礎代謝率乘上活動係數，代表一天實際消耗的熱量。'],
    ['HbA1c 糖化血色素', '反映近 2 至 3 個月的平均血糖。<br>5.7% 至 6.4% 為糖尿病前期，6.5% 以上達糖尿病診斷值。'],
    ['HOMA-IR', '由空腹血糖與胰島素計算的胰島素阻抗指數，數值越高代表阻抗越明顯。'],
    ['eGFR 腎絲球過濾率', '評估腎臟功能。<br>檢驗報告未提供時，依肌酸酐、年齡、性別以 CKD-EPI 2021 公式估算，<br>並標示「估算」。'],
    ['內臟脂肪等級', 'TANITA 指標。1 至 9 為標準，10 至 14 偏高，15 以上過高。'],
    ['SMI 四肢骨骼肌指數', '四肢骨骼肌量 ÷ 身高²。<br>依亞洲肌少症工作小組（AWGS 2019）生物電阻抗切點，<br>男性低於 7.0、女性低於 5.7 kg/m² 為偏低。'],
    ['相位角', '生物電阻抗量測的細胞完整性指標，偏低時常與肌肉品質或營養狀態不佳有關。<br>各族群參考值不同，本報告以 4.5° 作為分型參考。'],
    ['代謝症候群', '腰圍或 BMI、血壓、空腹血糖、三酸甘油酯、HDL-C<br>五項中符合三項以上（國民健康署標準）。'],
    ['STOP-BANG', '阻塞性睡眠呼吸中止症篩檢問卷。<br>0 至 2 分低風險，3 至 4 分中風險，5 分以上高風險。'],
    ['PHQ-9', '憂鬱症狀篩檢量表。5、10、15、20 分分別是輕度、中度、中重度、重度的切點。<br>篩檢結果需由醫師進一步評估。'],
  ];
  return [`<div class="rb full gloss"><div class="rb-r"><table class="rt kv"><tbody>${g.map(([k, v])=> `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table></div></div>`];
}

// ---------- 整份報告的內容模型 ----------
/* 心血管風險（計算在 lab/lab.js，取值在 app.js 的 wCv）。
   30 至 59 歲主要看 30 年風險，10 年放旁邊；60 至 79 歲只有 10 年 */
function rChCv(d){
  const cv = d.cv;
  // 沒有抽血血脂就不放這一章（還沒做檢驗的初診）
  if(!cv || (cv.I.tc == null && cv.I.hdl == null)) return [];
  const {pv, tw, target, prev} = cv;
  const blocks = [];
  const pct = v=> v == null ? '' : (Math.round(v * 1000) / 10).toFixed(1) + '%';
  const why = x=> x.na ? x.na + '。' : x.miss ? `這次缺少${x.miss.join('、')}，無法計算。` : x.range ? `不適用：${x.range.join('、')}。` : '';
  const ok = x=> x && !why(x);
  const y30 = ok(pv) && pv.cvd30 != null;
  const H = y30 ? '30' : '10', other = y30 ? '10' : '';
  const big = (v, lbl)=> `<div><div class="fib-v">${(Math.round(v * 1000) / 10).toFixed(1)}<small style="font-size:15px; margin-left:2px">%</small></div><p class="note-line" style="margin-top:4px">${lbl}</p></div>`;

  if(!ok(pv)) return [];
  const kv = rows=> `<table class="rt kv cvkv" style="margin-top:8px">${rows.map(([k, v])=> `<tr class="ru"><th style="width:46%">${k}</th><td>${v}</td></tr>`).join('')}</table>`;
  const side = [];
  if(other) side.push([`${other} 年總心血管疾病`, pct(pv['cvd' + other])], [`${other} 年動脈硬化心血管疾病`, pct(pv['ascvd' + other])]);
  if(tw && tw.risk != null) side.push(['TwCCCC 10 年冠心病', `${pct(tw.risk)}（台灣模型，本次 ${tw.pts} 分）`]);
  blocks.push(rBlock('PREVENT<br>心血管風險', '',
    `<div class="big-row" style="gap:36px; align-items:flex-start">${big(pv['cvd' + H], H + ' 年總心血管疾病')}${big(pv['ascvd' + H], H + ' 年動脈硬化心血管疾病')}</div>` +
    (side.length ? kv(side) : '') +
    // 兩行寫完，整章才排得進同一頁
    `<p class="note-line">${rBr(`美國心臟學會 2023 年的${pv.model}模型，用年齡、膽固醇、血壓、血糖、腎功能、吸菸與用藥估計。`, 44)}<br>` +
    `${rBr('總心血管疾病含心肌梗塞、中風與心衰竭；動脈硬化心血管疾病指心肌梗塞與中風。', 44)}</p>`));

  if(!pv.hfNa) blocks.push(rBlock('心衰竭風險', '',
    `<div class="big-row" style="gap:36px; align-items:flex-start">${big(pv['hf' + H], H + ' 年心衰竭')}${other ? big(pv['hf' + other], other + ' 年心衰竭') : ''}</div>` +
    `<p class="note-line">${rBr('心衰竭方程式也把 BMI 納入計算，是 PREVENT 三個方程式中唯一用到 BMI 的一個。', 40)}</p>`));

  if(target && ok(target.pv)){
    const T = target.pv;
    const row = (lbl, k)=> pv[k] == null ? '' : `<tr class="ru"><td>${lbl}</td><td class="n">${pct(pv[k])}</td><td class="n">${T[k] == null ? '無法計算' : pct(T[k])}</td></tr>`;
    // 只寫有代入目標的項目，順序固定為血壓、血糖、血脂
    const metab = [[/^收縮壓/, '血壓'], [/^HbA1c/, '血糖'], [/膽固醇|^LDL/, '血脂']].filter(([re])=> target.chg.some(c=> re.test(c))).map(([, t])=> t);
    const lead = metab.length ? `因為${metab.join('、')}改善，所以總心血管和動脈硬化心血管疾病（ASCVD）風險跟著下降。` : '這次血壓、血糖、血脂已在目標內，總心血管和動脈硬化心血管疾病（ASCVD）估計值不變。';
    blocks.push(rBlock('達標後的估計', '',
      `<table class="rt"><colgroup><col style="width:46%"><col style="width:27%"><col style="width:27%"></colgroup>` +
      `<thead><tr><th>${H} 年風險</th><th>目前</th><th>達到目標</th></tr></thead><tbody class="ru-host">` +
      row('總心血管疾病', 'cvd' + H) + row('動脈硬化心血管疾病', 'ascvd' + H) + row('心衰竭', 'hf' + H) + `</tbody></table>` +
      // 依 YT 指定：「用藥……嚴格。」與「因為……下降。」各自排一行，不自動斷行；併成一段，整章才排得進同一頁
      `<p class="note-line">${rBr(`代入的目標：${target.chg.join('、')}。`, 44)}<br><span class="nw">${esc('用藥與糖尿病診斷維持不變。' +
        (target.chg.some(c=> /LDL|膽固醇/.test(c)) ? '血脂目標依心血管風險訂定，比檢驗表的一般參考值（LDL < 130）嚴格。' : ''))}</span>` +
      `<br><span class="nw">${esc(lead)}</span></p>`));
  }

  if(prev){
    const P = prev.pv, pOk = ok(P);
    const cell = (o, k)=> o && o[k] != null ? pct(o[k]) : '無法計算';
    const num = (v, u)=> v == null ? '未測量' : `${v}<span class="u">${u}</span>`;
    const tr = (lbl, a, b)=> `<tr class="ru"><td>${lbl}</td><td class="n">${a}</td><td class="n">${b}</td></tr>`;
    blocks.push(rBlock('和上次比較', '',
      `<table class="rt"><colgroup><col style="width:46%"><col style="width:27%"><col style="width:27%"></colgroup>` +
      `<thead><tr><th>項目</th><th>上次 ${esc(prev.date)}</th><th>這次 ${esc(cv.date || '')}</th></tr></thead><tbody class="ru-host">` +
      tr('體重', num(prev.w, '公斤'), num(cv.w, '公斤')) + tr('腰圍', num(prev.waist, '公分'), num(cv.waist, '公分')) +
      tr(`${H} 年總心血管疾病`, cell(pOk && P, 'cvd' + H), cell(pv, 'cvd' + H)) +
      tr(`${H} 年動脈硬化心血管疾病`, cell(pOk && P, 'ascvd' + H), cell(pv, 'ascvd' + H)) +
      tr(`${H} 年心衰竭`, cell(pOk && P, 'hf' + H), cell(pv, 'hf' + H)) + `</tbody></table>` +
      (pOk ? '' : `<p class="note-line">${rBr('上次' + why(P), 40)}</p>`)));
  }

  blocks.push(rCallout('這些數字<br>怎麼看', `<div class="li ru"><span class="nw">這是估計值，用來決定血壓、血糖、血脂要控制到什麼目標，不代表一定會發生。</span></div>` +
    `<div class="li ru">${rBr('目標情境假設各項數值達標，實際變化因人而異，請和醫師一起討論。', 40)}</div>`, true)
    .replace('class="rb callout', 'class="rb keep-prev callout'));   // 不讓這一框單獨落在下一頁
  return blocks;
}

function buildReportModel(){
  try{ calcBMI(true); }catch(e){}
  try{ applyMsAuto(); calcMetabolic(); }catch(e){}
  const d = rCollect();
  const name = rS('p-name') || '（未填寫姓名）';
  const date = rS('p-date') || todayLocal();
  const chapters = [
    {id:'summary', no:'01', zh:'評估總結',         en:'EXECUTIVE SUMMARY',    lead:'醫師結論、優先處理項目與各系統判讀。', blocks: rChSummary(d)},
    {id:'body',    no:'02', zh:'體位與身體組成',   en:'BODY COMPOSITION',     lead:'BMI、腰圍、血壓與 TANITA 身體組成分析。',             blocks: rChBody(d)},
    {id:'lab',     no:'03', zh:'檢驗與影像', en:'LABORATORY & IMAGING',    lead:'血糖、血脂、肝腎功能、代謝症候群與超音波檢查。',      blocks: rChLab(d)},
    {id:'history', no:'04', zh:'病史與身心評估',   en:'HISTORY & SCREENING',  lead:'次發性肥胖、生活型態、睡眠與情緒量表。',              blocks: rChHistory(d)},
    {id:'plan',    no:'05', zh:'治療與生活處方',   en:'TREATMENT PLAN',       lead:'治療方式、用藥說明、熱量營養、運動與飲食建議。',      blocks: rChPlan(d)},
    {id:'follow',  no:'06', zh:'追蹤計畫',         en:'FOLLOW-UP',            lead:'回診時程與需要提早回診的狀況。',                      blocks: rChFollow(d)},
    {id:'appx',    no:'A',  zh:'附錄',             en:'APPENDIX',             lead:'報告中用到的名詞與判讀標準。',                  blocks: rChAppendix()},
  ];
  // 心血管風險有內容才放，接在檢驗章後面，章號依序重排
  const cvBlocks = rChCv(d);
  if(cvBlocks.length) chapters.splice(3, 0, {id:'cv', no:'', zh:'心血管風險', en:'CARDIOVASCULAR RISK', lead:'用血壓、血脂、血糖、腎功能與 BMI 估計未來發生心血管疾病與心衰竭的機率。', blocks: cvBlocks});
  // 整章都沒有資料就不印（目錄頁碼由 layoutReport 依實際章節算）
  for(let i = chapters.length - 1; i >= 0; i--) if(!chapters[i].blocks.length) chapters.splice(i, 1);
  chapters.forEach((c, i)=>{ if(c.id !== 'appx') c.no = String(i + 1).padStart(2, '0'); });
  const attachments = [];
  // 「附上原始報告」沒勾就只印到附錄
  const attBox = WD.getElementById('rpt-att');
  if(!attBox || attBox.checked) [['lab', '抽血報告'], ['tanita', 'TANITA 報告']].forEach(([kind, label])=>{
    (uploadedFiles[kind] || []).forEach(file=>{
      file.pages.forEach((src, i)=> attachments.push({title: `${label}：${file.name}`, sub: file.pages.length > 1 ? `第 ${i + 1}／${file.pages.length} 頁` : '', src}));
    });
  });
  return {d, name, date, chapters, attachments};
}

function rCoverHtml(m, logo){
  const sex = rS('p-gender'), gender = sex === 'M' ? '男' : sex === 'F' ? '女' : '--';
  const birth = rS('p-birth'), age = rS('p-age'), chart = rS('p-chart');
  const f = (k, v, na)=> `<div class="cv-f"><span class="k">${k}</span><span class="v${na ? ' na' : ''}">${v}</span></div>`;
  return `<section class="rpt-page cover">
  <img class="cv-wm" src="${logo.wm}" alt="">
  <div class="cv-bar"></div>
  <div class="cv-brand"><img class="cv-mark" src="${logo.mark}" alt=""><div><div class="cv-zh">木子澄安診所</div><div class="cv-en">MUZI CHENG'AN CLINIC</div></div></div>
  <div class="cv-rule"></div>
  <div class="cv-title">
    <div class="cv-kicker">HEALTH EXAMINATION REPORT</div>
    <h1>健康檢查報告</h1>
    <div class="cv-line"></div>
    <div class="cv-sub">個人健康檢查結果彙整與醫師建議</div>
  </div>
  <div class="cv-info">
    <div class="cv-info-h"><b>個人資料</b><span>PERSONAL INFORMATION</span></div>
    <div class="cv-grid">
      ${f('姓名', wEsc(m.name))}${f('病歷號', wEsc(chart || '--'), !chart)}
      ${f('性別', gender, !sex)}${f('年齡', age ? wEsc(age) + ' 歲' : '-- 歲', !age)}
      ${f('出生日期', wEsc(birth || '--'), !birth)}${f('檢查日期', wEsc(m.date))}
    </div>
  </div>
  <div class="cv-foot"><div>高雄市仁武區仁孝路282號<br>07-3739496 ・ LINE @muzichengan</div><div class="r">本報告僅供臨床參考，<br>檢查結果請與主治醫師討論。</div></div>
</section>`;
}

function rTocHtml(m){
  const rows = m.chapters.map(c=> `<div class="toc" data-toc="${c.id}"><span class="no">${c.no}</span><span class="t">${c.zh}</span><span class="p"></span></div>`).join('') +
    (m.attachments.length ? `<div class="toc" data-toc="att"><span class="no">B</span><span class="t">原始報告</span><span class="p"></span></div>` : '');
  return `<div class="toc-head"><h2>目錄</h2><div class="lead">這份報告依下列順序整理，每一章開頭先說明這一章看什麼。</div></div>${rows}
  <div class="rb callout howto"><div class="co-l">閱讀方式</div><div class="co-r">
    <div class="lg">
      <div>${rPill(0)}<br>在參考範圍內。</div>
      <div>${rPill(1)}<br>略超出參考範圍，<br>或屬前期。</div>
      <div>${rPill(2)}<br>明顯超出範圍，<br>建議優先處理。</div>
      <div>${rPill(-1, '未測')}<br>本次沒有資料。</div>
    </div>
    <p>每項數值旁的長條代表參考範圍，綠色為正常區間，黑色標記是您這次的位置。</p>
    <p>數值後面的小字註明資料來源：「上傳」由上傳報告擷取，「實測」為儀器量測，「估算」依公式計算。<br>同一項目有實測值時，一律以實測值為準。</p>
    <p>判讀以一般成人參考值為基準，不能取代醫師的臨床判斷，治療計畫請與醫師討論後再進行。</p>
  </div></div>`;
}

// ---------- 排版：把內容放進固定高度的 A4 頁 ----------
async function layoutReport(doc, m, retry){
  const pagesBox = doc.getElementById('pages');
  const stage = doc.getElementById('stage');
  const hd = r=> `<div class="rpt-hd"><span>木子澄安診所　減重評估報告</span><span class="r">${r}</span></div>`;

  const logo = {wm: await rLogo('#F0F2F1', 1826), mark: await rLogo('#2F5445', 144, true)};
  pagesBox.innerHTML = rCoverHtml(m, logo);
  stage.innerHTML = m.chapters.map(c=> `<div class="rc" data-id="${c.id}"><div class="rc-head"><h2>${c.zh}</h2>` +
    (c.id === 'summary' ? `<div class="rc-sign"><span>評估醫師</span><span class="ln"></span><span>日期</span><span class="ln"></span></div>` : '') +
    `<div class="lead">${rBr(c.lead, 42)}</div></div>${c.blocks.filter(Boolean).join('')}</div>`).join('');
  // 詞語不跨行（kit/keep-words.js）：醫師評語、超音波發現等自由文字自動換行時，不會把詞切開
  if(typeof keepWords === 'function') keepWords(stage);
  // 每章的段落依序編上 01、02…（左欄金色序號）
  stage.querySelectorAll(':scope > .rc').forEach(rc=>{
    rc.querySelectorAll(':scope > .rb > .rb-l > .rb-no').forEach((n, i)=>{ n.textContent = String(i + 1).padStart(2, '0'); });
  });

  // 字型與圖片都到位後才量高度，量到的就是列印時的樣子。
  // 先等字型樣式表載入、讓整份內容排版一次（觸發各字集分段下載），再等字型全部到位；離線時最多等 5 秒，改用系統字型
  const sleep = ms=> new Promise(r=> setTimeout(r, ms));
  const link = doc.querySelector('link[rel="stylesheet"]');
  if(link && !link.sheet) await Promise.race([new Promise(r=>{ link.onload = link.onerror = r; }), sleep(3000)]);
  void stage.offsetHeight; void pagesBox.offsetHeight;
  await sleep(30);
  const waitFonts = (doc.fonts && doc.fonts.ready) ? doc.fonts.ready : Promise.resolve();
  const imgs = [...doc.images].filter(im=> !im.complete).map(im=> new Promise(r=>{ im.onload = im.onerror = r; }));
  await Promise.race([Promise.all([waitFonts, Promise.all(imgs)]), sleep(5000)]);

  // 右欄內文的第一行和左欄小標（序號下面那一行）水平對齊：量出兩者的行中線差多少，就把右欄往下推多少
  const firstLine = el=>{
    const tw = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT, {acceptNode: n=> n.textContent.trim() ? 1 : 3});
    let n, best = null;
    while((n = tw.nextNode())){
      const r = doc.createRange();
      r.selectNodeContents(n);
      const box = [...r.getClientRects()].find(x=> x.height > 0);
      if(box && (!best || box.top < best.top - 1)) best = box;
    }
    return best;
  };
  stage.querySelectorAll('.rb:not(.callout):not(.full)').forEach(b=>{
    const t = b.querySelector(':scope > .rb-l > .rb-h'), r = b.querySelector(':scope > .rb-r');
    if(!t || !r) return;
    const a = firstLine(t), c = firstLine(r);
    if(!a || !c) return;
    const dy = Math.round((a.top + a.bottom - c.top - c.bottom) / 2);
    if(dy > 0) r.style.paddingTop = dy + 'px';
  });
  // 指定排在同一行的句子（.nw）比欄寬還寬時，等比縮小字級到剛好放得下
  stage.querySelectorAll('.nw').forEach(s=>{
    const p = s.parentElement, cs = doc.defaultView.getComputedStyle(p);
    const room = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if(s.offsetWidth > room) s.style.fontSize = (parseFloat(doc.defaultView.getComputedStyle(s).fontSize) * room / s.offsetWidth - .05).toFixed(2) + 'px';
  });
  stage.querySelectorAll('.tier').forEach(t=>{
    const hh = t.querySelector('h5'), p = t.querySelector(':scope > p');
    if(!hh || !p) return;
    const a = firstLine(hh), c = firstLine(p);
    if(!a || !c) return;
    const dy = Math.round((a.top + a.bottom - c.top - c.bottom) / 2);
    if(dy > 0) p.style.paddingTop = dy + 'px';
  });

  let body = null, chLabel = '';
  const pages = [];
  const newPage = ()=>{
    const pg = doc.createElement('section');
    pg.className = 'rpt-page';
    pg.innerHTML = hd(chLabel) + '<div class="rpt-body"></div>' +
      `<div class="rpt-ft"><span>${wEsc(m.name)}　檢查日期 ${wEsc(m.date)}<br>本報告僅供臨床評估參考，治療計畫請與醫師討論</span><span class="pg"></span></div>`;
    pagesBox.appendChild(pg);
    pages.push(pg);
    body = pg.querySelector('.rpt-body');
  };
  const fits = ()=> body.scrollHeight <= body.clientHeight + .5;
  const used = ()=> body.children.length > 0;
  const avail = ()=> body.clientHeight - parseFloat(doc.defaultView.getComputedStyle(body).paddingTop);
  const remaining = ()=>{
    if(!used()) return avail();
    const last = body.lastElementChild.getBoundingClientRect().bottom;
    return body.getBoundingClientRect().bottom - last;
  };
  const tryPut = nodes=>{ nodes.forEach(n=> body.appendChild(n)); if(fits()) return true; nodes.forEach(n=> n.remove()); return false; };
  // 單一單位在空白頁也放不下（極少見，例如一大段沒有換行的文字）：等比縮小到剛好放得下
  const squeeze = el=>{
    const over = body.scrollHeight - body.clientHeight;
    if(over <= 0) return;
    const h = el.getBoundingClientRect().height;
    el.style.zoom = Math.max(.55, (h - over - 2) / h).toFixed(3);
  };
  const contClone = blk=>{
    const c = blk.cloneNode(true);
    const host = c.querySelector('.ru-host');
    if(host) host.innerHTML = '';
    c.querySelectorAll('.tail').forEach(x=> x.remove());
    const t = c.querySelector('.rb-h');
    if(t && !t.querySelector('.cont')) t.insertAdjacentHTML('beforeend', '<i class="cont">（續）</i>');
    c.style.marginTop = '0';
    return c;
  };
  const splitPlace = (blk, lead)=>{
    const host = blk.querySelector('.ru-host');
    const units = [...host.children].filter(u=> u.classList.contains('ru'));
    const tails = [...blk.querySelectorAll('.tail')];
    units.forEach(u=> u.remove());
    tails.forEach(t=> t.remove());
    let shell = blk, shost = host, n = 0;
    lead.forEach(x=> body.appendChild(x));
    body.appendChild(shell);
    if(!fits()){ shell.remove(); lead.forEach(x=> x.remove()); newPage(); lead.forEach(x=> body.appendChild(x)); body.appendChild(shell); }
    for(const u of units){
      shost.appendChild(u);
      if(fits()){ n++; continue; }
      u.remove();
      const carry = [u];
      // 小標或表格分組列不留在頁尾，跟著下一列一起換頁
      while(n > 0 && shost.lastElementChild && shost.lastElementChild.classList.contains('keep')){ carry.unshift(shost.lastElementChild); shost.lastElementChild.remove(); n--; }
      if(n === 0){
        // 這一頁連一列都放不下：整段改到下一頁開始（本頁若已是空白頁就留在原地，交給下面的縮放處理）
        const first = shell === blk;
        shell.remove();
        if(first) lead.forEach(x=> x.remove());
        if(used()) newPage();
        if(first) lead.forEach(x=> body.appendChild(x));
        else { shell = contClone(blk); shost = shell.querySelector('.ru-host'); }
        body.appendChild(shell);
      } else {
        newPage();
        shell = contClone(blk);
        shost = shell.querySelector('.ru-host');
        body.appendChild(shell);
      }
      carry.forEach(x=> shost.appendChild(x));
      if(!fits()) squeeze(carry[carry.length - 1]);
      n = carry.length;
    }
    const tailBox = sh=> sh.querySelector(':scope > .rb-r') || sh;
    tails.forEach(t=>{
      tailBox(shell).appendChild(t);
      if(fits()) return;
      t.remove();
      // 附註不單獨換頁：本頁還有兩列以上時，帶最後一列一起到下一頁
      const last = shost && shost.querySelectorAll(':scope > .ru').length > 1 ? shost.lastElementChild : null;
      if(last) last.remove();
      newPage();
      if(last){
        shell = contClone(blk);
        shost = shell.querySelector('.ru-host');
        body.appendChild(shell);
        shost.appendChild(last);
      } else {
        shell = doc.createElement('div');
        shell.className = 'rb';
        shell.innerHTML = '<div class="rb-l"></div><div class="rb-r"></div>';
        body.appendChild(shell);
      }
      tailBox(shell).appendChild(t);
    });
  };
  const place = (blk, lead)=>{
    if(tryPut([...lead, blk])) return;
    // keep-prev 的提示框放不下時，連同前一段一起換頁，避免下一頁只剩這一框（前一段之前還有內容才搬，不留下空頁）
    if(blk.classList.contains('keep-prev')){
      const prev = body.lastElementChild;
      if(prev && prev.classList.contains('rb') && prev.previousElementSibling){
        prev.remove();
        newPage();
        if(tryPut([prev, blk])) return;
        body.appendChild(prev);
      }
    }
    const splittable = blk.dataset.split === '1' && blk.querySelector('.ru-host') && blk.querySelectorAll('.ru-host > .ru').length > 1;
    // 量這一段完整的高度
    const probe = doc.createElement('div');
    probe.style.cssText = 'position:absolute; left:-10000px; top:0; width:' + body.clientWidth + 'px;';
    doc.body.appendChild(probe);
    lead.forEach(x=> probe.appendChild(x)); probe.appendChild(blk);
    const h = probe.getBoundingClientRect().height;
    lead.forEach(x=> x.remove()); blk.remove(); probe.remove();
    const A = avail();
    // 比半頁還高、而本頁還剩三成以上空間：在列與列之間拆開，避免留下大片空白
    if(splittable && (h > A || (h > A * .4 && remaining() > A * .3))){ splitPlace(blk, lead); return; }
    if(used()){ newPage(); if(tryPut([...lead, blk])) return; }
    if(splittable){ splitPlace(blk, lead); return; }
    lead.forEach(x=> body.appendChild(x)); body.appendChild(blk);
    squeeze(blk);
  };

  // 目錄頁
  chLabel = '目錄';
  newPage();
  body.innerHTML = rTocHtml(m);

  const chapterStart = {};
  [...stage.querySelectorAll(':scope > .rc')].forEach(rc=>{
    const c = m.chapters.find(x=> x.id === rc.dataset.id);
    chLabel = `${c.zh}<b>${c.no}</b>`;
    chapterStart[c.id] = pages.length + 2;
    const head = rc.querySelector('.rc-head');
    const blocks = [...rc.children].filter(x=> x.classList.contains('rb'));
    head.remove();
    blocks.forEach(b=> b.remove());
    rLayChapter(head, blocks, pages, newPage, place);
  });

  if(m.attachments.length){
    chLabel = '原始報告<b>B</b>';
    m.attachments.forEach((a, i)=>{
      newPage();
      if(i === 0) chapterStart.att = pages.length + 1;
      body.innerHTML = `<div class="rb att"><h3 class="rb-h">${wEsc(a.title)}${a.sub ? `<i class="cont">${wEsc(a.sub)}</i>` : ''}</h3><img src="${a.src}" alt=""></div>`;
      const img = body.querySelector('img');
      img.style.maxHeight = (avail() - (a.sub ? 74 : 56)) + 'px';
    });
  }

  const total = pages.length + 1;
  pages.forEach((pg, i)=>{ pg.querySelector('.pg').textContent = `第 ${i + 2} 頁／共 ${total} 頁`; });
  doc.querySelectorAll('[data-toc]').forEach(row=>{
    const p = chapterStart[row.dataset.toc];
    const el = row.querySelector('.p');
    if(el) el.textContent = p ? String(p).padStart(2, '0') : '—';
  });
  // 字型晚到時，排版當下量到的高度比實際小，最後一列會壓到頁尾：字型到位後整份重排一次
  if(!retry && pages.some(pg=>{ const b = pg.querySelector('.rpt-body'); return b && b.scrollHeight > b.clientHeight + .5; })){
    if(doc.fonts && doc.fonts.ready) await doc.fonts.ready;
    return layoutReport(doc, m, true);
  }
  stage.remove();
  return total;
}

function reportDocHtml(title, preview){
  return `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="UTF-8"><title>${wEsc(title)}</title>` +
    `<base href="${location.href}">${RPT_FONTS}<style>${REPORT_CSS}</style></head>` +
    `<body${preview ? ' class="preview"' : ''}><div id="pages"></div><div id="stage"></div></body></html>`;
}

// 列印：在隱藏的 iframe 裡排好版再叫出列印對話框（沿用 printIsolated 的清理流程）
// 判讀標準（腰圍、HDL-C、體脂肪率、eGFR、BMR）依性別不同，沒選性別就不產生報告
function rHasUploads(){ return ['lab', 'tanita'].some(k=> (uploadedFiles[k] || []).length); }
function rAttOn(){ const box = WD.getElementById('rpt-att'); return !box || box.checked; }
function rNeedGender(){
  if(rS('p-gender')) return false;
  wNotice('請先在「基本資料」選擇性別，報告的判讀標準依性別不同。');
  const g = WD.querySelector('#p-gender + .choice-row .choice-btn');
  if(g) g.focus();
  return true;
}

function printReport(){
  if(rNeedGender()) return;
  const m = buildReportModel();
  printIsolated('', getReportFilename(), {
    html: reportDocHtml(getReportFilename(), false),
    prepare: doc=> layoutReport(doc, m)
  });
  const pill = WD.getElementById('status-pill');
  if(pill) pill.textContent = '報告已產生';
}

// 預覽：全螢幕顯示排好的每一頁，可直接列印
async function previewReport(){
  if(rNeedGender()) return;
  closeReportPreview();
  const m = buildReportModel();
  const ov = document.createElement('div');
  ov.className = 'rpt-overlay no-print';
  ov.id = 'rpt-overlay';
  ov.innerHTML = `<div class="rpt-ov-bar"><b>報告預覽</b><span class="rpt-ov-info" id="rpt-ov-info">排版中…</span>` +
    `<span style="flex:1"></span>` +
    (rHasUploads() ? `<label class="rpt-att-opt"><input type="checkbox" id="rpt-ov-att"${rAttOn() ? ' checked' : ''}> 附上原始報告</label>` : '') +
    `<button class="btn teal" id="rpt-ov-print">列印／輸出 PDF</button><button class="btn outline" id="rpt-ov-close">關閉</button></div>` +
    `<iframe id="rpt-ov-frame" title="報告預覽"></iframe>`;
  WD.appendChild(ov);
  WB.style.overflow = 'hidden';
  ov.querySelector('#rpt-ov-close').onclick = closeReportPreview;
  ov.querySelector('#rpt-ov-print').onclick = ()=> printReport();
  const ovAtt = ov.querySelector('#rpt-ov-att');
  if(ovAtt) ovAtt.onchange = ()=>{
    const box = WD.getElementById('rpt-att');
    if(box) box.checked = ovAtt.checked;
    previewReport();
  };
  const frame = ov.querySelector('#rpt-ov-frame');
  const doc = frame.contentWindow.document;
  doc.open(); doc.write(reportDocHtml(getReportFilename(), true)); doc.close();
  const fit = ()=>{
    const w = frame.clientWidth - 40;
    doc.body.style.zoom = w < 794 ? (w / 794).toFixed(3) : '';
  };
  try{
    const total = await layoutReport(doc, m);
    WD.getElementById('rpt-ov-info').textContent = `共 ${total} 頁　A4 直式`;
    fit();
    frame.contentWindow.addEventListener('resize', fit);
  }catch(e){
    console.error(e);
    WD.getElementById('rpt-ov-info').textContent = '排版失敗：' + e.message;
  }
}
function closeReportPreview(){
  const ov = WD.getElementById('rpt-overlay');
  if(ov) ov.remove();
  WB.style.overflow = '';
}
WD.addEventListener('keydown', e=>{
  if(e.key === 'Escape' && WD.getElementById('rpt-overlay')){ e.stopPropagation(); e.preventDefault(); closeReportPreview(); }
}, true);
