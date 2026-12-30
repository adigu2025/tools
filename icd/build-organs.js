/* 產生 ICD-10 分頁的器官圖：organs.png（線稿，底色透明）與 organs.js（每個器官的可點範圍）。
   用法（在 tools 資料夾）：node icd/build-organs.js            重新產生
                           node icd/build-organs.js <檔名.png>  另外輸出一張上色的檢查圖
   來源是 edu-src/anatomy/ 的兩張線稿，只讀不改。作法：從器官內的一點往外填滿，碰到線就停；
   線稿本來就開口的地方（食道上端、幽門、直腸與乙狀結腸交界等）用 WALL 補一條看不見的牆。
   座標一律用原圖（2480 × 1748）除以 K 的值。 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..'), K = 1.08;

/* 四張小圖：來源、裁切範圍 [x, y, 寬, 高]、放到成品的位置 [x, y]。成品 W × H，圖一律縮成 S 倍 */
const W = 1580, H = 1770, S = .47, INK_W = 1080, INK_H = 1000;   // 線稿圖檔只佔左上角 INK_W × INK_H，其餘是下面手寫的向量線條
const FIGS = [
  {src: 'upper-gi', crop: [215, 300, 775, 1020], at: [50, 14]},
  {src: 'upper-gi', crop: [1190, 285, 1010, 1045], at: [560, 60]},
  {src: 'hepatobiliary', crop: [130, 510, 945, 600], at: [10, 680]},
  {src: 'hepatobiliary', crop: [1190, 505, 1010, 610], at: [585, 685]}
];
/* 泌尿系統：自己畫的示意線條。左側寫一份，right() 以中線 x = MID 鏡射成另一側。
   兩顆腎臟與兩條輸尿管刻意拉開，中間放得下名稱，看起來也不擠（院長 2026-12-27 指定） */
const MID = 1365;
const move = (d, dx, dy)=> d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y)=> (+x + dx) + ' ' + (+y + dy));
const right = (d, mid = MID)=> d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y)=> +(2 * mid - x).toFixed(1) + ' ' + y);
const KIDNEY = move('M1062 200C1100 198 1118 232 1112 262C1108 282 1092 286 1092 304C1092 322 1110 326 1112 346C1116 382 1096 404 1060 402C1020 398 1006 350 1007 300C1008 246 1026 202 1062 200Z', 160, -2);
const URETER = move('M1028 290C1050 294 1062 306 1064 332C1067 400 1058 470 1066 520C1071 550 1084 572 1090 598L1080 604C1074 580 1060 556 1055 524C1047 474 1056 400 1052 338C1050 324 1042 316 1028 318Z', 220, -2);
const CALYX = move('M1088 296C1070 288 1062 268 1060 246M1088 304C1068 304 1052 302 1036 300M1088 312C1070 320 1062 338 1060 358', 160, -2);
const URINARY = {
  '腎臟': KIDNEY + right(KIDNEY),
  '輸尿管': URETER + right(URETER),
  '膀胱': move('M1145 668C1190 664 1226 690 1224 732C1222 776 1178 794 1160 808L1130 808C1112 794 1068 776 1066 732C1064 690 1100 664 1145 668Z', 220, -92),
  '攝護腺': move('M1130 812C1104 808 1094 826 1098 846C1102 868 1128 878 1145 868C1162 878 1188 868 1192 846C1196 826 1186 808 1160 812Z', 220, -92)
};
const URINARY_LINES = CALYX + right(CALYX) + move('M1139 872L1139 892M1151 872L1151 892', 220, -92);
/* 心肺、甲狀腺、人體正面與背面：同樣是自己畫的示意線條，座標以各圖的中線為 x = 0，both() 補上鏡射的另一側。
   人體圖取代右欄的部位按鈕；症狀、全身、皮膚在身體上沒有固定位置，畫成三個框放在旁邊（院長 2026-12-30 指定用圖取代按鈕） */
