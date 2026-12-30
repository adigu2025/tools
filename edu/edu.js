/* 工作台的「衛教與表單」分頁：圖卡與列印表單的資料、合併的左側清單、圖卡的縮放與拖曳、單份列印。
   由 index.html 以一般 script 載入，放在工作台主程式（分頁、BASE、recall、main）之後、啟動程式之前；
   表單的預覽區在 forms/view.js（側欄點到表單時由 showItem 呼叫 showForm），列印共用的 loadImg、printImages、printHtml 也在那裡。 */
/* ── 衛教圖卡與列印表單的資料 ──
   衛教依用途分類，同一類再依系列分小節。減重依圖卡角落編號排序（例如「療程 01 至 04」）；其他依同類相鄰排列，圖卡右上只寫簡短標題或疾病分類、不標編號（2026/11/22）。
   清單只在這裡維護一份；側欄名稱原則上用圖卡上的標題，在診間口頭說「點那張」時對得上。
   例外：同意書用簡稱（例如「腸泌素自費同意書」），標題太長的衛教可以另取短名（例如「針劑注意事項」）；側欄名稱以 8 字內為原則。
   每份衛教可以有多頁（pages），每頁可以是兩頁並列的圖（split = 2，列印時拆成兩張 A4）。
   多頁的 A4 衛教與同意書、表單一樣，在表單預覽區把所有頁面一起顯示、捲動看完，不必另外點第 2 頁。
   第 6 欄寫 'A5' 的是 A5 衛教單：圖是整張 A4 直式、內容只在上半頁（210 × 148.5 mm），列印時就是一般 A4 直式，
   紙匣放 A5 紙、長邊先進紙，印出來就是一張 A5。側欄與標題都會註記 A4 或 A5。A5 版面原始檔在 edu-src/a5.html。
   圖卡原始檔：減重門診（A4 橫式）在 edu-src/weight.html，A5 衛教單在 edu-src/a5.html，改文字後重新輸出圖片。 */
