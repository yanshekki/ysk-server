# 前端 UI

> 語言：中文（香港書面語）| [English](./frontend-ui.md)

## 技術棧

- 應用：`apps/web`（React 19 + TypeScript 7 + Vite 8）
- Design System 2.0：語義化深淺雙主題 Token（`tokens.css` + `design-system-v2.css`）、外置首幀 `/theme-init.js`（零 CSP 內聯腳本報錯）、向量 SVG `FeatureIcon`、跨頁 `WorkspaceSwitcher`、右側滑出 `Drawer`、SVG `Sparkline` 與 `MetricRing`
- 資料與狀態：輕量 SWR `query-cache` 快取層 + 響應式狀態庫（`theme-store`、`auth-store`、`toast-store`）
- i18n：`ysk-server-shared` 13 語系語言包（預設 `zh-HK`）

## 原則

1. 操作員可見字串只用 `t()`（由 `pnpm i18n:check-ui` 與 `pnpm i18n:check-placeholders` 把關）。  
2. 零閃白深淺雙主題：`/theme-init.js` 於首幀繪製前同步解析 `ysk-theme`（`system`／`light`／`dark`）且零不安全內聯腳本；全站深淺表面與文字色彩均符合 WCAG AA 對比度（≥ 4.5:1）。  
3. 精簡導覽與跨工作區切換：側邊欄預設為「**核心與已裝**」（約 16 個高頻入口、資料庫行內附服務設定齒輪、未裝模組自動收納），並以單行觸控橫向滑動 `WorkspaceSwitcher` 串聯同領域頁面（9 種執行環境、資料庫／服務設定／叢集、安全防護、指標／日誌、系統／更新）。  
4. 置中模態全域命令面板（`⌘K`／`Ctrl+K`）：零輸入時直接顯示快捷操作、已釘選資源與最近瀏覽，輸入時即時搜尋頁面與主機資源。  
5. 三級按鈕尺寸層次（`sm` 32px 用於密集表格與工具列、`md` 36px 標準控制項、`lg` 42px 登入與引導主行動），並嚴禁違規行內 `style={{}}`（`pnpm css:reuse`）。  
6. 執行期不連外 CDN：JS、CSS、SVG 圖標與系統字型全部打入面板建構產物（`no-external-assets.mjs`）。  
7. 手機、平板與電腦三端響應式（`390px`–`1440px+` 全站 `0px` 橫向溢出）：`AppShell` 於 `≤1024px` 切換為 `100dvh` 側滑導航抽屜（支援路由自動收合、`Escape`、背景鎖定與 iOS 安全邊距）；`DataTable` 於 `≤720px` 轉為整卡可點擊分卡 + 浮動 `⋯` 選單；`Modal` 與 `Drawer` 於 `≤640px` 全屏展開；表單控制項於 `≤768px` 強制 `16px` 字級防止 iOS Safari 自動放大。  
8. 五層去重操作回饋：`translateNotes()` 與 `PageStatusBar` 自動過濾重複訊息與冗餘狀態標籤；相同活躍訊息於**右上角 toast** 原地合併；即時安裝與容器串流使用**右下角 Dock**；行動端網頁終端機與主機瀏覽器內建觸控快捷鍵與虛擬鍵盤（`⌨`）按鈕。  

## 主要路由

見 [product-page-map-ZH.md](./product-page-map-ZH.md)。

## 相關

[i18n-ZH.md](./i18n-ZH.md) · [architecture/overview-ZH.md](./architecture/overview-ZH.md)
