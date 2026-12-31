/* 病理委託單（高柏病理中心的「病理組織檢查委託單」）套印。掛在工作台的 shadow root，由 hub.js 的 mountPath() 載入。
   所有位置都是印刷單上的毫米座標，量自 2026-12-30 的照片（已修正透視與紙張彎曲）。
   預覽與列印共用 FIELDS、CHECKS，改位置只改這裡。輸入表單在「輸入表單」一節，快選用詞在 picks.js，分級說明在 levels.js。
   病人資料只留在畫面上，不存檔；localStorage 只存醫院名稱、診治醫師、文字對齊方式與對位值。 */
(function () {
  const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
  const SIZE = 4, MIN_LINE = 2.6, MIN_AREA = 3, LH = 1.45; // 字高 mm；放不下時縮到下限
  const BIG = SIZE + 0.7; // 醫院名稱與診治醫師大 2 號（2pt）
  const DOWN = 2; // 實際印在單子上要再往下的毫米數（2026-12-31 試印後定案），預覽不加
  const FRAME = { x0: 20.8, y0: 17.5, x1: 201, y1: 284.3 }; // 表格外框，對位的基準

  // x、y、w、h：可寫字的範圍；num：日期數字，置中
  const R1 = [18.2, 6.8], R2 = [26.2, 6.8], R3 = [34.3, 6.8];
  const cell = (id, name, x, w, r, o) => ({ id, name, x, w, y: r[0], h: r[1], ...o });
  const date = (id, name, r, xs) => ['年', '月', '日'].map((u, i) =>
    cell(id + 'YMD'[i], name + u, xs[i][0], xs[i][1], r, { num: true, align: 'center' }));
  const DX = [[166, 8.6], [178.2, 6.8], [188.2, 7.5]];
  const FIELDS = [
    cell('name', '姓名', 31, 33.8, R1, { align: 'center' }),
    cell('pid', '身分證字號', 78.7, 33.2, R1, { align: 'center' }),
    ...date('birth', '出生日期', R1, [[122.2, 9.4], [135.2, 6.8], [145.2, 7.4]]),
    cell('hosp', '醫院名稱', 30.2, 35, R2, { size: BIG, align: 'center' }),
    cell('card', '就醫卡序', 78.7, 33.2, R2, { align: 'center' }),
    cell('dept', '就醫科別', 122.4, 33.4, R2, { optional: true }),
    ...date('visit', '就醫日期', R2, DX),
    cell('doctor', '診治醫師', 30.2, 35, R3, { size: BIG, align: 'center' }),
    cell('chart', '病歷號碼', 78.7, 33.2, R3, { align: 'center' }),
    cell('bed', '床號', 122.4, 33.4, R3, { optional: true }),
    ...date('send', '送檢日期', R3, DX),
    cell('origin', '組織由來', 57, 142.5, [147.8, 7]),
    cell('dx', '臨床診斷', 57, 142.5, [156.2, 7]),
    cell('history', '病歷摘要', 23, 176.5, [174.5, 80], { area: true }),
    cell('findings', '臨床發現及手術方式', 23, 176.5, [265, 18.3], { area: true }),
  ];
  // cx、cy：方框中心；s：方框邊長；group 相同的只能選一個
  const CHECKS = [
    { id: 'nhi', name: '健保', group: 'pay', cx: 24.2, cy: 12.9, s: 5.5 },
    { id: 'self', name: '自費', group: 'pay', cx: 48.9, cy: 12.9, s: 5.5 },
    { id: 'male', name: '男', group: 'sex', cx: 175.4, cy: 21.7, s: 3.1 },
    { id: 'female', name: '女', group: 'sex', cx: 187, cy: 21.7, s: 3.1 },
    ...[['25001C', '第一級', 45.2], ['25002C', '第二級', 49.3], ['25003C', '第三級', 60.5],
      ['25004C', '第四級', 82.1], ['25024C', '第五級', 114.9], ['25025C', '第六級', 133.2]]
      .map(([code, lv, cy]) => ({ id: code, name: code + ' ' + lv + '外科病理', group: 'level', cx: 24, cy, s: 3.2 })),
  ];

  const root = window.PATH_ROOT || document;
  const $ = id => root.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('pathform-' + k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('pathform-' + k, JSON.stringify(v)); } catch (e) { /* 無法儲存時只影響下次預設值 */ } },
  };

  // 勾的形狀（以方框邊長為 1），右上角略超出方框，和手寫的一樣好認
  const tick = c => {
    const p = (x, y) => (c.cx + x * c.s).toFixed(2) + ' ' + (c.cy + y * c.s).toFixed(2);
    return `<path d="M${p(-0.38, 0)} L${p(-0.08, 0.36)} L${p(0.55, -0.58)}" fill="none" stroke="#000" stroke-width="${(c.s * 0.13 + 0.12).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  };

  /* ---------- 輸入表單 ---------- */
  const P = window.PATHPICK;
  const chip = (g, v, t, extra) => `<button type="button" class="chip" data-g="${g}" data-v="${esc(v)}" aria-pressed="false"${extra || ''}>${t}</button>`;
  const FREE = ['dept', 'bed']; // 可空白的欄位，其餘都是必填
  const need = id => FREE.includes(id) ? '' : ' need';
  const inp = (id, more) => `<input type="text" id="${id}"${need(id) && id !== 'cm' ? ' aria-required="true"' : ''} autocomplete="off" spellcheck="false"${more || ''}>`;
  const fd = (id, name, body, note) => `<div class="fd${need(id)}" data-f="${id}"><label for="${id}">${name}${note ? ` <i>${note}</i>` : ''}</label>${body || inp(id)}</div>`;
  const grp = (id, name, body) => `<div class="fd need" data-f="${id}" role="group" aria-label="${name}"><span class="lb">${name}</span><div class="row wide">${body}</div></div>`;
  const day = (id, name) => fd(id, name, `<div class="row">${inp(id, ' inputmode="numeric"')}<button type="button" class="chip" data-today="${id}" aria-label="${name}填今天">今天</button></div>`, '民國年月日');
  const LEVELS = window.PATHLEVELS.map(l => [l[0], l[1]]);
  const LONG = ['origin', 'dx', 'history', 'findings']; // 可選對齊方式、可由快選帶入
  const ALIGN = [['left', '靠左'], ['center', '置中'], ['right', '靠右']];

  const q = (name, body) => `<div class="q" role="group" aria-label="${name}"><span>${name}</span><div>${body}</div></div>`;
  const orgs = t => [...new Set(P.SITES[t].map(s => s[2]))];
  const pane = t => `<div data-pane="${t}">` +
    q('部位', P.SITES[t].map(s => chip('loc', s[1], s[0])).join('')) +
    q('病灶', Object.keys(P.KINDS).filter(k => P.KINDS[k].on.some(x => orgs(t).includes(x))).map(k => chip('kind', k, P.KINDS[k].zh)).join('')) +
    (t === 'egd' ? q('胃壁', P.WALLS.map(w => chip('wall', w[1], w[0])).join('')) +
      q('Forrest', ['Ia', 'Ib', 'IIa', 'IIb', 'IIc', 'III'].map(v => chip('forrest', v, v)).join('')) :
      q('NICE', ['NICE 1', 'NICE 2', 'NICE 3'].map(v => chip('nice', v, v.slice(5))).join(''))) +
    q('檢查原因', P.IND[t].map(x => chip('ind', x[1], x[0])).join('')) + '</div>';
  $('form').innerHTML =
    '<section><div class="h"><h2>基本資料</h2></div><div class="pt">' +
    fd('name', '姓名') + fd('pid', '身分證字號') +
    fd('birth', '出生日期', `<div class="row">${inp('birth', ' inputmode="numeric"')}<span class="age" id="age"></span></div>`, '民國年月日') +
    grp('sex', '性別', chip('sex', 'male', '男') + chip('sex', 'female', '女')) +
    grp('pay', '付費方式', chip('pay', 'nhi', '健保') + chip('pay', 'self', '自費')) +
    fd('card', '就醫卡序') + fd('chart', '病歷號碼') +
    fd('doctor', '診治醫師', `<div class="row">${inp('doctor')}${['林彥廷', '李品翰'].map(n => chip('doc', n, n)).join('')}</div>`) +
    day('visit', '就醫日期') + day('send', '送檢日期') + fd('hosp', '醫院名稱') +
    `<div class="row" style="gap:12px;align-items:flex-end">${fd('dept', '就醫科別', '', '可空白')}${fd('bed', '床號', '', '可空白')}</div>` +
    '</div></section>' +
    '<section class="fold"><button type="button" id="sp-open" aria-expanded="false" aria-controls="sp"><b>腸胃鏡快選清單</b><span id="sp-n"></span></button><div class="sp" id="sp" hidden><div><div class="tabs">' + chip('tab', 'egd', '胃鏡') + chip('tab', 'cfs', '大腸鏡') + '</div>' +
    '<div class="stack">' + pane('egd') + pane('cfs') + '</div>' +
    q('大小', P.SIZES.map(v => chip('cm', v, v)).join('') + inp('cm', ' inputmode="decimal" aria-label="大小，公分"') + '<span>cm</span>') +
    q('Paris', ['0-Ip', '0-Isp', '0-Is', '0-IIa', '0-IIb', '0-IIc', '0-III'].map(v => chip('paris', v, v)).join('')) +
    q('處置', P.TX.map(t => chip('tx', t[1], t[0])).join('')) +
    '</div><div class="side"><div class="hd"><span class="lb">檢體清單</span><button type="button" class="chip" id="more">再加一件</button></div><div id="list"></div></div></div></section>' +
    '<section><div class="h"><h2>病理級別</h2><button type="button" class="chip" id="guide">病理分級說明</button></div><div class="lv need" data-f="level" role="group" aria-label="病理級別">' +
    LEVELS.map(l => chip('level', l[0], `<b>${l[1]}</b> <span>${l[0]}</span>`)).join('') + '</div></section>' +
    '<section><div class="h"><h2>委託單文字</h2></div><div class="tx">' +
    LONG.map(id => { const f = FIELDS.find(x => x.id === id); return `<div class="need" data-f="${id}"><div class="hd"><label for="${id}">${f.name}</label><button type="button" class="chip re off" data-re="${id}">換回快選文字</button>${ALIGN.map(a => chip('align-' + id, a[0], a[1])).join('')}</div>` +
      (f.area ? `<textarea id="${id}" rows="6" spellcheck="false" aria-required="true"></textarea>` : inp(id)) + '</div>'; }).join('') +
    '</div></section>';

  $('form').querySelectorAll('button').forEach(b => { b.tabIndex = -1; });

  const INPUTS = ['name', 'pid', 'birth', 'card', 'chart', 'doctor', 'visit', 'send', 'hosp', 'dept', 'bed'].concat(LONG);
  const DAYS = [['birth', '出生日期'], ['visit', '就醫日期'], ['send', '送檢日期']];
  const align = store.get('align', {}); // 只記改過的，沒改過的置中
  const alignOf = id => align[id] || 'center';
  // sel：勾選；les：檢體；cur：正在編輯第幾件（-1 為下一次點部位時新增）；edit：是從清單點回來改的
  // auto：快選產生的文字；own：手動改過，快選不再覆蓋；lvOwn：級別是自己選的；note：讀報告的提醒
  let S;
  const val = id => $(id).value.trim();
  const now = () => { const t = new Date(); return [t.getFullYear() - 1911, t.getMonth() + 1, t.getDate()].join('/'); };

  const LV = 'ABCDEFGHJKLMNPQRSTUVXYWZIO';
  function pidOk(id) {
    if (!/^[A-Z][1289]\d{8}$/.test(id)) return false;
    const n = LV.indexOf(id[0]) + 10;
    let sum = Math.floor(n / 10) + (n % 10) * 9;
    for (let i = 1; i < 9; i++) sum += id[i] * (9 - i);
    return (sum + +id[9]) % 10 === 0;
  }
  // 0680512、680512、68/5/12、1979/5/12、19790512 都收；傳回 [民國年, 月, 日]，不是日期傳回 null
  function parseDate(s) {
    const m = /^(\d{4}|\d{2,3})(\d{2})(\d{2})$/.exec(s) || /^(\d{1,4})\D+(\d{1,2})\D+(\d{1,2})\D*$/.exec(s);
    if (!m) return null;
    let y = +m[1]; const mo = +m[2], d = +m[3];
    if (y > 1911) y -= 1911;
    const t = new Date(y + 1911, mo - 1, d);
    return y > 0 && y < 200 && t.getMonth() === mo - 1 && t.getDate() === d ? [y, mo, d] : null;
  }

  /* 印在單子上的文字：表單的值換成各格的內容 */
  function values() {
    const v = {};
    INPUTS.forEach(id => { v[id] = $(id).value.replace(/\s+$/, ''); });
    DAYS.forEach(([k]) => { const d = parseDate(val(k)) || ['', '', '']; ['Y', 'M', 'D'].forEach((u, i) => { v[k + u] = String(d[i]); }); });
    return v;
  }
  // 量字：和列印用同一套寬度、字型、行高，縮到下限還放不下就提醒
  const meas = document.createElement('canvas').getContext('2d');
  const ruler = document.createElement('div');
  ruler.setAttribute('aria-hidden', 'true');
  ruler.style.cssText = `position:absolute;left:-9999px;top:0;visibility:hidden;box-sizing:border-box;padding:0 .7mm;white-space:pre-wrap;overflow-wrap:break-word;line-height:${LH};font-family:${FONT};`;
  $('form').appendChild(ruler);
  const mm = 96 / 25.4;
  function fit(f, text) {
    const top = f.size || SIZE;
    if (f.area) {
      ruler.style.width = f.w + 'mm'; ruler.textContent = text;
      const over = z => { ruler.style.fontSize = z + 'mm'; return ruler.offsetHeight > f.h * mm + 1; };
      let s = top;
      while (over(s) && s > MIN_AREA) s = Math.max(MIN_AREA, +(s - 0.1).toFixed(1));
      return { s, ok: !over(s) };
    }
    meas.font = '100px ' + FONT;
    const w = meas.measureText(text).width / 100, room = f.w - (f.num ? 0.4 : 1.6);
    const s = w * top > room ? Math.floor(room / w * 100) / 100 : top;
    return s < MIN_LINE ? { s: MIN_LINE, ok: false } : { s, ok: true };
  }

  /* ---------- 檢體快選 ---------- */
  const cur = () => S.les[S.cur];
  function fill() { // 檢體或檢查原因有變動時，重算四個欄位的文字與級別
    const a = { origin: P.origin(S.les), dx: P.dx(S.les), findings: S.les.length ? P.findings(S.les) : '', history: S.ind.length ? 'Indication: ' + S.ind.join('; ') + '.' : '' };
    LONG.forEach(id => { if (!S.own[id]) $(id).value = a[id]; });
    S.auto = a;
    if (!S.lvOwn) S.sel.level = P.level(S.les);
  }
  function pick(g, v) {
    const l = cur();
    if (g === 'loc') {
      if (l && (S.edit || P.untouched(l) || l.loc === v)) {
        l.loc = v;
        const o = P.site(l).org;
        if (l.kind && !P.KINDS[l.kind].on.includes(o)) l.kind = '';
        if (o !== 'sto') l.wall = '';
        P.tidy(l);
      } else { S.les.push(P.fresh(v)); S.cur = S.les.length - 1; S.edit = false; }
    } else if (l) { l[g] = l[g] === v ? '' : v; P.tidy(l); }
    fill(); draw();
  }

  /* ---------- 畫面更新 ---------- */
  // 傳回未填 miss 與要核對 bad，每項是 [欄位 id, 文字]；順序就是畫面順序
  const ASK = [['name', '姓名'], ['pid', '身分證字號'], ['birth', '出生日期'], ['sex', '性別'], ['pay', '健保或自費'], ['card', '就醫卡序'], ['chart', '病歷號碼'],
    ['doctor', '診治醫師'], ['visit', '就醫日期'], ['send', '送檢日期'], ['hosp', '醫院名稱'], ['level', '病理級別']].concat(LONG.map(id => [id, FIELDS.find(f => f.id === id).name]));
  const filled = id => id in S.sel ? !!S.sel[id] : !!val(id);
  const missing = () => ASK.filter(a => !filled(a[0]));
  function check() {
    const v = values(), bad = [];
    DAYS.forEach(([k, n]) => { if (val(k) && !parseDate(val(k))) bad.push([k, n + '不正確']); });
    if (val('pid') && !pidOk(val('pid').toUpperCase())) bad.push(['pid', '身分證字號請再核對']);
    const b = parseDate(val('birth')), days = d => (d[0] * 372) + d[1] * 31 + d[2];
    if (b && days(b) > days(parseDate(now()))) bad.push(['birth', '出生日期在今天之後']);
    const vi = parseDate(val('visit')), se = parseDate(val('send'));
    if (vi && se && days(se) < days(vi)) bad.push(['send', '送檢日期早於就醫日期']);
    FIELDS.forEach(f => { if (v[f.id] && !fit(f, v[f.id]).ok) bad.push([f.id, f.name + '字數超出格子']); });
    return { miss: missing(), bad };
  }
  // 跳到某一欄；按鈕群組跳到已選的那顆，沒選就第一顆
  function goTo(id) {
    const box = root.querySelector(`[data-f="${id}"]`);
    const el = id in S.sel ? box.querySelector('[aria-pressed="true"]') || box.querySelector('.chip') : $(id);
    el.focus(); if (el.select) el.select();
    box.scrollIntoView({ block: 'nearest' });
  }
  // 下一個還沒填的必填欄位；後面都填好了就回頭找前面漏掉的，全部填好到「預覽列印」
  function next(id) {
    const miss = missing().map(a => a[0]), at = ASK.findIndex(a => a[0] === id);
    const to = ASK.slice(at + 1).concat(ASK.slice(0, at + 1)).map(a => a[0]).find(k => k !== id && miss.includes(k));
    if (to) goTo(to); else $('preview').focus();
  }
  function age() {
    const b = parseDate(val('birth')); if (!b) return '';
    const n = parseDate(now()), a = n[0] - b[0] - (n[1] < b[1] || (n[1] === b[1] && n[2] < b[2]) ? 1 : 0);
    return a >= 0 ? a + ' 歲' : '';
  }
  function refresh() {
    LONG.forEach(id => { root.querySelector(`[data-re="${id}"]`).classList.toggle('off', !(S.own[id] && S.auto[id])); $(id).style.textAlign = alignOf(id); });
    $('age').textContent = age();
    const { miss, bad } = check();
    root.querySelectorAll('[data-f]').forEach(x => {
      x.classList.toggle('todo', miss.some(m => m[0] === x.dataset.f));
      x.classList.toggle('bad', bad.some(m => m[0] === x.dataset.f));
    });
    if (S.note) bad.push(['', S.note]);
    const link = a => `<button type="button" tabindex="-1" data-to="${a[0]}">${esc(a[1])}</button>`;
    $('bad').innerHTML = bad.map(link).join('');
    $('miss').innerHTML = miss.length ? '未填：' + miss.map(link).join('') : bad.length ? '' : '都填好了';
    $('sp-n').textContent = S.les.length ? '已選 ' + S.les.length + ' 件檢體' : '';
    root.querySelectorAll('[data-g="doc"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === val('doctor')));
  }
  // Tab 只停在可以填的格子；性別、付費方式、病理級別整組算一格（停在已選的那顆，沒選就第一顆），其他按鈕用滑鼠點
  const GROUPS = ['sex', 'pay', 'level'];
  const groupStop = g => root.querySelector(`[data-g="${g}"][aria-pressed="true"]`) || root.querySelector(`[data-g="${g}"]`);
  function tabTo(from, step) {
    const stops = [...$('form').querySelectorAll('input, textarea, [data-f="sex"], [data-f="pay"], [data-f="level"]')].filter(x => !x.disabled && x.getClientRects().length);
    let i = stops.findIndex(x => x.contains(from));
    // 從略過的按鈕按 Tab：到畫面順序上的下一格或上一格
    if (i < 0) { const after = stops.findIndex(x => from.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING); i = after < 0 ? (step > 0 ? stops.length - 1 : stops.length) : (step > 0 ? after - 1 : after); }
    const x = stops[(i + step + stops.length) % stops.length], el = x.dataset.f ? groupStop(x.dataset.f) : x;
    el.focus(); if (el.matches('input')) el.select(); // 長文字不全選，免得一打字就整段不見
  }
  function draw() {
    const l = cur(), org = l && P.site(l).org;
    root.querySelectorAll('#form .chip[data-g]').forEach(b => {
      const { g, v } = b.dataset;
      let on, dis = false;
      if (g in S.sel) on = S.sel[g] === v;
      else if (g === 'tab') on = S.tab === v;
      else if (g === 'ind') on = S.ind.includes(v);
      else if (g.startsWith('align-')) on = alignOf(g.slice(6)) === v;
      else if (g === 'doc') return;
      else {
        on = !!l && l[g] === v;
        if (g !== 'loc') dis = !l || (g === 'kind' && !P.KINDS[v].on.includes(org)) || (g === 'wall' && org !== 'sto') || (g === 'cm' && !P.hasSize(l)) ||
          ((g === 'paris' || g === 'nice') && !['polyp', 'mal', 'eml'].includes(l.kind)) || (g === 'forrest' && l.kind !== 'ulcer') || (g === 'tx' && !P.txOk(l).includes(v));
      }
      b.setAttribute('aria-pressed', !!on); b.disabled = dis;
    });
    GROUPS.forEach(g => { const l = [...root.querySelectorAll(`[data-g="${g}"]`)], to = groupStop(g); l.forEach(b => { b.tabIndex = b === to ? 0 : -1; }); });
    root.querySelectorAll('[data-pane]').forEach(p => p.classList.toggle('off', p.dataset.pane !== S.tab));
    $('cm').disabled = !l || !P.hasSize(l);
    if (root.activeElement !== $('cm')) $('cm').value = l ? l.cm : '';
    $('list').innerHTML = S.les.map((x, i) => `<div class="li${i === S.cur ? ' on' : ''}"><button type="button" tabindex="-1" class="go" data-go="${i}"><b>${P.letter(i)}</b>${P.label(x).split('・').map(w => `<span style="white-space:${w.length > 20 ? 'normal' : 'nowrap'}">${esc(w)}</span>`).join('・<wbr>')}</button>` +
      `<button type="button" tabindex="-1" class="del" data-del="${i}" aria-label="刪除檢體 ${P.letter(i)}">刪除</button></div>`).join('');
    refresh();
  }

  $('form').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (b.id === 'sp-open') { const open = $('sp').hidden; $('sp').hidden = !open; b.setAttribute('aria-expanded', open); return; }
    if (b.id === 'guide') { guide(); return; }
    if (d.today) { $(d.today).value = now(); refresh(); return; }
    if (d.re) { S.own[d.re] = false; $(d.re).value = S.auto[d.re]; refresh(); return; }
    if (d.go) { S.cur = +d.go; S.edit = true; S.tab = P.site(cur()).tab; draw(); return; }
    if (d.del) { keep(); S.les.splice(+d.del, 1); S.cur = -1; S.edit = false; fill(); draw(); return; }
    if (b.id === 'more') { S.cur = -1; S.edit = false; draw(); return; }
    if (!d.g) return;
    if (d.g === 'doc') { $('doctor').value = d.v; store.set('doctor', d.v); refresh(); return; }
    if (d.g === 'tab') { S.tab = d.v; if (cur() && P.site(cur()).tab !== d.v) { S.cur = -1; S.edit = false; } draw(); return; }
    if (d.g === 'ind') { S.ind = S.ind.includes(d.v) ? S.ind.filter(x => x !== d.v) : S.ind.concat(d.v); fill(); draw(); return; }
    if (d.g.startsWith('align-')) { align[d.g.slice(6)] = d.v; store.set('align', align); draw(); return; }
    if (d.g in S.sel) {
      if (e.detail === 0 && S.sel[d.g] === d.v) { if (d.g === 'level') S.lvOwn = true; next(d.g); return; } // 鍵盤在已選的那顆按 Enter 是確認，不是取消
      S.sel[d.g] = S.sel[d.g] === d.v ? '' : d.v;
      if (d.g === 'level') S.lvOwn = !!S.sel.level;
      draw();
      if (e.detail === 0 && S.sel[d.g]) next(d.g); // 用鍵盤選好就往下一格；滑鼠點選不搶焦點
      return;
    }
    pick(d.g, d.v);
  });

  $('form').addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'cm') { if (cur()) { cur().cm = el.value.trim(); fill(); draw(); } return; }
    if (LONG.includes(el.id)) S.own[el.id] = !!el.value.trim() && el.value !== S.auto[el.id];
    if (el.id === 'pid' && !e.isComposing) {
      const p = el.selectionStart;
      el.value = el.value.toUpperCase(); el.setSelectionRange(p, p);
      const m = /^[A-Z]([1289])\d{8}$/.exec(el.value.trim());
      if (m && !S.sel.sex) { S.sel.sex = m[1] === '1' || m[1] === '8' ? 'male' : 'female'; draw(); return; }
    }
    refresh();
  });
  $('form').addEventListener('compositionend', refresh);
  $('form').addEventListener('change', e => {
    const id = e.target.id;
    if (DAYS.some(d => d[0] === id)) { const d = parseDate(val(id)); if (d) e.target.value = d.join('/'); refresh(); }
    if (['hosp', 'doctor'].includes(id)) store.set(id, val(id));
  });
  $('form').addEventListener('keydown', e => {
    // 注音選字的 Enter 不可以跳欄
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    if (!e.target.matches('input')) return;
    e.preventDefault();
    if (INPUTS.includes(e.target.id)) next(e.target.id);
  });
  $('form').addEventListener('keydown', e => {
    if (e.key !== 'Tab' || e.isComposing || e.keyCode === 229 || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault(); tabTo(e.target, e.shiftKey ? -1 : 1);
  });
  // 性別、付費方式、病理級別：左右鍵在同一組裡移動
  $('form').addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], b = e.target.closest('.wide .chip, .lv .chip');
    if (!step || !b) return;
    e.preventDefault();
    const all = [...b.parentNode.children], n = all[all.indexOf(b) + step];
    if (n) n.focus();
  });
  root.querySelector('.status').addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (b && b.dataset.to) goTo(b.dataset.to); });

  /* ---------- 病理分級說明 ---------- */
  /* 詞語不跨行：在頓號後才換行，一個項目一塊 */
  const words = t => t.split(/(?<=、)/).map(w => `<span class="w">${w}</span>`).join('');
  function guide() {
    $('gd-body').innerHTML = window.PATHLEVELS.map(([code, lv, name, gi, more]) => `<div class="gl${S.sel.level === code ? ' on' : ''}"><h3>${lv}<span>${code}</span><span>${name}</span></h3>` +
      `<div><p class="gi">${words(gi)}</p>${more ? `<p>${words(more)}</p>` : ''}</div><button type="button" class="btn" data-lv="${code}" aria-label="選${lv}">${S.sel.level === code ? '已選' : '選這一級'}</button></div>`).join('');
    $('gd').showModal(); $('gd-body').scrollTop = 0; $('gd-body').focus();
  }
  $('gd-body').addEventListener('click', e => {
    const b = e.target.closest('[data-lv]'); if (!b) return;
    S.sel.level = b.dataset.lv; S.lvOwn = true; draw(); $('gd').close(); goTo('level');
  });
  $('gd-no').addEventListener('click', () => $('gd').close());
  // 點視窗外面關閉；貼上報告的視窗不這樣做，免得貼好的文字不見
  $('gd').addEventListener('click', e => { if (e.target === $('gd')) $('gd').close(); });

  /* ---------- 新的一張與復原 ---------- */
  let last = null;
  const snap = () => JSON.stringify({ S, v: INPUTS.map(id => $(id).value) });
  const put = o => { S = o.S; INPUTS.forEach((id, i) => { $(id).value = o.v[i]; }); draw(); };
  const keep = () => { last = snap(); $('undo').disabled = false; };
  function blank() {
    const d = { hosp: store.get('hosp', '木子澄安診所'), doctor: store.get('doctor', '林彥廷'), visit: now(), send: now() };
    put({ S: { sel: { pay: '', sex: '', level: '' }, les: [], cur: -1, edit: false, tab: S ? S.tab : 'egd', ind: [], auto: {}, own: {}, lvOwn: false, note: '', day: now() }, v: INPUTS.map(id => d[id] || '') });
  }
  $('new').addEventListener('click', () => { keep(); blank(); $('p-body').scrollTop = 0; $('name').focus(); });
  $('undo').addEventListener('click', () => { if (last) put(JSON.parse(last)); last = null; $('undo').disabled = true; });

  /* ---------- 貼上報告 ---------- */
  $('paste').addEventListener('click', () => { $('ps-text').value = ''; $('ps-msg').textContent = ''; $('ps').showModal(); $('ps-text').focus(); });
  $('ps-no').addEventListener('click', () => $('ps').close());
  $('ps-ok').addEventListener('click', () => {
    const r = P.read($('ps-text').value);
    if (!r.les.length) {
      $('ps-msg').textContent = r.missed.length ? '有取檢體的病灶認不出部位或種類，請用快選填寫' : r.lost ? '報告寫檢體沒有取回，沒有可帶入的檢體' : '沒有讀到切片或切除的病灶';
      return;
    }
    keep();
    S.les = S.les.concat(r.les); S.cur = -1; S.edit = false; S.tab = P.site(r.les[0]).tab;
    r.ind.forEach(x => { x = x.replace(/\.$/, ''); if (!S.ind.includes(x)) S.ind.push(x); });
    S.note = [r.missed.length && `報告有 ${r.missed.length} 處檢體沒認出來，請用快選補上`, r.lost && `${r.lost} 處檢體沒有取回，未帶入`].filter(Boolean).join('、');
    fill(); draw(); $('ps').close();
  });

  /* ---------- 對位 ---------- */
  const CAL = ['tlx', 'tly', 'brx', 'bry'];
  let cal = store.get('cal', {});
  CAL.forEach(k => {
    $(k).value = cal[k] || 0;
    $(k).addEventListener('input', () => { const n = parseFloat($(k).value); cal[k] = Number.isFinite(n) ? Math.max(-20, Math.min(20, n)) : 0; store.set('cal', cal); });
  });
  $('cal-open').addEventListener('click', () => {
    const open = $('cal').hidden; $('cal').hidden = !open; $('cal-open').setAttribute('aria-expanded', open);
  });
  // 左上角與右下角各自要移動的量，中間按比例內插（位移與縮放一起修正），再加固定下移量
  const moved = (x, y) => {
    const g = k => cal[k] || 0, u = (x - FRAME.x0) / (FRAME.x1 - FRAME.x0), v = (y - FRAME.y0) / (FRAME.y1 - FRAME.y0);
    return [x + g('tlx') + (g('brx') - g('tlx')) * u, y + DOWN + g('tly') + (g('bry') - g('tly')) * v];
  };

  /* ---------- 套版：預覽與列印共用，預覽有底稿、不加這台印表機的位移 ---------- */
  function sheet(inner, bg) {
    // @page 邊界 0：瀏覽器不會加上網址與日期的頁首頁尾
    return `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="UTF-8"><title>病理組織檢查委託單</title><style>
@page{size:A4 portrait;margin:0;}
*{box-sizing:border-box;}
html,body{margin:0;padding:0;background:#fff;}
.pg{position:relative;width:210mm;height:296.8mm;overflow:hidden;color:#000;font-family:${FONT};}
.t{position:absolute;white-space:pre;display:flex;align-items:center;padding:0 .7mm;line-height:1.2;}
.t.num{padding:0;}
.t.area{display:block;white-space:pre-wrap;overflow-wrap:break-word;overflow:hidden;line-height:${LH};}
svg{position:absolute;left:0;top:0;width:210mm;height:297mm;}
</style></head><body><div class="pg">${bg ? `<img src="${bg}" alt="" style="position:absolute;left:0;top:0;width:210mm;height:297mm">` : ''}${inner}</div></body></html>`;
  }
  const JUST = { left: 'flex-start', center: 'center', right: 'flex-end' };
  function content(at) {
    const v = values(), sel = Object.values(S.sel);
    const t = FIELDS.filter(f => v[f.id].trim()).map(f => {
      const [x, y] = at(f.x, f.y), a = f.align || (LONG.includes(f.id) ? alignOf(f.id) : 'left'), text = f.area ? v[f.id] : v[f.id].trim();
      return `<div class="t${f.num ? ' num' : ''}${f.area ? ' area' : ''}" data-id="${f.id}" style="left:${x.toFixed(2)}mm;top:${y.toFixed(2)}mm;width:${f.w}mm;height:${f.h}mm;` +
        `${f.area ? 'text-align:' + a : 'justify-content:' + JUST[a]};font-size:${fit(f, text).s}mm">${esc(text)}</div>`;
    }).join('');
    const k = CHECKS.filter(c => sel.includes(c.id)).map(c => { const [cx, cy] = at(c.cx, c.cy); return tick({ ...c, cx, cy }); }).join('');
    return t + `<svg viewBox="0 0 210 297">${k}</svg>`;
  }
  const printHtml = () => sheet(content(moved));
  const previewHtml = () => sheet(content((x, y) => [x, y]), new URL((typeof BASE === 'string' ? BASE : '') + 'path/form.png', document.baseURI).href);
  // 對位頁：四個外框角的十字，加上每個勾選框
  function calHtml() {
    const cross = [[FRAME.x0, FRAME.y0], [FRAME.x1, FRAME.y0], [FRAME.x0, FRAME.y1], [FRAME.x1, FRAME.y1]].map(([a, b]) => {
      const [x, y] = moved(a, b); return `<path d="M${x - 5} ${y}H${x + 5}M${x} ${y - 5}V${y + 5}"/>`;
    }).join('');
    const boxes = CHECKS.map(c => { const [x, y] = moved(c.cx, c.cy); return `<rect x="${x - c.s / 2}" y="${y - c.s / 2}" width="${c.s}" height="${c.s}"/>`; }).join('');
    return sheet(`<svg viewBox="0 0 210 297" fill="none" stroke="#000" stroke-width=".2">${cross}${boxes}</svg>`);
  }
  function print(html) {
    const old = $('path-print'); if (old) old.remove();
    const f = document.createElement('iframe');
    f.id = 'path-print'; f.title = '列印內容';
    f.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:1200px;border:0;';
    $('pv').appendChild(f);
    const d = f.contentWindow.document;
    d.open(); d.write(html); d.close();
    setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); }, 80);
  }

  /* ---------- 預覽列印 ---------- */
  function zoom() {
    const w = 210 * mm, z = Math.max(0.5, Math.min(1.45, ($('pv-body').clientWidth - 32) / w));
    $('pv-frame').style.transform = `scale(${z})`;
    $('pv-wrap').style.width = w * z + 'px'; $('pv-wrap').style.height = 297 * mm * z + 'px';
  }
  function preview() {
    const { miss, bad } = check();
    $('pv-msg').textContent = [bad.map(a => a[1]).join('、'), miss.length && '未填：' + miss.map(a => a[1]).join('、')].filter(Boolean).join('　');
    if (!$('pv').open) $('pv').showModal();
    const d = $('pv-frame').contentWindow.document;
    d.open(); d.write(previewHtml()); d.close();
    zoom(); $('pv-body').scrollTop = 0; $('print').focus();
  }
  $('preview').addEventListener('click', preview);
  $('back').addEventListener('click', () => $('pv').close());
  $('print').addEventListener('click', () => print(printHtml()));
  $('cal-print').addEventListener('click', () => print(calHtml()));
  window.addEventListener('resize', () => { if ($('pv').open) zoom(); });

  /* ---------- 工作台呼叫（hub.js） ---------- */
  const DLG = ['pv', 'ps', 'gd'];
  // Ctrl＋P 會印出輸入畫面，改成開預覽；已在預覽就直接列印
  window.PATH_PRINT = () => { if ($('pv').open) print(printHtml()); else if (!DLG.some(d => $(d).open)) preview(); };
  // 切到這個分頁：還沒填姓名就把游標放進姓名；平板會跳出鍵盤，不搶
  window.PATH_FOCUS = () => {
    if (DLG.some(d => $(d).open)) return;
    // 工作台隔夜沒關：空白的單子換成當天日期，已經開始填的不動
    if (S.day !== now() && !['name', 'pid', 'birth', 'card', 'chart'].concat(LONG).some(val) && !S.les.length) blank();
    (matchMedia('(pointer:coarse)').matches || val('name') ? $('p-body') : $('name')).focus({ preventScroll: true });
  };
  // Esc：在輸入欄裡先離開欄位，傳回 true；其他情況交給工作台
  window.PATH_BACK = () => {
    const a = root.activeElement;
    if (!a || !a.matches('input, textarea')) return false;
    a.blur(); $('p-body').focus({ preventScroll: true }); return true;
  };
  // 離開這個分頁時關掉開著的視窗，否則其他分頁會被擋住不能點
  window.PATH_LEAVE = () => DLG.forEach(d => { if ($(d).open) $(d).close(); });
  // 視窗開著時 Esc 只關這個視窗
  DLG.forEach(d => $(d).addEventListener('keydown', e => {
    if (!e.ctrlKey && !e.metaKey && !e.altKey) e.stopPropagation(); // ? 和 / 不要在視窗後面打開工作台的說明與搜尋
    if (e.key !== 'Escape' || e.isComposing || e.keyCode === 229) return;
    e.preventDefault(); $(d).close();
  }));

  blank();
  window.PATHFORM = { printHtml, previewHtml, calHtml, FIELDS, CHECKS, pidOk, parseDate, refresh };
})();
