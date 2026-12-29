# 同意書版面原始檔

工作台 `img/consent-*.webp` 同意書的版面原始檔。改文字或排版時改這裡，再重新輸出圖片。報價系統已不放同意書。

## 檔案

| 檔案 | 用途 |
|---|---|
| `p-gastro.html` 等 `p-*.html` | 每份同意書一個檔案：胃鏡、大腸鏡、膠囊、輕中度鎮靜、冷凝刀、抗逆流結紮術、甲狀腺穿刺、自費影像檢查（CT／MRI）個資、案例分享個資、腸泌素針劑 |
| `head.html`、`tail.html` | 共用樣式；頁首、頁尾與簽名欄（`.final[data-kind]`）由 `tail.html` 的程式填入 |
| `pages.html` | 由上面檔案串接而成，實際打開輸出的頁面 |
| `crop/` | 診所標誌與插圖（灰階），多數裁切自舊版同意書，裁切座標見 `crop.html` |
| `serve.ps1` | 本機輸出用的伺服器（連接埠 8769），接收瀏覽器輸出的圖片並存進 `out/` |

麻醉同意書（`img/consent-anesthesia-*.webp`）沿用舊版圖檔，不在這裡產生。處方箋的兩份切結書（`img/consent-rx-reissue-1.webp`、`img/consent-rx-full-supply-1.webp`）由 YT 提供的 PDF 原樣轉圖，也不在這裡產生。

## 輸出步驟

一個指令做完串接、輸出、複製到 img/ 與 sw.js 版號加一：`node kit/render-images.js consent consent-het-1 consent-het-2`（在 tools 資料夾；不列名稱就是全部）。以下是手動步驟：

1. 改完 `p-*.html` 後重新串接：`cat head.html p-gastro.html p-colon.html p-capsule.html p-sedation.html p-het.html p-arbl.html p-thyroid.html p-imaging.html p-case.html p-glp1.html tail.html > pages.html`
2. 執行 `serve.ps1`（PowerShell），用瀏覽器打開 `http://localhost:8769/consent-src/pages.html`。
3. 主控台執行 `fitReport()`，每頁數字都要大於 0（等於 0 代表內容壓到頁尾）。
4. 執行 `await renderAll()`，WebP 存進 `out/tools/`。只輸出其中幾頁：`await renderAll(['consent-het-2'])`。
5. 複製到工作台的 `img/`，把 `sw.js` 的快取版號加一（同名圖片換內容），頁數有變時改 `index.html` 的 `FORMS`，並更新 `APP_REVISION`。

## 規則

- 自動換行由 `kit/keep-words.js` 處理：頁面載入後 `keepWords()` 用瀏覽器內建斷詞把每個詞包成不換行的 `<k-w>`，換行只落在詞與詞之間（不會出現「同｜時」「內｜視鏡」），數字和單位也綁在一起。`renderAll()` 會先等它做完。斷錯的醫學名詞加進 `KW_DICT`；flex、grid 容器裡直接放的文字不處理（拆開會被 gap 拉開）。
- 黑白列印版，A4 直式；第 1 頁說明，最後一頁費用、同意與簽名。
- 同意文字之後另起一行，縮排兩字寫「此致　木子澄安診所」（`.salute`）。簽署頁標題下方不放姓名與病歷號碼，簽名欄已有。
- 版本號標在每份同意書頁尾的 `data-ver`（例如 `<footer class="foot" ... data-ver="2026/11">`），每份各自獨立。只有修改過的那一份才把 `data-ver` 改成當月並重新輸出（`await renderAll(['consent-het-1', 'consent-het-2'])`），沒有動到的同意書不改版本號。同一份有多頁時，每頁的 `data-ver` 要一致。
- 自費影像檢查（CT／MRI）個資同意書（`p-imaging.html`）是轉介合作醫院用的個人資料同意，不是檢查同意；簽名欄要聯絡電話與通訊地址（寄報告），所以不用 `data-kind`，直接寫在頁面裡。
- 診所通用、不限消化內科的同意書（輕中度鎮靜、CT／MRI 個資、案例分享個資）頁首加 `data-noinfo`（`<header class="head" data-noinfo>`），右上角只寫地址電話，不寫科別。