const W = p=> BASE + p;
// 「衛教與表單」分頁的分類：衛教圖卡與列印表單合併在同一個側欄，同一類先列衛教、再列表單。
// 2026/12/31 依 YT 要求重排（醫師、護理師都好找），分成三區，block 是側欄上的區塊小標：
//   減重門診自成一區，放最上面（衛教、問卷會一起用到）；
//   「檢查與治療」照病人當天的順序：檢查前須知 → 同意書 → 管藥與紀錄 → 術後與傷口；
//   「疾病與用藥」是看診時說明用的，依器官系統分，用藥、疫苗、示意圖放後面。
// 原「檢查治療衛教」拆成「檢查前須知」「術後與傷口」，「傷口照護」併入後者；「管藥與麻醉」改名「管藥與紀錄」。
// 超過 6 份的分類要用 sec 分小節（tests/edu.test.js 會檢查）；跨分類的同一件事（例如痔瘡）靠搜尋一次找齊，別名在 EDU_WORDS。
const EDU_GROUPS = [
  {key:'weight',   block:'',           label:'減重門診'},
  {key:'exam',     block:'檢查與治療', label:'檢查前須知'},
  {key:'consent',  block:'檢查與治療', label:'同意書'},
  {key:'ctrl',     block:'檢查與治療', label:'管藥與紀錄'},
  {key:'after',    block:'檢查與治療', label:'術後與傷口'},
  {key:'gi',       block:'疾病與用藥', label:'腸胃疾病'},
  {key:'hepato',   block:'疾病與用藥', label:'肝膽疾病'},
  {key:'internal', block:'疾病與用藥', label:'其他內科疾病'},
  {key:'med',      block:'疾病與用藥', label:'用藥'},
  {key:'vaccine',  block:'疾病與用藥', label:'疫苗'},
  // 門診衛教時手繪說明用的解剖線稿（A5，不放頁首、頁尾、QR code、LOGO，YT 明講的例外）
  {key:'anatomy',  block:'疾病與用藥', label:'衛教示意圖'},
];
const svgIcon = d=> `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="width:1em;height:1em;vertical-align:-0.14em;display:inline-block" aria-hidden="true">${d}</svg>`;
const ICON_DOC = svgIcon('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>');
const ICON = {
  assess:   svgIcon('<path d="M5 3v6a4 4 0 0 0 8 0V3"/><path d="M3.5 3H5M13 3h1.5"/><path d="M9 13v2a5 5 0 0 0 9 3"/><circle cx="19" cy="16" r="2.5"/>'),
  path:     svgIcon('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  scope:    svgIcon('<path d="M15 3c-3.9 0-6.5 2.6-6.5 6.5 0 2.5-1 3.2-2.4 4.1C4.7 14.5 3.5 15.6 3.5 18A3 3 0 0 0 9 19.7"/><path d="M9.5 9.5H19a2 2 0 0 1 2 2v3a6 6 0 0 1-6 6h-2"/>'),
  calendar: svgIcon('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  scale:    svgIcon('<path d="M12 4v17M8.5 21h7M4 7l8-2 8 2"/><path d="M4 7l-2 5a2.5 2.5 0 0 0 5 0z"/><path d="M20 7l-2 5a2.5 2.5 0 0 0 5 0z" transform="translate(-1 0)"/>'),
  globe:    svgIcon('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18z"/>'),
  dna:      svgIcon('<path d="M7 3c0 6 10 6 10 12M17 3c0 6-10 6-10 12"/><path d="M7 21c0-2 10-2 10 0M8 7h8M8.5 17h7"/>'),
  light:    svgIcon('<rect x="7" y="2" width="10" height="16" rx="3"/><circle cx="12" cy="6" r="1.3"/><circle cx="12" cy="10" r="1.3"/><circle cx="12" cy="14" r="1.3"/><path d="M12 18v4"/>'),
  syringe:  svgIcon('<path d="M18 2l4 4M20 4l-3.5 3.5"/><path d="M16.5 7.5l-9 9-3 .5.5-3 9-9z"/><path d="M11 7l6 6M9.5 11.5l1.5 1.5M7.5 13.5l1.5 1.5M4.5 19.5L2 22"/>'),
  pill:     svgIcon('<rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M8.5 8.5l7 7"/>'),
  book:     svgIcon('<path d="M12 6.5C10.5 5 8.5 4.5 6 4.5H3v14h3c2.5 0 4.5.5 6 2 1.5-1.5 3.5-2 6-2h3v-14h-3c-2.5 0-4.5.5-6 2z"/><path d="M12 6.5v14"/>'),
  pen:      svgIcon('<path d="M17.5 3.5l3 3"/><path d="M19 8l-3-3L5.5 15.5 4 20l4.5-1.5z"/><path d="M13 7l4 4"/>'),
  bandage:  svgIcon('<rect x="2.5" y="8" width="19" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M10.5 10.5h.01M13.5 13.5h.01M13.5 10.5h.01M10.5 13.5h.01"/>'),
  head:     svgIcon('<path d="M7 20v-3.5A7 7 0 1 1 18.5 11l1.5 3.5h-2v2.5a2 2 0 0 1-2 2h-2V20"/>'),
  us:       svgIcon('<path d="M8 3h8l-1.5 6h-5z"/><path d="M5 14a7 7 0 0 0 14 0"/><path d="M8 14a4 4 0 0 0 8 0"/>'),
  stomach:  svgIcon('<path d="M9 3v3c0 2-2 3-3.5 4.5A6 6 0 0 0 11 20c4 0 8-2.5 8-7 0-3-2-4.5-4.5-4.5-1.5 0-2.5.8-3 2"/><path d="M9 3h3"/>'),
  polyp:    svgIcon('<path d="M3 17c3-1 4-4 9-4s6 3 9 4"/><circle cx="12" cy="9" r="3"/><path d="M12 12v1"/>'),
  germ:     svgIcon('<ellipse cx="12" cy="12" rx="6" ry="4" transform="rotate(-30 12 12)"/><path d="M17 8.5c1.5-1 2.5-1 3.5-.5M7 15.5c-1.5 1-2.5 1-3.5.5M16 6c.5-1.5 1.5-2.5 3-3"/>'),
  snow:     svgIcon('<path d="M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11"/><path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"/>'),
  band:     svgIcon('<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v4M12 18v4"/>'),
  leaf:     svgIcon('<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z"/><path d="M5 19l8-8"/>'),
  liver:    svgIcon('<path d="M3 9c0-3 3-5 8-5 5 0 10 1 10 5 0 5-6 10-11 10-4 0-7-5-7-10z"/><path d="M11 4v8"/>'),
  kidney:   svgIcon('<path d="M14 4c4 0 6 4 6 8s-2 8-6 8c-3 0-4-2-4-4 0-1.5 1-2.5 1-4s-1-2.5-1-4c0-2 1-4 4-4z"/><path d="M10 12H5v8"/>'),
  heart:    svgIcon('<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/><path d="M6 12h3l1.5-3 2 6 1.5-3H18"/>'),
  drop:     svgIcon('<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>'),
  form:     svgIcon('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v2h6V3"/><path d="M8.5 10.5l1.5 1.5 2.5-2.5M14 11h2M8.5 16h7"/>'),
};
// sec：側欄小標，同一小節的項目要相鄰（減重門診的小節同圖卡角落的系列名稱）
const EDU_LIST = [
  // 2026/12/29 減重門診 11 份重新查核並改成 A4 橫式；「肥胖越來越常見」移除，瑞倍適由 A5 改 A4
  ['weight', '療程',     '第一次來減重門診', ICON.assess,   ['img/edu-clinical-assessment.webp']],
  ['weight', '療程',     '減重治療的選擇',   ICON.path,     ['img/edu-treatment-pathway.webp']],
  ['weight', '療程',     '內視鏡減重治療',   ICON.scope,    ['img/edu-endoscopic-treatment.webp']],
  ['weight', '療程',     '回診時程',         ICON.calendar, ['img/edu-follow-up-schedule.webp']],
  ['weight', '認識肥胖', '體重與腰圍標準',   ICON.scale,    ['img/edu-obesity-metabolic-syndrome.webp']],
  ['weight', '認識肥胖', '為什麼會胖？',     ICON.dna,      ['img/edu-obesity-causes.webp']],
  ['weight', '認識肥胖', '何時該開始治療', ICON.light,     ['img/edu-when-to-intervene.webp']],
  ['weight', '用藥',     '減重藥物怎麼選',   ICON.pill,     ['img/edu-medication-options.webp']],
  // 2026/11 由「用藥注意事項」與「針劑注射與保存」合併；瑞倍適服法移到「減重藥物怎麼選」
  // 側欄名稱的例外：圖卡標題仍是「腸泌素針劑怎麼打？」，側欄依 YT 要求寫「針劑注意事項」（2026/11/09）
  ['weight', '用藥',     '針劑注意事項',     ICON.pen,     ['img/edu-glp1-guide-1.webp', 'img/edu-glp1-guide-2.webp']],
  // 2026/11/12：原「腸泌素副作用」A5 併入上面的針劑注意事項第 2 頁並刪除；用藥 03 改成瑞倍適服法與注意事項
  ['weight', '用藥',     '瑞倍適怎麼吃',     ICON.pill,     ['img/edu-rybelsus.webp']],
  // 地中海飲食衛教原本放在列印表單，合併後歸到減重衛教
  ['weight', '飲食',     '減重飲食怎麼吃',   ICON.leaf,     ['img/diet-mediterranean-1.webp', 'img/diet-mediterranean-2.webp']],
  ['exam', '胃鏡與大腸鏡', '胃鏡檢查前須知', ICON.stomach,   ['img/edu-a5-gastroscopy-prep.webp'], 'A5'],
  ['exam', '胃鏡與大腸鏡', '大腸鏡檢查前須知', ICON.scope,    ['img/edu-a5-colonoscopy-prep.webp'], 'A5'],
  // 保可淨清腸說明：大腸鏡現行紙本的備份（保可淨用法與飲食控制），原檔是 PDF，不修改，沒有編號，排在大腸鏡後面
  ['exam', '胃鏡與大腸鏡', '保可淨清腸說明', ICON.scope, ['img/edu-colonoscopy-bowel-prep-1.webp', 'img/edu-colonoscopy-bowel-prep-2.webp']],
  ['exam', '其他檢查', '膠囊內視鏡須知', ICON.pill,     ['img/edu-a5-capsule.webp'], 'A5'],
  ['exam', '其他檢查', '腹部超音波衛教', ICON.us,       ['img/edu-a5-abdominal-us.webp'], 'A5'],
  ['exam', '其他檢查', '碳 13 尿素呼氣檢查前須知', ICON.germ, ['img/edu-a5-ubt-prep.webp'], 'A5'],
  ['after', '內視鏡檢查與治療', '腸胃鏡檢查後須知', ICON.scope,    ['img/edu-a5-endoscopy-after.webp'], 'A5'],
  ['after', '內視鏡檢查與治療', '瘜肉切除術後', ICON.polyp,    ['img/edu-a5-polypectomy-after.webp'], 'A5'],
  ['after', '內視鏡檢查與治療', '大腸瘜肉追蹤', ICON.polyp,    ['img/edu-a5-polyp-surveillance.webp'], 'A5'],
  ['after', '內視鏡檢查與治療', '內視鏡止血術後', ICON.drop,     ['img/edu-a5-hemostasis-after.webp'], 'A5'],
  ['after', '內視鏡檢查與治療', '異物取出術後', ICON.stomach,  ['img/edu-a5-foreign-body-after.webp'], 'A5'],
  ['after', '內視鏡檢查與治療', '抗逆流結紮術後', ICON.band,     ['img/edu-a5-arbl-after.webp'], 'A5'],
  ['after', '痔瘡', '冷凝刀痔瘡治療後', ICON.snow,     ['img/edu-a5-het-after.webp'], 'A5'],
  ['after', '傷口', '傷口處理衛教', ICON.bandage,  ['img/edu-wound-care-1.webp', 'img/edu-wound-care-2.webp']],
  ['after', '傷口', '頭部傷口衛教', ICON.head,     ['img/edu-head-injury-1.webp', 'img/edu-head-injury-2.webp']],
  // 疾病衛教（2026/11 新增，A5）：原始檔在 edu-src/a5.html，右下角放官方 LINE QR code
  ['gi', '食道與胃', '胃食道逆流', ICON.stomach,  ['img/edu-a5-gerd.webp'], 'A5'],
  ['gi', '食道與胃', '胃潰瘍、十二指腸潰瘍', ICON.stomach, ['img/edu-a5-peptic-ulcer.webp'], 'A5'],
  ['gi', '食道與胃', '萎縮性胃炎、腸化生', ICON.stomach, ['img/edu-a5-atrophic-gastritis.webp'], 'A5'],
  ['gi', '食道與胃', '功能性消化不良', ICON.stomach,  ['img/edu-a5-functional-dyspepsia.webp'], 'A5'],
  ['gi', '腸道與肛門', '急性腸胃炎', ICON.germ,     ['img/edu-a5-gastroenteritis.webp'], 'A5'],
  ['gi', '腸道與肛門', '便祕與腸躁症', ICON.germ,     ['img/edu-a5-constipation-ibs.webp'], 'A5'],
  ['gi', '腸道與肛門', '低 FODMAP 飲食', ICON.leaf,     ['img/edu-a5-low-fodmap.webp', 'img/edu-a5-low-fodmap-2.webp'], 'A5'],
  ['gi', '腸道與肛門', '大腸憩室', ICON.germ,     ['img/edu-a5-diverticulosis.webp'], 'A5'],
  // 2026/11/12 把「痔瘡怎麼治療」併進這一張，只留一張
  ['gi', '腸道與肛門', '痔瘡分級與治療', ICON.polyp,    ['img/edu-a5-hemorrhoids.webp'], 'A5'],
  ['gi', '出血與貧血', '糞便潛血陽性', ICON.drop,     ['img/edu-a5-fit-positive.webp'], 'A5'],
  ['gi', '出血與貧血', '黑便、吐血的警訊', ICON.drop,     ['img/edu-a5-gi-bleeding.webp'], 'A5'],
  ['gi', '出血與貧血', '缺鐵性貧血', ICON.drop,     ['img/edu-a5-iron-deficiency.webp'], 'A5'],
  ['hepato', '肝臟', '脂肪肝', ICON.liver,    ['img/edu-a5-fatty-liver.webp'], 'A5'],
  ['hepato', '肝臟', '肝指數偏高', ICON.liver,    ['img/edu-a5-liver-enzymes.webp'], 'A5'],
  ['hepato', '肝臟', 'B 肝、C 肝追蹤', ICON.liver,    ['img/edu-a5-hepatitis-bc.webp'], 'A5'],
  ['hepato', '肝臟', '肝硬化與肝癌篩檢', ICON.liver,    ['img/edu-a5-cirrhosis-hcc.webp'], 'A5'],
  ['hepato', '膽囊', '膽結石、膽砂', ICON.liver,    ['img/edu-a5-gallstone.webp'], 'A5'],
  ['hepato', '膽囊', '膽囊瘜肉', ICON.liver,    ['img/edu-a5-gb-polyp.webp'], 'A5'],
  ['hepato', '超音波發現', '超音波：囊腫、血管瘤', ICON.liver, ['img/edu-a5-us-findings.webp'], 'A5'],
  ['internal', '慢性病', '高血壓與 722 量測', ICON.heart,   ['img/edu-a5-hypertension.webp'], 'A5'],
  ['internal', '慢性病', '糖尿病前期與糖尿病', ICON.drop,   ['img/edu-a5-diabetes.webp'], 'A5'],
  ['internal', '慢性病', '膽固醇與三酸甘油酯', ICON.drop,   ['img/edu-a5-dyslipidemia.webp'], 'A5'],
  ['internal', '慢性病', '高尿酸與痛風', ICON.drop,     ['img/edu-a5-gout.webp'], 'A5'],
  ['internal', '腎臟與甲狀腺', '腎結石', ICON.kidney,   ['img/edu-a5-kidney-stone.webp'], 'A5'],
  ['internal', '腎臟與甲狀腺', '腎水腫', ICON.kidney,   ['img/edu-a5-hydronephrosis.webp'], 'A5'],
  ['internal', '腎臟與甲狀腺', '甲狀腺結節', ICON.us,       ['img/edu-a5-thyroid-nodule.webp'], 'A5'],
  // 用藥衛教（2026/11/11 新增，A5）：頁首左邊寫「用藥衛教」，右上寫簡短標題，順序：除菌、PPI、降血脂、痔瘡藥膏、痔瘡敷料（2026/11/12 降血脂移到第三個）
  ['med',    '',         '幽門桿菌除菌治療', ICON.germ,     ['img/edu-a5-hp-eradication.webp'], 'A5'],
  ['med',    '',         '胃藥 PPI',         ICON.pill,     ['img/edu-a5-ppi.webp'], 'A5'],
  ['med',    '',         '降血脂藥',         ICON.pill,     ['img/edu-a5-lipid-drugs.webp'], 'A5'],
  ['med',    '',         '痔瘡藥膏、塞劑與敷料', ICON.pill,     ['img/edu-a5-hemorrhoid-topical.webp'], 'A5'],
  // 疫苗衛教（2026/11/11 新增，A5）：頁首左邊寫「疫苗衛教」，右上寫簡短標題；2026/12/24 側欄獨立成「疫苗」一類，2026/12/27 起 4 種都只留接種流程圖，原本的文字版移除
  ['vaccine', '',        '帶狀疱疹疫苗',     ICON.syringe, ['img/edu-a5-vaccine-shingrix-flow.webp'], 'A5'],
  ['vaccine', '',        '9 價 HPV 疫苗',     ICON.syringe, ['img/edu-a5-vaccine-hpv-flow.webp'], 'A5'],
  ['vaccine', '',        'B 型肝炎疫苗',     ICON.syringe, ['img/edu-a5-vaccine-hbv-flow.webp'], 'A5'],
  ['vaccine', '',        'A 型肝炎疫苗',     ICON.syringe, ['img/edu-a5-vaccine-hav-flow.webp'], 'A5'],
  // 衛教示意圖：原圖與產生頁在 edu-src/anatomy.html（node kit/render-images.js anatomy）
  ['anatomy', '',        '胃與大腸',         ICON.stomach,  ['img/edu-a5-anatomy-upper-gi.webp'], 'A5'],
  ['anatomy', '',        '肝膽與胰臟',       ICON.liver,    ['img/edu-a5-anatomy-hepatobiliary.webp'], 'A5'],
  ['anatomy', '',        '肌肉脂肪與代謝',   ICON.scale,    ['img/edu-a5-anatomy-muscle-fat.webp'], 'A5'],
  ['anatomy', '',        '猛健樂週纖達用法', ICON.syringe,  ['img/edu-a5-anatomy-glp1-pen.webp'], 'A5'],
];
const EDU = EDU_LIST.map(([group, sec, label, icon, pages, size])=>{
  const a5 = size === 'A5';
  return {group, sec, label, icon, size: a5 ? 'A5' : 'A4',
    pages: pages.map(p=> typeof p === 'string' ? {src: W(p), split: 1, a5} : {src: W(p.src), split: p.split || 1, a5})};
});
// 實際印出的張數（兩頁並列的圖算兩張）
const sheetCount = p=> p.pages.reduce((n, pg)=> n + (pg.split || 1), 0);
const sizeTag = p=> `<span class="sz${p.size === 'A5' ? ' a5' : ''}">${p.size}</span>`;

// 列印表單：問卷與健康紀錄表由 forms/forms.js 產生空白表（與減重系統共用版面）；
// 同意書、管藥與麻醉紀錄、院內指引都是圖片，放在工作台的 img/（同意書由 consent-src/ 輸出，院內指引由 guide-src/ 輸出）。
// group 對應上方 EDU_GROUPS；sec 是側欄小標。
const C = n=> Array.from({length:n.pages}, (_, i)=> W(`img/consent-${n.file}-${i + 1}.webp`));
let FORMS = [
  {group:'weight', sec:'表單', label:'健康狀態評估問卷', note:'共 2 頁', pages:[], kind:'html', html:()=> formScalesHtml()},
  {group:'weight', sec:'表單', label:'健康紀錄表', note:'共 2 頁', pages:[], kind:'html', html:()=> formHealthRecordHtml()},
  // 管制藥品處方箋為橫式 A4，列印時依圖片比例自動改橫式紙
  {group:'ctrl', sec:'管制藥品處方箋', label:'Midazolam', note:'共 1 頁', pages:[W('img/ctrl-midazolam.jpg')], kind:'img'},
  {group:'ctrl', sec:'管制藥品處方箋', label:'Fentanyl',  note:'共 1 頁', pages:[W('img/ctrl-fentanyl.jpg')],  kind:'img'},
  {group:'ctrl', sec:'管制藥品處方箋', label:'Propofol',  note:'共 1 頁', pages:[W('img/ctrl-propofol.jpg')],  kind:'img'},
  {group:'ctrl', sec:'管制藥品處方箋', label:'空白管藥單', note:'共 1 頁', pages:[W('img/ctrl-blank.jpg')],     kind:'img'},
  {group:'ctrl', sec:'紀錄表', label:'麻醉紀錄表', note:'共 1 頁', pages:[W('img/anesthesia-record.jpg')], kind:'img'},
  // 冷凝刀手術紀錄：forms/forms.js 產生；rows 是能量格數，在預覽工具列用「能量格 － ＋」增減
  {group:'ctrl', sec:'紀錄表', label:'冷凝刀手術紀錄', note:'共 1 頁', pages:[], kind:'html', rows:HET_ROWS_DEF, html(){ return formHetHtml(this.rows); }},
  // 院內作業指引，版面原始檔在 guide-src/
  {group:'ctrl', sec:'院內指引', label:'鎮靜指引', note:'共 2 頁', pages:[W('img/guide-sedation-1.webp'), W('img/guide-sedation-2.webp')], kind:'img'},
  {group:'ctrl', sec:'院內指引', label:'止痛指引', note:'共 2 頁', pages:[W('img/guide-analgesia-1.webp'), W('img/guide-analgesia-2.webp')], kind:'img'},
].concat([
  {sec:'內視鏡檢查', label:'胃鏡同意書',       file:'gastroscopy', pages:2},
  {sec:'內視鏡檢查', label:'大腸鏡同意書',     file:'colonoscopy', pages:2},
  {sec:'內視鏡檢查', label:'膠囊內視鏡同意書', file:'capsule',     pages:2},
  {sec:'鎮靜與麻醉', label:'輕中度鎮靜同意書', file:'sedation',    pages:2},
  {sec:'鎮靜與麻醉', label:'麻醉同意書',       file:'anesthesia',  pages:3},
  {sec:'治療與穿刺', label:'冷凝刀同意書',     file:'het',         pages:2},
  {sec:'治療與穿刺', label:'抗逆流結紮同意書', file:'arbl',        pages:2},
  {sec:'治療與穿刺', label:'甲狀腺穿刺同意書', file:'thyroid-fna', pages:1},
  {sec:'用藥與領藥', label:'腸泌素自費同意書', file:'glp1',        pages:2},
  // 兩份切結書照 YT 給的 PDF 原樣轉圖，沒有版面原始檔；要改版時請 YT 給新的 PDF
  {sec:'用藥與領藥', label:'重新開立切結書',   file:'rx-reissue',     pages:1},
  {sec:'用藥與領藥', label:'一次領藥切結書',   file:'rx-full-supply', pages:1},
  {sec:'個資',       label:'CT／MRI 個資同意書', file:'imaging',   pages:1},
  {sec:'個資',       label:'案例分享個資同意書', file:'case',      pages:1},
].map(n=> ({group:'consent', sec:n.sec, label:n.label, note:`共 ${n.pages} 頁`, pages:C(n), kind:'img'})));

// 側欄的完整清單：同一分類先列衛教圖卡、再列表單，切換、翻頁都用這一份
const ITEMS = EDU_GROUPS.flatMap(g=> [
  ...EDU.filter(p=> p.group === g.key).map(p=> ({kind:'edu', group:g.key, sec:p.sec, label:p.label, icon:p.icon, size:p.size, ref:p})),
  ...FORMS.filter(f=> f.group === g.key).map(f=> ({kind:'form', group:g.key, sec:f.sec || '', label:f.label, icon:ICON.form, size:'A4', ref:f})),
]);
// 同名的 A4、A5 兩版要分得開，鍵值帶紙張大小
const itemKey = it=> it.kind + '|' + it.group + '|' + it.label + '|' + it.size;
// 印出的張數：衛教兩頁並列的圖算兩張；表單照頁數
const itemSheets = it=> it.kind === 'edu' ? sheetCount(it.ref) : (it.ref.kind === 'img' ? it.ref.pages.length : +(it.ref.note.match(/\d+/) || [1])[0]);
let cur = 0, eduIdx = 0, eduPage = 0, shownKey = '';
let eduGroup = recall('hub-edu-group', 'weight');
if(eduGroup === 'wound') eduGroup = 'after';   // 2026/12/31 傷口照護併入術後與傷口
if(!EDU_GROUPS.some(g=> g.key === eduGroup)) eduGroup = 'weight';

// 側欄：上方是分類切換，下方列出該類的衛教與表單（依系列分小標）。
// 2026/11/09 取消「多份一起列印」：每份單獨列印，A4、A5 不會混在同一批（不必換紙），直式、橫式也不會被迫用同一種紙
// 桌機版的清單浮在側欄右邊（半透明，蓋在預覽左側留白上，預覽不會移動）；再按一次目前的分類可收起
let railFirst = true;
// 預設收折的小節（2026/11/23 YT 要求：減重門診的「療程」收折，其餘照常展開）；點小標展開或收起，記住上次的狀態。
// 手機版不顯示小標，收折只在桌機版生效
const FOLD_SECS = ['weight|療程'];
const foldOpen = new Set([].concat(recall('hub-edu-fold', []) || []).filter(k=> FOLD_SECS.includes(k)));
let railFly = recall('hub-edu-fly', true) !== false;
// 搜尋：輸入關鍵字時，清單改列所有分類中名稱、系列或分類名稱符合的項目（不分大小寫、忽略空白）；清空就回到原本的分類清單
let eduQuery = '';
// 搜尋別名：名稱、小節、分類都沒有寫到，但診間會這樣說的字。左邊要和側欄名稱完全相同
const EDU_WORDS = {
  '第一次來減重門診': '初診 肥胖',
  '內視鏡減重治療': '胃水球 縮胃 ESG',
  '體重與腰圍標準': 'BMI 代謝症候群',
  '減重藥物怎麼選': '猛健樂 週纖達 瑞倍適 腸泌素 GLP-1',
  '針劑注意事項': '猛健樂 週纖達 腸泌素 GLP-1 打針 副作用',
  '瑞倍適怎麼吃': 'Rybelsus 腸泌素 GLP-1',
  '減重飲食怎麼吃': '地中海飲食',
  '健康狀態評估問卷': '健檢 量表',
  '胃鏡檢查前須知': '禁食 空腹 無痛',
  '大腸鏡檢查前須知': '清腸 瀉藥 低渣 無痛',
  '保可淨清腸說明': '大腸鏡 瀉藥 低渣',
  '腹部超音波衛教': '空腹 禁食',
  '碳 13 尿素呼氣檢查前須知': '幽門桿菌 HP 吹氣',
  '輕中度鎮靜同意書': '無痛 舒眠',
  '麻醉同意書': '無痛 舒眠',
  '冷凝刀同意書': '痔瘡 HET',
  '抗逆流結紮同意書': '胃食道逆流 GERD ARBL',
  '甲狀腺穿刺同意書': '結節 FNA',
  '腸泌素自費同意書': '猛健樂 週纖達 減重 GLP-1',
  '重新開立切結書': '處方箋 遺失 慢箋',
  '一次領藥切結書': '處方箋 出國 慢箋',
  'CT／MRI 個資同意書': '電腦斷層 磁振造影 影像',
  'Midazolam': '管藥單 鎮靜',
  'Fentanyl': '管藥單 止痛',
  'Propofol': '管藥單 麻醉',
  '麻醉紀錄表': '鎮靜 無痛',
  '冷凝刀手術紀錄': '痔瘡 HET',
  '腸胃鏡檢查後須知': '大腸鏡 無痛',
  '瘜肉切除術後': '大腸鏡',
  '大腸瘜肉追蹤': '大腸鏡',
  '內視鏡止血術後': '出血 潰瘍',
  '異物取出術後': '魚刺',
  '冷凝刀痔瘡治療後': 'HET',
  '抗逆流結紮術後': '胃食道逆流 GERD ARBL',
  '頭部傷口衛教': '頭部外傷 腦震盪',
  '胃食道逆流': 'GERD 火燒心',
  '胃潰瘍、十二指腸潰瘍': '幽門桿菌 HP',
  '萎縮性胃炎、腸化生': '幽門桿菌 HP',
  '功能性消化不良': '脹氣 胃脹',
  '急性腸胃炎': '腹瀉 拉肚子 嘔吐',
  '便祕與腸躁症': '便秘 IBS',
  '低 FODMAP 飲食': '腸躁症 IBS 脹氣',
  '糞便潛血陽性': 'FIT 大腸癌篩檢',
  '脂肪肝': 'MASLD',
  'B 肝、C 肝追蹤': '肝炎 帶原',
  '肝指數偏高': 'GOT GPT AST ALT',
  '高血壓與 722 量測': '血壓',
  '糖尿病前期與糖尿病': '血糖 糖化血色素',
  '膽固醇與三酸甘油酯': '高血脂 血脂',
  '幽門桿菌除菌治療': 'HP 三合一 四合一',
  '胃藥 PPI': '胃食道逆流 GERD 潰瘍 氫離子',
  '降血脂藥': '膽固醇 Statin 史他汀 高血脂',
  '帶狀疱疹疫苗': '皮蛇 Shingrix',
  '9 價 HPV 疫苗': '子宮頸癌 人類乳突病毒',
  'B 型肝炎疫苗': 'B 肝',
  'A 型肝炎疫苗': 'A 肝',
  '猛健樂週纖達用法': '腸泌素 GLP-1 打針 減重',
};
const normQ = t=> String(t || '').toLowerCase().replace(/[\s　]/g, '');
function searchHits(q){
  const n = normQ(q);
  if(!n) return [];
  return ITEMS.map((it, i)=> ({it, i})).filter(({it})=>{
    const g = EDU_GROUPS.find(x=> x.key === it.group);
    return normQ([it.label, it.sec, g ? g.label : '', it.kind === 'form' ? '表單' : '衛教', it.size, EDU_WORDS[it.label]].join('|')).includes(n);
  });
}
// 側欄骨架只建一次：搜尋框固定不重畫，打字時不會因為清單重畫而失去焦點
function railShell(rail){
  if(rail.querySelector('.edu-search')) return;
  rail.innerHTML = `<div class="edu-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>` +
    `<input type="search" id="edu-q" aria-label="搜尋衛教與表單" title="搜尋衛教與表單（快速鍵 /）" autocomplete="off" spellcheck="false">` +
    `<button class="q-x press" type="button" aria-label="清除搜尋" title="清除搜尋" hidden>×</button></div>` +
    `<div class="edu-groups" role="tablist" aria-label="衛教與表單分類"></div><div class="edu-list"></div>`;
  const inp = rail.querySelector('#edu-q'), x = rail.querySelector('.q-x');
  const run = ()=>{ eduQuery = inp.value.trim(); x.hidden = !inp.value; if(eduQuery) railFly = true; renderRail(); };
  inp.addEventListener('input', run);
  x.addEventListener('click', ()=>{ inp.value = ''; run(); inp.focus(); });
  inp.addEventListener('keydown', e=>{
    // Esc 先清空搜尋，再按一次離開搜尋框；Enter 開啟第一筆結果
    if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); if(inp.value){ inp.value = ''; run(); } else inp.blur(); }
    else if(e.key === 'Enter' && !(e.isComposing || e.keyCode === 229)){
      e.preventDefault();
      const h = searchHits(eduQuery);
      if(h.length) pickItem(h[0].i);
    }
  });
}
// 點清單項目：搜尋結果可能在別的分類，先切到該分類再顯示（搜尋結果保留，可以繼續點其他筆）
function pickItem(i){
  const it = ITEMS[i];
  if(it.group !== eduGroup){ eduGroup = it.group; store('hub-edu-group', eduGroup); }
  showItem(i, 0);
}
function clearSearch(){
  const inp = document.getElementById('edu-q');
  if(inp) inp.value = '';
  const x = document.querySelector('#edu-rail .q-x');
  if(x) x.hidden = true;
  eduQuery = '';
}
function setRailFly(on){
  railFly = on; store('hub-edu-fly', on);
  document.getElementById('edu-rail').classList.toggle('fly-off', !on);
}
function itemBtn(it, i){
  const n = itemSheets(it);
  return `<button class="edu-item press" data-i="${i}" aria-current="${i === cur}">` +
    `<span class="ico">${it.icon || ICON_DOC}</span><span class="lb">${esc(it.label)}</span>${sizeTag(it)}${n > 1 ? `<span class="pg">${n} 張</span>` : ''}</button>`;
}
function renderRail(){
  const prev = cur;
  // 收折中的小節（減重門診的「療程」沒展開時）
  const closed = it=> FOLD_SECS.includes(it.group + '|' + it.sec) && !foldOpen.has(it.group + '|' + it.sec);
  let pickFirst = false;
  if(railFirst){
    // 第一次顯示時回到上次看的那份（找不到就從該類沒有收折的第一份開始）
    const last = recall('hub-edu-key', '');
    // 名稱都不重複，比對時略過分類：重新分類後仍找得到上次那份
    const noGroup = k=> String(k).split('|').filter((_, n)=> n !== 1).join('|');
    const i = ITEMS.findIndex(it=> noGroup(itemKey(it)) === noGroup(last));
    if(i >= 0){ cur = i; eduGroup = ITEMS[i].group; } else pickFirst = true;
  }
  railFirst = false;
  if(pickFirst || !ITEMS[cur] || ITEMS[cur].group !== eduGroup){
    // 換分類時先停在沒有收折的第一份（減重門診的「療程」收折時，從「認識肥胖」開始）
    let first = ITEMS.findIndex(it=> it.group === eduGroup && !closed(it));
    if(first < 0) first = ITEMS.findIndex(it=> it.group === eduGroup);
    cur = first >= 0 ? first : 0;
    eduPage = 0;
  }
  const rail = document.getElementById('edu-rail');
  railShell(rail);
  // 分類按鈕：搜尋中不標示目前分類（清單列的是搜尋結果）
  const groups = rail.querySelector('.edu-groups');
  groups.innerHTML = EDU_GROUPS.map((g, i)=>{
    const head = g.block && g.block !== (EDU_GROUPS[i - 1] || {}).block ? `<div class="edu-block" role="presentation">${esc(g.block)}</div>` : '';
    const n = ITEMS.filter(it=> it.group === g.key).length;
    return head + `<button class="edu-group press" data-g="${g.key}" aria-pressed="${!eduQuery && g.key === eduGroup}">${esc(g.label)}` +
      `<span class="n">${n}</span></button>`;
  }).join('');
  groups.querySelectorAll('.edu-group').forEach(b=> b.addEventListener('click', ()=>{
    // 搜尋中按分類：離開搜尋、顯示該分類。否則再按一次目前的分類可收起或展開清單；換分類時一律展開
    if(eduQuery) clearSearch();
    else if(b.dataset.g === eduGroup){ setRailFly(!railFly); return; }
    eduGroup = b.dataset.g;
    store('hub-edu-group', eduGroup);
    railFly = true; store('hub-edu-fly', true);
    renderRail();
  }));
  const list = rail.querySelector('.edu-list');
  // 重畫同一份清單時保留捲動位置
  const tag = eduQuery ? '?' + eduQuery : eduGroup;
  const keepTop = list.dataset.g === tag ? list.scrollTop : 0;
  let title, body;
  if(eduQuery){
    const hits = searchHits(eduQuery);
    title = `搜尋結果 ${hits.length} 筆`;
    let g = null;
    body = hits.map(({it, i})=>{
      const head = it.group !== g ? `<div class="edu-sec">${esc((EDU_GROUPS.find(x=> x.key === it.group) || {}).label || '')}</div>` : '';
      g = it.group;
      return head + itemBtn(it, i);
    }).join('') || '<div class="edu-none">找不到符合的衛教或表單</div>';
  } else {
    const g = EDU_GROUPS.find(x=> x.key === eduGroup);
    title = g ? g.label : '';
    let sec = null;
    body = ITEMS.map((it, i)=>{
      if(it.group !== eduGroup) return '';
      const fk = it.group + '|' + it.sec, fold = FOLD_SECS.includes(fk);
      let head = '';
      if(it.sec && it.sec !== sec){
        head = fold
          ? `<button class="edu-sec edu-fold press" type="button" data-fold="${esc(fk)}" aria-expanded="${foldOpen.has(fk)}">${esc(it.sec)}<span class="fold-n">${ITEMS.filter(x=> x.group + '|' + x.sec === fk).length}</span><span class="fold-ar" aria-hidden="true">›</span></button>`
          : `<div class="edu-sec">${esc(it.sec)}</div>`;
      }
      sec = it.sec;
      const b = itemBtn(it, i);
      // 收折時目前正在看的那份仍然顯示，才知道自己在哪
      return head + (fold ? b.replace('class="edu-item press"', `class="edu-item press${!foldOpen.has(fk) && i !== cur ? ' folded' : ''}" data-fk="${esc(fk)}"`) : b);
    }).join('');
  }
  const flyHead = `<div class="edu-fly-head"><b>${esc(title)}</b>` +
    `<button class="fly-x press" type="button" title="收起清單（再按一次分類可展開）" aria-label="收起清單">‹</button></div>`;
  rail.classList.toggle('fly-off', !railFly);
  list.dataset.g = tag;
  list.innerHTML = flyHead + body;
  list.scrollTop = keepTop;
  list.querySelector('.fly-x').addEventListener('click', ()=> setRailFly(false));
  list.querySelectorAll('.edu-item').forEach(b=> b.addEventListener('click', ()=> pickItem(+b.dataset.i)));
  list.querySelectorAll('.edu-fold').forEach(b=> b.addEventListener('click', ()=>{
    const k = b.dataset.fold;
    foldOpen.has(k) ? foldOpen.delete(k) : foldOpen.add(k);
    store('hub-edu-fold', [...foldOpen]);
    renderRail();
  }));
  if(cur !== prev || shownKey !== itemKey(ITEMS[cur])) showItem(cur, eduPage);
}
// 雙面列印提醒：只在印 A5 衛教單時出現（A5 紙走雙面會印出空白頁）；A4 一律不提醒（2026/11/09 YT 決定）。
// 網頁無法替使用者取消雙面（Chrome 會記住上一次的設定），只能提醒。提醒先顯示 1.5 秒再打開列印視窗，否則會被列印視窗蓋住
const duplexReason = it=> it.size === 'A5' ? 'A5 衛教單開著雙面會印出空白頁' : '';
// 回傳 false 表示上一次的列印還在等提醒，這次不要再印（連按兩下「列印」只出一個列印視窗）
let duplexWaiting = false;
async function duplexWarn(it){
  if(duplexWaiting) return false;
  const why = duplexReason(it);
  if(!why) return true;
  duplexWaiting = true;
  toast('', 'warn', 9000, `<b>請取消勾選『雙面列印』</b><span>${esc(why)}</span>`);
  await new Promise(r=> setTimeout(r, 1500));
  duplexWaiting = false;
  return true;
}
// 目前項目在同一分類裡的位置，例如「3／15」
function groupPos(){
  const it = ITEMS[cur];
  const inGroup = ITEMS.filter(x=> x.group === it.group);
  return (inGroup.indexOf(it) + 1) + '／' + inGroup.length;
}
// 多頁的 A4 衛教：和同意書一樣用表單預覽區，所有頁面一起顯示
const multiA4 = it=> it.kind === 'edu' && it.size === 'A4' && it.ref.pages.length > 1;
// 切換項目：單頁衛教圖卡用圖卡預覽區（整頁／寬度縮放），表單與多頁 A4 文件用表單預覽區（多頁並排或上下捲動）
function showItem(i, page){
  cur = (i + ITEMS.length) % ITEMS.length;
  const it = ITEMS[cur];
  shownKey = itemKey(it);
  store('hub-edu-key', shownKey);
  const multi = multiA4(it);
  document.getElementById('pane-edu').dataset.stage = it.kind === 'form' || multi ? 'form' : 'edu';
  document.querySelectorAll('#edu-rail .edu-item').forEach(b=>{
    b.setAttribute('aria-current', String(+b.dataset.i === cur));
    if(b.dataset.fk) b.classList.toggle('folded', !foldOpen.has(b.dataset.fk) && +b.dataset.i !== cur);
  });
  if(multi){
    eduIdx = EDU.indexOf(it.ref);
    showForm({label:it.ref.label, note:`共 ${sheetCount(it.ref)} 頁`, pages:it.ref.pages.map(p=> p.src), kind:'img'});
  }
  else if(it.kind === 'edu') showEdu(it.ref, page);
  else showForm(it.ref);
}
function showEdu(p, page){
  eduIdx = EDU.indexOf(p);
  eduPage = Math.max(0, Math.min(page || 0, p.pages.length - 1));
  const n = sheetCount(p);
  document.getElementById('edu-title').innerHTML = esc(p.label) + sizeTag(p);
  // 多頁的衛教顯示目前第幾頁；兩頁並列的圖（一張圖印成兩張 A4）標示列印張數
  document.getElementById('edu-count').textContent = groupPos() +
    (p.pages.length === 1 && n > 1 ? `　列印 ${n} 張` : '');
  // 多頁的衛教在標題旁列出每一頁的按鈕，不必知道要按「›」才看得到第 2 頁
  const pages = document.getElementById('edu-pages');
  pages.innerHTML = p.pages.length > 1 ? p.pages.map((_, k)=> `<button data-p="${k}" aria-pressed="${k === eduPage}">第 ${k + 1} 頁</button>`).join('') : '';
  pages.querySelectorAll('button').forEach(b=> b.addEventListener('click', ()=> showEdu(p, +b.dataset.p)));
  const src = p.pages[eduPage].src;
  const shown = main.dataset.view === 'edu';
  eduView.innerHTML = `<img alt="${esc(p.label)}" ${imgSrcAttr('edu', src)} draggable="false">`;
  const img = eduView.querySelector('img');
  img.style.visibility = 'hidden';
  const ready = ()=>{ img.style.visibility = ''; applyZoom(); eduView.scrollTo(0, 0); };
  if(img.complete && img.naturalWidth) ready();
  else img.addEventListener('load', ready, {once:true});
  img.addEventListener('error', ()=>{ eduView.innerHTML = '<div class="msg">圖片載入失敗，請確認網路連線。</div>'; });
  // 預先載入下一頁（下一項是表單就不預載）
  const nx = ITEMS.filter(x=> x.group === ITEMS[cur].group);
  const nextItem = nx[(nx.indexOf(ITEMS[cur]) + 1) % nx.length];
  const nxt = p.pages[eduPage + 1] || (nextItem && nextItem.kind === 'edu' ? nextItem.ref.pages[0] : null);
  if(nxt && shown){ const pre = new Image(); pre.src = nxt.src; }
}
// 上下張：衛教先翻完同一份的各頁，再到同一分類的下一項（到底回第一項）
function stepItem(d){
  const it = ITEMS[cur];
  if(it.kind === 'edu' && !multiA4(it)){
    const np = eduPage + d;
    if(np >= 0 && np < it.ref.pages.length){ showEdu(it.ref, np); return; }
  }
  const inGroup = ITEMS.map((x, i)=> x.group === it.group ? i : -1).filter(i=> i >= 0);
  const at = inGroup.indexOf(cur);
  const ni = inGroup[(at + d + inGroup.length) % inGroup.length];
  const nIt = ITEMS[ni];
  showItem(ni, d > 0 || nIt.kind !== 'edu' ? 0 : nIt.ref.pages.length - 1);
}

