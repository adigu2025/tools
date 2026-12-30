/* 工作台的檢查清單，只有這一份。用法（在 tools 資料夾）：node tests/all.js
   .githooks/pre-push 在 push 前跑這一份，主 repo 的 檢查全部.js 也跑這一份。新增檢查只改這裡。
   各關互不相依，同時跑；總時間大約等於最慢的一關（畫面穩定，約 45 秒）。
   每一關只看結束碼：0 是通過。全部通過時最後一行是「全部通過」。 */
const { spawn } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIMIT = 180000;   // 一關超過 3 分鐘就當作卡住，算沒過

const GATES = [
  ['斷詞（keep-words）', 'kit/keep-words.test.js'],
  ['臨床計算', 'tests/calc.test.js'],
  ['報價', 'tests/quote.test.js'],
  ['用藥查詢（白名單、不含進價）', 'tests/meds.test.js'],
  ['ICD-10（官方碼、常見說法、分類）', 'tests/icd.test.js'],
  ['LINE QR code（解碼核對網址）', 'tests/qr.test.js'],
  ['用藥臨床資料（出處、等級、兒童劑量）', 'tests/meds-clin.test.js'],
  ['用藥試算表轉換與更新實證', 'tests/meds-sheet.test.js'],
  ['檢驗判讀（lab.js）', 'tests/lab.test.js'],
  ['列印（頁首頁尾、斷詞）', 'tests/print.test.js'],
  ['工作台畫面體驗', 'tests/ux.test.js'],
  ['工作台畫面穩定（切換不跳動）', 'tests/stable.test.js'],
  ['Dr. Lin 報告邏輯（含快捷鍵、舊組合、撞名）', 'tests/drlin-logic.test.js'],
  ['Dr. Lin 報告文字（和併入前逐字相同）', 'tests/drlin-baseline.test.js'],
  ['Dr. Lin 畫面穩定', 'tests/drlin-stable.test.js'],
  ['fitReport 故意超出要報錯', 'tests/fit.test.js'],
  ['深色樣式（dark.css 是否過期）', 'kit/build-dark.js', '--check'],
  ['push 前檢查的 hook', 'tests/pre-push.test.js'],
];

function runGate([name, ...args]) {
  return new Promise(ok => {
    let out = '';
    const ch = spawn(process.execPath, args, { cwd: ROOT, timeout: LIMIT, windowsHide: true });
    ch.stdout.setEncoding('utf8').on('data', s => { out += s; });
    ch.stderr.setEncoding('utf8').on('data', s => { out += s; });
    ch.on('error', e => ok({ name, pass: false, lines: [e.message] }));
    ch.on('close', (code, signal) => {
      const lines = out.trim().split('\n');
      if (signal) lines.push(`超過 ${LIMIT / 1000} 秒沒有結束，已中止`);
      ok({ name, pass: code === 0, lines });
    });
  });
}

async function main() {
  const results = await Promise.all(GATES.map(runGate));
  for (const { name, pass, lines } of results) {
    console.log((pass ? '✓ ' : '✗ ') + name + '　' + lines[lines.length - 1]);
    if (!pass) lines.slice(-12).forEach(l => console.log('    ' + l));
  }
  const bad = results.filter(r => !r.pass).length;
  console.log(bad ? `${bad} 關沒過` : '全部通過');
  process.exit(bad ? 1 : 0);
}

main();
