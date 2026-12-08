# 二次開發指南

> 語言：中文 | [English](./secondary-dev.md)

## 分層邊界

```
packages/shared  → ErrorCodes, CapabilityId, route-capabilities, DTO, dedupeOpsNotes, 13 語系
packages/core    → 領域服務 / apply / JsonStore (reloadIfStale) / HostExecutor
apps/server      → 薄層 HTTP/SSE + 59 CLI 處理器: RBAC → validate → service → sendOpsResult
apps/web         → React 19 + TS 7 + Vite 8: shared DTO + Design System 2.0（嚴禁匯入 core）
```

所有開發均於儲存庫根目錄（`apps/*`、`packages/*`）進行，提交前必須通過 `pnpm build && pnpm typecheck && pnpm test && pnpm gates`。

## 新增 HTTP 與 CLI 功能檢查清單

1. **權限能力與 RBAC：** 於 `packages/shared/src/capabilities.ts` 註冊 `CapabilityId`，並在 `packages/shared/src/route-capabilities.ts` 同步登記 **`GET_ROUTE_CAP_RULES`** 與 **`MUTATING_ROUTE_CAP_RULES`**（具體規則如 `users.impersonate` 必須排在廣泛前綴 `users.manage` 之前）。
2. **DTO 與國際化：** 於 `packages/shared/src/` 定義共用 DTO，並補齊全部 13 種語系的翻譯鍵（通過 `pnpm i18n:check-keys` 與 `pnpm i18n:check-placeholders`）。
3. **Core 領域服務：** 於 `packages/core/src/` 實作真實主機或狀態庫邏輯，誠實回報 `draft`／`written`／`applied`／`blocked`／`failed`（`honestyFromFlags`），並以 `yskenc:v1:` 加密所有持久化機密。
4. **HTTP 路由與 CLI 對齊：** 於 `apps/server/src/routes/<domain>.ts` 接上模組化路由，並在 `apps/server/src/cli/cmd-*.ts` 提供對應 CLI 子命令，確保 `node scripts/cli-panel-parity.mjs --strict` 維持 `0` 缺口。

```ts
import { requireUserCap } from '../http/handler.js';
import { readJsonBody, requireString } from '../http/validate.js';
import { sendOpsResult } from '../http/util.js';

const user = requireUserCap(ctx, req, 'projects.write');
const body = await readJsonBody(req);
const name = requireString(body, 'name', { min: 1, max: 80 });
sendOpsResult(res, await ctx.projectOps.someApply({ name, actor: user.username }));
```

## 安全紅線

- **主機執行：** 嚴守 `YSK_EXECUTE=1` 與 root／租戶權限邊界；機密參數一律經 `env` 或 `0600` 暫存檔傳遞（禁止寫入 shell `argv`），且嚴禁在雙引號 `bash -c` 內插值 `JSON.stringify`。
- **符號連結與沙箱防護：** 執行租戶 PM2、Cron、Tar 或 Chown 前必須正規化真實路徑（`realpathSync`／`resolveRealPathWithAncestors`）；AI `ToolExecutor` 嚴格限制於 `<dataDir>/workspace`（越界回傳 `403 YSK_SANDBOX_VIOLATION`），並透過 `approvals.consumeApproved()` 核銷綁定參數的單次審批。
- **前端與 CSP：** 維持零行內樣式（`pnpm css:reuse`）及零行內腳本（外置 `/theme-init.js`）。

## 核心輔助函式

| 輔助工具 | 路徑 |
|----------|------|
| `enforceGetRouteCaps`／`enforceMutatingRouteCaps` | `apps/server/src/http/rbac-guard.ts` |
| `authenticateReq`（每請求 `WeakMap` 快取）／`sendOpsResult` | `apps/server/src/http/util.ts` |
| `readJsonBody`／`requireString`／`requireEnum` | `apps/server/src/http/validate.ts` |
| `requireUser`／`requireUserCap` | `apps/server/src/http/handler.ts` |
| `honestyFromFlags`／`HostSoftwareProbe` | `packages/core/src/hosting/` |
| `assertSafeOutboundUrl` | `packages/core/src/net/ssrf.ts` |

## 領域模組歸屬

請維持路由高度模組化（`routes/admin-*.ts`、`routes/projects-*.ts`、`routes/hosting-*.ts`、`routes/system-*.ts`、`routes/monitoring-alerts.ts`），切勿再把新業務寫入 `routes/misc.ts` 或巨型 `cli.ts` 分支。詳見 [../security/overview-ZH.md](../security/overview-ZH.md)。
