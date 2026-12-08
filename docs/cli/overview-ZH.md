# CLI 概覽

> 語言：中文（香港書面語）| [English](./overview.md)

**執行檔：** `ysk-server`（v1.3.0）  
**完整指令清單：** [reference-ZH.md](./reference-ZH.md)  
**機器可讀目錄：** [../agent/commands.json](../agent/commands.json)

## 全域旗標

| 旗標／環境變數 | 含義 |
|----------------|------|
| `--json` | 標準輸出結構化 JSON（AI 與自動化腳本優先使用） |
| `--data-dir PATH` | 控制平面資料目錄（置於子命令**之前或之後**均可；亦支援 `--data-dir=PATH` 與 `YSK_DATA_DIR`）。以 `root` 執行且 `/var/lib/ysk-server/ysk.json` 存在時，預設為 `/var/lib/ysk-server` |
| `--config PATH` | `config.json` 路徑（若 `<dataDir>/config.json` 存在會自動推斷） |
| `--locale CODE` | 只翻譯說明訊息（預設 **en**，絕不跟隨 `LANG`）。亦可用 `YSK_LOCALE`。代碼：`en` `zh-HK` `zh-CN` `ja` `ko` `hi` `es` `ar` `fr` `bn` `pt` `id` `ur`。指令名稱與旗標一律維持英文 |
| `--limit N`／`--offset N` | 分頁截取大型 JSON 列表（`software list`、`updates inventory`、`host metrics`、`network ifaces`、`db databases`、`rbac audit`） |
| `--execute`／`--apply` | 嘗試執行真實主機變更（環境變數須同時設定 `YSK_EXECUTE=1`） |
| `--help`／`-h`／`--version` | 零副作用說明或版本輸出（`--help` 絕不執行變更或啟動監聽，包括 `ask --help` 與 `serve --help`） |

未加 `--execute` 時，主機變更類指令維持 **dry-run**（只輸出計劃）或回傳阻擋狀態。真實套用至主機必須**同時**具備 `YSK_EXECUTE=1` 與 `--execute`（或 `--apply`）；未啟用執行閘門時回傳結束碼 `3`。

透過 CLI 寫入控制平面狀態庫的變更，會藉由 `StoreSession` 確定性識別碼與 `reloadIfStale` 三方合併機制，與執行中的 `ysk-server serve` 背景服務即時同步——以 CLI 新增或修改的用戶、配額方案、專案或設定會在下一次 HTTP 請求立即生效，無須重啟 `ysk-server.service`。

空白或非法的 Nginx `server_name` 採預設拒絕驗證（結束碼 `2`／`ok: false`），絕不暗中寫入 `localhost`。

## 結束碼

| 碼 | 含義 |
|----|------|
| 0 | 成功（包含合法的 dry-run 計劃或控制平面寫入） |
| 1 | 一般錯誤 |
| 2 | 驗證失敗／參數用法錯誤 |
| 3 | 已阻擋（未啟用 `YSK_EXECUTE`／需 `root`／RBAC 或沙箱拒絕） |
| 4 | 找不到資源 |
| 5 | 主機指令執行失敗 |

請解析 JSON 欄位：`ok`、`blocked`、`dryRun`、`executed`、`apply_status`、`code`、`message`、`notes`。

## 安全守則

1. 先執行唯讀探測（`readiness`、`host`、`projects list`、`docker status`）。  
2. 傳入 `YSK_EXECUTE=1` 與 `--execute` 前，先審閱 dry-run 計劃 JSON。  
3. 切勿將 `written` 視為 Nginx、Postfix、UFW 或 systemd 已在主機生效。

## 語言切換

```bash
ysk-server help --locale zh-HK
ysk-server security --help --locale en
YSK_LOCALE=zh-CN ysk-server store status --json
```

## 指令分組

| 分組 | 指令 |
|------|------|
| 生命週期 | `setup` `serve` `update` `system` `stack` `version` `help` |
| 專案與網站 | `projects` `templates` `hosting` `nginx` `ssl` `dns` `apache` `runtimes` |
| 資料與儲存 | `backup` `store` `files` `ftp` `bt-tracker` `cron` `migrate` `db` `redis` `db-cluster` |
| 郵件 | `email` |
| 安全與權限 | `users` `packages` `rbac` `audit` `security` `ssh-key` `ssh-2fa` `defense` `protection` `vpn` `vnc` |
| 網絡與主機 | `network` `real-ip` `host` `services` `updates` `software` |
| 容器與節點 | `docker` `validators` |
| 邊緣與代理 | `cdn` `agents` `fleet` `agent` |
| 觀測與診斷 | `logs` `health` `notifications` `readiness` `doctor` |
| AI | `tools` `ask` |

完整百科：[reference-ZH.md](./reference-ZH.md)。  
面板對照：[panel-parity-matrix-ZH.md](./panel-parity-matrix-ZH.md)。  
文件標準：[../docs-standard-ZH.md](../docs-standard-ZH.md)。
