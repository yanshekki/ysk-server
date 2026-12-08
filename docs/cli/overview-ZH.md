# CLI 概覽

> 語言：中文 | [English](./overview.md)

**二進位：** `ysk-server`  
**完整命令：** [reference-ZH.md](./reference-ZH.md)  
**機器目錄：** [../agent/commands.json](../agent/commands.json)

## 全域旗標

| 旗標／環境變數 | 含義 |
|----------------|------|
| `--json` | 標準輸出結構化 JSON（AI 優先） |
| `--data-dir PATH` | 控制平面資料目錄（亦支援 `--data-dir=PATH`、`YSK_DATA_DIR`）。root 且該目錄有 `ysk.json` 時預設 `/var/lib/ysk-server` |
| `--config PATH` | setup 產生的 `config.json` |
| `--locale CODE` | 只翻譯說明文字（預設 **en**，不跟隨 `LANG`）。亦可用 `YSK_LOCALE`。代碼：`en` `zh-HK` `zh-CN` `ja` `ko` `hi` `es` `ar` `fr` `bn` `pt` `id` `ur`。指令與旗標一律英文 |
| `--limit N`／`--offset N` | 截取大型 JSON 列表（`software list`、`updates inventory`、`host metrics`、`rbac audit`） |
| `--execute`／`--apply` | 嘗試真實主機變更 |
| `--help`／`--version` | 說明／版本（`--help` 不會執行該命令） |

未加 `--execute` 時，主機變更類命令維持 **dry-run**（只輸出計劃）。真實套用必須同時具備 `YSK_EXECUTE=1` 與 `--execute`（或 `--apply`），未啟用執行權限時會回傳結束碼 `3`。透過 CLI 寫入控制平面狀態庫的變更會由執行中的 `ysk-server serve` 自動偵測並即時重新載入（`StoreSession` 檔案時間戳同步），因此 CLI 新增的帳號、專案或設定無須重啟 `ysk-server.service` 即可立即生效。

空白或非法的 Nginx `server_name` 屬驗證失敗（結束碼 2／`ok: false`），不會默默寫入 `localhost`。

## 結束碼

| 碼 | 含義 |
|----|------|
| 0 | 成功（含合法 dry-run 計劃） |
| 1 | 錯誤 |
| 2 | 驗證／用法錯誤 |
| 3 | 被阻擋（EXECUTE／root／權限） |
| 4 | 找不到 |
| 5 | 主機命令失敗 |

請解析 JSON：`ok`、`blocked`、`dryRun`、`executed`、`code`、`message`、`notes`。

## 安全

1. 先做唯讀探測（`readiness`、`host`、`projects list`）。  
2. `--execute` 前先看計劃 JSON。  
3. 不要把 `written` 當成已上線。  

## 語言

```bash
ysk-server help --locale zh-HK
ysk-server security help --locale en
YSK_LOCALE=zh-CN ysk-server store status --json
```

## 命令分組

| 組 | 命令 |
|----|------|
| 生命週期 | `setup` `serve` `update` `system` `stack` `version` `help` |
| 專案 | `projects` `templates` `hosting` `nginx` `ssl` `dns` `apache` `runtimes` |
| 資料 | `backup` `store` `files` `ftp` `cron` `migrate` `db` `redis` `db-cluster` |
| 郵件 | `email` |
| 安全 | `users` `packages` `rbac` `audit` `security` `ssh-key` `ssh-2fa` `defense` `protection` `vpn` `vnc` |
| 網絡／系統 | `network` `real-ip` `host` `services` `updates` `software` |
| 邊緣 | `cdn` `agents` `agent` |
| 觀測 | `logs` `health` `readiness` `doctor` |
| AI | `tools` `ask` |

完整百科：[reference-ZH.md](./reference-ZH.md)。  
面板對照：[panel-parity-matrix-ZH.md](./panel-parity-matrix-ZH.md)。  
文件標準：[../docs-standard-ZH.md](../docs-standard-ZH.md)。
