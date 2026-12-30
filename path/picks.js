/* 部位與病灶快選：選項、英文用語、讀報告。
   用詞跟著工作台的胃鏡（tools/drlin/egd.js）與大腸鏡（tools/drlin/cfs.js）報告，那邊改了用詞這裡要一起改。
   只處理文字，不碰畫面。 */
(function () {
  // [畫面文字, 報告用字, 器官, 組織由來的細部位, 發現裡的寫法（空白＝同報告用字）]
  const SITES = {
    egd: [['食道上段', 'upper third', 'eso', 'upper third', 'upper third esophagus'], ['食道中段', 'mid third', 'eso', 'mid third', 'mid third esophagus'],
      ['食道下段', 'lower third', 'eso', 'lower third', 'lower third esophagus'], ['食胃交界', 'EG junction', 'eso', 'EG junction'],
      ['賁門', 'cardia', 'sto', 'cardia'], ['胃底', 'fundus', 'sto', 'fundus'], ['體上', 'high body', 'sto', 'high body'], ['體中', 'mid body', 'sto', 'mid body'],
      ['體下', 'low body', 'sto', 'low body'], ['胃角', 'angularis', 'sto', 'angularis'], ['胃竇', 'antrum', 'sto', 'antrum'], ['幽門', 'pylorus', 'sto', 'pylorus'],
      ['十二指腸球部', 'bulb', 'duo', 'bulb', 'duodenal bulb'], ['十二指腸 D2', '2nd portion', 'duo', '2nd portion', '2nd portion of duodenum']],
    cfs: [['末端迴腸', 'terminal ileum', 'ile', ''], ['盲腸', 'cecum', 'col', 'cecum'], ['升結腸', 'A-colon', 'col', 'ascending'], ['肝彎', 'hepatic flexure', 'col', 'hepatic flexure'],
      ['橫結腸', 'T-colon', 'col', 'transverse'], ['脾彎', 'splenic flexure', 'col', 'splenic flexure'], ['降結腸', 'D-colon', 'col', 'descending'],
      ['降乙交界', 'S-D junction', 'col', 'S-D junction'], ['乙狀結腸', 'S-colon', 'col', 'sigmoid'], ['直腸', 'rectum', 'rec', ''], ['肛門', 'anus', 'anu', '']],
  };
  const ORGAN = { eso: ['Esophagus', 'Esophageal'], sto: ['Stomach', 'Gastric'], duo: ['Duodenum', 'Duodenal'], ile: ['Terminal ileum', 'Terminal ileal'],
    col: ['Colon', 'Colon'], rec: ['Rectum', 'Rectal'], anu: ['Anus', 'Anal'] };
  const WALLS = [['前壁', 'anterior wall'], ['後壁', 'posterior wall'], ['大彎', 'greater curvature side'], ['小彎', 'lesser curvature side']];
  const CUT = ['cold snare polypectomy', 'hot snare polypectomy', 'Endoscopic mucosal resection(EMR)', 'en-bloc polypectomy (jumbo forceps)'];
  const TX = [['切片', 'biopsy'], ['Bite-on-bite', 'bite-on-bite biopsy'], ['Cold snare', CUT[0]], ['Hot snare', CUT[1]], ['EMR', CUT[2]], ['Jumbo forceps', CUT[3]]];
  const SIZES = ['0.2', '0.3', '0.4', '0.5', '0.6', '0.8', '1.0', '1.2', '1.5', '2.0'];
  const LOW = ['col', 'rec', 'anu', 'ile'], ALL = ['eso', 'sto', 'duo'].concat(LOW);
  // focal：單顆病灶，有大小；其他是瀰漫性變化，只會切片。dx：臨床診斷；on：可用的器官
  const KINDS = {
    polyp: { zh: '瘜肉', on: ALL, focal: 1, tx: ['biopsy'].concat(CUT), one: 'polyp', many: 'polyps' },
    ulcer: { zh: '潰瘍', on: ALL, focal: 1, tx: ['biopsy'], one: 'ulcer', many: 'ulcers' },
    sml: { zh: '黏膜下病灶', on: ALL, focal: 1, tx: ['biopsy', 'bite-on-bite biopsy'], one: 'submucosal lesion', many: 'submucosal lesions' },
    mal: { zh: '疑似惡性', on: ALL, focal: 1, tx: ['biopsy'].concat(CUT), one: 'lesion, suspect malignancy', many: 'lesions, suspect malignancy' },
    eml: { zh: '黏膜病灶', on: ['eso'], focal: 1, tx: ['biopsy'].concat(CUT), one: 'mucosal lesion', many: 'mucosal lesions' },
    pap: { zh: '乳突瘤', on: ['eso'], focal: 1, tx: ['biopsy'].concat(CUT), one: 'papilloma', many: 'papillomas' },
    esem: { zh: '疑似 Barrett', on: ['eso'], dx: 'Endoscopically suspected esophageal metaplasia' },
    esoph: { zh: '食道炎', on: ['eso'], dx: 'Esophagitis' },
    can: { zh: '念珠菌', on: ['eso'], dx: 'Suspect esophageal candidiasis' },
    hsv: { zh: 'HSV／CMV', on: ['eso'], dx: 'Suspect atypical esophageal infection (HSV/CMV)' },
    eoe: { zh: '嗜伊紅性', on: ['eso'], dx: 'Suspect eosinophilic esophagitis' },
    gas: { zh: '慢性胃炎', on: ['sto'], dx: 'Chronic gastritis' },
    atr: { zh: '萎縮性胃炎', on: ['sto'], dx: 'Atrophic gastritis' },
    im: { zh: '腸化生', on: ['sto'], dx: 'Chronic gastritis with suspicious intestinal metaplasia' },
    ero: { zh: '胃糜爛', on: ['sto'], dx: 'Gastric erosions' },
    nod: { zh: '胃竇結節', on: ['sto'], dx: 'Antral nodularity' },
    xan: { zh: '黃斑瘤', on: ['sto'], dx: 'Gastric xanthoma', size: 1 },
    rug: { zh: '皺襞粗大', on: ['sto'], dx: 'Giant gastric rugae, r/o infiltrative disease' },
    duo: { zh: '十二指腸炎', on: ['duo'], dx: 'Duodenitis' },
    ile: { zh: '迴腸炎', on: ['ile'], dx: 'Ileitis' },
    coli: { zh: '大腸炎', on: ['col', 'rec'], dx: 'Colitis' },
    isc: { zh: '缺血性大腸炎', on: ['col', 'rec'], dx: 'Ischemic colitis' },
    proc: { zh: '直腸炎', on: ['rec'], dx: 'Proctitis' },
  };
  const IND = {
    egd: [['健檢', 'health examination'], ['上腹症狀', 'upper GI symptoms evaluation'], ['潰瘍追蹤', 'follow-up of peptic ulcer'], ['瘜肉追蹤', 'follow-up of gastric polyp'],
      ['除菌後追蹤', 'H. pylori eradication follow-up'], ['胃癌篩檢', 'screening for gastric neoplasm'], ['消化道出血', 'GI bleeding workup'],
      ['吞嚥困難', 'dysphagia evaluation'], ['Barrett 追蹤', "Barrett's esophagus surveillance"]],
    cfs: [['健檢', 'health examination'], ['大腸癌篩檢', 'colorectal cancer screening'], ['瘜肉追蹤', 'polyp surveillance'], ['下消化道出血', 'lower GI bleeding workup'],
      ['排便習慣改變', 'change in bowel habit evaluation'], ['FOBT 陽性', 'positive fecal occult blood test (FOBT)'], ['缺鐵性貧血', 'iron deficiency anemia workup'],
      ['IBD 追蹤', 'IBD follow-up'], ['大腸癌家族史', 'family history of colorectal cancer']],
  };

  // 部位資料；讀報告時可能是「angularis and antrum」這種合寫，部位名稱就照報告的字
  function site(l) {
    for (const tab of ['egd', 'cfs']) { const s = SITES[tab].find(x => x[1] === l.loc); if (s) return { tab, zh: s[0], org: s[2], sub: s[3], at: s[4] || s[1] }; }
    const org = l.org || 'sto';
    return { tab: LOW.includes(org) ? 'cfs' : 'egd', zh: l.loc, org, sub: l.loc, at: l.loc };
  }
  const fresh = loc => ({ loc, kind: '', wall: '', cm: '', paris: '', nice: '', forrest: '', tx: '' });
  const untouched = l => !l.kind && !l.wall && !l.cm && !l.tx;
  const hasSize = l => !!KINDS[l.kind] && !!(KINDS[l.kind].focal || KINDS[l.kind].size);
  const txOk = l => (KINDS[l.kind] ? KINDS[l.kind].tx || ['biopsy'] : TX.map(t => t[1]));
  // 換病灶後，不適用的欄位清掉；只有一種取法就直接填
  function tidy(l) {
    if (l.kind && !hasSize(l)) l.cm = '';
    if (!['polyp', 'mal', 'eml'].includes(l.kind)) l.paris = l.nice = '';
    if (l.kind !== 'ulcer') l.forrest = '';
    const ok = txOk(l);
    if (!ok.includes(l.tx)) l.tx = '';
    if (l.kind && ok.length === 1) l.tx = ok[0];
  }
  const letter = i => (i < 26 ? String.fromCharCode(65 + i) : String(i + 1));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  function origin(ls) {
    const g = [];
    ls.forEach((l, i) => {
      const s = site(l), last = g[g.length - 1];
      const it = { tag: ls.length > 1 ? '(' + letter(i) + ') ' : '', sub: [s.sub, l.wall].filter(Boolean).join(', ') };
      if (last && last.org === s.org) last.it.push(it); else g.push({ org: s.org, it: [it] });
    });
    return g.map(x => {
      const n = ORGAN[x.org][0];
      if (x.it.length === 1) return x.it[0].tag + [n, x.it[0].sub].filter(Boolean).join(', ');
      return x.it.every(i => !i.sub) ? x.it.map(i => i.tag.trim()).join(' ') + ' ' + n : n + ': ' + x.it.map(i => i.tag + (i.sub || n.toLowerCase())).join(', ');
    }).join('; ');
  }
  function dx(ls) {
    const g = [];
    ls.forEach((l, i) => {
      if (!l.kind) return;
      const id = KINDS[l.kind].dx || ORGAN[site(l).org][1] + '|' + l.kind, x = g.find(y => y.id === id);
      if (x) x.at.push(i); else g.push({ id, k: KINDS[l.kind], adj: ORGAN[site(l).org][1], at: [i] });
    });
    return g.map(x => (g.length > 1 ? '(' + x.at.map(letter).join(', ') + ') ' : '') + (x.k.dx || x.adj + ' ' + (x.at.length > 1 ? x.k.many : x.k.one))).join('; ');
  }
  function finding(l) {
    const s = site(l), at = ' at ' + [s.at, l.wall].filter(Boolean).join(', '), cm = l.cm && l.cm + 'cm';
    const words = (...a) => a.filter(Boolean).join(' '), pn = words(l.paris && 'Paris ' + l.paris, l.nice);
    let t = '';
    if (l.kind === 'polyp') t = words('One', cm, pn, 'polypoid lesion') + at;
    else if (l.kind === 'ulcer') t = words('One', l.forrest && 'Forrest ' + l.forrest, 'ulcer', cm && 'around ' + cm) + at;
    else if (l.kind === 'mal') t = words('One', cm, pn, 'lesion') + at + ', suspect malignancy';
    else if (l.kind === 'eml') t = words('One', cm, pn, 'mucosal lesion') + at;
    else if (l.kind && KINDS[l.kind].focal) t = words('One', cm, KINDS[l.kind].one) + at;
    else if (l.kind) t = words(cm && cap(cm), KINDS[l.kind].dx) + at;
    else t = 'Lesion' + at;
    return t + (l.tx ? ', s/p ' + l.tx.replace('Endoscopic mucosal resection(EMR)', 'endoscopic mucosal resection (EMR)') : '') + '.';
  }
  const findings = ls => ls.map((l, i) => (ls.length > 1 ? '(' + letter(i) + ') ' : '') + finding(l)).join(ls.length > 3 ? ' ' : '\n');
  const label = l => [site(l).zh, l.wall && WALLS.find(w => w[1] === l.wall)[0], l.kind ? KINDS[l.kind].zh : '未選病灶', l.cm && l.cm + ' cm', l.tx && TX.find(t => t[1] === l.tx)[0]].filter(Boolean).join('・');
  // 委託單第三級列有肛門瘜肉；其餘胃腸切片與瘜肉切除都在第四級
  const level = ls => (!ls.length ? '' : ls.every(l => site(l).org === 'anu' && l.kind === 'polyp') ? '25003C' : '25004C');

  /* 讀報告：只收有切片或切除的病灶。回傳 { les, ind, lost, missed }
     lost：報告寫沒有回收檢體的顆數；missed：有取檢體、但認不出來的原文 */
  function read(text) {
    const out = { les: [], ind: [], lost: 0, missed: [] };
    const im = /^\s*Indication:\s*(.+)$/m.exec(text);
    if (im) out.ind = im[1].split(/\s*;\s*/).filter(Boolean);
    let body = text; const a = text.search(/FINDINGS:/); if (a > -1) body = text.slice(a + 9);
    const b = body.search(/IMPRESSION:/); if (b > -1) body = body.slice(0, b);
    const locs = SITES.egd.concat(SITES.cfs).map(s => s[1]);
    const parts = body.split(/;|\n|\.\s+(?=[A-Z])/).map(s => s.trim().replace(/^\d+\.\s*/, '').replace(/^(Esophagus|EC junction|Stomach|Duodenum|Terminal ileum|Colon|Rectum and Anus|Others)[^:]{0,30}:\s*/, '')).filter(Boolean);
    parts.forEach(s => {
      // Barrett 的報告不寫 s/p，只寫這一句
      if (/^Biopsy was taken under NBI guidance/.test(s)) { out.les.push({ ...fresh('EG junction'), kind: 'esem', tx: 'biopsy' }); return; }
      const txm = TX.map(t => t[1]).sort((x, y) => y.length - x.length).find(t => s.includes('s/p ' + t));
      if (!txm) return;
      if (/specimen not retrieved/.test(s)) { out.lost++; return; }
      const l = fresh(''), cm = /(\d+(?:\.\d+)?)cm(?! level| from)/.exec(s);
      l.tx = txm; l.cm = cm ? cm[1] : '';
      const over = /(?:NBI, | over )((?:[\w ]+, )*[\w ]+ and [\w ]+?|[\w ]+?)(?=,|\.| was|$)/.exec(s);
      if (/intestinal metaplasia/.test(s)) { l.kind = 'im'; l.loc = over ? over[1] : 'antrum'; }
      else if (/gastric rugae/.test(s)) { l.kind = 'rug'; l.loc = over ? over[1] : ''; }
      else if (/yellow nodules/.test(s)) { l.kind = 'xan'; l.loc = 'fundus'; }
      else if (/columnar\)? metaplasia|Prague|ESEM/i.test(s)) { l.kind = 'esem'; l.loc = 'EG junction'; }
      else {
        const m = /(?: at | along the |in the )(upper third|mid third|lower third)/.exec(s) || locs.map(x => new RegExp(' at (' + x + ')(?![\\w-])').exec(s)).find(Boolean);
        l.loc = m ? m[1] : '';
        l.kind = /candidiasis/.test(s) ? 'can' : /atypical infection/.test(s) ? 'hsv' : /papilloma/.test(s) ? 'pap' : /malignan|cancer|tumor|semi-circumferential/.test(s) ? 'mal'
          : /submucosal lesion/.test(s) ? 'sml' : /mucosal lesion/.test(s) ? 'eml' : /\bulcer/.test(s) ? 'ulcer' : /polypoid lesion/.test(s) ? 'polyp' : '';
        const w = WALLS.find(x => s.includes(', ' + x[1])); if (w) l.wall = w[1];
        const p = /Paris (0-(?:Ip|Isp|Is|IIa|IIb|IIc|III))(?!\w)/.exec(s), n = /NICE [123]/.exec(s), f = /Forrest (Ia|Ib|IIa|IIb|IIc|III)(?!\w)/.exec(s);
        if (p) l.paris = p[1]; if (n) l.nice = n[0]; if (f) l.forrest = f[1];
      }
      if (!l.loc || !l.kind) { out.missed.push(s); return; }
      tidy(l); if (!l.tx) l.tx = txm;
      out.les.push(l);
    });
    return out;
  }
  window.PATHPICK = { SITES, WALLS, TX, SIZES, KINDS, IND, site, fresh, untouched, hasSize, txOk, tidy, letter, origin, dx, findings, label, level, read };
})();
