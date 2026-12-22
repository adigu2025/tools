/* 健保用藥給付規定摘要：降血脂、降血糖與 B 肝三個判定頁的「給付規定」按鈕顯示這份內容。
   effective＝規定生效日（健保署公告），checked＝最後一次查核「有沒有新修訂」的日期。
   aria 每週週報會查健保署新公告；有新修訂時，改判讀邏輯（calc/app.js）並同步改這裡，
   只確認沒有新修訂時，把 checked 改成查核當天即可。
   內容是本工具採用的條文重點，不是條文全文，正式內容以健保署公告為準。 */
/* 最後查核超過這個天數：給付規定視窗顯示提醒，tests/calc.test.js 也會擋下（提醒 aria 查健保署新公告後更新 checked）。
   aria 每週查一次，35 天等於漏了將近一個月。 */
const RX_STALE_DAYS = 35;
function rxCheckedAgo(r, today){
  const d = new Date(r.checked + 'T00:00:00'), now = today ? new Date(today + 'T00:00:00') : new Date();
  return isNaN(d) ? Infinity : Math.floor((now - d) / 86400000);
}
const RX_RULES = {
  lipidrx: {
    title: '降血脂藥物給付規定',
    code: '藥品給付規定 第 2 節 2.6.1',
    effective: '115 年 12 月 1 日（2026-12-01）',
    checked: '2026-11-22',
    change: '115/12/1：Livalo 2 mg、Livalo OD 2 mg 與 Atova 10 mg 移出「只適用表二」清單，改適用表一；2.6.3 的 Zovastin、Livazebe HD 不必再滿 3 個月；PCSK9 新增 2.6.4.3 inclisiran。115/9/1：依「2025 台灣血脂管理臨床路徑共識」改以 ASCVD 風險分級訂 LDL-C 起始值與目標（表一），舊制分級改列表二，兩表並存。',
    source: { label: '健保署：藥品給付規定修訂對照表 第 2 節（115/12/1 生效）', url: 'https://www.nhi.gov.tw/ch/dl-103688-cb3cda4e3dad4851a3c186dfa11bf113-1.pdf' },
    sections: [
      { h: '表一（新制品項）：依 ASCVD 風險分級',
        html:
          '<table><thead><tr><th>風險等級</th><th>條件（舉例）</th><th>LDL-C 起始</th><th>目標</th><th>生活型態</th></tr></thead><tbody>' +
          '<tr><td>極高風險</td><td>冠心病合併一年內 MI、≥2 次 MI、多支阻塞、ACS 合併糖尿病、周邊動脈疾病或頸動脈狹窄；周邊動脈疾病合併冠心病或頸動脈狹窄</td><td>≥ 55</td><td>&lt; 55（non-HDL &lt; 85）</td><td rowspan="3">與藥物並行</td></tr>' +
          '<tr><td>非常高風險</td><td>ACS 病史、血管再通術、缺血性中風／TIA、有症狀周邊動脈疾病、影像 ≥50% 狹窄</td><td>≥ 70</td><td>&lt; 70（non-HDL &lt; 100）</td></tr>' +
          '<tr><td>高風險</td><td>糖尿病、慢性腎臟病、LDL-C ≥190、CAC ≥400</td><td>≥ 100</td><td>&lt; 100（non-HDL &lt; 130）</td></tr>' +
          '<tr><td>中風險</td><td>風險因子 ≥2 項</td><td>≥ 115</td><td>&lt; 115（non-HDL &lt; 145）</td><td rowspan="3">先 3 至 6 個月</td></tr>' +
          '<tr><td>低風險</td><td>風險因子 1 項</td><td>≥ 130</td><td>&lt; 130（non-HDL &lt; 160）</td></tr>' +
          '<tr><td>0 項風險因子</td><td>無</td><td>≥ 160</td><td>&lt; 160</td></tr>' +
          '</tbody></table>' +
          '<p>風險因子：高血壓、年齡（男 ≥45、女 ≥55）、早發冠心病家族史、HDL-C 偏低（男 &lt;40、女 &lt;50）、吸菸、代謝症候群。</p>' +
          '<p>追蹤：起始治療 6 至 8 週驗血脂，達標後每 6 個月；需先生活型態調整者，調整 3 至 6 個月後驗血脂。</p>' },
      { h: '表二（舊制品項）',
        html:
          '<table><thead><tr><th>分級</th><th>起始值</th><th>目標</th><th>非藥物治療</th></tr></thead><tbody>' +
          '<tr><td>ACS 病史或曾 PCI／CABG</td><td>LDL-C ≥ 70</td><td>LDL-C &lt; 70</td><td rowspan="2">與藥物並行</td></tr>' +
          '<tr><td>心血管疾病或糖尿病</td><td>TC ≥ 160 或 LDL-C ≥ 100</td><td>TC &lt; 160 或 LDL-C &lt; 100</td></tr>' +
          '<tr><td>危險因子 ≥2 項</td><td>TC ≥ 200 或 LDL-C ≥ 130</td><td>TC &lt; 200 或 LDL-C &lt; 130</td><td rowspan="3">先 3 至 6 個月</td></tr>' +
          '<tr><td>危險因子 1 項</td><td>TC ≥ 240 或 LDL-C ≥ 160</td><td>TC &lt; 240 或 LDL-C &lt; 160</td></tr>' +
          '<tr><td>危險因子 0 項</td><td>LDL-C ≥ 190</td><td>LDL-C &lt; 190</td></tr>' +
          '</tbody></table>' +
          '<p>危險因子：高血壓、男 ≥45 歲或女 ≥55 歲或停經、家族史、HDL-C &lt;40、吸菸（因吸菸而符合者，未戒菸應自費）。第一年每 3 至 6 個月抽血，第二年起至少每 6 至 12 個月。</p>' +
          '<p>表一、表二品項以健保代碼為準，不是只看商品名。</p>' },
      { h: 'Ezetimibe 與複方',
        html:
          '<ul><li>statin 單一治療 6 至 8 週未達標，可合併 ezetimibe 或改用複方；部分品項（如 Ezetity、Ezzicad、Ezta 10、Ezetimibe Sandoz 與數個複方）仍需滿 3 個月。</li>' +
          '<li>statin 無法耐受：可單用 ezetimibe（限原發性高膽固醇血症、HoFH、植物脂醇血症）。</li>' +
          '<li>複方不得與 gemfibrozil 併用。</li></ul>' },
      { h: 'PCSK9 抑制劑（evolocumab、alirocumab、inclisiran）',
        html:
          '<ul><li>一年內重大心血管事件（MI、血管再通術、動脈硬化缺血性中風）。</li>' +
          '<li>已用高強度（如 rosuvastatin 20 mg、atorvastatin 40 mg 以上）或最大耐受 statin ≥3 個月，再合併 ezetimibe 10 mg ≥3 個月。</li>' +
          '<li>LDL-C 仍 &gt; 100 mg/dL。需事前審查，每次核准 12 個月。</li>' +
          '<li>inclisiran（2.6.4.3，115 年 12 月 1 日起）：條件同上；statin 禁忌或無法耐受者，用 ezetimibe 3 個月後 LDL-C 仍 &gt; 100 亦可。第 0、3 個月各 1 支，之後每 6 個月 1 支；LDL-C 下降未達 30% 不再給付；不得併用其他 PCSK9 藥物。</li></ul>' },
      { h: '降三酸甘油酯藥物（本次未修訂）',
        html:
          '<ul><li>心血管疾病或糖尿病：TG ≥200 且（TC/HDL-C &gt;5 或 HDL-C &lt;40），可與非藥物治療並行。</li>' +
          '<li>無心血管疾病：TG ≥500 可並行；TG ≥200 且（TC/HDL-C &gt;5 或 HDL-C &lt;40）需先 3 至 6 個月非藥物治療。</li>' +
          '<li>目標 TG &lt;200（以 ≥500 條款給藥者 &lt;500）。gemfibrozil 避免與 statin 併用。</li></ul>' }
    ]
  },

  glucoserx: {
    title: 'GLP-1 與 SGLT-2 降血糖藥物給付規定',
    code: '藥品給付規定 第 5 節 5.1、5.1.3.2、5.1.5；第 2 節 2.16',
    effective: 'GLP-1 現行版 109 年 12 月 1 日，新版 116 年 1 月 1 日（2027-01-01）',
    checked: '2026-12-22',
    change: '116/1/1：GLP-1（5.1.3.2）的 Ozempic 門檻放寬為 HbA1c 仍高於 8.0%，其他品項維持 8.5%；重大心血管事件改為逐項明列，加入急性冠心症、TIA 與有症狀的周邊動脈疾病。本頁依「開立日期」自動採用當時適用的版本，空白以今天計算。',
    source: { label: '健保署：藥品給付規定 5.1.3.2（116/1/1 生效）', url: 'https://info.nhi.gov.tw/api/INAE3000/INAE3000S01/getPDF?DurgFileName=5.1.3.2._20270101.pdf' },
    sections: [
      { h: 'GLP-1（liraglutide、dulaglutide、lixisenatide、semaglutide）5.1.3.2',
        html:
          '<table><thead><tr><th>途徑</th><th>現行版（至 115/12/31）</th><th>新版（116/1/1 起）</th></tr></thead><tbody>' +
          '<tr><td>一般</td><td>最大耐受劑量 metformin 及／或 SU，併用 SGLT-2、DPP-4、兩者複方或胰島素之一滿 6 個月，HbA1c<br>「仍高於8.5%以上」</td><td>用藥條件相同，HbA1c 仍高於 8.5%；Ozempic 為仍高於 8.0%</td></tr>' +
          '<tr><td>重大<br>心血管<br>事件</td><td>如心肌梗塞、冠狀動脈或其他動脈再通術、動脈硬化相關缺血性腦中風等；最大耐受劑量 metformin 後仍無法理想控制</td><td>明列：心肌梗塞或急性冠心症；PCI 或 CABG；頸動脈或周邊動脈再通術；缺血性腦中風或 TIA；有症狀的周邊動脈疾病（需有診斷、影像、ABI 或手術紀錄）</td></tr>' +
          '</tbody></table>' +
          '<ul><li>心血管途徑限 liraglutide、dulaglutide、semaglutide，不含 lixisenatide。</li>' +
          '<li>不得與 DPP-4、SGLT-2 併用；可與其他口服降血糖藥及／或基礎胰島素併用。</li>' +
          '<li>109 年 5 月 1 日前已依舊規定使用者，得繼續使用原藥至醫師更新處方內容。</li></ul>' },
      { h: 'SGLT-2 用於第 2 型糖尿病 5.1、5.1.5',
        html:
          '<ul><li>已接受最大耐受劑量 metformin，仍無法理想控制血糖。條文沒有訂 HbA1c 數字，也沒有 eGFR 限制。</li>' +
          '<li>SGLT-2 與 DPP-4（含複方）宜二種擇一。</li>' +
          '<li>dapagliflozin、empagliflozin、canagliflozin、ertugliflozin 單方每日 1 粒；Xigduo XR 每日 1 粒；Jardiance Duo 每日 2 粒。</li></ul>' },
      { h: 'SGLT-2 用於慢性腎臟病 2.16（dapagliflozin、empagliflozin 10 mg）',
        html:
          '<ul><li>參加初期慢性腎臟病照護整合方案，或末期腎臟病前期（Pre-ESRD）計畫。</li>' +
          '<li>最大耐受劑量 ACEI 或 ARB 至少 4 週。</li>' +
          '<li>起始 eGFR 25 至 60，且 UACR 200 至 5000 mg/g（含上下限）。</li>' +
          '<li>排除：第 1 型糖尿病；多囊腎、紅斑性狼瘡相關腎病、ANCA 相關血管炎；6 個月內化療或免疫抑制治療；器官移植；急性心肌梗塞、不穩定型心絞痛、中風或 12 週內 TIA；12 週內冠狀動脈血運重建。</li>' +
          '<li>使用後 eGFR 降到 15 以下（&lt;15）應停藥。每日最多 1 粒。</li></ul>' },
      { h: 'SGLT-2 用於心衰竭 2.16（dapagliflozin、empagliflozin 10 mg）',
        html:
          '<ul><li>LVEF ≤40%：NYHA 第 II 至 IV 級；ACEI 或 ARB 穩定劑量，合併最大可耐受劑量 β 阻斷劑滿 4 週（或 β 阻斷劑禁忌），仍有症狀。</li>' +
          '<li>LVEF 41 至 49%：同上，另需曾因心衰竭住院，或經心臟專科醫師診斷。</li>' +
          '<li>初次使用需檢附一年內的 LVEF 檢查結果。每日最多 1 粒。</li></ul>' },
      { h: '本頁不判定的品項',
        html:
          '<ul><li>Exenatide（5.1.3.1）：最大耐受劑量 metformin 及／或 SU 仍無法理想控制；不得與胰島素、DPP-4、SGLT-2 併用。</li>' +
          '<li>Soliqua（5.1.3.3）：用藥條件與 GLP-1 一般途徑相近，胰島素每日少於 60 單位，HbA1c 仍高於 8.0%；不得與 DPP-4、SGLT-2 併用。</li>' +
          '<li>SGLT-2 與 DPP-4 複方（Glyxambi、Qtern、Steglujan）：最大耐受劑量 metformin 併用任一成分至少 6 個月，HbA1c 仍高於 7.5%。</li>' +
          '<li>Tirzepatide：第 5 節未收載（2026-12-22 查核）。</li></ul>' }
    ]
  },

  hbvrx: {
    title: 'B 型肝炎抗病毒藥物給付規定',
    code: '藥品給付規定 第 10 節 10.7.3',
    effective: '114 年 6 月 1 日（2025-06-01）',
    checked: '2026-12-10',
    change: '114 年 6 月 1 日修訂 tenofovir alafenamide（Vemlidy）相關條文；本工具的品項限制（部分 entecavir、TDF 列名品項）依此版。',
    source: null,
    sections: [
      { h: '共同條件',
        html:
          '<ul><li>HBsAg（＋）超過 6 個月（或 IgM anti-HBc 陰性）。</li>' +
          '<li>基層院所須有消化系內科專任專科醫師開立。</li>' +
          '<li>藥物：lamivudine、entecavir、telbivudine、tenofovir disoproxil（TDF）、tenofovir alafenamide（TAF）。</li></ul>' },
      { h: '代償不全與肝硬化',
        html:
          '<ul><li>代償不全（第 1 項）：總膽紅素 ≥2.0 mg/dL 或 PT 延長 ≥3 秒；entecavir 用 1.0 mg。</li>' +
          '<li>肝硬化（第 2(5) 項）：可檢驗到 HBV DNA，且符合切片 F4、Fibroscan ≥12 kPa、ARFI ≥1.98，或超音波肝硬化合併靜脈曲張、脾腫大、血小板 &lt;120,000/µL，或 CT／MRI 肝硬化；可長期使用。</li></ul>' },
      { h: 'HBeAg 陽性（第 3 項）',
        html:
          '<table><thead><tr><th>條款</th><th>ALT</th><th>HBV DNA</th><th>其他</th></tr></thead><tbody>' +
          '<tr><td>3(1)</td><td>≥ 5X ULN</td><td>不限</td><td></td></tr>' +
          '<tr><td>3(2)</td><td>2X 至 &lt;5X</td><td>≥ 20,000 IU/mL</td><td></td></tr>' +
          '<tr><td>3(3)</td><td>半年內兩次 &gt;ULN，間隔滿 3 個月</td><td>≥ 20,000 IU/mL</td><td>纖維化 ≥F3</td></tr>' +
          '</tbody></table>' +
          '<p>療程：治療至 e 抗原轉陰，再給付最多 12 個月。</p>' },
      { h: 'HBeAg 陰性（第 4 項）',
        html:
          '<table><thead><tr><th>條款</th><th>ALT</th><th>HBV DNA</th><th>品項</th></tr></thead><tbody>' +
          '<tr><td>4(1)</td><td>半年內兩次 ≥2X，間隔滿 3 個月</td><td>≥ 2,000 IU/mL</td><td>全部品項</td></tr>' +
          '<tr><td>4(1)</td><td>只有一次 ≥2X</td><td>≥ 2,000 IU/mL</td><td>限未列名 entecavir（如 Baraclude）、TAF</td></tr>' +
          '<tr><td>4(2)</td><td>半年內兩次 &gt;ULN，間隔滿 3 個月</td><td>≥ 20,000 IU/mL</td><td>≥F3 全部品項；F2 限未列名 entecavir、TAF</td></tr>' +
          '</tbody></table>' +
          '<p>療程：至少 2 年，HBV DNA 連續 3 次（間隔 6 個月）測不到可停藥，每次最多給付 36 個月。</p>' +
          '<p>品項受限時不可用：Fofnir、Hepwin、Sebivo、Ricovir、Hepuri、Virclean、Teno B、Tenof、Viread、Livepro、Lamidine、Hepar-Pro、Hepato-Ease、Barazer、Becavir。</p>' },
      { h: '纖維化門檻',
        html:
          '<table><thead><tr><th></th><th>Fibroscan</th><th>ARFI</th><th>FIB-4</th></tr></thead><tbody>' +
          '<tr><td>F2</td><td>≥ 8 kPa</td><td>≥ 1.5</td><td>≥ 2.1</td></tr>' +
          '<tr><td>F3</td><td>≥ 9.5 kPa</td><td>≥ 1.81</td><td>≥ 3.25</td></tr>' +
          '<tr><td>F4</td><td>≥ 12 kPa</td><td>≥ 1.98</td><td></td></tr>' +
          '</tbody></table>' },
      { h: '特殊族群',
        html:
          '<ul><li>懷孕（第 2(7) 項）：HBV DNA ≥2×10⁵ IU/mL，滿 27 週起可用 telbivudine、TDF 或 TAF，至產後 4 週。</li>' +
          '<li>肝癌根除性治療後（第 2(8) 項）：可檢驗到 HBV DNA，可長期使用至肝癌復發且無法再根除。</li>' +
          '<li>化療或免疫抑制（第 2(9) 項）：依藥物種類與 HBsAg／anti-HBc 狀態，本工具未逐條判定，請對照條文。</li></ul>' }
    ]
  }
};
