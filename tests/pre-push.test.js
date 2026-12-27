/* .githooks/pre-push 的測試。用法（在 tools 資料夾）：node tests/pre-push.test.js
   在暫存資料夾建一個小 repo 和假的遠端，真的執行 git push，看有沒有被擋下。
   小 repo 的 tests/all.js 是替身：ok.txt 內容是 good 才算通過。不會碰到真正的 tools 與 GitHub。 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const HOOKS = path.resolve(__dirname, '..', '.githooks').replace(/\\/g, '/');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tools-prepush-'));
const repo = path.join(tmp, 'repo');
// 從 git hook 裡執行時會帶著 GIT_DIR 等變數，不清掉就會動到真正的 repo
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
const git = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.hooksPath=' + HOOKS, ...a], { cwd: repo, encoding: 'utf8', env });
const write = (f, s) => fs.writeFileSync(path.join(repo, f), s);
const commit = s => { write('ok.txt', s); git('add', '-A'); git('commit', '-qm', s); };

let bad = 0, n = 0;
function check(name, wantPass, ...push) {
  n++;
  const r = git('push', '-q', 'origin', ...push);
  if ((r.status === 0) !== wantPass) { bad++; console.log(`✗ ${name}：預期${wantPass ? '放行' : '擋下'}，實際相反\n${r.stderr}`); }
}

try {
  fs.mkdirSync(path.join(repo, 'tests'), { recursive: true });
  git('init', '-q', '-b', 'main');
  git('init', '-q', '--bare', path.join(tmp, 'remote.git'));
  git('remote', 'add', 'origin', path.join(tmp, 'remote.git'));
  write('tests/all.js', "process.exit(require('fs').readFileSync('ok.txt', 'utf8').trim() === 'good' ? 0 : 1);");
  commit('good');
  check('檢查通過要放行', true, 'main');
  commit('broken');
  check('檢查沒過要擋下', false, 'main');
  write('ok.txt', 'good');
  check('修好了但還沒 commit，仍要擋下', false, 'main');
  check('推到其他分支不會上線，不擋', true, 'main:wip');
  commit('good');
  write('ok.txt', 'broken');
  check('commit 是好的、資料夾裡有改到一半的東西，要放行', true, 'main');
  check('刪除遠端分支不檢查', true, '--delete', 'wip');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (bad) { console.log(`${bad} 項沒過`); process.exit(1); }
console.log(`全部通過（${n} 項）`);
