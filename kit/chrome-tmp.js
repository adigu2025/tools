/* 開無頭 Chrome 共用：暫存設定檔的建立與清除，產圖（render-images.js）和測試都從這裡開。
   Chrome 結束後子程序還會鎖著檔案一小段時間，馬上刪會失敗，所以刪不掉就隔一下再試，最多約 10 秒。
   Chrome 自己解壓縮的暫存（scoped_dir*）在 Windows 也導到同一個資料夾，一起刪掉。
   測試用不到擴充功能與元件更新，關掉可以少下載、少佔 CPU。測試在 tests/chrome-tmp.test.js。 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const QUIET = ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
  '--disable-component-update', '--disable-background-networking', '--disable-default-apps'];

/* 傳回 {proc, clean}。用完一定要 await clean()：還沒結束的 Chrome 會先停掉，再刪暫存。
   刪不掉時印一行說明，不讓測試因此失敗 */
function startChrome(exe, args, opts) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tools-chrome-'));
  const env = { ...process.env };
  if (process.platform === 'win32') {
    const tmp = path.join(dir, 'tmp');
    fs.mkdirSync(tmp);
    for (const k of Object.keys(env)) if (/^(TEMP|TMP)$/i.test(k)) delete env[k];
    env.TEMP = env.TMP = tmp;
  }
  const proc = spawn(exe, [...QUIET, '--user-data-dir=' + path.join(dir, 'prof'), ...args], { ...opts, env });
  let ended = false;
  const exited = new Promise(ok => { for (const e of ['exit', 'error']) proc.once(e, () => { ended = true; ok(); }); });
  const clean = async () => {
    if (!ended) { proc.kill(); await Promise.race([exited, new Promise(r => setTimeout(r, 5000))]); }
    let err;
    for (let i = 0; i < 40; i++) {
      try { fs.rmSync(dir, { recursive: true, force: true }); err = null; } catch (e) { err = e; }
      if (!err && !fs.existsSync(dir)) return;
      await new Promise(r => setTimeout(r, 250));
    }
    console.error('暫存資料夾刪不掉：' + dir + (err ? '（' + err.message + '）' : ''));
  };
  return { proc, clean };
}
module.exports = { startChrome };
