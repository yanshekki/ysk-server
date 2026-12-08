# 安裝、更新與解除安裝

> 語言：中文 | [English](./install-update.md)

## 支援平台與安裝引導（`v1.3.0`）

`install.sh` 原生支援 **Ubuntu 22.04 LTS、Ubuntu 24.04 LTS 與 Ubuntu 26.04**（透過 `.github/workflows/install-matrix.yml` 容器矩陣及 Ubuntu 24.04 實機完整驗證）以及 Debian 主機，執行環境要求 **Node.js >= 22**。

```bash
# 建議的非互動式生產安裝（控制平面 + Web + 資料庫 + 防護）
sudo ./install.sh --non-interactive --plan recommended

# 全功能安裝或由原始碼建置最小控制平面
sudo ./install.sh --non-interactive --plan full
sudo ./install.sh --non-interactive --plan minimal --from-source
```

`v1.3.0` 安裝器核心安全與穩定性機制：

- **PowerDNS 與埠位 53 自動修復：** 自動為 `systemd-resolved` 設定 `DNSStubListener=no` 並補齊 `/etc/hosts` 主機名稱對應，確保 PowerDNS 順利綁定 53 埠啟動。
- **發行版專屬 PHP 與 SQL 配置：** 自動區分 Ubuntu（`ppa:ondrej/php`）與 Debian（`packages.sury.org`）套件源；PostgreSQL 初始化與 `pg_dump` 統一經由 `runuser -u postgres` 執行；並自 `vsftpd` 移除已棄用的 `tcp_wrappers=YES`。
- **`0600` 遮罩日誌與狀態檔：** `/var/log/ysk-server/install-*.log` 自動遮罩 `--admin-password` 並強制 **`0600`** 權限；`<dataDir>/ysk.json`（root 預設 `/var/lib/ysk-server/ysk.json`）亦強制 **`0600`**。
- **SHA-256 校驗之隔離租戶執行環境：** 租戶 Node.js 壓縮包會依據 `install/checksums.sha256` 驗證官方 SHA-256 雜湊，並獨立安裝於 **`/usr/local/ysk/node/<ver>`**，與 `/usr/local/bin` 及控制平面自身的 Node.js 完全隔離。

詳見 [../getting-started/install-ZH.md](../getting-started/install-ZH.md)。

## 面板自身更新與 CLI 升級

`ysk-server update --apply` 與面板 **更新 → 套用面板更新** 會下載官方 `ysk-server` npm 套件（`1.3.0`）覆蓋至執行中的 `ExecStart` 目錄，補齊展平後的生產依賴（`npm install --omit=dev`），並重啟 `ysk-server.service`。

當面板無法透過網頁自我更新時，可使用純產品升級救援命令：

```bash
curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh | sudo bash -s -- --upgrade
```

`--upgrade` **僅更新 YSK Server 控制平面本身**（不會觸動 `apt`，亦不會影響 `/var/lib/mysql` 內運行中的 MySQL／MariaDB 資料）。

## 面板「更新」中心（`/updates`）

- **更新**（`/updates`，CLI `ysk-server updates hub --json`）統一呈現面板 npm 更新、目錄服務升級、語言執行環境及其餘 `apt` 可升級項目（舊 `/software` 自動導向 `/updates`）。
- 背景任務 `updates.scan` 預設每 24 小時刷新軟體清點，絕不會在未經授權下自動執行 `apt upgrade`。
- 各功能頁透過 SSE 串流提供一鍵安裝與雙重確認解除安裝（`POST /api/v1/system/software/install` 與 `…/uninstall`），並以單一 `<SoftwareInstallBanner>`（自動隱藏下方重複的 `<SoftwareVersionBar>`）配合 `OpsStreamDock` 顯示即時進度。

## 零殘留解除安裝（`uninstall.sh`）

`uninstall.sh` 依據 `$dataDir/stack-manifest.json` 移除指定套件組合，或徹底清除整套環境：

```bash
# 移除全部受管服務與 CLI／systemd 單元，但保留資料庫與站點資料
sudo ./uninstall.sh --all --remove-product --keep-data --yes

# 完整零殘留清除（徹底移除套件、CLI 執行檔、systemd 單元及 /var/lib/ysk-server）
sudo ./uninstall.sh --all --remove-product --purge-data --yes
```

`v1.3.0` 修正了解除安裝的拆解順序，先停止服務並移除全域產品二進位檔，再清除白名單資料目錄，確保不留任何執行檔或 `/var/lib/ysk-server` 殘留。詳見 [../getting-started/uninstall-ZH.md](../getting-started/uninstall-ZH.md)。