const both = d=> d + right(d, 0);
const LUNG = 'M-66 62C-104 58 -142 120 -166 204C-188 284 -200 366 -196 440C-196 452 -188 452 -180 444C-150 412 -96 396 -44 412C-34 414 -32 406 -36 396C-54 354 -62 300 -46 252C-38 230 -34 204 -36 176C-38 128 -38 66 -66 62ZM66 62C104 58 142 120 166 204C188 284 200 366 196 440C196 452 188 452 180 444C166 430 150 420 134 414C122 408 122 398 128 388C142 360 130 316 104 280C84 252 62 236 52 214C40 188 38 66 66 62Z';
const HEART = 'M-34 250C-22 232 -6 226 8 224C24 222 40 224 52 236C82 262 112 296 118 332C124 366 108 392 82 400C46 408 6 404 -18 390C-46 360 -56 300 -34 250Z';
const CHEST_LINES = 'M-14 10L-14 108C-16 128 -30 142 -52 154M14 10L14 108C16 128 30 142 52 154M-14 128M-34 162C-16 152 -4 140 0 128C4 140 16 152 34 162M-14 26C-6 31 6 31 14 26M-14 44C-6 49 6 49 14 44M-14 62C-6 67 6 67 14 62M-14 80C-6 85 6 85 14 80M-14 98C-6 103 6 103 14 98M-42 266L-42 192C-42 186 -27 186 -27 192L-27 239M-16 228C-18 190 4 176 24 178C44 180 54 200 52 234M6 224C5 206 12 200 21 200C31 200 34 210 33 226M-190 330C-150 290 -100 268 -56 268M-160 240C-120 250 -84 252 -48 246M100 268C140 296 170 330 192 372M30 232C22 268 40 320 84 372';
const THYROID = 'M-32 122C-40 96 -48 40 -66 36C-84 34 -98 76 -106 118C-114 164 -102 202 -82 208C-62 212 -46 196 -36 174C-26 164 -12 160 0 160C12 160 26 164 36 174C46 196 62 212 82 208C102 202 114 164 106 118C98 76 84 34 66 36C48 40 40 96 32 122C22 130 12 132 0 132C-12 132 -22 130 -32 122Z';
const THYROID_LINES = 'M0 22C-14 10 -34 4 -50 -4C-54 20 -50 48 -40 70C-24 82 -10 86 0 86C10 86 24 82 40 70C50 48 54 20 50 -4C34 4 14 10 0 22L0 60M-30 88C-28 98 -30 108 -32 118M30 88C28 98 30 108 32 118M-30 98C-12 108 12 108 30 98M-36 180L-34 262M36 180L34 262M-35 184C-14 193 14 193 35 184M-35 204C-14 213 14 213 35 204M-35 224C-14 233 14 233 35 224M-35 244C-14 253 14 253 35 244';
const HEAD = 'M0 0C22 0 34 15 34 37C35 40 39 40 38 48C37 56 34 60 31 60C29 70 24 78 18 83C18 96 20 104 32 110C20 117 9 120 0 120C-9 120 -20 117 -32 110C-20 104 -18 96 -18 83C-24 78 -29 70 -31 60C-34 60 -37 56 -38 48C-39 40 -35 40 -34 37C-34 15 -22 0 0 0Z';
const CHEST = 'M32 110C44 115 56 117 66 121C60 138 58 156 61 176C61 192 59 208 56 224C44 226 30 214 0 206C-30 214 -44 226 -56 224C-59 208 -61 192 -61 176C-58 156 -60 138 -66 121C-56 117 -44 115 -32 110C-20 117 -9 120 0 120C9 120 20 117 32 110Z';
const BELLY = 'M0 206C30 214 44 226 56 224C52 242 51 256 54 272C56 284 60 294 63 306C44 300 22 304 0 304C-22 304 -44 300 -63 306C-60 294 -56 284 -54 272C-51 256 -52 242 -56 224C-44 226 -30 214 0 206Z';
const PELVIS = 'M0 304C22 304 44 300 63 306C46 324 22 344 6 362C3 366 -3 366 -6 362C-22 344 -46 324 -63 306C-44 300 -22 304 0 304Z';
const ARM = both('M66 121C82 126 92 140 92 162C92 184 97 204 102 224C108 246 114 270 118 300C124 308 130 320 132 334C133 348 130 362 124 372C119 380 113 376 113 368C112 362 111 356 109 350C105 340 103 332 103 322C102 314 103 308 104 302C96 282 86 258 80 234C74 214 66 196 61 176C58 156 60 138 66 121Z');
const LEG = both('M63 306C71 334 73 366 69 400C66 428 60 448 58 470C62 494 62 520 55 550C49 578 45 596 45 612C46 624 54 634 60 644C62 652 56 656 46 656C36 656 27 652 25 642C24 632 27 622 27 610C24 586 18 562 16 534C14 510 19 490 18 468C15 436 8 400 4 364L6 362C22 344 46 324 63 306Z'), LEG_BACK = both('M63 306C71 334 73 366 69 400C66 428 60 448 58 470C62 494 62 520 55 550C49 578 45 596 45 612C46 624 52 634 54 644C54 652 48 656 40 656C32 656 27 652 26 642C25 632 27 622 27 610C24 586 18 562 16 534C14 510 19 490 18 468C15 436 6 402 2 372C0 354 0 336 0 318C20 306 42 300 63 306Z');
const BACK = 'M32 110C44 115 56 117 66 121C60 138 58 156 61 176C61 192 59 208 56 224C52 242 51 256 54 272C56 284 60 294 63 306C42 300 20 306 0 318C-20 306 -42 300 -63 306C-60 294 -56 284 -54 272C-51 256 -52 242 -56 224C-59 208 -61 192 -61 176C-58 156 -60 138 -66 121C-56 117 -44 115 -32 110C-20 117 -9 120 0 120C9 120 20 117 32 110Z';
const FRONT_LINES = 'M-14 48L-8 48M8 48L14 48M0 50L-3 62L3 62M-9 72C-4 75 4 75 9 72M0 130L0 154' + both('M8 126C24 124 42 126 56 130M28 474C34 482 46 482 51 474');
const SPINE = Array.from({length: 8}, (_, i)=> 126 + i * 14).map(y=> 'M-5 ' + y + 'L5 ' + y + 'M0 ' + y + 'L0 ' + (y + 8)).join('');
const BACK_LINES = SPINE + both('M20 134C32 140 46 150 48 160C46 178 38 192 30 196C24 180 20 156 20 134M4 372C22 382 48 380 64 364M24 468C32 474 46 474 53 468');
const frame = (x, y)=> 'M' + (x + 32) + ' ' + y + 'L' + (x + 118) + ' ' + y + 'C' + (x + 160) + ' ' + y + ' ' + (x + 160) + ' ' + (y + 72) + ' ' + (x + 118) + ' ' + (y + 72) + 'L' + (x + 32) + ' ' + (y + 72) + 'C' + (x - 10) + ' ' + (y + 72) + ' ' + (x - 10) + ' ' + y + ' ' + (x + 32) + ' ' + y + 'Z';
const lungs = d=> move(d, 1350, 40), neck = d=> move(d, 1270, 700), front = d=> move(d, 255, 1080), rear = d=> move(d, 740, 1080), low = d=> move(d, 0, 965);
const DRAWN = {
  '肺臟': lungs(LUNG), '心臟': lungs(HEART), '甲狀腺': neck(THYROID),
  '頭頸': front(HEAD) + rear(HEAD), '胸': front(CHEST), '腹': front(BELLY), '泌尿生殖': front(PELVIS),
  '上肢': front(ARM) + rear(ARM), '下肢': front(LEG) + rear(LEG_BACK), '背脊': rear(BACK),
  '症狀': frame(942, 1220), '全身': frame(942, 1340), '皮膚': frame(942, 1460)
};
for(const n in URINARY) DRAWN[n] = low(URINARY[n]);
const LINES = Object.values(DRAWN).join('') + low(URINARY_LINES) + lungs(CHEST_LINES) + neck(THYROID_LINES) + front(FRONT_LINES) + rear(BACK_LINES)
  + 'M251 1408C251 1403 259 1403 259 1408C259 1413 251 1413 251 1408M259 1410L342 1474';   // 泌尿生殖的名稱放在旁邊，拉一條線指過去
