# 專案隔離契約（Linux 用戶、Home 與原子發佈）

> 語言：中文 | [English](./project-isolation.md)

每個 **專案** 均在專屬 Linux 系統用戶、獨立主目錄、資源配額與原子發佈目錄下運行，確保不同站點的檔案與行程完全隔離。

## 命名規範

| 資源 | 規則 | 範例 |
|------|------|------|
| **主目錄（Home）** | `/home/ysk-server-{projectId}` | `/home/ysk-server-a1b2c3d4-…` |
| **Linux 用戶**（新建） | `ysks_{projectId 去連字號前 12 位 hex}`（<= 32 字元） | `ysks_a1b2c3d4e5f6` |
| **主群組** | 與 `linuxUser` 同名（另加入 `ysk-web` 共用讀取群組） | `ysks_a1b2c3d4e5f6` |
| **發佈快照（`v1.3.0`）** | `<homeDir>/releases/<timestamp>` + 原子線上切換 | `/home/ysk-server-…/releases/20261208T094500Z` |

- 專案顯示名稱可隨時修改；**`linuxUser` 與 `homeDir` 建立後不可手動變更**，以防檔案擁有權錯亂。
- 舊版 `ysk_{slug}` 用戶名稱在遷移時會予以保留，僅將主目錄遷至標準 `/home/ysk-server-{id}`。

## 運作模式

### 生產模式（`YSK_EXECUTE=1` + `root`）

1. 建立或初始化專案時執行 `groupadd`、`useradd`（預設 shell `/usr/sbin/nologin`），並將 `homeDir` 設為 `750`。
2. 部署要求 `os_provisioned: true`（否則回傳 `403`），於隔離的 `<homeDir>/releases/<timestamp>` 目錄內執行建置流程，完成後原子切換線上版本並執行 HTTP 健康驗證。
3. 支援一鍵原子回滾（`POST /api/v1/projects/:id/rollback`，快照列表 `GET /api/v1/projects/:id/releases`），即時切回先前版本並重新驗證健康狀態。
4. 應用行程以 `linuxUser` 身份透過 `systemd User=`、`runuser -u`、防符號連結逃逸的租戶 PM2（已剔除控制平面敏感 `process.env`）或專屬 PHP-FPM pool 執行；Nginx 則透過主機 Unix socket 快速通道連接 PHP-FPM（例如 Ubuntu 24.04 的 `/run/php/php8.3-fpm.sock` → `fastcgi_pass unix:...`）。
5. 租戶 Node.js 執行環境均由通過 SHA-256 校驗的 `/usr/local/ysk/node/<ver>` 載入，不污染 `/usr/local/bin`。

### 降級模式（非 root 或未啟用 `YSK_EXECUTE=1`）

- 寫入控制平面陰影目錄 `<dataDir>/homes/ysk-server-{id}`，並在 `notes` 誠實標註 `degraded`，絕不偽裝已完成系統級隔離。
- 日後改以 `root` 配合 `YSK_EXECUTE=1` 執行時，可隨時升級並遷移至正式隔離目錄。

## 面板與 API 操作（專案 → 資源與發佈版本）

| 操作 | HTTP 端點 |
|------|-----------|
| 建立／修復系統用戶 | `POST /api/v1/projects/:id/os-provision` |
| 遷移舊目錄至 `/home/ysk-server-…` | `POST /api/v1/projects/:id/os-user/migrate` |
| 修復主目錄擁有權（防符號連結逃逸 `chown`） | `POST /api/v1/projects/:id/os-user/chown-home` |
| 更新 systemd 與配額限制（`MemoryMax`、`CPUQuota`、`TasksMax`、`LimitNOFILE`） | `PATCH /api/v1/projects/:id/os-user` |
| 查詢即時系統用戶狀態 | `GET /api/v1/projects/:id/os-user` |
| 查詢發佈快照與一鍵原子回滾（`v1.3.0`） | `GET /api/v1/projects/:id/releases` · `POST /api/v1/projects/:id/rollback` |

