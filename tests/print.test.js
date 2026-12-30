/* 列印與 PDF 輸出的檢查。用法（在 tools 資料夾）：node tests/print.test.js
   診所規範：列印／PDF 不可有瀏覽器自動產生的頁首頁尾（網址、日期、頁碼），詞語不可斷在中間。

   規則（每一條都附上為什麼）：
   1. 每一個 @page 的 margin 都要是 0。
      Chrome 只有在頁面邊界是 0 時才不印網址與日期；要留白改用內容的 padding。
   2. 每一條列印路徑（呼叫 print() 的地方）都要找得到一份 margin 為 0 的 @page：
      寫在同一個檔案，或寫在它實際套用的檔案（PRINT_PAGE 對照表）。
      shadow root 裡的 @page 不一定有作用，所以工作台的列印函式（QUOTE_PRINT、CALC_PRINT）要自己在主頁面放一份。
   3. 減重報告、健檢報告、臨床計算（病人也看得到）在排版完成、列印或轉 PDF 之前要執行 keepWords()（kit/keep-words.js），
      醫師評語、超音波發現這類自由文字自動換行時才不會把詞切開；工作台要載入 keep-words.js。

   4. 報告內頁的字級都要 11.5px 以上（紙本約 8.6pt，年長病人看得清楚）；封面（.cover）不在範圍。
   5. 表格下方的附註（身體組成分型、訓練主軸）要有 .tail，否則表格拆頁時會在兩頁各印一次。
   6. 共用排版函式的輸出：小標不可殘留符號或空白、「優先處理事項」異常與注意分組、長短句的斷行標記。

   全部通過時最後一行是「全部通過」。自我測試：node tests/print.test.js --self-test */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const read = f=> fs.readFileSync(path.join(ROOT, f), 'utf8');

// 有列印功能的檔案（原始檔資料夾 *-src 是輸出圖片用，不列印，不在範圍）
const FILES = ['index.html', 'hub.js', 'calc/view.html', 'calc/app.js', 'quote/view.html', 'quote/app.js',
  'weight/view.html', 'weight/app.js', 'weight/report.js', 'checkup/view.html', 'checkup/app.js', 'checkup/report.js',
  'kit/report-kit.js', 'forms/view.js', 'forms/forms.js', 'edu/edu.js', 'path/view.html', 'path/app.js'];
// 列印路徑實際套用的 @page 在哪個檔案：[呼叫 print() 的檔案, 該行要包含的文字, @page 所在檔案, 原因]
const PRINT_PAGE = [
  ['calc/app.js', 'CALC_PRINT || window.print', ['hub.js', 'calc/view.html'], '工作台用 CALC_PRINT（hub.js）；沒有 CALC_PRINT 時（測試載入）才直接列印 calc/view.html'],
  ['quote/app.js', 'QUOTE_PRINT || window.print', ['hub.js', 'quote/view.html'], '工作台用 QUOTE_PRINT（hub.js）'],
  ['checkup/report.js', 'win.print()', ['kit/report-kit.js'], '健檢報告的 iframe 樣式來自 report-kit.js 的 REPORT_CSS'],
];
// 規則 3：要在列印前執行 keepWords 的報告
const KEEP_WORDS = ['weight/report.js', 'checkup/report.js', 'calc/app.js'];

function pageRules(src){
  src = src.replace(/\$\{[^}\n]*\}/g, 'X');   // 樣板字串的 ${...} 先換掉，裡面的 } 不是 @page 的結尾
  const out = [];
  const re = /@page\s*\{([^}]*)\}/g;
  let m;
  while((m = re.exec(src))) out.push({body: m[1], line: src.slice(0, m.index).split('\n').length});
  return out;
}
const zeroMargin = body=> /margin\s*:\s*0(?:mm|px)?\s*(?:;|$|!)/.test(body.trim());