/* 每個器官：[小圖序號, [起點…]] */
const SEEDS = {
  '食道': [[0, [[555, 400]]]],
  '胃': [[0, [[800, 850]]]],
  '十二指腸': [[0, [[280, 1100]]], [3, [[1440, 760], [1390, 900], [1550, 1050], [1760, 950], [1765, 1040], [1337, 900], [1433, 900], [1480, 1000]]]],
  '小腸': [[1, [[1700, 830]]]],
  '大腸': [[1, [[1320, 800]]]],
  '闌尾': [[1, [[1460, 1095]]]],
  '直腸與肛門': [[1, [[1700, 1200]]]],
  '肝臟': [[2, [[400, 700], [240, 1030], [520, 935]]]],
  '膽囊': [[2, [[370, 990]]], [3, [[1290, 740]]]],
  '膽管': [[2, [[570, 980]]], [3, [[1537, 780]]]],
  '胰臟': [[3, [[1650, 720], [1580, 950], [1700, 785], [1490, 820]]]]
};
/* 補牆：[小圖序號, 折線] */
const WALL = [
  [0, [[508, 338], [598, 338]]], [0, [[683, 673], [634, 750]]], [0, [[421, 965], [400, 1040]]], [0, [[626, 1298], [728, 1296]]],
  [1, [[1415, 1068], [1438, 1060]]], [1, [[1708, 1088], [1738, 986]]], [1, [[1716, 1312], [1760, 1312]]],
  [1, [[1468, 1010], [1505, 1060], [1520, 1110], [1560, 1122], [1605, 1112], [1636, 1080]]],
  [2, [[500, 886], [492, 912]]], [2, [[509, 855], [510, 842], [517, 833]]], [2, [[563, 806], [572, 813], [585, 819]]], [2, [[440, 963], [460, 962]]],
  [3, [[1407, 604], [1414, 638]]], [3, [[1502, 564], [1519, 553], [1532, 577], [1554, 571]]], [3, [[1532, 862], [1508, 905], [1517, 912]]]
];

