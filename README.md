# code-dojo

自己練功用的題目：非同步、JavaScript 基本功、CI/CD、資料結構與演算法，還有一些後端和 Vue 的情境草稿。

## 怎麼跑

需要 Node.js 22.18 以上（可以直接執行 `.ts`），不用安裝任何套件。

```bash
node dsa/11-friend-circles.ts
```

每份題目的檔頭有說明，下面接「作答區」和「測試」。只改作答區，跑一次就看得到分數。

## 型別檢查（選用）

想讓編輯器認得 Node 的型別，或整批做型別檢查：

```bash
npm install
```

```bash
npm run typecheck
```

還沒寫完的題目出現型別錯誤是正常的。`backend/` 和 `vue/` 不在檢查範圍。

## 目錄

### async/　非同步

| 檔案 | 主題 |
|---|---|
| 01-order | 事件迴圈：預測輸出順序 |
| 02-limit-concurrency | 限制併發數 |
| 03-quiz | forEach + async、return await、timeout、retry |
| 04-latest | 搜尋框的 race condition |
| 05-quiz-2 | Promise 建構子、事件迴圈、併發上限、排隊上鎖 |
| 06-batch | 多個小請求合併成一次 |
| 07-cache | 同一個東西只查一次 |
| 08-all | 自己實作 Promise.all |
| 09-poll | 輪詢到好為止 |
| 10-fallback | 主要來源壞了換備援 |
| 11-paginate | 分頁 API：async generator、for await |
| 12-promisify | callback 改成 await |
| 13-series | 一個接一個上傳，連續失敗就停 |
| 14-request-reply | WebSocket 請求與回覆配對 |
| 15-cancel | 用 AbortSignal 取消等待 |
| 16-submit | 下單按鈕防連點：try / finally |
| 17-load-all | 一起出發、壞一支不影響其他：Promise.all |

### js-core/　JavaScript 基本功

| 檔案 | 主題 |
|---|---|
| 01-quiz | var / let、this、淺拷貝、hoisting 等 |

### cicd/　CI/CD

| 檔案 | 主題 |
|---|---|
| 01-quiz | tag 比對、shell 腳本行為、pipeline 耗時、遮蔽機密 |

### dsa/　資料結構與演算法

| 檔案 | 主題 |
|---|---|
| 01-two-sum | Hash map |
| 02-valid-parentheses | Stack |
| 03-linked-list | 鏈結串列 |
| 04-binary-search | 二分搜尋 |
| 05-validate-bst | 二元搜尋樹 |
| 06-lru-cache | LRU 快取 |
| 07-coin-change | 動態規劃 |
| 08-course-schedule | 圖：拓樸排序 |
| 09-currency-exchange | 圖：最短路徑 |
| 10-exchange-steps | 圖：BFS |
| 11-friend-circles | 圖：連通分量 |
| 12-islands | 圖：格子地圖上數島嶼 |

`_test.ts` 是 dsa 題目共用的迷你測試工具。圖論建議照 10 → 11 → 12 → 08 → 09 的順序練。

### backend/ 與 vue/　情境草稿

練思路用的片段，**不能直接執行**：缺套件、資料庫和部分 import。

| 檔案 | 主題 |
|---|---|
| backend/double-token | Access / Refresh token |
| backend/idempotency | 付款的冪等性與 webhook 驗簽 |
| backend/checkin-bitmap | 用 Redis bitmap 做簽到 |
| backend/everyday-signin | 只有 import，還沒寫 |
| backend/shopping | 扣庫存交易 |
| backend/shorten-url | 短網址 |
| backend/chat-server | WebSocket 聊天室與心跳 |
| vue/chat-room | WebSocket 前端元件 |
| vue/search-cleanup | watch 的請求取消 |
