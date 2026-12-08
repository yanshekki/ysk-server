# 系統日誌中心與主動告警

> 語言：中文 | [English](./logs.md)

路由：`/logs` · 側欄：**系統 → 日誌中心**（透過 `WorkspaceSwitcher` 與指標及告警工作區無縫切換）

## 核心能力（SOC 維運體驗）

| 分頁 | 功能說明 |
|------|----------|
| **探索** | 左側來源導覽軌（`journal`／系統檔案／專案）+ 終端風格檢視器、快捷篩選標籤、書籤與 KPI 摘要 |
| **維護** | `journalctl` 空間清理（`ysk-server logs vacuum`）、`logrotate` 狀態檢視，以及與防護中心協作分工 |
| **設定** | 查詢行數／位元組上限、SSE 跟隨間隔、機密遮罩、自動清理時間窗、磁碟告警門檻、自訂 `/var/log` 白名單 |

深層連結相容：`?tab=journal|files|projects` 對應探索；`?tab=maintain` 對應維護；`?unit=`、`?project=` 與 `?source=` 可直接開啟指定日誌串流。

### 檢視器與即時增量 SSE 串流（`v1.3.0`）

- **真實增量日誌追蹤：** `GET /api/v1/logs/stream` 透過 Server-Sent Events 啟動真實的增量 `journalctl -f` 與 `tail -F` 追蹤程序（強制認證、具最長連線時間保護，避免重複全量輪詢）。
- **可行動觀測資訊：** 具備行號、`error`／`warn` 醒目提示、點擊公網 IP 直達 `/protection?tab=bans&ip=…` 封鎖介面，以及需認證的 `.log`／`.jsonl` 匯出下載。
- **跨裝置響應式介面：** 支援 `390px` 手機、`768px`／`1024px` 平板與 `1440px+` 桌面的觸控來源切換及單行 `WorkspaceSwitcher`。

## HTTP API 與 CLI 對照

| 方法 | 路徑／CLI |
|------|-----------|
| `GET` | `/api/v1/logs/overview`（含 `settings`、`journalDiskMb`、`logrotate`） |
| `GET` | `/api/v1/logs/sources` · `/api/v1/logs/journal/units` · `/api/v1/logs/projects` |
| `GET` | `/api/v1/logs/journal/query?unit=&since=&priority=&grep=&lines=` |
| `GET` | `/api/v1/logs/query?source=journal:nginx.service` |
| `GET` | `/api/v1/logs/stream?source=&interval=`（即時增量 `journalctl -f`／`tail -F` SSE 串流） |
| `POST`／`GET` | `/api/v1/logs/export`（`text` 或 `jsonl`）· `/api/v1/logs/export/:id` |
| `POST` | `/api/v1/logs/journal/vacuum`（`{ mode, value }`）· CLI：`YSK_EXECUTE=1 ysk-server logs vacuum --days 7 --execute` |
| `GET`／`PUT` | `/api/v1/logs/settings` |
| `GET`／`POST`／`DELETE` | `/api/v1/logs/bookmarks` · `/api/v1/logs/bookmarks/:id` |
| `GET` | `/api/v1/logs/logrotate` |
| `GET`／`POST` | `/api/v1/metrics/alerts/channels` · `/test` · `/history`（主動式加密告警中心） |

`source` 來源識別格式：

| 來源格式 | 含義 |
|----------|------|
| `journal:<unit>` | `journalctl` 服務單元（涵蓋 `ysk-project-<linux_user>.service` 及 `ssh`／`sshd` 自動回退） |
| `file:auth`／`file:nginx-access` … | `/var/log` 或 `/run/log` 內建白名單系統日誌 |
| `file:managed:<name>` | `dataDir` 下的受管 Nginx 日誌 |
| `project:<id>:<rel>` | 專案 `<homeDir>/logs/**`、`<homeDir>/log/**` 或 `log_extra_dirs` 內之日誌檔案 |
| `project-managed:<id>:access.log` | 專案受管 Nginx 存取／錯誤日誌 |
| `project-fpm:<id>` | 專案專屬 PHP-FPM pool 錯誤日誌 |

## 設定欄位（`log_center`）與主動式加密告警（`v1.3.0`）

| 欄位／功能 | 運作說明 |
|------------|----------|
| `maxLines`／`maxBytes` | 單次查詢的行數與位元組上限 |
| `followIntervalSec` | 即時 SSE／跟隨推播間隔（`1–30` 秒） |
| `maskSecrets` | 自動遮罩輸出內容中的密碼、Bearer 與金鑰字串 |
| `vacuumDefaultDays` | 手動與排程清理 journal 的預設保留天數 |
| `autoVacuumEnabled`／`autoVacuumTime` | 每日排程自動執行 `journalctl` 清理之時間窗（需 `root` + `YSK_EXECUTE=1`） |
| `journalWarnMb` | 超過門檻時於 Dashboard 通知中心發出磁碟用量提示（`log_center_disk_hint`） |
| `customAllowPaths` | 額外允許讀取的自訂日誌路徑（嚴格限制於 `/var/log` 與 `/run/log` 內） |
| **加密告警通道（`v1.3.0`／`v1.4.0`）** | 資源閾值、主機健康與 Validator 告警（CPU／記憶體／磁碟、SSL ≤14 日、systemd 異常、Validator `OOMKilled`／`0` Peers／15 分鐘高度停滯／Cardano KES ≤7 日）支援推送至 **Telegram**、**Slack**、**Discord** 及 **HMAC-SHA256 Webhook**（`/api/v1/metrics/alerts/*`），通道權杖與密鑰均以 `yskenc:v1:` AES-256-GCM 靜態加密 |

## 背景排程

- `log-auto-vacuum` 每 15 分鐘檢查設定之時間窗，每日最多自動清理一次（記錄於 `log_center_last_auto_vacuum`），並更新 `log_center_disk_hint`。
- 指標取樣器（`GET /api/v1/metrics/history`，每 30 秒取樣、最多保留 120 筆環形緩衝）會即時評估閾值並向已啟用的加密告警通道發送通知。

## 安全護欄

- **嚴格路徑白名單：** 僅允許讀取 `/var/log`、`/run/log`、受管 Nginx 日誌及經真實路徑驗證的專案日誌目錄；嚴拒讀取 `/etc`、`.ssh`、`ysk.json`（`0600`）及遮罩安裝日誌（`0600`）。
- **固定參數陣列執行：** `journalctl` 與 `tail -F` 皆以消毒後的固定 `argv` 呼叫，杜絕 shell 字串拼接注入。
- **RBAC 權限把關：** `GET /api/v1/logs/*` 要求具備 `logs.read` 或 `logs.purge`；清理操作要求 `logs.purge` 並具備 `root` + `YSK_EXECUTE=1`（否則誠實回報 `blocked`）。

## 職責分工與範圍邊界

- **日誌中心（`/logs`）** ＝ 即時日誌檢索、增量 SSE 追蹤、匯出與 journal 容量維護。
- **指標與告警（`/metrics`）** ＝ 時間序列監控圖表 + Telegram/Slack/Discord/HMAC Webhook 加密告警推播。
- **防護中心（`/protection`）** ＝ 主動封鎖惡意 IP、UFW、Fail2ban 與 Cloudflare Under Attack 聯防。
- **明確不在範圍內：** 任意磁碟路徑讀取、多機 ELK/Loki 集中式日誌叢集，或多租戶分銷商計費隔離。