/* ── 縮放：與減重系統相同的倍率，另外多一個「寬度」模式。
   'fit' 整張圖放進畫面、'width' 寬度填滿、數字為實際倍率。切換圖卡時沿用目前設定。 ── */
const eduView = document.getElementById('edu-view');
const ZOOM_STEPS = [0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.9, 1, 1.25, 1.5, 2, 2.5, 3];
let eduZoom = recall('hub-edu-zoom', 'fit');
if(!(eduZoom === 'fit' || eduZoom === 'width' || typeof eduZoom === 'number')) eduZoom = 'fit';

function fitScale(img, mode){
  const aw = eduView.clientWidth - 12, ah = eduView.clientHeight - 12;
  return mode === 'width' ? aw / img.naturalWidth : Math.min(aw / img.naturalWidth, ah / img.naturalHeight);
}
function currentScale(){
  const img = eduView.querySelector('img');
  return (img && img.naturalWidth) ? img.getBoundingClientRect().width / img.naturalWidth : 1;
}
function applyZoom(){
  const img = eduView.querySelector('img');
  if(!img || !img.naturalWidth || !eduView.clientWidth) return;
  const s = typeof eduZoom === 'number' ? eduZoom : fitScale(img, eduZoom);
  img.style.width = Math.max(80, Math.round(img.naturalWidth * s)) + 'px';
  const pct = Math.round(s * 100) + '%';
  document.getElementById('zoom-val').textContent =
    eduZoom === 'fit' ? '整頁 ' + pct : eduZoom === 'width' ? '寬度 ' + pct : pct;
  document.getElementById('zoom-fit').setAttribute('aria-pressed', String(eduZoom === 'fit'));
  document.getElementById('zoom-width').setAttribute('aria-pressed', String(eduZoom === 'width'));
  eduView.classList.toggle('pannable',
    eduView.scrollWidth > eduView.clientWidth + 1 || eduView.scrollHeight > eduView.clientHeight + 1);
}
// 以畫面中心為基準縮放，放大後不會跳到左上角
function setZoom(z){
  const cx = (eduView.scrollLeft + eduView.clientWidth / 2) / Math.max(1, eduView.scrollWidth);
  const cy = (eduView.scrollTop + eduView.clientHeight / 2) / Math.max(1, eduView.scrollHeight);
  eduZoom = z;
  store('hub-edu-zoom', z);
  applyZoom();
  eduView.scrollLeft = cx * eduView.scrollWidth - eduView.clientWidth / 2;
  eduView.scrollTop = cy * eduView.scrollHeight - eduView.clientHeight / 2;
}
function zoomStep(dir){
  const cur = typeof eduZoom === 'number' ? eduZoom : currentScale();
  const next = dir > 0 ? ZOOM_STEPS.find(z=> z > cur + 0.01) : [...ZOOM_STEPS].reverse().find(z=> z < cur - 0.01);
  if(next !== undefined) setZoom(next);
}
function toggleMax(){
  const on = document.body.classList.toggle('edu-max');
  ['edu-max', 'form-max'].forEach(id=>{
    const b = document.getElementById(id);
    b.querySelector('span').textContent = on ? '結束最大化' : '最大化';
    b.setAttribute('aria-pressed', String(on));
  });
  setTimeout(()=>{ applyZoom(); applyFormZoom(); }, 0);
}
window.addEventListener('resize', ()=>{ if(main.dataset.view === 'edu') applyZoom(); });

