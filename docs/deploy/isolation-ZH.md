# 專案隔離快速參考

> 語言：中文 | [English](./isolation.md)

## 目標

讓每個託管專案（支援全部 9 種語言執行環境）在專屬 Linux 用戶（`ysks_*`）、`0750` 主目錄（`/home/ysk-server-{id}`）、cgroup 資源上限，以及 `<homeDir>/releases/<timestamp>` 原子發佈快照與一鍵回滾架構下最小權限運作。

```bash
ysk-server projects isolation list --json
YSK_EXECUTE=1 ysk-server projects isolation provision --id <UUID> --execute --json
YSK_EXECUTE=1 ysk-server projects isolation provision-all --execute --json
ysk-server projects isolation backfill-owners --owner-user-id <USER_ID> --json
```

## 安全與誠實邊界重點（`v1.3.0`）

- 建立 Linux 用戶（`useradd`）與套用 systemd 資源限制必須具備 `root` + `YSK_EXECUTE=1`（未啟用時回傳結束碼 `3` 或 HTTP `403`）；未初始化的開發環境會在 `<dataDir>/homes/` 誠實標註 `degraded`。
- 租戶 PM2、Cron、`tar` 與 `chown` 均具備防符號連結穿越檢查（`realpathSync`）、自動剔除子進程的控制平面環境機密，並將租戶 Node 執行環境隔離於 `/usr/local/ysk/node/<ver>`。
- PHP 站點自動透過主機 PHP-FPM Unix socket（`fastcgi_pass unix:/run/php/php8.3-fpm.sock`）連接 Nginx，且 SFTP 金鑰管理嚴格封鎖 `root` 與系統 UID（`422`）。

## 相關

[project-isolation-ZH.md](./project-isolation-ZH.md) · [../features/projects-ZH.md](../features/projects-ZH.md)
