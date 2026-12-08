# 備份與 Cron

> 語言：中文（香港書面語）| [English](./backups-cron.md)

## 用途

管理**專案、控制平面與異地 Restic／S3／SFTP 備份**，以及**受管與主機層級 Cron** 排程，內建加密密鑰旁路檔與防符號連結逃逸的租戶隔離機制。

**非目標：** 無配額限制的無限期保留；在未啟用 `YSK_EXECUTE=1` 時靜默宣稱備份成功。

## 面板

| 項目 | 值 |
|------|-----|
| 路由 | `/backups`、`/cron` |
| 導航鍵 | `backups`、`cron` |
| 主要操作 | 備份列表／單一執行／全量／還原／回收區 · 排程 · restic／S3／SFTP · cron CRUD／安裝與主機 crontab 即時修改 |
| 能力 | 備份／cron（`backups.read`、`backups.write`、`cron.read`、`cron.write`） |
| RBAC | 操作員 |

## 能力對照表

| 面板操作 | CLI | 風險 | 備註 |
|----------|-----|------|------|
| 備份列表／狀態 | `ysk-server backup list\|status [--project-id ID] --json` | read | 支援 `--data-dir` 與 `YSK_DATA_DIR` |
| 單一專案備份 | `ysk-server backup run --project-id ID [--execute] --json` | write-host | 封存專案檔案、`.sql` 匯出檔及 `yskenc:v1:` 加密的 `.env.enc` 旁路檔 |
| 全量／控制平面備份 | `ysk-server backup all\|control-plane [--execute] --json` | write-host | 自動排程使用 `ysk-server backup all --data-dir '<path>'` |
| 還原／刪除封存 | `ysk-server backup restore --project-id ID --name ARCHIVE [--mode full\|web\|dry-run] [--target DIR]`／`backup delete` | write-host | 刪除會移至 `dataDir/backups/.trash`（保留 7 日）；回收區分頁管理還原與永久清除（`GET/POST/DELETE /api/v1/backups/trash`） |
| 控制平面預覽 | `ysk-server backup restore`（id 為 `control-plane`）或 `POST /api/v1/backups/control-plane/restore` | read | 列出封存內容（`tar -tzf`），無需專案記錄 |
| 安裝備份排程 | `ysk-server backup schedule --install --execute --json` | write-host | 確保建立冪等 `ysk-backup-all` 每日任務並安裝 crontab |
| Restic 快照管理 | `ysk-server backup restic … [--execute] --json` | write-host | 透過子進程 `env` 傳遞 `RESTIC_PASSWORD` 與 AWS S3 金鑰，絕不放入 `argv` |
| 遠端目的地（SFTP／S3／本機） | `ysk-server backup settings get\|set\|test [--from-json FILE] [--execute]` | write-host | Restic／S3 密鑰以 `yskenc:v1:` 靜態加密；遠端推送會自動 `mkdir -p` 並複製旁路檔 |
| Cron 列表／建立／更新／刪除 | `ysk-server cron list\|create\|update\|delete … --json` | write-panel | `update` 可修改排程／命令／用戶／專案（與面板 `PATCH` 對等） |
| Cron 安裝至主機 | `ysk-server cron install --execute --json` | write-host | 合併受管區塊，同時保留主機原有的非 YSK crontab 項目 |
| 主機 crontab 行修改 | `ysk-server cron host list\|edit\|disable\|enable\|delete\|run\|adopt --execute` | write-host | 就地修改該用戶 `crontab -u` 指定行，或納管至受管清單 |

## CLI 速查

```bash
ysk-server backup list --json
ysk-server backup run --project-id PROJ_UUID --execute --json
ysk-server backup restore --project-id PROJ_UUID --name ARCHIVE.tar.gz --mode full --execute --json
ysk-server cron list --json
ysk-server cron update --id JOB_ID --schedule '0 4 * * *' --command '/usr/bin/true' --json
export YSK_EXECUTE=1
ysk-server backup schedule --install --execute --json
ysk-server cron install --execute --json
ysk-server cron host list --json
YSK_EXECUTE=1 ysk-server cron host edit --user root --old-schedule '*/15 * * * *' --old-command '/usr/bin/true' --schedule '0 * * * *' --command '/usr/bin/true' --execute --json
```

## 安全與隔離保證

- **完整加密專案備份與還原：** `backupProject` 在建立專案壓縮檔與 `.sql` 資料庫匯出檔時，會一併寫入以 AES-256-GCM 加密的 `.env.enc` 旁路檔（`yskenc:v1:`）。執行 `restoreProjectBackup`（`--mode full`）時會自動解密還原 `.env` 與 `.db.env`，並自動匯入對應的 `.sql` 資料庫備份。
- **零 `argv` 密鑰傳遞：** Restic 儲存庫密碼、S3 Access／Secret Key 及 SQL 匯出／匯入憑證均以 `yskenc:v1:` 靜態加密儲存，執行時僅透過子進程 `env` 環境變數注入，絕不暴露於命令列參數或 `/proc/<pid>/cmdline`。
- **防符號連結逃逸的 Tar 與 Cron 租戶隔離：** 解壓任何封存檔前，`validateTarArchiveSafety` 會先檢查 `tar -tzf` 與 `tar -tzvf` 清單，拒絕絕對路徑、`..` 路徑穿越及指向解壓根目錄外的符號連結或硬連結；超出允許根目錄的 `--target` 會回傳 `403 YSK_SANDBOX_VIOLATION`，還原後亦以 `chown -hR` 變更擁有權以防跟隨符號連結。租戶 Cron 任務一律透過 `runuser -u <linuxUser> --` 降權執行，不會以 `root` 身分執行。

## 誠實邊界

- 安裝排程、實際執行備份及修改主機 crontab 均須同時具備 `YSK_EXECUTE=1` 與 `--execute`（未啟用時回傳退出碼 `3`）。
- 在面板或 CLI 更新受管 Cron 記錄僅會寫入 `dataDir/cron/ysk.crontab`，必須執行**安裝到系統**（`cron install --execute`）方會在主機生效。
- 本機封存**已寫入**路徑 ≠ 已驗證異地副本，須待遠端推送或 Restic 快照完成後方為異地備份。
- 面板刪除不會立即 `unlink`：封存檔會在 `dataDir/backups/.trash` 保留 **7 日**，期滿後由 `purgeExpired` 清除，永久刪除與清空回收區仍須輸入確認字串。
- SFTP 連線測試與 `backup all` 共用同一出站 SSH 身分；公鑰驗證失敗會如實回報為認證錯誤，而非 `EXECUTE` 未啟用。

## 僅面板 ⚠️

| 介面 | 理由 |
|------|------|
| — | `ysk-server backup` 與 `ysk-server cron` 已提供完整 CLI 對等支援 |

## 相關

- [部署備份](../deploy/backup-ZH.md)
- [專案管理](./projects-ZH.md)
- [CLI 參考](../cli/reference-ZH.md)
