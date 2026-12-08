# 備份與還原維運

> 語言：中文 | [English](./backup.md)

## CLI 命令（`v1.3.0`）

```bash
ysk-server backup list --json
ysk-server backup status --json
ysk-server backup run --project-id <UUID> --json
ysk-server backup all --json
ysk-server backup control-plane --json
YSK_EXECUTE=1 ysk-server backup schedule --install --execute --json
```

功能詳解：[../features/backups-cron-ZH.md](../features/backups-cron-ZH.md)。

## 完整性與機密隔離（`v1.3.0`）

- **加密 `.env.enc` 與 SQL 附屬檔：** `backupProject`（`ysk-server backup run`／`backup all`）在產生防符號連結逃逸的專案 `tar.gz` 與 `.sql` 匯出檔時，會一併保存以 `yskenc:v1:` AES-256-GCM 加密的 `.env.enc` 附屬檔。執行 `restoreProjectBackup` 還原時，系統會自動解密還原 `.env` 與 `.db.env`、匯入 `.sql` 資料，並安全對齊專案 `linuxUser` 擁有權。
- **Restic 與 S3 憑證保護：** Restic 儲存庫密碼與 S3/AWS 金鑰在 `ysk.json`（`0600`）內一律以 `yskenc:v1:` 靜態加密，並在呼叫 `restic`、`mysqldump` 及 `pg_dump`（經 `runuser -u postgres` 搭配 `0600` 暫存檔）時僅透過子進程 `env` 傳遞，絕不暴露於 shell `argv`（`/proc/<pid>/cmdline`）。
- **控制平面備份：** `backup control-plane` 會封存 `dataDir`（支援以 `tar -tzf` 預覽內容）；切換狀態庫後端前建議同時執行 `ysk-server store export`。

## 誠實邊界

將每日排程寫入系統 `crontab` 需要 `root` + `YSK_EXECUTE=1`。僅存於本機 `<dataDir>/backups/` 的封存檔**不等同**異地備份，必須待遠端 SFTP（使用出站 SSH 身份並自動 `mkdir -p`）或 Restic/S3 推送成功並回報 `applied` 後方視為完成異地保護。
