/* 衛教與表單分類的測試。用法（在 tools 資料夾）：node tests/edu.test.js
   全部通過時最後一行是「全部通過」，結束碼 0。
   1. 每一份都有分類、分類都有內容：分類代碼打錯時，那一份會從側欄消失而且沒有錯誤訊息。
   2. 同一小節的項目要相鄰（不相鄰會出現兩個同名小標），超過 6 份的分類一定要分小節。
   3. 圖檔都存在、封面捷徑指到存在的分類。
   4. 醫師與護理師常用的說法搜尋得到（EDU_WORDS）。 */
const fs = require('fs');
const path = require('path');
const {loadGlobals, suite} = require('./load.js');
const t = suite('衛教與表單分類');
const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'edu/edu.js'), 'utf8');

// 只取資料與搜尋（側欄畫面之前的部分，加上搜尋函式）
const cut = src.slice(0, src.indexOf('// 側欄骨架只建一次'));
const tmp = path.join(require('os').tmpdir(), 'edu-test-' + process.pid + '.js');
fs.writeFileSync(tmp, "const BASE='',HET_ROWS_DEF=6,recall=(k,d)=>d,store=()=>{};\n" + cut);
let G;
try { G = loadGlobals([path.relative(ROOT, tmp)], ['EDU_GROUPS', 'EDU_LIST', 'EDU', 'FORMS', 'ITEMS', 'FOLD_SECS', 'searchHits', "WORDS: typeof EDU_WORDS === 'undefined' ? {} : EDU_WORDS"]); }
finally { fs.unlinkSync(tmp); }
const {EDU_GROUPS, EDU, FORMS, ITEMS, FOLD_SECS, searchHits, WORDS} = G;
const list = a=> a.join('、');

t.eq('每一份都在側欄裡', ITEMS.length, EDU.length + FORMS.length);
t.eq('每個分類都有內容', list(EDU_GROUPS.filter(g=> !ITEMS.some(i=> i.group === g.key)).map(g=> g.label)), '');
t.eq('每個分類都屬於一個區塊', list(EDU_GROUPS.filter(g=> typeof g.block !== 'string').map(g=> g.label)), '');
t.eq('同一區塊的分類相鄰', EDU_GROUPS.filter((g, i)=> !i || g.block !== EDU_GROUPS[i - 1].block).length, new Set(EDU_GROUPS.map(g=> g.block)).size);
t.eq('名稱不重複', ITEMS.length, new Set(ITEMS.map(i=> i.label)).size);
EDU_GROUPS.forEach(g=>{
  const secs = ITEMS.filter(i=> i.group === g.key).map(i=> i.sec);
  t.eq(g.label + '：同一小節相鄰', secs.filter((s, i)=> !i || s !== secs[i - 1]).length, new Set(secs).size);
  if(secs.length > 6) t.eq(g.label + '：超過 6 份要分小節，每份都有小標', secs.every(Boolean) && new Set(secs).size > 1, true);
});
t.eq('收折的小節存在', list(FOLD_SECS.filter(k=> !ITEMS.some(i=> i.group + '|' + i.sec === k))), '');
const files = [...EDU.flatMap(p=> p.pages.map(g=> g.src)), ...FORMS.flatMap(f=> f.pages)];
t.eq('圖檔都存在', list(files.filter(f=> !fs.existsSync(path.join(ROOT, f)))), '');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const acts = [...html.matchAll(/data-act="e:(\w+)">([^<]+)</g)];
t.eq('封面捷徑的分類與名稱都對', list(acts.filter(m=> !EDU_GROUPS.some(g=> g.key === m[1] && g.label === m[2])).map(m=> m[2])), '');
t.eq('搜尋別名都對得到項目', list(Object.keys(WORDS).filter(k=> !ITEMS.some(i=> i.label === k))), '');

const hit = (q, ...want)=>{
  const got = searchHits(q).map(h=> h.it.label);
  t.eq('搜尋「' + q + '」', list(want.filter(w=> !got.includes(w))), '');
};
hit('痔瘡', '痔瘡分級與治療', '痔瘡藥膏、塞劑與敷料', '冷凝刀痔瘡治療後', '冷凝刀同意書', '冷凝刀手術紀錄');
hit('用藥', '幽門桿菌除菌治療', '胃藥 PPI', '降血脂藥', '痔瘡藥膏、塞劑與敷料');
hit('GERD', '胃食道逆流');
hit('hp', '幽門桿菌除菌治療', '碳 13 尿素呼氣檢查前須知');
hit('無痛', '輕中度鎮靜同意書', '麻醉同意書');
hit('清腸', '大腸鏡檢查前須知', '保可淨清腸說明');
hit('膽固醇', '膽固醇與三酸甘油酯', '降血脂藥');
hit('猛健樂', '針劑注意事項', '猛健樂週纖達用法', '腸泌素自費同意書');
hit('胃鏡', '胃鏡檢查前須知', '腸胃鏡檢查後須知', '胃鏡同意書');
hit('大腸鏡', '大腸鏡檢查前須知', '腸胃鏡檢查後須知', '大腸鏡同意書');
hit('問卷', '健康狀態評估問卷');
t.eq('找不到的字沒有結果', searchHits('沒有這個字').length, 0);
const bad = t.done();
console.log(bad ? `${bad} 項失敗` : "全部通過");
process.exit(bad ? 1 : 0);
