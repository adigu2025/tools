/* 無頭 Chrome 的暫存資料夾要清乾淨。用法（在 tools 資料夾）：node tests/chrome-tmp.test.js
   為什麼：2026-12-30 在系統暫存區找到約 45 GB，大多是測試留下的 Chrome 設定檔（render-*、tools-*）
   與 Chrome 自己解壓縮的 scoped_dir*。原因是 Chrome 還鎖著檔案就去刪，刪不掉又沒有再試。
   作法：把系統暫存區換成一個空資料夾，真的開關瀏覽器，結束後裡面不可以剩任何東西；
   另外檢查所有程式都從 kit/chrome-tmp.js 開 Chrome，不可以自己建設定檔。 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const real = os.tmpdir();
const box = fs.mkdtempSync(path.join(real, 'tools-tmptest-'));
process.env.TEMP = process.env.TMP = process.env.TMPDIR = box;

const { findBrowser, openBrowser } = require('../kit/render-images.js');
const { run } = require('./drlin-page.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const bad = [];

async function check(name, fn) {
  try { await fn(); } catch (e) { bad.push(`${name}：${e.message}`); }
  await sleep(1500);   // Chrome 的子程序可能晚一點才寫檔
  const left = fs.readdirSync(box);
  if (left.length) bad.push(`${name}：結束後留下 ${left.length} 個，例如 ${left.slice(0, 3).join('、')}`);
  for (const f of left) fs.rmSync(path.join(box, f), { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

function sources(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
    if (d.name === 'node_modules' || d.name === 'out' || d.name.startsWith('.')) return [];
    const f = path.join(dir, d.name);
    return d.isDirectory() ? sources(f) : /\.m?js$/.test(d.name) ? [f] : [];
  });
}

(async () => {
  for (const f of sources(ROOT)) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    if (rel === 'kit/chrome-tmp.js' || rel === 'tests/chrome-tmp.test.js') continue;
    if (fs.readFileSync(f, 'utf8').includes('--user-data-dir')) bad.push(`${rel} 自己建 Chrome 設定檔，要改用 kit/chrome-tmp.js`);
  }
  await check('產圖用的瀏覽器', async () => {
    const B = await openBrowser(findBrowser());
    await sleep(3000);   // 等 Chrome 開始在背景寫檔，才像真的使用情形
    await B.close();
  });
  await check('讀頁面用的瀏覽器', () => run('return 1;', [[1366, 768], [1440, 900]]));
  fs.rmSync(box, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  bad.forEach(s => console.log('✗ ' + s));
  console.log(bad.length ? `${bad.length} 項沒過` : '全部通過');
  process.exit(bad.length ? 1 : 0);
})();