// 浮動工具列（標題框、按鈕列）：外側把手拖曳移動、雙擊回原位，內側按鈕收起或展開。
// 衛教與表單各有一組，同種的框共用位置與收起狀態，存在 hub-tb-head、hub-tb-ctrl。
const TB_KINDS = {head:'.edu-head', ctrl:'.edu-ctrl'};
const tbState = {};
function tbBoxes(kind){ return [...document.querySelectorAll('#pane-edu ' + TB_KINDS[kind])]; }
// 拖曳範圍限在預覽區內，至少留住整個框
function tbClamp(box, x, y){
  const stage = box.closest('.edu-stage');
  if(!stage || !box.offsetParent) return {x, y};
  const s = stage.getBoundingClientRect(), r = box.getBoundingClientRect();
  const m = new DOMMatrixReadOnly(getComputedStyle(box).transform);
  const L = r.left - m.m41, T = r.top - m.m42;
  return {
    x: Math.round(Math.min(Math.max(x, s.left + 4 - L), s.right - 4 - (L + r.width))),
    y: Math.round(Math.min(Math.max(y, s.top + 4 - T), s.bottom - 4 - (T + r.height))),
  };
}
function tbApply(kind){
  const st = tbState[kind];
  tbBoxes(kind).forEach(box=>{
    box.classList.toggle('tb-folded', st.fold);
    const f = box.querySelector('.tb-fold');
    const label = st.fold ? '展開工具列' : '收起工具列';
    f.textContent = kind === 'ctrl' ? (st.fold ? '‹' : '›') : (st.fold ? '›' : '‹');
    f.title = label; f.setAttribute('aria-label', label); f.setAttribute('aria-expanded', String(!st.fold));
    box.style.transform = (st.x || st.y) ? `translate(${st.x}px, ${st.y}px)` : '';
  });
}
function tbSave(kind){ store('hub-tb-' + kind, tbState[kind]); }
Object.keys(TB_KINDS).forEach(kind=>{
  const saved = recall('hub-tb-' + kind, null);
  tbState[kind] = {x: +(saved && saved.x) || 0, y: +(saved && saved.y) || 0, fold: !!(saved && saved.fold)};
  tbBoxes(kind).forEach(box=>{
    box.classList.add('tb-box');
    const grip = document.createElement('button');
    grip.type = 'button'; grip.className = 'tb-grip'; grip.textContent = '⋮⋮';
    grip.title = '按住拖曳移動，雙擊回原位'; grip.setAttribute('aria-label', '移動工具列');
    const fold = document.createElement('button');
    fold.type = 'button'; fold.className = 'tb-fold';
    // 兩側對稱：標題框把手在最左、往左收；按鈕列把手在最右、往右收
    if(kind === 'ctrl'){ box.prepend(fold); box.append(grip); }
    else { box.prepend(grip); box.append(fold); }
    fold.addEventListener('click', ()=>{
      // 收起或展開時把手那一側不動：標題框固定左緣，按鈕列固定右緣
      const edge = ()=>{ const r = box.getBoundingClientRect(); return kind === 'ctrl' ? r.right : r.left; };
      const before = edge();
      tbState[kind].fold = !tbState[kind].fold;
      tbApply(kind);
      tbState[kind].x += Math.round(before - edge());
      const c = tbClamp(box, tbState[kind].x, tbState[kind].y);
      Object.assign(tbState[kind], c); tbApply(kind); tbSave(kind);
    });
    let drag = null;
    grip.addEventListener('pointerdown', e=>{
      if(e.button !== 0) return;
      e.preventDefault();
      drag = {id:e.pointerId, sx:e.clientX, sy:e.clientY, x:tbState[kind].x, y:tbState[kind].y};
      grip.setPointerCapture(e.pointerId);
      box.classList.add('tb-dragging');
    });
    grip.addEventListener('pointermove', e=>{
      if(!drag || e.pointerId !== drag.id) return;
      Object.assign(tbState[kind], tbClamp(box, drag.x + e.clientX - drag.sx, drag.y + e.clientY - drag.sy));
      tbApply(kind);
    });
    ['pointerup','pointercancel'].forEach(t=> grip.addEventListener(t, ()=>{
      if(!drag) return;
      drag = null; box.classList.remove('tb-dragging'); tbSave(kind);
    }));
    grip.addEventListener('dblclick', ()=>{ tbState[kind].x = 0; tbState[kind].y = 0; tbApply(kind); tbSave(kind); });
  });
  tbApply(kind);
});
// 視窗縮小時，把跑出預覽區的工具列拉回來（不存，視窗放大後回到原本位置）
window.addEventListener('resize', ()=> Object.keys(TB_KINDS).forEach(kind=>{
  const st = tbState[kind];
  tbBoxes(kind).forEach(box=>{
    if(!box.offsetParent) return;
    const c = tbClamp(box, st.x, st.y);
    box.style.transform = (c.x || c.y) ? `translate(${c.x}px, ${c.y}px)` : '';
  });
}));

