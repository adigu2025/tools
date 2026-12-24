/* 診斷碼：搜尋與分類的規則（純計算，不碰畫面；測試在 ../tests/icd.test.js）。
   icdParse   把 full.bin 解壓後的文字變成清單，同一個傷害的初期、後續、後遺症收成一列
   icdSearch  依搜尋字與篩選找出符合的列，常見說法（大腸癌、五十肩）用 ICD_SAY 轉成官方代碼
   icdDiff    把相近的碼並列時，找出名稱裡不一樣的段落 */

/* ── 文字正規化：搜尋字與名稱都先經過這裡，官方檔混用的異體字才對得起來 ── */
const ICD_VARIANT = {'瘜':'息', '祕':'秘', '臺':'台', '廔':'瘻', '皰':'疱', '粘':'黏', '沾':'黏', '痠':'酸', '証':'證', '沈':'沉'};
function icdNorm(s){
  return String(s || '').normalize('NFKC').toLowerCase().replace(/[瘜祕臺廔皰粘沾痠証沈]/g, ch=> ICD_VARIANT[ch]).replace(/黏黏/g, '黏連');
}
const icdCode = s=> String(s || '').normalize('NFKC').toUpperCase().replace(/[.\s]/g, '');
const icdIsCode = t=> /^[a-z]\d[a-z0-9]?(\.?[a-z0-9]{0,4})$/i.test(t);

