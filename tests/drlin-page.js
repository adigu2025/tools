/* Dr. Lin 區三支測試（drlin-logic、drlin-baseline、drlin-stable）共用：
   在本機開小網頁伺服器，用無頭 Chrome 打開「真正的工作台」、切到 Dr. Lin，再執行測試程式並讀回結果。
   測試程式原本是給獨立的報告網頁寫的，用 document 找元素。報告現在裝在 shadow root 裡，
   所以執行時把 document 換成 DOC：找元素到 RD 找，其餘照舊。這樣情境與比對的寫法和搬移前完全相同。 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find(p => fs.existsSync(p));

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

// 在頁面裡執行：等 Dr. Lin 掛載完，執行 body（可以用 await，return 的東西就是結果）
const wrap = body => `
<script>
window.addEventListener('load',async function(){
  var r,realDoc=document;
  try{
    for(var i=0;i<300&&!(typeof RD!=='undefined'&&RD&&!realDoc.querySelector('#drlin-host.loading')&&typeof rdInit==='function');i++)await new Promise(function(k){setTimeout(k,100);});
    if(!RD)throw new Error('Dr. Lin 沒有掛載');
    setView('drlin');
    if(realDoc.fonts)await realDoc.fonts.ready;
    await new Promise(function(k){setTimeout(k,400);});
    var DOC={getElementById:function(x){return RD.getElementById(x);},querySelector:function(x){return RD.querySelector(x);},querySelectorAll:function(x){return RD.querySelectorAll(x);},
      createElement:function(x){return realDoc.createElement(x);},get activeElement(){return RD.activeElement;},get documentElement(){return RD.host;},body:realDoc.body,real:realDoc};
    r=await (async function(document){${body}
    })(DOC);
  }catch(e){r={fatal:e.message+' '+(e.stack||'').slice(0,600)};}
  var pre=realDoc.createElement('pre');pre.id='__probe__';pre.textContent=JSON.stringify(r);realDoc.body.appendChild(pre);
});
</script>`;

function serve(html) {
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/') { res.writeHead(200, { 'Content-Type': TYPES['.html'] }); res.end(html); return; }
    if (p === '/__size') { res.writeHead(200, { 'Content-Type': TYPES['.html'] }); res.end('<!doctype html><html><body><script>document.body.textContent="[size "+innerWidth+" "+innerHeight+"]"</script></body></html>'); return; }
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok(server)));
}

// 程式結束且收到網頁結尾就收工，不等 close（原因見 stable.test.js 的 runDump）
function dump(url, w, h) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tools-drlin-'));
  return new Promise((ok, bad) => {
    let out = '', exited = false, over = false;
    const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + path.join(tmp, 'prof'),
      '--virtual-time-budget=120000', `--window-size=${w},${h}`, '--host-resolver-rules=MAP mcp.fda.gov.tw ~NOTFOUND', '--dump-dom', url]);
    const timer = setTimeout(() => ch.kill(), 170000);
    const done = () => { if (over) return; over = true; clearTimeout(timer); ch.stdout.destroy(); ch.stderr.destroy(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {} ok(out); };
    const check = () => { if (exited && /<\/html>\s*$/.test(out)) done(); };
    ch.stdout.setEncoding('utf8').on('data', d => { out += d; check(); });
    ch.stderr.resume();
    ch.on('error', bad);
    ch.on('exit', () => { exited = true; check(); setTimeout(done, 3000); });
    ch.on('close', done);
  });
}

/* body：頁面裡執行的程式；sizes：[[寬, 高]]，各開一個瀏覽器同時跑；head：插在 <head> 的內容（例如先設深色）。
   回傳和 sizes 同順序的結果。畫面大小先量無頭 Chrome 的誤差再補回去 */
async function run(body, sizes, head) {
  if (!CHROME) throw new Error('找不到 Chrome 或 Edge，無法執行');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
    .replace("'serviceWorker' in navigator", 'false')
    .replace('<head>', () => '<head>' + (head || ''))
    .replace('</body>', () => wrap(body) + '</body>');
  const server = await serve(html), base = `http://127.0.0.1:${server.address().port}/`;
  try {
    const m0 = (await dump(base + '__size', 1366, 768)).match(/\[size (\d+) (\d+)\]/);
    if (!m0) throw new Error('量不到測試用瀏覽器的畫面大小');
    const pw = 1366 - m0[1], ph = 768 - m0[2];
    return await Promise.all(sizes.map(async ([w, h]) => {
      const m = (await dump(base, w + pw, h + ph)).match(/<pre id="__probe__">([\s\S]*?)<\/pre>/);
      if (!m) throw new Error('頁面沒有回傳結果（可能有程式錯誤讓頁面停住）');
      const r = JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&'));
      if (r && r.fatal) throw new Error('頁面錯誤：' + r.fatal);
      return r;
    }));
  } finally { server.close(); if (server.closeAllConnections) server.closeAllConnections(); }
}
module.exports = { run, ROOT };
