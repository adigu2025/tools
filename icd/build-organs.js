/* 產生 ICD-10 分頁的器官圖：organs.png（線稿，底色透明）與 organs.js（每個器官的可點範圍）。
   用法（在 tools 資料夾）：node icd/build-organs.js            重新產生
                           node icd/build-organs.js <檔名.png>  另外輸出一張上色的檢查圖
   來源是 edu-src/anatomy/ 的兩張線稿，只讀不改。作法：從器官內的一點往外填滿，碰到線就停；
   線稿本來就開口的地方（食道上端、幽門、直腸與乙狀結腸交界等）用 WALL 補一條看不見的牆。
   座標一律用原圖（2480 × 1748）除以 K 的值。 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..'), K = 1.08;

/* 四張小圖：來源、裁切範圍 [x, y, 寬, 高]、放到成品的位置 [x, y]。成品 W × H，圖一律縮成 S 倍 */
const W = 1580, H = 1000, S = .47, INK_W = 1080;   // 線稿圖檔只佔左邊 INK_W，右邊的泌尿系統是下面手寫的向量線條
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
const right = d=> d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y)=> (2 * MID - x) + ' ' + y);
const KIDNEY = move('M1062 200C1100 198 1118 232 1112 262C1108 282 1092 286 1092 304C1092 322 1110 326 1112 346C1116 382 1096 404 1060 402C1020 398 1006 350 1007 300C1008 246 1026 202 1062 200Z', 160, -2);
const URETER = move('M1028 290C1050 294 1062 306 1064 332C1067 400 1058 470 1066 520C1071 550 1084 572 1090 598L1080 604C1074 580 1060 556 1055 524C1047 474 1056 400 1052 338C1050 324 1042 316 1028 318Z', 220, -2);
const CALYX = move('M1088 296C1070 288 1062 268 1060 246M1088 304C1068 304 1052 302 1036 300M1088 312C1070 320 1062 338 1060 358', 160, -2);
const URINARY = {
  '腎臟': KIDNEY + right(KIDNEY),
  '輸尿管': URETER + right(URETER),
  '膀胱': move('M1145 668C1190 664 1226 690 1224 732C1222 776 1178 794 1160 808L1130 808C1112 794 1068 776 1066 732C1064 690 1100 664 1145 668Z', 220, -92),
  '攝護腺': move('M1130 812C1104 808 1094 826 1098 846C1102 868 1128 878 1145 868C1162 878 1188 868 1192 846C1196 826 1186 808 1160 812Z', 220, -92)
};
const LINES = Object.values(URINARY).join('') + CALYX + right(CALYX) + move('M1139 872L1139 892M1151 872L1151 892', 220, -92);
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
const R = 2, OW = INK_W * R, OH = H * R, line = Buffer.alloc(OW * OH * 2);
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
Object.assign(SHAPES, URINARY);
if(leaks.length){ console.error(leaks.join('\n')); process.exit(1); }
fs.writeFileSync(path.join(__dirname, 'organs.js'), '/* 由 build-organs.js 產生，不手改。每個器官的可點範圍，座標對應 organs.png（' + W + ' × ' + H + '） */\nconst ICD_FIG = ' + JSON.stringify({w: W, h: H, ink: INK_W, lines: LINES, shapes: SHAPES}).replace(/("[^"]+":"M)/g, '\n$1') + ';\n');
console.log('organs.png ' + (fs.statSync(path.join(__dirname, 'organs.png')).size / 1024 | 0) + ' KB，organs.js ' + (fs.statSync(path.join(__dirname, 'organs.js')).size / 1024 | 0) + ' KB，' + Object.keys(SHAPES).length + ' 個器官');