/* ── 常見說法 → 代碼開頭。整個搜尋字相同才套用，並且和名稱比對的結果合併 ── */
const ICD_SAY = {
  '大腸癌 腸癌 結腸癌 大腸直腸癌':'C18 C19 C20', '直腸癌':'C20', '胃癌':'C16', '肝癌':'C22', '食道癌':'C15', '胰臟癌 胰腺癌':'C25', '膽管癌':'C221 C240', '膽囊癌':'C23',
  '乳癌':'C50', '肺癌':'C34', '攝護腺癌 前列腺癌':'C61', '子宮頸癌':'C53', '子宮內膜癌':'C541', '卵巢癌':'C56', '甲狀腺癌':'C73', '鼻咽癌':'C11', '膀胱癌':'C67', '腎癌':'C64', '口腔癌':'C02 C03 C04 C05 C06', '皮膚癌':'C43 C44',
  '胃食道逆流 胃酸逆流 食道逆流 逆流':'K21', '火燒心 胃灼熱':'R12 K21', '消化不良 胃脹':'K30 R140 R143', '幽門桿菌 幽門螺旋桿菌 胃幽門桿菌':'B9681', '腸躁症 大腸激躁症 腸躁 激躁性腸症候群':'K58',
  '拉肚子 腹瀉':'R197 K529 A09 A084 K591 K580', '腸胃炎 急性腸胃炎':'A09 A084 K529', '黑便 血便 解血便 黑便血便':'K921 K625', '便血 肛門出血 直腸出血':'K625 K921', '吐血 嘔血':'K920', '胃出血 腸胃道出血 消化道出血 胃腸出血':'K922 K920 K921', '便秘':'K590',
  '脂肪肝':'K760 K7581 K700', '膽結石 膽囊結石':'K80', '膽囊息肉':'K824', '肝血管瘤':'D1803', '肝囊腫 肝水泡 肝囊泡':'Q446 K7689', '盲腸炎 闌尾炎':'K35 K36 K37', '胰臟炎 胰腺炎':'K85 K860 K861',
  'a肝 a型肝炎':'B15', 'b肝 b型肝炎 b肝帶原 b型肝炎帶原':'B181 B191 B16', 'c肝 c型肝炎 c肝帶原 c型肝炎帶原':'B182 B1710 B1711 B192', '潰瘍性大腸炎 潰瘍性結腸炎 uc':'K51', '克隆氏症 克隆氏病 cd':'K50', '腸阻塞':'K56', '腸黏連 腹部黏連':'K660 K565', '胃潰瘍':'K25', '十二指腸潰瘍':'K26', '消化性潰瘍':'K27',
  '痔瘡 內痔 外痔':'K64', '肛裂 肛門裂傷':'K600 K601 K602', '肛門廔管 肛瘻':'K603', '肛門膿瘍':'K610', '疝氣 脫腸':'K40 K41 K42 K43 K45 K46', '裂孔疝氣 食道裂孔疝氣 橫膈膜疝氣':'K44',
  '高血壓':'I10 I11 I12 I13 I15 I16', '糖尿病':'E11 E10', '糖尿病腎病變 糖尿病腎病':'E1122', '高血脂 高血脂症 高膽固醇 膽固醇過高 高膽固醇血症':'E78', '高尿酸 尿酸過高':'E790', '痛風':'M10 M1A', '肥胖 肥胖症 過胖':'E66', '過重 體重過重':'E663',
  '甲狀腺亢進 甲亢 甲狀腺機能亢進':'E05', '甲狀腺低下 甲低 甲狀腺機能低下':'E03 E02', '甲狀腺結節':'E041 E042', '缺鐵性貧血':'D50', '地中海貧血 海洋性貧血':'D56',
  '感冒 上呼吸道感染':'J00 J069', '流感 流行性感冒':'J09 J10 J11', '新冠 新冠肺炎 covid covid19 covid-19 確診':'U071', '氣喘':'J45', '肺炎':'J12 J13 J14 J15 J16 J17 J18', '鼻過敏 過敏性鼻炎':'J30', '喉嚨痛 喉嚨發炎 咽喉炎':'J02 J029 R070', '扁桃腺炎':'J03 J350', '鼻竇炎':'J01 J32', '中耳炎':'H65 H66', '結膜炎 紅眼症':'H10', '針眼 麥粒腫':'H000', '暈眩 眩暈 頭暈':'R42 H81', '耳鳴':'H931',
  '泌尿道感染 尿路感染 尿道感染 uti':'N390', '膀胱炎':'N30', '腎結石':'N20', '輸尿管結石':'N201', '腎臟病 慢性腎臟病 ckd':'N18', '攝護腺肥大 前列腺肥大':'N40', '子宮肌瘤':'D25', '經痛':'N944 N945 N946', '更年期':'N95',
  '五十肩 冰凍肩':'M750', '足底筋膜炎':'M722', '板機指 扳機指':'M653', '媽媽手':'M654', '網球肘':'M771', '肌筋膜炎 肌肉痛 肌肉酸痛':'M791', '腰痛 下背痛 閃到腰 腰酸背痛':'M545 S390', '坐骨神經痛':'M543 M544', '椎間盤突出':'M50 M51', '落枕':'M436', '骨鬆 骨質疏鬆':'M81 M80', '退化性關節炎 骨關節炎':'M15 M16 M17 M18 M19', '膝蓋退化 退化性膝關節炎 膝關節退化':'M17', '腕隧道 腕隧道症候群':'G560',
  '中風 腦中風':'I63 I61 I60', '心肌梗塞':'I21 I22', '心衰竭 心臟衰竭':'I50', '心律不整':'I49 I48 I47', '帕金森 巴金森 帕金森氏症':'G20', '失智 失智症':'F01 F02 F03 G30', '失眠':'G470 F510', '憂鬱症 憂鬱':'F32 F33', '焦慮 焦慮症':'F41', '頭痛':'R51 G44 G43', '偏頭痛':'G43', '打鼾':'R0683', '睡眠呼吸中止 睡眠呼吸中止症':'G473',
  '疲倦 倦怠 疲勞 虛弱':'R53', '胸悶 胸痛':'R07', '心悸':'R002', '昏倒 暈倒 昏厥 暈厥':'R55', '水腫':'R60',
  '帶狀疱疹 皮蛇':'B029 B02', '香港腳':'B353', '灰指甲':'B351', '濕疹':'L30 L20', '異位性皮膚炎':'L20', '蕁麻疹':'L50', '接觸性皮膚炎':'L23 L24 L25', '蜂窩性組織炎 蜂窩組織炎':'L03', '青春痘 痤瘡 粉刺':'L70', '掉髮 落髮 圓禿 鬼剃頭':'L63 L64 L65', '疥瘡':'B86', '褥瘡 壓瘡':'L89', '嘴破 口腔潰瘍':'K120 K121',
  '蜂螫 蜜蜂叮':'T634', '狗咬':'W540', '貓咬':'W550', '過敏性休克':'T782',
  '疫苗 打疫苗':'Z23', '健檢 健康檢查':'Z000', '診斷書':'Z027', '息肉':'K635 K317 K621 K824', '大腸息肉':'K635 D12 K514', '肝硬化':'K7460 K7469 K703', '胃痛 上腹痛 胃不舒服':'R1013 R1010 K30', '胃潰瘍出血':'K250 K254 K252 K256', '十二指腸潰瘍出血':'K260 K264 K262 K266', '痔瘡出血':'K64', '體重減輕 體重下降 變瘦':'R634', '體重增加':'R635', '吞嚥困難':'R13', '食道異物 魚刺':'T181 T172', '貧血':'D649 D50 D5 D6', '胃息肉':'K317', '直腸息肉':'K621'
};
const ICD_SAY_MAP = new Map();
for(const k in ICD_SAY) for(const w of k.split(' ')) ICD_SAY_MAP.set(icdNorm(w), ICD_SAY[k].split(' '));

