# AI 工具與 ask

> 語言：中文（香港書面語）| [English](./ai-tools.md)

## 用途

提供受嚴格檔案系統沙箱、參數綁定人工審批、防護模式及預設試跑保護的**白名單工具**與自然語言 `ask` 介面。

**非目標：** 向 AI Agent 提供無限制 root shell；繞過 `YSK_EXECUTE=1` 或 RBAC；竄改參數後重放審批權杖。

## 面板

| 項目 | 值 |
|------|-----|
| 路由 | `/api/v1/tools`、`/api/v1/tools/execute`、`/api/v1/approvals`（及 AI／工具介面） |
| 導航鍵 | （tools／ask 入口） |
| 主要操作 | 工具目錄 · 試跑／執行 · 審批佇列（`approve`／`reject`）· 自然語言 `ask` |
| 能力 | AI 工具（`Protection → Allowlist → RBAC → Approval → HostExecutor`） |
| RBAC | 具備工具白名單與對應 `OperationLevel` 權限的操作員 |

## 能力對照表

| 面板操作 | CLI | 風險 | 備註 |
|----------|-----|------|------|
| 列出工具 | `ysk-server tools --json` | read | 列出白名單工具結構描述與風險等級 |
| 試跑工具 | `ysk-server tools run --tool NAME --arg k=v --dry-run --json` | read | 評估防護模式、白名單、RBAC 與審批需求 |
| 執行工具 | `ysk-server tools run --tool NAME --arg k=v --json` | write-host | 主機變更需 `YSK_EXECUTE=1` + `--execute`，高風險操作須附有效審批 |
| 自然語言 | `ysk-server ask "<prompt>" [--execute] --json` | 視情況 | 經由同一白名單、沙箱與執行閘門處理 |
| CLI 說明 | `ysk-server ask --help`／`ysk-server tools --help` | read | 零副作用（不初始化資料庫、不發起網絡請求、不派發工具） |

## CLI 速查

```bash
ysk-server tools --json
ysk-server tools run --tool fs.list --arg path=/var/lib/ysk-server/workspace --dry-run --json
ysk-server ask "list projects" --json
ysk-server ask --help
```

## 安全與沙箱保證

- **嚴格 `<dataDir>/workspace` 沙箱：** HTTP 工具執行（`POST /api/v1/tools/execute`）將 `ToolExecutor` 綁定於 `<dataDir>/workspace`（並對 `/tmp` 與 `/home` 作邊界檢查）。任何空字元、路徑穿越（`..`）、符號連結逃逸（`resolveRealPathWithAncestors`），或觸及受保護控制平面檔案（`ysk.json`、`ysk.sqlite*`、`.master.key`、`secrets`、`config.json`、`bootstrap-credentials.txt`）的請求均會拒絕並回傳 HTTP `403 YSK_SANDBOX_VIOLATION`。
- **參數綁定且防重放的審批權杖：** 當工具需要人工審批時，`ApprovalQueue.consumeApproved`（`packages/core/src/security/approval.ts`）會比對標準化後的執行參數與審批記錄（參數不符即回傳 `400 approval_args_mismatch`），並原子性地將狀態由 `approved` 轉為 `executed`，杜絕並行或循序重放攻擊（`403`，`replay: true`）。
- **防護模式封鎖：** 當防護模式啟用 `blockExternalTools` 或 `emergencyPlaybooksOnly` 時，系統僅允許緊急診斷與復原工具（`sys.info`、`process.list`、`service.status`、`fs.read`、`fs.list`、`service.restart`）。

## 誠實邊界

- 所有工具呼叫均依序通過 **Protection → Allowlist → RBAC → Approval → HostExecutor**，未實際執行主機操作絕不回報 `executed: true`。
- 對 `ask` 或 `tools` 傳入 `--help` 會在初始化控制平面或派發提示詞前安全退出（`0`）。
- 自動化 Agent 建議優先採用 `ysk-server` CLI 子命令配搭 `--json`。

## 僅面板 ⚠️

| 介面 | 理由 |
|------|------|
| 互動對話與審批檢視介面 | 底層工具目錄、執行與 `ask` 均可透過 CLI 及 REST 呼叫 |

## 相關

- [Agent README](../agent/README-ZH.md)
- [安全與認證](./security-auth-ZH.md)
- [CLI 參考](../cli/reference-ZH.md)
