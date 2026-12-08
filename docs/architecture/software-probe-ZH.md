# 統一主機軟件探測

> 語言：中文 | [English](./software-probe.md)

## 核心規則

**所有產品級「軟件是否已安裝」、「目前版本」及「是否有可用升級」判斷，必須統一經由 `HostSoftwareProbe` 執行。**

嚴禁在服務控制台、SQL 引擎控制器、Redis 瀏覽器、堆疊安裝器或前端頁面中各自重寫 `command -v`、`hasBin` 或引擎分支判斷。

| 用途 | API |
|------|-----|
| 是否已安裝 | `probe.presence(id)`／`probe.isInstalled(id)` |
| 版本查詢 | `probe.version(id)` |
| 升級候選 | `probe.upgrade(id)`／`probe.upgrades()` |
| 非目錄二進位工具 | `probe.resolveBin(name)`／`probe.binPresent(name)` — 採用統一 PATH 與環境規則 |

模組路徑：`packages/core/src/hosting/software-probe/`  
核心類別：`HostSoftwareProbe`  
註冊表：`SOFTWARE_CATALOG`（`software-catalog.ts`）+ `registry.ts` 互斥與版本定義。  
檢查腳本：`pnpm probe:ssot`（`scripts/check-software-probe-ssot.mjs`）。

## 互斥引擎（MySQL 與 MariaDB）

在同一部 Linux 主機上，`mysql-server` 與 `mariadb-server` 屬於**互斥**關係：

- 主機 SQL 引擎種類由 `detectSqlFlavor` 統一偵測一次。
- 若主機已安裝 MariaDB，則 `presence('mysql-server').installed === false`，並標註 `blockedByExclusive === 'mariadb-server'`。
- **MySQL 資料庫頁**與 **MySQL 服務控制台**共用同一個 `presence('mysql-server')` 結果，絕不因存在 `mysql` 客戶端工具而誤判已安裝 MySQL 伺服器。

## PostgreSQL 與 PHP-FPM Socket（`v1.3.0`）

- **PostgreSQL：** 若 `postgres` 不在預設 `PATH`，但 `postgresql` systemd 單元處於 **active** 狀態，`software get postgresql` 仍會正確識別為已安裝（Ubuntu／Debian 二進位檔通常位於 `/usr/lib/postgresql/*/bin`），並優先解析具版本號之路徑。
- **PHP-FPM Unix Socket：** 架站探測會自動識別主機已安裝的 PHP-FPM socket（例如 Ubuntu 24.04 上的 `/run/php/php8.3-fpm.sock`），為 Nginx 站點自動產生高效能且無埠位衝突的 `fastcgi_pass unix:...` 設定。
- **隔離租戶執行環境：** 租戶專用 Node.js 壓縮包會先依據 `install/checksums.sha256` 驗證 SHA-256 校驗碼，並獨立安裝於 `/usr/local/ysk/node/<ver>`，確保租戶升級執行環境時絕不污染控制平面依賴的系統 Node.js。

## 前端狀態橫幅去重

當某項軟件尚未安裝時，頁面僅顯示單一 `<SoftwareInstallBanner>` 引導安裝；下方的 `<SoftwareVersionBar>` 會自動隱藏（`v1.3.0` 五層訊息去重機制），避免同時出現兩張重複的「未安裝」提示卡。

## 新增目錄軟件步驟

1. 於 `SOFTWARE_CATALOG`（`packages/core/src/hosting/software-catalog.ts`）註冊軟件項目。
2. 於 `software-probe/registry.ts` 設定版本查詢命令、`dpkg` 套件名稱或 `exclusive` 互斥群組。
3. 業務邏輯一律透過 `HostSoftwareProbe` 查詢，並以 `pnpm probe:ssot` 驗證。