// Ctrl＋滾輪縮放；放大後按住圖片拖曳移動
eduView.addEventListener('wheel', e=>{
  if(!e.ctrlKey) return;
  e.preventDefault();
  zoomStep(e.deltaY < 0 ? 1 : -1);
}, {passive:false});
let pan = null;
eduView.addEventListener('pointerdown', e=>{
  if(e.button !== 0 || !eduView.classList.contains('pannable')) return;
  pan = {x:e.clientX, y:e.clientY, l:eduView.scrollLeft, t:eduView.scrollTop, id:e.pointerId};
  eduView.setPointerCapture(e.pointerId);
  eduView.classList.add('panning');
});
eduView.addEventListener('pointermove', e=>{
  if(!pan || e.pointerId !== pan.id) return;
  eduView.scrollLeft = pan.l - (e.clientX - pan.x);
  eduView.scrollTop = pan.t - (e.clientY - pan.y);
});
// 雙擊圖片在「整頁」與「寬度」之間切換
eduView.addEventListener('dblclick', ()=> setZoom(eduZoom === 'fit' ? 'width' : 'fit'));
['pointerup','pointercancel'].forEach(t=> eduView.addEventListener(t, ()=>{ pan = null; eduView.classList.remove('panning'); }));

document.getElementById('edu-prev').addEventListener('click', ()=> stepItem(-1));
document.getElementById('edu-next').addEventListener('click', ()=> stepItem(1));
document.getElementById('zoom-in').addEventListener('click', ()=> zoomStep(1));
document.getElementById('zoom-out').addEventListener('click', ()=> zoomStep(-1));
document.getElementById('zoom-fit').addEventListener('click', ()=> setZoom('fit'));
document.getElementById('zoom-width').addEventListener('click', ()=> setZoom('width'));
document.getElementById('edu-max').addEventListener('click', toggleMax);
// 手機與平板：整份衛教（多頁一起）叫出分享選單，選「儲存影像」存進相簿，也可以直接傳 LINE
document.getElementById('edu-save').addEventListener('click', ()=>{
  const p = EDU[eduIdx], n = p.pages.length;
  saveImages(Promise.all(p.pages.map((pg, i)=> imageFromUrl(pg.src, p.label + (n > 1 ? '_第' + (i + 1) + '頁' : '')))));
});
document.getElementById('edu-print').addEventListener('click', async ()=>{
  const p = EDU[eduIdx];
  if(await duplexWarn(ITEMS[cur])) printImages(p.pages, p.label);
});