/* 沒有空格的複合詞（右踝扭傷、左手腕骨折）：整個詞查不到時才拆。右邊是官方名稱的寫法 */
const ICD_PIECES = {
  '右側':'右側', '左側':'左側', '雙側':'雙側', '右':'右側', '左':'左側', '兩':'雙側', '雙':'雙側',
  '頭皮':'頭皮', '頭部':'頭部', '頭':'頭', '臉':'臉', '眼睛':'眼', '眼':'眼', '耳朵':'耳', '耳':'耳', '鼻子':'鼻', '鼻':'鼻', '脖子':'頸', '頸部':'頸部', '頸':'頸', '胸':'胸', '肋骨':'肋骨', '背':'背', '腰':'下背',
  '肩膀':'肩', '肩':'肩', '鎖骨':'鎖骨', '上臂':'上臂', '手肘':'肘', '肘':'肘', '前臂':'前臂', '手腕':'腕', '腕':'腕', '手掌':'手部', '大拇指':'拇指', '拇指':'拇指', '食指':'食指', '中指':'中指', '無名指':'無名指', '小指':'小指', '手指':'指', '手部':'手部', '手':'手',
  '髖':'髖', '大腿':'大腿', '膝蓋':'膝', '膝':'膝', '小腿':'小腿', '腳踝':'踝', '踝':'踝', '腳趾':'趾', '腳':'足', '足':'足',
  '扭傷':'扭傷', '挫傷':'挫傷', '瘀傷':'挫傷', '瘀青':'挫傷', '擦傷':'擦傷', '撕裂傷':'撕裂傷', '割傷':'撕裂傷', '骨折':'骨折', '脫臼':'脫臼', '燙傷':'燒傷', '燒傷':'燒傷', '咬傷':'咬傷', '異物':'異物', '拉傷':'拉傷', '疼痛':'疼痛', '痛':'痛', '關節':'', '部':'', '的':''
};
const ICD_PIECE_KEYS = Object.keys(ICD_PIECES).sort((a, b)=> b.length - a.length);
function icdPieces(t){
  const out = []; let rest = '', i = 0;
  while(i < t.length){
    const k = ICD_PIECE_KEYS.find(x=> t.startsWith(x, i));
    if(k){ if(rest){ out.push(rest); rest = ''; } if(ICD_PIECES[k]) out.push(icdNorm(ICD_PIECES[k])); i += k.length; }
    else rest += t[i++];
  }
  if(rest) out.push(rest);
  return out;
}

