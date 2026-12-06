# 前端 UI

> 語言：中文（香港書面語）| [English](./frontend-ui.md)

## 技術棧

- 應用：`apps/web`（React 19 + TypeScript 7 + Vite 8）
- Design System 2.0：語義化深淺雙主題 Token（`tokens.css` + `design-system-v2.css`）、向量 SVG `FeatureIcon`、右側滑出 `Drawer`、SVG `Sparkline` 與 `MetricRing`
- 資料與狀態：輕量 SWR `query-cache` 快取層 + 響應式狀態庫（`theme-store`、`auth-store`、`toast-store`）
- i18n：`ysk-server-shared` 13 語系語言包（預設 `zh-HK`）

## 原則

1. 操作員可見字串只用 `t()`（由 `pnpm i18n:check-ui` 與 `pnpm i18n:check-placeholders` 把關）。  
2. 零閃白深淺雙主題：`index.html` 於首幀繪製前同步解析 `ysk-theme`（`system`／`light`／`dark`）；全站文字色彩符合 WCAG AA 對比度（≥ 4.5:1）。  
3. 精簡導覽架構：側邊欄預設為「**核心與已裝**」（約 16 個高頻入口、資料庫行內附服務設定齒輪、未裝模組自動收納），並支援一鍵切換顯示全部項目。  
4. 置中模態全域命令面板（`⌘K`／`Ctrl+K`）：零輸入時直接顯示快捷操作、已釘選資源與最近瀏覽，輸入時即時搜尋頁面與主機資源。  
5. 三級按鈕尺寸層次（`sm` 32px 用於密集表格與工具列、`md` 36px 標準控制項、`lg` 42px 登入與引導主行動），並嚴禁違規行內 `style={{}}`（`pnpm css:reuse`）。  
6. 執行期不連外 CDN：JS、CSS、SVG 圖標與系統字型全部打入面板建構產物（`no-external-assets.mjs`）。  
7. 列表統一使用共用 `DataTable`（桌面為真表格；≤720px 自動轉為分卡 + `⋯` 選單）；次級檢視與設定使用 `Modal` 或滑出式 `Drawer`。  
8. 操作結果使用**右上角 toast**；即時安裝與容器串流使用**右下角 Dock**；行動端網頁終端機內建觸控快捷鍵列（`Esc`、`Tab`、`Ctrl+C`、方向鍵與字型縮放）。  

## 主要路由

見 [product-page-map-ZH.md](./product-page-map-ZH.md)。

## 相關

[i18n-ZH.md](./i18n-ZH.md) · [architecture/overview-ZH.md](./architecture/overview-ZH.md)
