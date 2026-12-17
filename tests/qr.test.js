/* LINE QR code 檢查。用法（在 tools 資料夾）：node tests/qr.test.js
   1. Reed-Solomon 對照公開範例（HELLO WORLD 1-M 的 10 個糾錯碼字）。
   2. img/line-qr.svg 讀回格子後解碼，內容要等於 kit/qr.js 的 LINE_URL，糾錯碼字也要對得上。
   3. 工作台頂端與放大畫面用的是 img/line-qr.svg。
   為什麼：QR 是自己寫的編碼器產生的，掃不到或連錯帳號時肉眼看不出來。 */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { LINE_URL, rsEc, decode, svgGrid } = require(path.join(ROOT, 'kit/qr.js'));
let fail = 0;
const ok = (c, m) => { if(c) console.log('  ✓ ' + m); else { fail++; console.log('  ✗ ' + m); } };
ok(rsEc([32,91,11,120,209,114,220,77,67,64,236,17,236,17,236,17], 10).join(' ') === '196 35 39 119 235 215 231 226 93 23', 'Reed-Solomon 與公開範例一致');
const svg = fs.readFileSync(path.join(ROOT, process.env.QR_SVG || 'img/line-qr.svg'), 'utf8');
const d = decode(svgGrid(svg));
ok(d.fmtDist === 0, '格式資訊完整（等級 ' + d.ec + '、遮罩 ' + d.mask + '、版本 ' + d.ver + '）');
ok(d.ecOk, '糾錯碼字對得上');
ok(d.text === LINE_URL, 'SVG 解碼為 ' + d.text);
// 2026-12-17 YT：定位角中心的藍色看起來怪。中心必須是深色掃描器才認得到定位角，所以除了白底一律用 Navy
const fills = [...new Set([...svg.matchAll(/fill="([^"]+)"/g)].map(x => x[1]))].filter(c => c !== '#fff');
ok(fills.length === 1 && fills[0] === '#152831', '深色只用 Navy（目前：' + fills.join('、') + '）');
// 模組填滿整格、相鄰連成一片，放大列印也是乾淨的方塊，不是一顆顆分開的圓點
ok(!/<g [^>]*>[^]*rx=/.test(svg) && /width="1\.02"/.test(svg), '資料模組填滿整格');
const idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
ok(/qr-img'\)\.src = BASE \+ 'img\/line-qr\.svg'/.test(idx) && /qr-big'\)\.src = BASE \+ 'img\/line-qr\.svg'/.test(idx), '工作台頂端與放大畫面用 img/line-qr.svg');
console.log(fail ? 'QR code 檢查：' + fail + ' 項失敗' : 'QR code 檢查：全部通過');
process.exit(fail ? 1 : 0);
