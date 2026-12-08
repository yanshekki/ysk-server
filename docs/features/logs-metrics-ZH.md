# 日誌與指標

> 語言：中文（香港書面語）| [English](./logs-metrics.md)

## 用途

**日誌中心**查詢（來源、journal）與 **主機指標**總覽。

**非目標：** 完整 SIEM 替代；無限日誌外送。

## 面板

| 項目 | 值 |
|------|-----|
| 路由 | `/logs`、`/metrics` |
| 導航鍵 | `logs`、`metrics` |
| 主要操作 | 來源 · 查詢 · journal · 指標圖表 |
| 能力 | 日誌／主機指標 |
| RBAC | 操作員 |

## 能力對照表

| 面板操作 | CLI | 風險 | 備註 |
|----------|-----|------|------|
| 日誌來源／查詢／journal | `ysk-server logs sources\|query\|journal\|overview\|vacuum` | read／write-host | 經 `GET /api/v1/logs/stream` 提供真實增量 `journalctl -f`／`tail -F` SSE 即時串流；`vacuum` 需 execute |
| 主機指標／總覽 | `ysk-server host metrics\|overview` | read | 附每 30 秒採樣的環形時序歷史（`GET /api/v1/metrics/history`，最多 120 筆） |
| 加密主動告警通道 | `/api/v1/metrics/alerts/channels` · `/test` · `/history` | write-panel | 支援 Telegram、Slack、Discord 與 HMAC-SHA256 Webhook（`yskenc:v1:` AES-256-GCM 靜態加密），涵蓋 CPU／記憶體／磁碟、SSL ≤14 日、systemd 異常及 Validator OOMKilled／0 Peers／15 分鐘高度停滯／Cardano KES ≤7 日 |

## CLI 速查

```bash
ysk-server logs sources --json
ysk-server logs query --json
ysk-server host metrics --json
```

## 誠實邊界

- 唯讀探測；不靜默宣稱「故障已修復」。  
- 查詢結果為 0 行會明寫，不會看起來像尚未查詢。  
- 即時進程表會去掉採樣自己的 `ps` 列（不是 100% CPU）。  
- 外部主動告警會推送至已設定的 Telegram、Slack、Discord 或 HMAC Webhook 通道並內建冷卻去重；所有通道密鑰於 `ysk.json` 內均以 `yskenc:v1:` 靜態加密。  

## 僅面板 ⚠️

| 介面 | 理由 |
|------|------|
| 即時圖表／串流 UX | CLI 回傳快照 |

## 相關

- [系統主機](./system-host-ZH.md)  
