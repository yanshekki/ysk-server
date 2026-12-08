# Phase A — 二次開發架構演進

> 語言：中文 | [English](./phase-a-secondary-dev.md)

在 S0–S2 安全基礎之上建立可重用的 HTTP 契約、模組化路由／CLI 歸屬與運維誠實檢查，並持續演進至 **v1.3.0**。

## 已交付里程碑

| 編號 | 交付項目 | v1.3.0 狀態 |
|------|----------|-------------|
| A1 | `http/validate.ts`（`readJsonBody`、`requireString`、`requireEnum`）與 `http/handler.ts`（`requireUser`、`requireUserCap`） | **全面啟用**，並配合 `http/util.ts` 的每請求 `WeakMap` 認證快取 |
| A2 | 將業務路由自 `routes/misc.ts` 拆解為獨立模組（`admin-*.ts`、`projects-*.ts`、`hosting-*.ts`、`system-*.ts`、`monitoring-alerts.ts`） | **全面啟用**於所有 HTTP/SSE 領域 |
| A3 | `honestyFromFlags` + `sendOpsResult` + `dedupeOpsNotes()` + `pnpm honesty:lint` CI 強制閘門 | **全面啟用**（`0` 誠實性檢查違規） |
| A4 | 模組化 CLI 處理器（`apps/server/src/cli/cmd-*.ts`，共 59 個處理器）+ CLI ↔ Daemon `reloadIfStale()` 即時同步 | **全面啟用**（`cli-panel-parity --strict` 為 `0` 缺口） |
| A5 | 中央 `enforceGetRouteCaps` + `enforceMutatingRouteCaps`（`rbac-guard.ts` + `route-capabilities.ts`） | **全面啟用**（具體規則排於廣泛前綴之前；預設 fail-closed） |

## 持續架構護欄

- 新增 HTTP 端點必須歸入對應的 `apps/server/src/routes/<domain>.ts` 領域模組，並同步提供對等的 CLI 子命令。
- 所有變更結果一律經由 `sendOpsResult` 回傳，禁止手寫 `r.ok ? 200 : 422` 分支。
- 確保 `apps/web` 絕不匯入 `ysk-server-core`，並維持零行內樣式（`pnpm css:reuse`）。

## 驗證命令

```bash
pnpm honesty:lint
node scripts/cli-panel-parity.mjs --strict
pnpm --filter ysk-server test
pnpm --filter ysk-server-core test
```