/* ── PNG 讀寫（只處理 8 位元 RGBA、非交錯） ── */
function readPng(file){
  const b = fs.readFileSync(file), w = b.readUInt32BE(16), h = b.readUInt32BE(20), idat = [];
  for(let p = 8; p < b.length;){ const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8); if(t === 'IDAT') idat.push(b.subarray(p + 8, p + 8 + n)); p += 12 + n; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), n = w * 4, out = Buffer.alloc(n * h);
  for(let y = 0; y < h; y++){
    const f = raw[y * (n + 1)];
    for(let i = 0; i < n; i++){
      const a = i > 3 ? out[y * n + i - 4] : 0, u = y ? out[(y - 1) * n + i] : 0, c = i > 3 && y ? out[(y - 1) * n + i - 4] : 0;
      const pa = Math.abs(u - c), pb = Math.abs(a - c), pc = Math.abs(a + u - 2 * c);
      out[y * n + i] = raw[y * (n + 1) + 1 + i] + [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f];
    }
  }
  return {w, h, d: out};
}
const CRC = Array.from({length: 256}, (_, n)=>{ for(let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function writePng(file, w, h, type, bpp, d){
  const chunk = (t, x)=>{
    const body = Buffer.concat([Buffer.from(t, 'latin1'), x]), o = Buffer.alloc(body.length + 8); let c = 0xFFFFFFFF;
    for(const v of body) c = CRC[(c ^ v) & 255] ^ (c >>> 8);
    o.writeUInt32BE(x.length, 0); body.copy(o, 4); o.writeUInt32BE((c ^ 0xFFFFFFFF) >>> 0, body.length + 4); return o;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = type;
  const rows = []; for(let y = 0; y < h; y++) rows.push(Buffer.from([0]), d.subarray(y * w * bpp, (y + 1) * w * bpp));
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows), {level: 9})), chunk('IEND', Buffer.alloc(0))]));
}

/* ── 線有多黑：0 是空白，1 是全黑 ── */
const INK = {};
for(const name of ['upper-gi', 'hepatobiliary']){
  const p = readPng(path.join(ROOT, 'edu-src/anatomy', name + '.png')), ink = new Float32Array(p.w * p.h);
  for(let i = 0; i < ink.length; i++) ink[i] = p.d[i * 4 + 3] / 255 * (1 - (p.d[i * 4] + p.d[i * 4 + 1] + p.d[i * 4 + 2]) / 765);
  INK[name] = {w: p.w, h: p.h, ink};
}

