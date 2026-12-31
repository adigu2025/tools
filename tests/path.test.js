/* 病理委託單情境測試：在真正的工作台裡照填單順序操作，檢查帶出的文字、必填標示、快選折疊、分級說明與套印位置。
   用法（在 tools 資料夾）：
     node tests/path.test.js            全部跑一次，列出沒過的項目
     node tests/path.test.js --all      連通過的項目也列出來
   資料都是假的。修錯之前先在這裡加一個會失敗的案例。全部通過時最後一行是「全部通過」。 */
const { run } = require('./drlin-page.js');

// ── 以下整個函式在頁面裡執行 ──
async function probe(D) {
  const res = [];
  for (let i = 0; i < 100 && !window.PATHFORM; i++) await new Promise(k => setTimeout(k, 100));
  const R = PATH_ROOT, $ = id => R.getElementById(id), q = s => R.querySelector(s), all = s => [...R.querySelectorAll(s)];
  const T = (name, cond, got) => res.push(cond ? [1, name] : [0, name, String(got === undefined ? '' : got)]);
  const set = (id, s) => { $(id).value = s; $(id).dispatchEvent(new InputEvent('input', { bubbles: true })); $(id).dispatchEvent(new Event('change', { bubbles: true })); };
  const B = (g, v) => q(`[data-pane]:not(.off) [data-g="${g}"][data-v="${v}"]`) || q(`#form [data-g="${g}"][data-v="${v}"]`);
  const c = (g, v) => B(g, v).click();
  const on = (g, v) => B(g, v).getAttribute('aria-pressed') === 'true';
  const box = id => q(`[data-f="${id}"]`);
  const press = (k, o, el) => { const e = new KeyboardEvent('keydown', { key: k, code: /^[a-z]$/i.test(k) ? 'Key' + k.toUpperCase() : k, bubbles: true, composed: true, cancelable: true, ...o }); (el || R.activeElement || D.body).dispatchEvent(e); return e; };
  const at = () => { const a = R.activeElement; return a ? (a.closest('[data-f]') ? a.closest('[data-f]').dataset.f : a.id) : ''; };

  // 入口
  openCover(); press('p', {}, D.body); T('封面單按 P 不會開啟（一律 Alt＋P）', !cover.hidden);
  press('p', { altKey: true }, D.body);
  T('封面按 Alt＋P 開啟', main.dataset.view === 'path' && cover.hidden && $('p-wrap').checkVisibility(), main.dataset.view);
  T('打開後游標在姓名', at() === 'name', at());
  setView('calc'); press('p', { altKey: true }, D.body); T('Alt＋P 在別頁也能開', main.dataset.view === 'path');
  openCover(); D.querySelector('.cv-us-btn[data-act="p:form"]').click(); T('封面按鈕開啟', main.dataset.view === 'path' && cover.hidden);
  press('Escape'); T('Esc 先離開輸入欄', at() === 'p-body' && cover.hidden, at());
  press('Escape'); T('再按 Esc 回封面，焦點在病理委託單', !cover.hidden && D.activeElement.dataset.act === 'p:form'); setView('path');

  // 必填標示與折疊
  const ids = ['name', 'pid', 'birth', 'sex', 'pay', 'card', 'chart', 'doctor', 'visit', 'send', 'hosp', 'level', 'origin', 'dx', 'history', 'findings'];
  T('必填欄位都有標示', ids.every(i => box(i) && box(i).classList.contains('need')), ids.filter(i => !box(i) || !box(i).classList.contains('need')));
  T('就醫科別與床號不標必填', ['dept', 'bed'].every(i => box(i) && !box(i).classList.contains('need')));
  T('未填與已填看得出來', box('name').classList.contains('todo') && !box('hosp').classList.contains('todo'));
  T('快選清單預設折疊', $('sp').hidden && $('sp-open').getAttribute('aria-expanded') === 'false');
  const h0 = $('sp-open').getBoundingClientRect().top; $('sp-open').click();
  T('點一下展開，標題不移動', !$('sp').hidden && $('sp-open').getBoundingClientRect().top === h0);
  $('sp-open').click(); T('再點一下收合', $('sp').hidden);

  // 病理級別按鈕：級別與醫令代碼同一列，沒有其他說明
  T('級別按鈕只有級別與代碼', all('[data-g=level]').map(b => b.textContent.replace(/\s/g, '')).join() === '第一級25001C,第二級25002C,第三級25003C,第四級25004C,第五級25024C,第六級25025C', all('[data-g=level]').map(b => b.textContent).join());
  T('級別與代碼在同一列，沒有超出按鈕', all('[data-g=level]').every(b => { const [x, y] = [b.querySelector('b'), b.querySelector('span')].map(e => e.getBoundingClientRect()), o = b.getBoundingClientRect(); return x.right <= y.left && y.top < x.bottom && y.bottom > x.top && y.right <= o.right && o.height <= 44; }));

  // 對齊：四格都預設置中
  T('四個長欄位預設置中', ['origin', 'dx', 'history', 'findings'].every(i => on('align-' + i, 'center') && $(i).style.textAlign === 'center'));

  // Tab 只在可以填的格子之間移動；性別、付費、級別整組算一格
  const ORDER = ['name', 'pid', 'birth', 'sex', 'pay', 'card', 'chart', 'doctor', 'visit', 'send', 'hosp', 'dept', 'bed', 'level', 'origin', 'dx', 'history', 'findings'];
  const walk = o => ORDER.map(() => { press('Tab', o); return at(); }).join();
  $('name').focus(); const w1 = walk(); T('Tab 依序走過每一格再回到姓名', w1 === ORDER.slice(1).concat('name').join(), w1);
  const w2 = walk({ shiftKey: true }); T('Shift＋Tab 反方向', w2 === ORDER.slice().reverse().join(), w2);
  T('不是空格的按鈕都不接 Tab', all('#form button').filter(b => b.tabIndex >= 0).every(b => ['sex', 'pay', 'level'].includes(b.dataset.g)), all('#form button').filter(b => b.tabIndex >= 0).map(b => b.id || b.dataset.g).join());
  T('一組只有一顆接 Tab', ['sex', 'pay', 'level'].every(g => all(`[data-g=${g}]`).filter(b => b.tabIndex === 0).length === 1));
  B('align-dx', 'center').focus(); press('Tab'); T('點過對齊再按 Tab 到該欄文字', at() === 'dx' && R.activeElement.id === 'dx', at());
  $('guide').focus(); press('Tab'); T('分級說明按 Tab 到級別', at() === 'level', at());
  $('name').focus(); press('Tab', { isComposing: true }); T('注音選字的 Tab 不跳欄', at() === 'name', at());
  B('level', '25003C').click(); B('level', '25003C').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
  T('已選的級別按 Enter 不會取消', on('level', '25003C')); $('new').click();

  // 工作台隔夜沒關：空白的單子換成當天日期，填到一半的不動
  const RD = Date, later = n => { window.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + n * 864e5); } }; };
  const roc = t => [t.getFullYear() - 1911, t.getMonth() + 1, t.getDate()].join('/');
  later(1); setView('calc'); setView('path'); T('隔天打開，日期換成當天', $('visit').value === roc(new RD(RD.now() + 864e5)) && $('send').value === $('visit').value, $('visit').value);
  set('name', '王測試'); later(2); setView('calc'); setView('path'); T('填到一半的單子不會被清掉', $('name').value === '王測試' && $('visit').value === roc(new RD(RD.now() + 864e5)), $('visit').value);
  window.Date = RD; $('new').click();

  // 基本資料
  const n = new Date(), td = [n.getFullYear() - 1911, n.getMonth() + 1, n.getDate()].join('/');
  T('日期預設今天', $('visit').value === td && $('send').value === td);
  for (const [s, w] of [['0680512', '68/5/12'], ['680512', '68/5/12'], ['1000203', '100/2/3'], ['19790512', '68/5/12'], ['1979/5/12', '68/5/12'], ['100.12.31', '100/12/31']]) { set('birth', s); T('生日 ' + s, $('birth').value === w, $('birth').value); }
  set('birth', '681332'); T('錯誤日期有提示，欄位標紅', /出生日期不正確/.test($('bad').textContent) && box('birth').classList.contains('bad'));
  set('birth', '680512'); T('年齡', /^\d+ 歲$/.test($('age').textContent));
  set('pid', 'A123456788'); T('身分證檢查碼', /身分證/.test($('bad').textContent) && box('pid').classList.contains('bad'));
  $('name').focus(); q('#bad [data-to="pid"]').click(); T('點提示跳到該欄', at() === 'pid', at());
  set('pid', 'a123456789'); T('身分證轉大寫並帶性別', $('pid').value === 'A123456789' && on('sex', 'male') && !$('bad').textContent, $('bad').textContent);
  c('pay', 'nhi'); c('pay', 'self'); T('付費方式單選', !on('pay', 'nhi') && on('pay', 'self')); c('pay', 'nhi');

  // Enter 一路填下去
  $('name').focus(); press('Enter', { isComposing: true }); T('注音選字的 Enter 不跳欄', at() === 'name', at());
  set('name', '王測試'); press('Enter'); T('Enter 跳過已填的欄位到卡序', at() === 'card', at());
  set('card', '0012'); press('Enter'); T('下一格是病歷號碼', at() === 'chart', at());
  set('chart', '0001234'); press('Enter'); T('接著是病理級別', at() === 'level', at());
  press('ArrowRight'); T('右鍵移到第二級', R.activeElement.dataset.v === '25002C'); press('ArrowLeft');
  B('level', '25004C').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 })); T('鍵盤選級別後到組織由來', on('level', '25004C') && at() === 'origin', at());

  // 分級說明
  $('guide').click(); T('分級說明開啟，六級都有', $('gd').open && all('.gl').length === 6 && all('.gl.on').length === 1);
  T('說明視窗在畫面內', (r => r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth)($('gd').getBoundingClientRect()));
  /* 詞語不跨行：每個項目各自一塊，整塊不可跨兩行 */
  T('分級說明的項目不會斷在詞中間', (() => { const it = all('#gd-body .gl p .w'); return it.length > 100 && it.every(x => x.getClientRects().length === 1 && x.getBoundingClientRect().height < 40); })());
  T('說明沒有寫成「息肉」', !/息肉/.test($('gd-body').textContent));
  press('?', {}, $('gd-body')); T('視窗開著時不會打開快捷鍵說明', keysModal.hidden);
  press('Escape', {}, $('gd-body')); T('Esc 只關說明', !$('gd').open && cover.hidden);
  $('guide').click(); q('[data-lv="25003C"]').click(); T('在說明裡選級別', !$('gd').open && on('level', '25003C') && all('[data-g=level][aria-pressed=true]').length === 1 && at() === 'level', at());

  // 快選
  $('new').click(); set('name', '王測試'); set('pid', 'A123456789'); set('birth', '680512'); c('pay', 'nhi'); set('card', '0012'); set('chart', '0001234');
  $('sp-open').click(); c('loc', 'antrum'); c('kind', 'ulcer'); c('wall', 'lesser curvature side'); c('cm', '0.8');
  T('單件潰瘍', $('origin').value === 'Stomach, antrum, lesser curvature side' && $('dx').value === 'Gastric ulcer' && $('findings').value === 'One ulcer around 0.8cm at antrum, lesser curvature side, s/p biopsy.', $('findings').value);
  T('級別自動帶第四級', on('level', '25004C'));
  c('tab', 'cfs'); c('loc', 'S-colon'); c('kind', 'polyp'); c('cm', '0.5'); c('paris', '0-Is'); c('nice', 'NICE 2'); c('tx', 'cold snare polypectomy');
  T('兩件檢體有編號', /^\(A\) Stomach.*; \(B\) Colon, sigmoid$/.test($('origin').value) && /\(B\) One 0.5cm Paris 0-Is NICE 2 polypoid lesion at S-colon, s\/p cold snare/.test($('findings').value), $('findings').value);
  $('sp-open').click(); T('收合後看得到件數', $('sp-n').textContent === '已選 2 件檢體' && $('sp-n').checkVisibility(), $('sp-n').textContent);
  c('ind', 'polyp surveillance'); T('檢查原因帶病歷摘要', $('history').value === 'Indication: polyp surveillance.');
  set('dx', '手改'); c('loc', 'rectum'); c('kind', 'polyp'); c('tx', 'biopsy'); T('手改不被蓋掉', $('dx').value === '手改' && /rectum/i.test($('origin').value));
  q('[data-re=dx]').click(); T('換回快選文字', /Gastric ulcer/.test($('dx').value) && /Rectal polyp/.test($('dx').value));
  q('[data-go="1"]').click(); c('loc', 'T-colon'); T('點清單可改部位', /transverse/.test($('origin').value) && !/sigmoid/.test($('origin').value) && all('.li').length === 3);
  c('align-origin', 'left'); c('align-history', 'right');
  T('對齊方式存在這台電腦', localStorage.getItem('pathform-align') === '{"origin":"left","history":"right"}', localStorage.getItem('pathform-align'));
  T('都填好了，沒有未填標示', $('miss').textContent === '都填好了' && !all('.todo').length, $('miss').textContent);
  $('card').focus(); press('Enter'); T('都填好後 Enter 到預覽列印', at() === 'preview', at());

  // 預覽與套印
  press('p', { ctrlKey: true }); await new Promise(k => setTimeout(k, 600));
  const d = $('pv-frame').contentWindow.document, g = (doc, i) => doc.querySelector(`[data-id=${i}]`), pd = new DOMParser().parseFromString(PATHFORM.printHtml(), 'text/html');
  T('Ctrl＋P 開預覽', $('pv').open);
  T('底稿圖片載得到', d.querySelector('img') && d.querySelector('img').naturalWidth > 0, d.querySelector('img') && d.querySelector('img').src);
  T('列印沒有底稿', !pd.querySelector('img'));
  T('列印全部下移 2mm', [...pd.querySelectorAll('.t')].every(e => Math.abs(parseFloat(e.style.top) - parseFloat(g(d, e.dataset.id).style.top) - 2) < 0.011));
  const y = h => +/<path d="M[\d.]+ ([\d.]+)/.exec(h)[1]; T('勾也下移 2mm', Math.abs(y(PATHFORM.printHtml()) - y(PATHFORM.previewHtml()) - 2) < 0.011);
  T('診所與醫師 4.7mm 置中', ['hosp', 'doctor'].every(i => g(pd, i).style.fontSize === '4.7mm' && g(pd, i).style.justifyContent === 'center'));
  T('姓名、身分證、卡序、病歷號碼置中', ['name', 'pid', 'card', 'chart'].every(i => g(pd, i).style.justifyContent === 'center'));
  T('長文字對齊方式有套用', g(pd, 'origin').style.justifyContent === 'flex-start' && g(pd, 'history').style.textAlign === 'right' && g(pd, 'dx').style.justifyContent === 'center' && g(pd, 'findings').style.textAlign === 'center');
  setView('calc'); T('切到別頁會關掉預覽', !$('pv').open); setView('path');

  // 新的一張、復原、貼上報告
  $('new').click(); T('新的一張保留對齊方式', on('align-origin', 'left') && on('align-history', 'right') && on('align-dx', 'center')); T('新的一張', !$('name').value && !$('origin').value && !q('.li') && $('hosp').value === '木子澄安診所');
  $('undo').click(); T('復原', $('name').value === '王測試' && all('.li').length === 3);
  set('history', '長'.repeat(4000)); T('過長有提示', /病歷摘要字數超出/.test($('bad').textContent) && box('history').classList.contains('bad'));
  $('new').click(); $('paste').click();
  $('ps-text').value = `Indication: health examination; polyp surveillance.
FINDINGS:
1. Colon: One 0.4cm Paris 0-Is NICE 1 polypoid lesion at A-colon, s/p biopsy; One 0.8cm Paris 0-Ip NICE 2 polypoid lesion at S-colon, s/p cold snare polypectomy; One 0.3cm polypoid lesion at T-colon, s/p cold snare polypectomy, specimen not retrieved.
2. Rectum and Anus: Internal hemorrhoid.
IMPRESSION:
1. Colon polyps, s/p biopsy`;
  $('ps-ok').click();
  T('貼報告帶入兩件', !$('ps').open && all('.li').length === 2 && /ascending.*sigmoid/.test($('origin').value) && /1 處檢體沒有取回/.test($('bad').textContent) && /health examination; polyp/.test($('history').value), $('origin').value + '｜' + $('bad').textContent);
  T('病人資料沒有存檔', !/王測試|A1234|antrum/.test(JSON.stringify(localStorage) + JSON.stringify(sessionStorage)));
  T('畫面沒有左右捲動', $('p-body').scrollWidth <= $('p-body').clientWidth, $('p-body').scrollWidth + '／' + $('p-body').clientWidth);
  return res;
}

(async () => {
  let lists;
  try { lists = await run('return (' + probe.toString() + ')(document.real);', [[1366, 768], [1920, 1080]]); } catch (e) { console.log(e.message); process.exit(1); }
  const list = lists.flatMap((l, i) => l.map(x => [x[0], (i ? '1920x1080 ' : '1366x768 ') + x[1], x[2]])), bad = list.filter(x => !x[0]);
  if (process.argv.includes('--all')) list.filter(x => x[0]).forEach(x => console.log('通過　' + x[1]));
  bad.forEach(x => console.log('沒過　' + x[1] + '\n　　　' + x[2]));
  console.log(list.length + ' 項，' + bad.length + ' 項沒過');
  console.log(bad.length ? '有項目沒通過' : '全部通過');
  process.exit(bad.length ? 1 : 0);
})();
