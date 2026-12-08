# Monorepo 結構

> 語言：中文 | [English](./monorepo.md)

YSK Server **v1.4.0** 採用 `pnpm@9.15.9` 工作區架構，執行環境要求 **Node.js >= 22**（CI 固定使用 **Node.js 24**），並以 **TypeScript 7**（`7.0.2`）編譯。

```
ysk-server/
  apps/
    server/     # ysk-server (1.4.0) — HTTP/WS/SSE 伺服器 + 59 處理器 CLI
    web/        # ysk-server-web — React 19 + TypeScript 7 + Vite 8 網頁面板
  packages/
    shared/     # ysk-server-shared (1.4.0) — DTO、RBAC 規則表、錯誤、13 語系
    core/       # ysk-server-core (1.4.0) — 領域邏輯、狀態庫、HostExecutor
  install/      # 模組化安裝器函式庫 + SHA-256 執行環境校驗碼
  docs/         # 中英雙語產品與架構手冊
  scripts/      # 17 項 CI 品質閘門、OIDC Trusted Publish、e2e 測試套件
```

| 套件 | 版本／發佈角色 | 技術棧與依賴 |
|------|----------------|--------------|
| `ysk-server-shared` | `1.4.0`（npm OIDC provenance） | 無內部依賴；DTO、`route-capabilities.ts`、`dedupeOpsNotes()`、13 語系（`12,997` 鍵） |
| `ysk-server-core` | `1.4.0`（npm OIDC provenance） | 依賴 `shared`；整合 `@simplewebauthn/server`、`node:sqlite`／`sql.js`、`maxmind`、`playwright-core` |
| `ysk-server` | `1.4.0`（npm CLI + 內嵌面板） | 依賴 `core` + `shared`、`ws`、`node-pty`；發佈時將 `apps/web/dist` 打包至 `public/web` |
| `ysk-server-web` | 工作區私有靜態前端建置 | React `19.3`、Vite `8.4`、`i18next` `27.2`、`@xterm/xterm` `6`、`@novnc/novnc`、Design System 2.0 |

## Core 目錄（`packages/core/src`）

| 路徑 | 領域職責 |
|------|----------|
| `hosting/` | 專案（9 種語言環境、`<homeDir>/releases/<ts>` 發佈快照與回滾）、Nginx（PHP-FPM Unix socket 快速通道）、SSL、PowerDNS、SQL/Redis、Docker Compose、10 條公鏈 L1 節點與 HTTPS/WSS RPC Gateway、Restic/S3 與 `.env.enc` 備份、`software-probe/` |
| `email/` | 郵件域名、信箱、Postfix/Dovecot、Roundcube/SnappyMail SSO、DKIM/SPF/DMARC 可送達性 |
| `security/` | Allowlist、綁定參數的單次 `ApprovalQueue`、`<dataDir>/workspace` 沙箱化 `ToolExecutor`、TOTP、WebAuthn Passkey、`ysk_*` API 金鑰、SSH 身份／2FA、RBAC |
| `files/` | 經 `realpath` 正規化的沙箱檔案管理員、分享連結、SFTP 金鑰安全護欄 |
| `host/` | `LocalHostExecutor`、時間序列指標環形緩衝區、加密 Telegram/Slack/Discord/Webhook 告警 |
| `db/` | `JsonStore`（`0600` 權限、三方合併、`reloadIfStale`）、`ShellSqliteJsonStore`（`node:sqlite` WAL + `sql.js` 後備）、`PostgresJsonStore` |
| `services/` | 認證服務、用戶與方案管理、RBAC 政策覆寫、背景排程器 |
| `agents/` | 邊緣節點連線、心跳回報、外連代理 |
| `skills/` | AI「規劃 → 審核 → 執行」任務引擎與緊急應變 Playbook |

## Server 與 Web 目錄

| 路徑 | 角色 |
|------|------|
| `apps/server/src/cli.ts` + `cli/cmd-*.ts` | 59 個 CLI 命令處理器（`cli-panel-parity --strict` 檢查 `0` 缺口） |
| `apps/server/src/routes/*.ts` | 模組化 HTTP/SSE 領域路由（`admin-*`、`projects-*`、`hosting-*`、`system-*`、`monitoring-alerts`、`docker` 等） |
| `apps/server/src/http/` | `rbac-guard.ts`（GET 與變更路由守衛）、`util.ts`（`WeakMap` 認證快取、`sendOpsResult`）、`validate.ts` |
| `apps/server/src/app-context.ts` | `ysk-server serve` 常駐服務與 CLI 共用的執行期上下文接線 |
| `apps/web/public/theme-init.js` | 外置繪製前深淺色主題解析腳本（`0` 行內腳本 CSP 錯誤） |
| `apps/web/src/` | 響應式 `AppShell`（`390px`／`768px`／`1024px`／`1440px+`）、`WorkspaceSwitcher`、`toast-store.ts`、各功能頁面 |

## 建置與驗證

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm typecheck
pnpm test
pnpm gates
pnpm docs:bilingual
```