/* ── 部位與病變機制。先看代碼範圍，再看名稱關鍵字；「未伴有出血」這類否定說法先拿掉 ── */
const icdPlain = zh=> zh.replace(/(未伴有|未併|未涉及|無|非)[^，、（(；伴]*/g, '').replace(/子宮頸|股骨頸|肱骨頸|橈骨頸|膀胱頸|膽囊頸/g, m=> m.slice(0, -1)).replace(/股骨頭|肱骨頭|橈骨頭|乳頭/g, m=> m.slice(0, -1)).replace(/不足|足月|手術|腎上腺/g, '');
const ICD_PARTS = [
  ['頭頸', /^(H|S[01]|C0|C1[0-4]|C3[0-2]|C69|C7[0-3]|D10|J0|J3|K0|K1[0-4]|G4[34]|E0[0-7]|T1[5-7]|T20)/, /頭部|頭皮|頭痛|頸|眼|耳|鼻|喉|咽|口腔|舌|唇|牙|臉|顏面|甲狀腺|扁桃|腦/],
  ['胸', /^(I[0-46-7]|I5[01]|J[1-689]|S2|C3[3-9]|C50|N6[0-4]|R0[0-7]|T21\d1)/, /胸|肺|心臟|支氣管|乳房|肋|縱膈|氣管|食道/],
  ['腹', /^(K[2-9]|K1[5-9]|B1[5-9]|A0|C1[5-9]|C2[0-6]|D1[23]|D37[1-9]|R1|I85|S3[0156]|Q4[0-5])/, /胃|腸|肝|膽|胰|脾|腹|闌尾|食道|肛門|直腸|疝/],
  ['泌尿生殖', /^(N[0-5789]|C5[1-8]|C6[0-8]|A5|A6[0-4]|D2[5-9]|D30|S37|R3)/, /腎|膀胱|尿|攝護腺|前列腺|子宮|卵巢|陰道|陰莖|睪丸|陰囊|外陰/],
  ['背脊', /^(M4|M5|S12|S22[01]|S32[0-2]|S33|S39)/, /脊|椎|下背|背痛|背部|尾骨|薦/],
  ['上肢', /^(S[456]|T2[23]|M653|M654|M75|M77[01]|G56)/, /肩|上臂|肘|腕|手|拇指|鎖骨|肱骨|橈骨|尺骨|掌骨|上肢/],
  ['下肢', /^(S[789]|T2[45]|M1[67]|M722|G57|I83)/, /髖|大腿|膝|小腿|踝|足|腳|趾|股骨|脛骨|腓骨|下肢|蹠|跟骨/],
  ['皮膚', /^(L|B0[0-9]|B35|C4[34]|D2[23]|B86)/, /皮膚|皮炎|疹|癬|疣|指甲|毛囊|蜂窩|壓迫性潰瘍|痤瘡|頭皮/],
  ['全身', /^(E1|E[2-8]|D[5-8]|A[34]|B2|I1|R[56]|R7|Z)/, /糖尿病|貧血|敗血|過敏/]
];
/* 器官圖用：只看代碼，不看名稱（名稱的「胃」會把「十二指腸及胃」一起帶進來）。同一個碼可以屬於好幾個器官。
   大腸不分段：官方碼只有腫瘤與外傷依升、橫、降結腸分，瘜肉、憩室、發炎都不分 */
const ICD_NONE = /(?!)/;
const ICD_ORGANS = [
  ['食道', /^(C15|C49A1|D001|D130|I85|K2[0-3]|K44|K943|Q39|R13|S112|S2781|T181)/, ICD_NONE],
  ['胃', /^(B9681|C16|C49A2|C7A092|D002|D131|D371|D3A092|K25|K27|K28|K29[0-79]|K30|K31[0-46-9A]|K94[2]|K95|Q40[023]|S363|T182|Z8711|Z903)/, ICD_NONE],
  ['十二指腸', /^(B9681|C170|C7A010|D132|D3A010|K26|K27|K29[89]|K31[5-9]|Q410|S364.0|Z8711)/, ICD_NONE],
  ['小腸', /^(A0|C17|C49A3|C784|C7A01|D133|D372|D3A01|K50[089]|K52|K55|K56|K57[014589]|K599|K63|K90|K941|Q41|S364|T183)/, ICD_NONE],
  ['大腸', /^(A0|C18[^1]|C19|C49A4|C785|C7A02[^06]|D01[01]|D12[02-7]|D374|D3A02[^06]|K50[189]|K51|K52|K55|K56|K57[234589]|K58|K59|K63|K94[01]|Q42|Q43|R970|S365|T184|Z1211|Z800|Z8503|Z8601)/, ICD_NONE],
  ['闌尾', /^(C181|C7A020|D121|D373|D3A020|K3[5-8])/, ICD_NONE],
  ['直腸與肛門', /^(C19|C20|C21|C49A5|C785|C7A026|D01[1-3]|D12[7-9]|D375|D3A026|K51[23]|K594|K6[0-2]|K64|Q42[0-3]|Q43[56]|S366|T185)/, ICD_NONE],
  ['肝臟', /^(A064|B1[5-9]|C22|C787|C7B02|D015|D134|D1803|D376|I81|I820|K7[0-7]|Q44[67]|R1[678]|R7989|R799|R932|R945|R978|S3611|Z944)/, ICD_NONE],
  ['膽囊', /^(C23|D135|D376|K80[012678]|K8[127]|K915|Q44[01]|R932|S3612)/, ICD_NONE],
  ['膽管', /^(C221|C24|D135|D376|K74[345]|K80[3-8]|K83|K87|Q44[2-5]|R17|R932|S3613)/, ICD_NONE],
  ['胰臟', /^(C25|D136|D137|E16[3489]|K8[5-7]|Q45[0-3]|S362|Z9041)/, ICD_NONE],
  ['症狀', /^(K590|K591|K92[0-2]|R1[0-9]|R63[0-5])/, ICD_NONE]
];
const ICD_MECHS = [
  ['發炎', /^(K5[0-2]|K29)/, /炎(?!球菌)/],
  ['感染', /^(A|B|J0|J1|J2[0-2])/, /感染|膿|病毒|桿菌|球菌|寄生蟲|蜂窩|結核/],
  ['腫瘤與息肉', /^(C|D[0-4]|Z85|Z80)/, /腫瘤|癌|息肉/],
  ['結石', /^(K80|N2[0-2])/, /結石|膽石/],
  ['出血', /^(K92[0-2]|K625|I6[0-2])/, /出血|吐血|黑便|血尿|咳血|出血性/],
  ['潰瘍', /^(K2[5-8]|L89)/, /潰瘍/],
  ['阻塞狹窄', /^(K56|I63)/, /阻塞|狹窄|梗塞|栓塞|閉塞/],
  ['外傷', /^(S|T0|T1[4-9]|T2|T3[0-4])/, /骨折|扭傷|挫傷|撕裂傷|脫臼|燒傷|咬傷|擦傷|異物/],
  ['代謝內分泌', /^E/, /糖尿病|痛風/],
  ['退化硬化', /^(M1[5-9]|K74)/, /退化|骨關節炎|硬化|萎縮/],
  ['先天', /^Q/, /先天/],
  ['症狀與檢查異常', /^R/, /檢查.*異常/],
  ['健檢與病史', /^Z/, /病史|個人史|家族史|篩檢/]
];
function icdHas(list, name, code, zh){
  const r = list.find(x=> x[0] === name);
  return !!r && (r[1].test(code) || r[2].test(zh));
}
const ICD_SIDES = ['右側', '左側', '雙側', '未明示側性'];
const ICD_VISITS = ['初期照護', '後續照護', '後遺症'];

/* ── 就診別：第 7 碼。A、B、C 是初期，S 是後遺症，其餘是後續 ── */
const icdVisitOf = ch=> /[ABC]/.test(ch) ? '初期照護' : ch === 'S' ? '後遺症' : '後續照護';
// 標籤從英文名稱推得：官方中文有誤植（S92599D 英文是正常癒合，中文卻寫延遲癒合），照中文標會選錯碼
function icdVisitLabel(en, ch){
  if(ch === 'S') return '後遺症';
  const open = /type I or II\b/.test(en) ? 'I、II 型開放性' : /IIIC/.test(en) ? 'III 型開放性' : /open fracture/.test(en) ? '開放性' : /closed fracture/.test(en) ? '閉鎖性' : '';
  const heal = /routine healing/.test(en) ? '正常癒合' : /delayed healing/.test(en) ? '延遲癒合' : /nonunion/.test(en) ? '未癒合' : /malunion/.test(en) ? '癒合不良' : '';
  return [icdVisitOf(ch), open, heal].filter(Boolean).join('　');
}
const icdBase = zh=> zh.replace(/[，,\s]*之*(成人|兒童)?(初|後續?)期?\s*照護/, (m, who)=> who ? '（' + who + '）' : '').replace(/[，,\s]*之*(成人|兒童)?(後遺症)+/, (m, who)=> who ? '（' + who + '）' : '').trim();

/* 一列：{c 代碼或共同的前 6 碼, zh, en, codes:[{c, label, visit}], hay 名稱比對用, key 分類比對用} */
function icdRow(c, zh, en, codes, extra){
  return {c, zh, en, codes, hay: icdNorm(zh + ' ' + en + ' ' + (extra || '')).replace(/(\S)\s+(?=[一-鿿])/g, '$1'), plain: icdPlain(zh)};
}
function icdParse(text){
  const out = []; let g = null;
  const flush = ()=>{
    if(!g) return;
    const last = g.rows[g.rows.length - 1], base = last[0][6] === 'S' ? last : g.rows[0];
    out.push(icdRow(g.k, icdBase(base[1]), base[2].replace(/, (initial|subsequent) encounter.*$|, sequela$/i, ''),
      g.rows.map(r=> ({c: r[0], label: icdVisitLabel(r[2], r[0][6]), visit: icdVisitOf(r[0][6])})), g.rows.map(r=> r[1]).join(' ')));
    g = null;
  };
  for(const line of text.split('\n')){
    const r = line.split('\t');
    if(r.length < 3) continue;
    if(r[0].length === 7 && /[A-S]$/.test(r[0])){
      const k = r[0].slice(0, 6);
      if(g && g.k !== k) flush();
      if(!g) g = {k, rows: []};
      g.rows.push(r);
    }else{ flush(); out.push(icdRow(r[0], r[1], r[2], [{c: r[0]}])); }
  }
  flush();
  return out;
}

/* ── 搜尋 ── f = {organ, part, mech, side, visit}，空字串＝不限 ── */
function icdFilter(row, f){
  if(f.organ && !icdHas(ICD_ORGANS, f.organ, row.c, row.plain)) return false;
  if(f.part && !icdHas(ICD_PARTS, f.part, row.c, row.plain)) return false;
  if(f.mech && !icdHas(ICD_MECHS, f.mech, row.c, row.plain)) return false;
  if(f.side && row.hay.indexOf(f.side) < 0) return false;
  if(f.visit && !row.codes.some(x=> x.visit === f.visit)) return false;
  return true;
}
/* 一個詞對一列的分數：0 不符。代碼 > 常見說法 > 名稱開頭 > 名稱中間 */
function icdHit(row, t){
  if(icdIsCode(t)){
    const c = icdCode(t);
    if(row.c === c || row.codes.some(x=> x.c === c)) return 9;
    if(row.c.startsWith(c) || row.codes.some(x=> x.c.startsWith(c))) return 8;
  }
  const say = ICD_SAY_MAP.get(t);
  if(say){ const i = say.findIndex(p=> row.c.startsWith(p)); if(i >= 0) return 7 - i * .1; }
  // 單一個「指」是手指，不是十二指腸
  const at = t === '指' ? row.hay.replace(/十二指腸/g, '').indexOf(t) : row.hay.indexOf(t);
  return at < 0 ? 0 : at === 0 ? 4 : 3;
}
function icdSearch(rows, q, f){
  f = f || {};
  const n = icdNorm(q).trim();
  let terms = n ? n.split(/[\s,，、]+/).filter(Boolean) : [];
  if(terms.length > 1 && ICD_SAY_MAP.has(n)) terms = [n];
  const run = ts=>{
    const hit = [];
    rows.forEach((r, i)=>{
      if(!icdFilter(r, f)) return;
      let s = 0;
      for(const t of ts){ const h = icdHit(r, t); if(!h) return; s += h; }
      hit.push({r, s, i});
    });
    return hit;
  };
  let hit = run(terms);
  if(!hit.length && terms.length){
    const more = terms.flatMap(t=> icdIsCode(t) || ICD_SAY_MAP.has(t) ? [t] : icdPieces(t));
    if(more.length && more.join() !== terms.join()) hit = run(more);
  }
  // 分數相同時依原順序（代碼順序），相近的碼才會排在一起
  return hit.sort((a, b)=> b.s - a.s || a.i - b.i).map(h=> h.r);
}
/* 像代碼、但官方檔只有它的下一層：分類碼，不能申報 */
function icdParent(rows, q){
  const c = icdCode(q);
  if(!icdIsCode(c) || c.length < 3) return '';
  let child = false;
  for(const r of rows){
    if(r.c === c && r.codes[0].c === c || r.codes.some(x=> x.c === c)) return '';
    if(r.c.startsWith(c)) child = true;
  }
  return child ? c : '';
}

/* ── 相近的碼並列：把每個名稱切段，回傳 [[文字, 是否不同], …]；全部都不同時不標 ── */
const icdSeg = zh=> zh.replace(/(，|未伴有|未併|伴有|合併|併)/g, '\u0001$1').split('\u0001').filter(Boolean);
function icdDiff(names){
  const segs = names.map(icdSeg);
  if(names.length < 2) return segs.map(s=> s.map(x=> [x, false]));
  const same = x=> segs.every(s=> s.includes(x));
  const none = !segs[0].some(same);
  return segs.map(s=> s.map(x=> [x, !none && !same(x)]));
}

/* ── 首頁的分類 ── 順序照這裡寫的列；[小類, 代碼規則, 「全部」要帶入的搜尋字]。
   「其他」收同一大類裡沒有歸到小類的碼，所以診所攻略新增常用碼時不會漏掉。
   ICD_EXTRA：首頁要有、但診所攻略沒有的碼；診所攻略補上之後以診所攻略為準。 */
const ICD_EXTRA = [
  {c: 'N200', g: '慢性病', zh: '腎結石', en: 'Calculus of kidney', of: '腎結石'}
];
const ICD_HOME = [
  ['慢性病', [
    ['高血壓', /^I1[0-6]/, '高血壓'],
    ['高血脂', /^E78/, '高血脂'],
    ['糖尿病', /^(E1[0-3]|R73)/, '糖尿病'],
    ['代謝症候群與肥胖', /^(E888|E66)/, '肥胖'],
    ['甲狀腺', /^E0[0-7]/, '甲狀腺'],
    ['其他', null, ''],
    ['腎水腫', /^N13/, '腎水腫'],
    ['腎結石', /^N20/, '腎結石']
  ]],
  ['感染與一般症狀', [
    ['泌尿道感染', /^(N390|N30|N10)/, '泌尿道感染'],
    ['感冒與流感', /^(J0|J1[01]|R05)/, '感冒'],
    ['發燒', /^R50/, '發燒'],
    ['其他', null, '']
  ]],
  ['行政與健檢', [['', null, '']]]
];
/* 回傳 [{g, subs:[{n, q, rows}]}]，沒有碼的小類不列 */
function icdHome(list){
  const groups = ICD_HOME.map(([g, subs])=> ({g, subs: subs.map(([n, re, q])=> ({n, re, q, rows: []}))}));
  const mine = list.filter(r=> groups.some(x=> x.g === r.g)).sort((a, b)=> a.c < b.c ? -1 : 1);
  for(const r of mine){
    const hit = groups.flatMap(x=> x.subs).find(s=> s.re && s.re.test(r.c));
    (hit || groups.find(x=> x.g === r.g).subs.find(s=> !s.re)).rows.push(r);
  }
  // 小類名稱寫在前面的病先列：代謝症候群在肥胖之前（其餘照代碼順序）
  for(const s of groups.flatMap(x=> x.subs)) if(s.n === '代謝症候群與肥胖') s.rows.sort((a, b)=> /^E888/.test(b.c) - /^E888/.test(a.c));
  return groups.map(x=> ({g: x.g, subs: x.subs.filter(s=> s.rows.length)}));
}

/* ── 選了器官之後的分類 ── 院長指定分三段：診所攻略有列的（息肉、潰瘍、發炎排最前面）、
   和它們前三碼相同的、其他。後兩段依序是疾病、功能性問題、良性腫瘤、惡性腫瘤，其餘接在後面。
   規則由上往下比對，都不符的歸沒有規則的那一類（疾病）。功能性包含蠕動障礙（賁門鬆弛不能、胃輕癱）；毒性巨結腸症 K593 不算。
   R180 是惡性腹水。Q446 肝囊腫是門診常見的病，不歸先天。 */
const ICD_KINDS = [
  ['功能性問題', /^(K22[04]|K30|K313|K3184|K58|K59(?!3)|K834)/],
  ['良性腫瘤與息肉', /^(D1|D3A|K228[12]|K317|K514|K62[01]|K635)/],
  ['惡性腫瘤', /^(C|R180)/],
  ['原位癌與性質未定的腫瘤', /^(D0|D3[7-9]|D4)/],
  ['病史與篩檢', /^Z(?!9)/],
  ['外傷、先天與術後', /^(S|T|Q(?!446)|K9[145]|Z9)/]
];
const ICD_FRONT = [
  ['息肉', /^(K228[12]|K317|K514|K62[01]|K635)/],
  ['潰瘍', /^(K221|K2[5-8]|K626|K633)/],
  ['發炎與感染', /^(A0|B1[5-9]|B9681|K2[019]|K3[5-7]|K5[0-2]|K73|K75|K81|K830|K85|K86[01])/]
];
/* 完整碼分成 [和診所攻略前三碼相同的, 其他]。own＝這個器官在診所攻略的碼 */
function icdNear(list, own){
  const heads = new Set(own.map(r=> r.c.slice(0, 3))), at = r=> heads.has(r.c.slice(0, 3));
  return [list.filter(at), list.filter(r=> !at(r))];
}
/* 回傳 [{n, rows}]，沒有碼的類別不列；類別內維持傳進來的順序，只把前三碼相同的
   收在一起、照代碼排（畫面上框成一組並列）。part＝'診所'、'相近' 或 '其他' */
function icdKinds(list, organ, part){
  const own = part === '診所', what = organ === '症狀' ? '症狀' : '疾病';
  const first = [[own ? (organ === '症狀' ? '常見症狀' : '其他常見疾病') : (part === '其他' ? '其他' : '') + what, null]];
  const out = (own ? ICD_FRONT : []).concat(first, ICD_KINDS.map(k=> own && k[0] === '良性腫瘤與息肉' ? ['良性腫瘤', k[1]] : k)).map(([n, re])=> ({n, re, rows: []}));
  for(const r of list) (out.find(k=> k.re && k.re.test(r.c)) || out.find(k=> !k.re)).rows.push(r);
  const near = rs=>{ const m = new Map(); for(const r of rs){ const k = r.c.slice(0, 3); m.has(k) ? m.get(k).push(r) : m.set(k, [r]); } return [...m.values()].flatMap(a=> a.sort((x, y)=> x.c < y.c ? -1 : 1)); };
  return out.filter(k=> k.rows.length).map(k=> ({n: k.n, rows: near(k.rows)}));
}