/* ── 線稿：輸出 2 倍解析度，只留透明度，顏色由 CSS 決定（深色模式才能換色） ── */
const R = 2, OW = INK_W * R, OH = INK_H * R, line = Buffer.alloc(OW * OH * 2);
for(const g of FIGS){
  const s = INK[g.src], step = K / S / R;
  for(let y = 0; y < g.crop[3] * S * R; y++) for(let x = 0; x < g.crop[2] * S * R; x++){
    const sx = g.crop[0] * K + x * step, sy = g.crop[1] * K + y * step; let sum = 0, n = 0;
    for(let j = Math.floor(sy); j < sy + step; j++) for(let i = Math.floor(sx); i < sx + step; i++){ sum += s.ink[j * s.w + i] || 0; n++; }
    line[((y + g.at[1] * R) * OW + x + g.at[0] * R) * 2 + 1] = Math.min(255, Math.round(sum / n * 1.25 * 255));
  }
}
writePng(path.join(__dirname, 'organs.png'), OW, OH, 4, 2, line);

/* ── 可點範圍 ── */
const block = FIGS.map(g=> Uint8Array.from(INK[g.src].ink, v=> v > .4 ? 1 : 0));
for(const [fi, pts] of WALL){
  const w = INK[FIGS[fi].src].w;
  for(let i = 1; i < pts.length; i++){
    const [a, b] = [pts[i - 1], pts[i]].map(p=> p.map(v=> v * K)), n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    for(let t = 0; t <= n; t++){
      const x = Math.round(a[0] + (b[0] - a[0]) * t / n), y = Math.round(a[1] + (b[1] - a[1]) * t / n);
      for(let j = -1; j <= 1; j++) for(let k = -1; k <= 1; k++) block[fi][(y + j) * w + x + k] = 1;
    }
  }
}
function grow(m, w, h, r, v){   // v = 1 往外長 r 格，v = 0 往內縮
  let a = m;
  for(let s = 0; s < r; s++){
    const b = a.slice();
    for(let y = 1; y < h - 1; y++) for(let x = 1; x < w - 1; x++){ const i = y * w + x; if(a[i] !== v && (a[i - 1] === v || a[i + 1] === v || a[i - w] === v || a[i + w] === v)) b[i] = v; }
    a = b;
  }
  return a;
}
/* 外框：沿著邊界走一圈，只取外圍，內部的線不挖洞 */
function outlines(m, w, h){
  const seen = new Uint8Array(m.length), out = [], D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  for(let s = 0; s < m.length; s++){
    if(!m[s] || seen[s]) continue;
    const st = [s]; seen[s] = 1; let area = 0;
    while(st.length){ const i = st.pop(); area++; for(const j of [i - 1, i + 1, i - w, i + w]) if(m[j] && !seen[j]){ seen[j] = 1; st.push(j); } }
    if(area < 400) continue;
    const pts = []; let x = s % w, y = (s / w) | 0, d = 0; const x0 = x, y0 = y;
    do{
      pts.push([x, y]); let k = 0;
      for(d = (d + 6) % 8; k < 8 && !m[(y + D[d][1]) * w + x + D[d][0]]; k++) d = (d + 1) % 8;
      x += D[d][0]; y += D[d][1];
    }while((x !== x0 || y !== y0) && pts.length < 60000);
    out.push(pts);
  }
  return out;
}
function simplify(p, e){
  if(p.length < 3) return p;
  const a = p[0], b = p[p.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let far = 0, at = 0;
  for(let i = 1; i < p.length - 1; i++){
    const d = L ? Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]);
    if(d > far){ far = d; at = i; }
  }
  return far <= e ? [a, b] : simplify(p.slice(0, at + 1), e).slice(0, -1).concat(simplify(p.slice(at), e));
}
const SHAPES = {}, check = process.argv[2] ? FIGS.map(g=> new Uint8Array(INK[g.src].w * INK[g.src].h)) : null; let id = 0;
const leaks = [];
for(const name in SEEDS){
  let d = ''; id++;
  for(const [fi, seeds] of SEEDS[name]){
    const g = FIGS[fi], {w, h} = INK[g.src], wall = block[fi], m = new Uint8Array(w * h);
    for(const s of seeds){
      const st = [Math.round(s[1] * K) * w + Math.round(s[0] * K)];
      if(wall[st[0]]) throw new Error(name + ' 的起點 ' + s + ' 落在線上');
      while(st.length){
        const i = st.pop(); if(m[i] || wall[i]) continue;
        const x = i % w, y = (i / w) | 0;
        if(x < g.crop[0] * K + 2 || x > (g.crop[0] + g.crop[2]) * K - 2 || y < g.crop[1] * K + 2 || y > (g.crop[1] + g.crop[3]) * K - 2){ leaks.push(name + ' 從 ' + s + ' 漏到圖外'); break; }
        m[i] = 1; st.push(i - 1, i + 1, i - w, i + w);
      }
    }
    if(check) m.forEach((v, i)=>{ if(v) check[fi][i] = id; });
    // 先長再縮，把器官內部的細線蓋掉，最後停在外框線的中間
    for(const pts of outlines(grow(grow(m, w, h, 9, 1), w, h, 6, 0), w, h)){
      const half = pts.length >> 1, q = simplify(pts.slice(0, half + 1), 1.6).slice(0, -1).concat(simplify(pts.slice(half), 1.6));
      d += 'M' + q.map(p=> [(p[0] / K - g.crop[0]) * S + g.at[0], (p[1] / K - g.crop[1]) * S + g.at[1]].map(v=> +v.toFixed(1)).join(' ')).join('L') + 'Z';
    }
  }
  SHAPES[name] = d;
}
if(check){   // 檢查圖：四張小圖上下排，填滿的範圍上色
  const cw = 1100, ch = FIGS.reduce((n, g)=> n + Math.round(g.crop[3] * K), 0), d = Buffer.alloc(cw * ch * 3, 255), C = [[230, 120, 120], [250, 200, 90], [130, 200, 120], [120, 200, 230], [170, 150, 230], [240, 140, 210], [200, 170, 120], [240, 170, 130], [150, 220, 190], [110, 150, 240], [220, 220, 110]];
  let top = 0;
  FIGS.forEach((g, fi)=>{
    const s = INK[g.src], x0 = Math.round(g.crop[0] * K), y0 = Math.round(g.crop[1] * K);
    for(let y = 0; y < Math.round(g.crop[3] * K); y++) for(let x = 0; x < Math.min(cw, g.crop[2] * K); x++){
      const i = (y + y0) * s.w + x + x0, c = check[fi][i] ? C[check[fi][i] - 1] : [255, 255, 255], o = ((top + y) * cw + x) * 3;
      for(let k = 0; k < 3; k++) d[o + k] = block[fi][i] && s.ink[i] < .2 ? [255, 0, 0][k] : c[k] * (1 - s.ink[i]);
    }
    top += Math.round(g.crop[3] * K);
  });
  writePng(process.argv[2], cw, ch, 2, 3, d);
}
Object.assign(SHAPES, DRAWN);
if(leaks.length){ console.error(leaks.join('\n')); process.exit(1); }
fs.writeFileSync(path.join(__dirname, 'organs.js'), '/* 由 build-organs.js 產生，不手改。每個器官與部位的可點範圍，畫布 ' + W + ' × ' + H + '，organs.png 佔左上角 ' + INK_W + ' × ' + INK_H + ' */\nconst ICD_FIG = ' + JSON.stringify({w: W, h: H, ink: INK_W, inkH: INK_H, lines: LINES, shapes: SHAPES}).replace(/("[^"]+":"M)/g, '\n$1') + ';\n');
console.log('organs.png ' + (fs.statSync(path.join(__dirname, 'organs.png')).size / 1024 | 0) + ' KB，organs.js ' + (fs.statSync(path.join(__dirname, 'organs.js')).size / 1024 | 0) + ' KB，' + Object.keys(SHAPES).length + ' 個器官與部位');