## 就緒檢查與批量 CLI

`GET /api/v1/readiness` 會掃描所有專案是否已 `osProvisioned` 且具備 `/home/ysk-server-{id}`（未隔離專案會列於 `category: "isolation"`）。

```bash
# 檢視全站隔離狀態（needsMigration / missingOwner / productionReady）
ysk-server projects isolation list --json

# 單一專案或批量初始化（每次預設上限 20 個，需 root + YSK_EXECUTE=1）
YSK_EXECUTE=1 ysk-server projects isolation provision --id <projectId> --execute --json
YSK_EXECUTE=1 ysk-server projects isolation provision-all --limit 20 --execute --json

# 為既有專案補齊面板方案擁有者（僅更新 owner_user_id，不更動 Linux 用戶）
ysk-server projects isolation backfill-owners --owner-user-id <panelUserId> --json
```

| 方法 | 路徑 | 說明 |
|------|------|------|
| `GET` | `/api/v1/projects/isolation` | 全機專案隔離審計報告 |
| `POST` | `/api/v1/projects/isolation/provision-all` | 批量 `os-provision`（未指定限制時預設套用 `MemoryMax=512M`、`CPUQuota=50%`、`TasksMax=256`、`LimitNOFILE=4096`） |
| `POST` | `/api/v1/projects/isolation/backfill-owners` | 批量指定既有專案之 `ownerUserId` |

## 安全加固與防符號連結逃逸（`v1.3.0`）

- **符號連結穿越防護：** 租戶 PM2、Cron、`tar` 打包／還原及遞迴 `chown` 均會先解析真實路徑（`realpathSync`），嚴格阻擋指向租戶主目錄以外的符號連結逃逸。
- **消除 Shell 展開風險：** 命令建構器全面移除雙引號 `bash -c` 搭配 `JSON.stringify` 的展開寫法，並在啟動租戶子進程前淨化控制平面環境機密。
- **白名單目錄清理：** 刪除主目錄時僅允許標準 `/home/ysk-server-{id}` 或 `<dataDir>/homes/…` 白名單路徑。

## FTPS、SFTP、檔案、Cron 與備份擁有權對齊

| 功能入口 | 租戶隔離行為 |
|----------|--------------|
| **FTPS 虛擬帳號** | `vsftpd` 設定 `guest_username={linuxUser}`（已移除棄用之 `tcp_wrappers=YES`）；密碼以 `openssl passwd -6` 雜湊保存 |
| **SFTP 授權金鑰** | 寫入歸屬 `linuxUser` 的 `{home}/.ssh/authorized_keys`；**嚴格封鎖 `root` 與系統 UID（回傳 `422`）** |
| **sshd 限制片段** | `GET/POST /api/v1/sftp/sshd-snippet` 產生 `Match User ysks_*,ysk_*` + `ForceCommand internal-sftp` |
| **檔案管理員（`project:`）** | 以 `realpath` 限制於專案主目錄內；root 模式下寫入／上傳後自動對齊 `linuxUser` 擁有權 |
| **專案 Cron** | 透過 `runuser -u {linuxUser}` 並在通過符號連結檢查的工作目錄內執行 |
| **專案備份與還原** | 備份同時保存 `yskenc:v1:` 加密之 `.env.enc` 與 `.sql`；還原時自動解密 `.env`/`.db.env`、匯入 SQL 並安全執行 `chown` |

### Nginx 靜態檔與 PHP-FPM Socket 讀取權限（`ysk-web`）

初始化專案時會自動透過 `ysk-web` 系統群組授權 `www-data` 讀取公開資源，無須開放全域可讀權限：

```bash
groupadd --system ysk-web
usermod -aG ysk-web www-data
usermod -aG ysk-web "$linuxUser"
chgrp -R ysk-web "$home" && chmod 750 "$home"
chmod -R g+rX "$home/app/public"
```

首次建立 `ysk-web` 群組後，請重載或重啟一次 `nginx` 與 `php8.x-fpm`，使工作行程載入新群組權限。
