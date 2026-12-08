# 前端 UI

> 語言：中文（香港書面語）| [English](./frontend-ui.md)

## 技術棧（`v1.4.0`）

- 應用：`apps/web`（React `19` + TypeScript `7` + Vite `8` + Vitest `5`）
- Design System 2.0：語義化深淺雙主題設計代幣（`tokens.css` + `design-system-v2.css`）、外置首幀 `/theme-init.js`（`0` 個 CSP 內聯腳本錯誤）、50+ 向量 SVG `FeatureIcon` 圖示、橫跨 19 個頁面的單行觸控橫向捲動 `WorkspaceSwitcher`、右側滑出 `Drawer`、SVG `Sparkline` 與 `MetricRing`
- 資料與狀態：輕量 SWR `query-cache` 快取層 + 響應式狀態庫（`theme-store`、`auth-store`、`toast-store`）
- i18n：`ysk-server-shared` 13 種語言目錄（每語 `12,997` 鍵 + `56` 篇多語「關於」分頁指南，預設 `zh-HK`）

## 原則

1. 操作員可見字串只用 `t()`（由 `pnpm i18n:check-ui`、`pnpm i18n:check-placeholders` 與 `pnpm i18n:check-no-uiinline-default` 把關）。  
2. 零閃白深淺雙主題：`/theme-init.js` 於首幀繪製前同步解析 `ysk-theme`（`system`／`light`／`dark`）且無不安全內聯腳本；全站 26 份樣式表與文字色彩在深淺模式下均符合 WCAG AA 對比度（≥ 4.5:1）。  
3. 精簡導覽與跨工作區切換：側邊欄預設為「**核心與已安裝**」（約 16 個高頻入口、資料庫行內附服務設定齒輪、擴充模組可收合），並透過單行觸控橫向捲動 `WorkspaceSwitcher` 串聯 19 個同領域頁面（9 種執行環境、SQL 引擎／服務／叢集、安全防護、指標／日誌、系統／更新）。  
4. 置中模態全域命令面板（`⌘K`／`Ctrl+K`）：零輸入時直接顯示快捷操作、已釘選資源與最近瀏覽頁面，輸入時即時搜尋頁面與主機資源。  
5. 三級按鈕尺寸層次（`sm` 32px 用於密集表格與工具列、`md` 36px 標準表單、`lg` 42px 登入與核心行動）、停用控制項必須附帶說明原因的 `title` 提示（`pnpm disabled-title:check`），並嚴禁違規行內 `style={{}}`（`pnpm primitives:check`、`pnpm chrome:check`、`pnpm css:reuse`）。  
6. 執行期不連外置 CDN：JS、CSS、SVG 圖示與系統字型全部封裝於面板建置產物內（`node scripts/no-external-assets.mjs`）。  
7. 手機（`390px`）、平板（`768px` 及 `1024px`）與桌面（`1440px+`）三端完整響應式（通過 240 次多視窗渲染驗證全站 `0px` 橫向溢出）：`AppShell` 於 `≤1024px` 切換為 `100dvh` 側滑導航抽屜（支援路由自動收合、`Escape`、背景捲動鎖定與 iOS 安全邊距）；`DataTable` 於 `≤720px` 轉為整卡可觸控分卡 + 浮動 `⋯` 選單；`Modal` 與 `Drawer` 於 `≤640px` 全螢幕展開；表單輸入於 `≤768px` 強制 `16px` 字級以防止 iOS Safari 自動縮放。  
8. 5 層操作回饋去重：`translateNotes()` 內建 `dedupeOpsNotes()`、`PageStatusBar` 自動過濾冗餘狀態標籤、相同活躍訊息於**右上角 toast** 原地合併（`toast-store.ts`）、顯示 `<SoftwareInstallBanner>` 時自動隱藏下方重複的 `<SoftwareVersionBar>`，並消除儀表板、SSL、Nginx、VPN、登入、SSH 與**右下角 `OpsStreamDock`** 的重複橫幅；流動裝置網頁終端機與 Host Browser 內建觸控快捷鍵列與虛擬鍵盤（`⌨`）按鈕。  

## 主要路由

見 [product-page-map-ZH.md](./product-page-map-ZH.md)。

## 相關

[i18n-ZH.md](./i18n-ZH.md) · [copy-i18n-standard-ZH.md](./copy-i18n-standard-ZH.md) · [architecture/overview-ZH.md](./architecture/overview-ZH.md)
