# CDN 與 Agents

> 語言：中文（香港書面語）| [English](./cdn-agents.md)

## 用途

提供 **CDN 邊緣站點／節點**編排（`/cdn`）與 **Fleet Agents** 機群管理（`/agents`），嚴格區分控制平面註冊狀態、即時心跳連線與邊緣節點實際收斂狀態。

**非目標：** 在未通過 HTTP／TLS 探測驗證或機群命令回執前，宣稱遠端邊緣節點已完成收斂。

## 面板

| 項目 | 值 |
|------|-----|
| 路由 | `/cdn`、`/agents` |
| 導航鍵 | `cdn`、`agents` |
| 主要操作 | 邊緣節點 · CDN 站點 · apply／purge／DNS 同步／health-loop／日誌 · fleet 列表／命令／移除 |
| 能力 | CDN／agents（`cdn.read`、`cdn.write`、`agents.read`、`agents.write`） |
| RBAC | 邊緣與機群操作員 |

## 能力對照表

| 面板操作 | CLI | 風險 | 備註 |
|----------|-----|------|------|
| CDN 節點與站點管理 | `ysk-server cdn nodes\|sites … --json` | write-panel | 管理邊緣節點清單、SSH 身分及源站映射 |
| 套用／清除快取／DNS 同步 | `ysk-server cdn apply\|purge\|dns-sync [--site-id ID] --execute --json` | write-host | 需 `YSK_EXECUTE=1` + `--execute`（未啟用時回傳退出碼 `3`） |
| 邊緣健康檢查與日誌 | `ysk-server cdn health-loop\|logs [--site-id ID] --json` | read | 明確分類逾時、DNS、拒絕連線及 TLS 探測結果 |
| Agent 執行環境與機群 | `ysk-server agents runtimes\|probe\|fleet … --json` | read / write-panel | 檢視本機 Agent 執行環境及已註冊機群工作階段 |
| 機群工作階段與移除 | `ysk-server fleet list\|commands\|remove [--session ID] [--group G] --json` | write-panel | 移除不存在的工作階段 ID 時回傳非零退出碼（`1` 或 `4`） |
| 啟動邊緣／機群代理 | `ysk-server agent run --control-plane URL --id ID …` | write-host | 將代理節點連線回控制平面 |

## CLI 速查

```bash
ysk-server cdn nodes list --json
ysk-server cdn sites list --json
export YSK_EXECUTE=1
ysk-server cdn apply --site-id SITE_ID --execute --json
ysk-server agents fleet list --json
ysk-server fleet commands --session SESSION_ID --json
```

## 訊息去重與介面保護

- **SSL 與機群 `OpsResult.notes` 自動去重：** CDN 邊緣套用、SSL 憑證同步與機群命令結果在 `translateNotes()` 內統一經由 `dedupeOpsNotes()` 處理，當多節點操作回報相同備註時，不再重複顯示狀態橫幅、`PageStatusBar` 標籤或重複 Toast 通知。
- **誠實的 CLI 退出碼：** 移除不存在的機群工作階段（`ysk-server agents fleet remove --session …` 或 `ysk-server fleet remove --session …`）會回傳非零退出碼（`1` 或 `4`），絕不靜默回傳 `0`。

## 誠實邊界

- **已註冊 ≠ 已連線：** 機群代理記錄在收到有效心跳（heartbeat）前僅顯示為已註冊狀態。
- **已入佇列 ≠ 邊緣已套用：** 命令寫入佇列並不代表 CDN 邊緣已生效，須待遠端節點回傳執行確認或通過健康探測。
- `/agents` 為專屬機群管理頁；未知前端路由會直接顯示 404 頁面，不會靜默跳轉回儀表板。
- 節點探測會明確區分逾時（timeout）、DNS 解析失敗、拒絕連線（connection refused）及 TLS 憑證錯誤，而非籠統顯示 `fetch failed`。
- 遠端套用絕不憑空猜測 `root@publicIpv4`：僅在節點明確設定 SSH 身分、用戶名或 `sshHost` 時方會使用 SSH；指向遠端邊緣的本機迴路源站（`127.0.0.1`／`localhost`）會被自動改寫或拒絕。非 SSH 節點則透過 `/agents` 機群工作階段 ID 派發命令。

## 僅面板 ⚠️

| 介面 | 理由 |
|------|------|
| 互動式機群拓撲與即時狀態標籤 | 所有節點、站點、快取清除與機群工作階段操作均具完整 CLI 對等支援 |

## 相關

- [部署 CDN fleet](../deploy/cdn-fleet-ZH.md)
- [DNS、SSL 與 Nginx](./dns-ssl-nginx-ZH.md)
- [CLI 參考](../cli/reference-ZH.md)
