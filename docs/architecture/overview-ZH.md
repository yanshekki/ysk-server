# 架構概覽

> 語言：中文 | [English](./overview.md)

**讀者：** 操作員與工程師（YSK Server **v1.3.0**）  
**相關：** [monorepo-ZH](./monorepo-ZH.md) · [ops-honesty-ZH](./ops-honesty-ZH.md) · [state-store-ZH](./state-store-ZH.md)

## 產品定位

YSK Server 是**單機控制平面**：一部 Linux 主機、多個隔離站點／應用、同一網頁面板與 59 個處理器的 CLI（`ysk-server`）。它**不是**多租戶分銷商 SaaS。執行環境基準為 **Node.js >= 22**（CI 採用 **Node.js 24**），並以 **`pnpm@9.15.9`** 管理工作區。

## 分層

```mermaid
flowchart TB
  Web["apps/web React 19 + TS 7 + Vite 8"]
  Server["apps/server HTTP/WS/SSE + 59-handler CLI"]
  Shared["ysk-server-shared DTO RBAC 13 語系"]
  Core["ysk-server-core 領域服務"]
  Store[("dataDir 狀態庫 0600 + WAL")]
  Host["HostExecutor shell 與 runuser"]

  Web --> Shared
  Server --> Shared
  Server --> Core
  Core --> Shared
  Core --> Store
  Core --> Host
```

| 層級 | 套件／路徑 | 職責 |
|------|------------|------|
| 契約 | `ysk-server-shared` (`1.3.0`) | DTO、運維誠實型別、`dedupeOpsNotes()`、RBAC 路由能力表、13 語系語言包（每語系 `12,970` 鍵） |
| 領域 | `ysk-server-core` (`1.3.0`) | 架站（9 種執行環境、原子發佈快照、一鍵回滾）、郵件、安全、檔案、Docker Compose、加密告警、狀態庫 |
| 邊界 | `apps/server` (`ysk-server@1.3.0`) | 薄層 HTTP/WS/SSE 伺服器、每請求 `WeakMap` 認證快取、中央 GET／變更 RBAC 閘門、59 處理器 CLI |
| 介面 | `apps/web` (`ysk-server-web`) | React 19 + TypeScript 7 + Vite 8 面板；Design System 2.0、外置 `/theme-init.js`（`0` CSP 行內腳本錯誤） |

### 依賴規則

```
Web / CLI / HTTP  →  ysk-server-shared（DTO + RBAC + i18n）
HTTP / CLI        →  ysk-server-core
ysk-server-core   →  只依賴 ysk-server-shared
```

業務規則絕不寫入純 UI 元件或薄層 HTTP／CLI 路由外殼。

## 前端外殼與體驗架構

- **Design System 2.0 與深淺色主題：** 透過外置 `/theme-init.js` 在繪製前無閃爍載入主題（`system`／`light`／`dark`，`0` CSP 違規），校準全部 26 份樣式表以符合 WCAG AA 對比度，並提供全域命令面板（`⌘K`／`Ctrl+K`）。
- **導覽與 WorkspaceSwitcher：** 預設採用「已安裝優先」精簡側欄（約 16 個核心入口），並於 19 組相關工作區（9 種語言環境、SQL 引擎／控制台／叢集、防護、可觀測性、系統與更新）提供單行觸控捲動 `WorkspaceSwitcher`。
- **三級響應式版面：** 覆蓋手機（`390px`）、平板（`768px` 與 `1024px` 抽屜斷點，支援 `100dvh`、捲動鎖定及 iOS 安全區域內距）與桌面（`1440px+`），通過 240 次跨視窗載入驗證且橫向溢位為 `0px`。
- **五層重複訊息去重：** `translateNotes()` 內建 `dedupeOpsNotes()`、精簡 `PageStatusBar` 標籤、`toast-store.ts` 原地合併重複通知、於 `<SoftwareInstallBanner>` 下自動隱藏重複 `<SoftwareVersionBar>`，以及統一單一來源狀態橫幅。

## HTTP、SSE/WS 與 CLI

- **HTTP / WS / SSE：** `http-server.ts` 統一執行 `enforceGetRouteCaps` 與 `enforceMutatingRouteCaps`（`rbac-guard.ts`），以 `WeakMap` 按請求快取 `authenticateReq`，透過 SSE（`GET /api/v1/logs/stream`）提供增量日誌串流，並代理 PTY／VNC WebSocket。
- **CLI ↔ Daemon 即時同步：** 59 個 CLI 命令處理器與常駐服務共用 `createAppContext`（`cli-panel-parity --strict` 達成 `0` 缺口）。憑藉 `StoreSession` 決定性 ID 與 `JsonStore.reloadIfStale()`，CLI 寫入可即時合併至執行中的 `ysk-server serve`，無須重啟 `ysk-server.service`。
- **認證：** Bearer session、WebAuthn Passkey（`/login` 與 `/security`）、TOTP 雙重認證及 API 金鑰（`ysk_*`）；語系由 `Accept-Language` 或 `--locale` 解析。

## 主機變更模型

| 閘門 | 含義 |
|------|------|
| `YSK_EXECUTE=1` | 允許透過 `HostExecutor` 執行真實主機命令 |
| `root`（或 `runuser`） | `useradd`、`apt`、系統 `nginx`、`runuser -u postgres`、systemd 單元管理 |
| CLI 預設 | **dry-run**；必須同時具備 `YSK_EXECUTE=1` 與 `--execute`／`--apply` 方會寫入主機（未啟用時回傳結束碼 `3`） |

受管設定檔會先寫入 **`dataDir`**（`written`），待執行閘門放行後方進行原子套用與重載（`applied`）。

## 安全摘要

- 密碼政策、TOTP 與復原碼、強制驗證 Origin 的端對端 WebAuthn Passkey，以及具權限範圍的 API 金鑰。
- 中央 RBAC 能力守衛同時覆蓋 `GET` 讀取路由與變更路由（`users.impersonate` 優先於 `users.manage`，未知寫入路由預設 fail-closed）。
- AI `ToolExecutor` 嚴格限制於 `<dataDir>/workspace` 沙箱內（越界回傳 `403 YSK_SANDBOX_VIOLATION`），並採用綁定參數且不可重放的單次審批憑證（`consumeApproved`）。
- 防符號連結逃逸的租戶 PM2／Cron／Tar／Chown 執行、`0600` 權限的 `ysk.json` 與遮罩安裝日誌、清理控制平面機密的 PTY／PM2 `process.env`，以及 `yskenc:v1:` AES-256-GCM 靜態加密。

詳見：[../security/overview-ZH.md](../security/overview-ZH.md)。

## 國際化

內建 13 種語系（預設 **zh-HK** 香港書面語，另有 `zh-CN`、`en`、`ja`、`ko`、`es`、`fr`、`pt`、`ar`、`hi`、`id`、`bn`、`ur`），每語系涵蓋 `12,970` 個翻譯鍵。  
唯一真相來源為 `packages/shared/locales/`，由 `pnpm i18n:check-keys` 與 `pnpm i18n:check-placeholders` 嚴格把關。詳見 [../i18n-ZH.md](../i18n-ZH.md)。