function check(files){
  const errs = [];
  // 規則 1
  for(const [f, src] of Object.entries(files)){
    pageRules(src).forEach(p=>{ if(!zeroMargin(p.body)) errs.push(`規則 1：${f}:${p.line} @page{${p.body.trim()}} 的 margin 不是 0，列印會出現網址與日期`); });
  }
  // 規則 2
  for(const [f, src] of Object.entries(files)){
    src.split('\n').forEach((line, i)=>{
      // print() 或 (… || window.print)() 都算
      if(!/\bprint\)?\(\)/.test(line) || /^\s*(\/\/|\*)/.test(line)) return;
      const map = PRINT_PAGE.find(([pf, part])=> pf === f && line.includes(part));
      const targets = map ? map[2] : [f];
      const missing = targets.filter(t=> !pageRules(files[t] || '').some(p=> zeroMargin(p.body)));
      if(missing.length) errs.push(`規則 2：${f}:${i + 1} 呼叫 print()，但 ${missing.join('、')} 沒有 margin 為 0 的 @page`);
    });
  }
  // 規則 3
  KEEP_WORDS.forEach(f=>{ if(files[f] != null && !/keepWords\(/.test(files[f])) errs.push(`規則 3：${f} 沒有執行 keepWords()，自由文字換行可能切開詞語`); });
  if(files['index.html'] != null && !/kit\/keep-words\.js/.test(files['index.html'])) errs.push('規則 3：index.html 沒有載入 kit/keep-words.js');
  // 規則 4、5
  REPORT_FILES.forEach(f=>{
    if(files[f] == null) return;
    files[f].split('\n').forEach((line, i)=>{
      if(/^\s*\/\//.test(line)) return;
      if(!/\.cover/.test(line)) for(const m of line.matchAll(/font-size(?::|=")\s*([\d.]+)/g)) if(+m[1] < 11.5) errs.push(`規則 4：${f}:${i + 1} 字級 ${m[1]}px 太小，報告內頁至少 11.5px`);
      if(/<div class="pheno">/.test(line)) errs.push(`規則 5：${f}:${i + 1} .pheno 沒有 .tail，表格拆頁時會印兩次`);
      if(/<p class="note-line"[^>]*>\$\{rBr\('訓練主軸/.test(line)) errs.push(`規則 5：${f}:${i + 1} 訓練主軸沒有 .tail，表格拆頁時會印兩次`);
    });
  });
  return errs;
}
const REPORT_FILES = ['kit/report-kit.js', 'weight/report.js', 'checkup/report.js'];

// 規則 6：實際呼叫共用函式看輸出
function checkKit(){
  const {loadGlobals} = require('./load.js');
  const K = loadGlobals(['kit/report-kit.js'], ['rRich', 'rFindBlock', 'rBr']);
  const errs = [], ok = (name, c, got)=>{ if(!c) errs.push(`規則 6：${name}，實際輸出 ${got}`); };
  const strip = h=> h.replace(/<[^>]+>/g, '');
  const a = K.rRich('◆ 建議：');
  ok('「◆ 建議：」是沒有符號、沒有冒號的小標', strip(a) === '建議' && /keep/.test(a), a);
  const b = K.rRich('◆ 每週運動 150 分鐘');
  ok('「◆」後面的空白要拿掉', strip(b) === '每週運動 150 分鐘', b);
  const f = K.rFindBlock([{g: 2, html: '甲'}, {g: 1, html: '乙'}, {g: 1, html: '丙'}, {g: 1, html: '丁'}]);
  ok('優先處理事項：異常一列一項、注意兩項一列、編號連續', (f.match(/class="find ru/g) || []).length === 1 && (f.match(/class="find2 ru/g) || []).length === 2 && /04/.test(f) && /異常/.test(f) && /注意/.test(f), f);
  const l = K.rBr('短句，這一句比一整行的六成還要長所以不包成一塊，結束。', 20);
  ok('短句包成不拆開的一塊、長句照一般文字排', (l.match(/class="cl"/g) || []).length === 2 && strip(l).length === 27, l);
  return errs;
}

if(process.argv.includes('--self-test')){
  const cases = [
    ['樣板字串裡的 @page 通過', {'a.js': "`@page{size:A4 ${x ? 1 : 2};margin:0;}`; f.print();"}, 0],
    ['邊界 14mm 要抓到', {'a.html': '@page{margin:14mm;}'}, 1],
    ['邊界 0 通過', {'a.html': '@page{size:A4; margin:0;}'}, 0],
    ['邊界 0 加 !important 通過', {'a.html': '@page { margin: 0 !important; }'}, 0],
    ['列印但沒有 @page 要抓到', {'a.js': 'win.print();'}, 1],
    ['列印且同檔有 @page 通過', {'a.js': "s='@page{margin:0;}'; win.print();"}, 0],
    ['註解裡的 print() 不算', {'a.js': '// win.print()'}, 0],
    ['(CALC_PRINT || window.print)() 對到的 hub.js 沒有 @page 要抓到', {'calc/app.js': 'keepWords(x); (window.CALC_PRINT || window.print)();', 'hub.js': '', 'calc/view.html': '@page{margin:0;}'}, 1],
    ['(CALC_PRINT || window.print)() 對到的檔案都有 @page 通過', {'calc/app.js': 'keepWords(x); (window.CALC_PRINT || window.print)();', 'hub.js': "'@page{size:A4;margin:0;}'", 'calc/view.html': '@page{margin:0;}'}, 0],
    ['報告字級 10.5px 要抓到、封面不算', {'kit/report-kit.js': '.a{font-size:10.5px;}\n.cover .b{font-size:9px;}\n.c{font-size:11.5px;}'}, 1],
    ['SVG 字級 10 要抓到', {'kit/report-kit.js': '<text font-size="10">'}, 1],
    ['.pheno 沒有 .tail 要抓到', {'checkup/report.js': 'keepWords(x); `<div class="pheno">`'}, 1],
    ['.pheno 有 .tail 通過', {'checkup/report.js': 'keepWords(x); `<div class="pheno tail">`'}, 0],
    ['報告沒有 keepWords 要抓到', {'weight/report.js': 'function x(){}'}, 1],
  ];
  let bad = 0;
  cases.forEach(([name, files, want])=>{ const got = check(files).length; if(got !== want){ bad++; console.log(`自我測試失敗：${name}（預期 ${want} 個錯誤，實際 ${got}）`); } });
  console.log(bad ? `自我測試 ${bad} 項失敗` : '自我測試全部通過');
  process.exit(bad ? 1 : 0);
}

const files = {};
FILES.forEach(f=>{ if(fs.existsSync(path.join(ROOT, f))) files[f] = read(f); });
const errs = check(files).concat(checkKit());
errs.forEach(e=> console.log(e));
console.log(errs.length ? `列印檢查：${errs.length} 項沒過` : '全部通過');
process.exit(errs.length ? 1 : 0);
