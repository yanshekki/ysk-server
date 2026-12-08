# 資料庫

> 語言：中文（香港書面語）| [English](./databases.md)

## 用途

在控制平面主機管理 **MariaDB／MySQL／PostgreSQL／Redis** 服務與資料面：套件安裝、服務生命週期、組態調校主控台、單庫 SQL 匯出與匯入、臨時唯讀帳號、遠端主機清冊、互斥 SQL 引擎切換、Redis 鍵值瀏覽及「先規劃後套用」的高可用（HA）叢集。

**非目標：** 多租戶雲端 DBaaS 計費；在未經明確規劃與套用下靜默組成多節點叢集。

## 面板

| 項目 | 值 |
|------|-----|
| 路由 | `/databases/mariadb`、`/databases/mysql`、`/databases/postgres`、`/databases/redis`、`/databases/<engine>/service`、`/cluster` |
| 導航鍵 | `mariadb`、`mysql`、`postgres`、`redis`、`cluster`（由 `DatabaseWorkspaceBar` `WorkspaceSwitcher` 串聯） |
| 主要操作 | 資料庫與用戶（套用／重試）· 單庫 SQL 匯出與匯入 · 臨時唯讀用戶 · 遠端主機 · 服務設定與啟停 · SQL 切換 · Redis 鍵 · HA 叢集 |
| 能力 | 資料庫與託管服務能力（`db.read`、`db.write`、`hosting.write`） |
| RBAC | 具備資料庫服務權限的操作員 |

## 能力對照表

| 面板操作 | CLI | 風險 | 備註 |
|----------|-----|------|------|
| 引擎／主控台狀態 | `ysk-server db status [--engine mariadb\|mysql\|postgres\|redis] --json` | read | 探測執行檔、systemd 單元及 Socket／TCP 健康狀態 |
| 讀取／套用服務設定 | `ysk-server db console\|apply --engine … [--set k=v] [--execute] --json` | read / write-host | `apply` 須同時具備 `YSK_EXECUTE=1` + `--execute` |
| 生命週期與安裝 | `ysk-server db lifecycle\|install --engine … [--action start\|stop\|restart] --execute --json` | write-host | 安裝 Redis 時會自動產生隨機 `requirepass`（僅顯示一次） |
| 列出資料庫與用戶 | `ysk-server db databases\|users --engine mariadb\|mysql\|postgres [--limit N] --json` | read | 合併主機即時帳號／資料庫與控制平面受管記錄 |
| SQL 匯出／匯出清單 | `ysk-server db dump --engine mariadb\|mysql\|postgres --db NAME [--out FILE] --execute`／`db dumps` | write-host / read | 面板提供單庫 SQL 匯出（`POST /api/v1/system/db/dump`）；預設存放於 `<dataDir>/db-dumps/<engine>/` |
| SQL 匯入 | `ysk-server db import --engine mariadb\|mysql\|postgres --db NAME --file SQL_PATH --execute` | write-host | HTTP 匯入（`POST /api/v1/system/db/import`）強制限制於 `<dataDir>/db-dumps/` 沙箱內（越界回傳 `403`） |
| 臨時唯讀用戶 | `ysk-server db temp-users list\|create\|revoke [--engine …] [--db NAME] [--ttl-hours N] [--execute]` | write-panel / write-host | 具時效上限的唯讀連線憑證 |
| 遠端資料庫主機 | `ysk-server db remote-hosts list\|add\|delete [--engine …] [--host HOST] [--port N] [--label L]` | write-panel | 面板「測試連線」（`POST /api/v1/db/remote-hosts/:id/test`）檢測 TCP 可達性 |
| SQL 引擎切換 | `ysk-server db sql-engine preview\|switch --target mariadb\|mysql [--confirm … --acknowledge-exclusive --execute]` | read / write-host | 具破壞性的互斥切換（MySQL 與 MariaDB 二選一） |
| Redis 服務與鍵值 | `ysk-server redis status\|settings\|keys\|get\|set\|del [--execute] --json` | read / write-host | `set`／`del` 與 `settings apply` 需啟用 execute |
| 託管佈建計劃 | `ysk-server hosting mysql-provision\|postgres-provision\|redis-provision [--execute]` | write-host | 預設為試跑模式 |
| 資料庫 HA 叢集 | `ysk-server db-cluster list\|get\|create\|delete\|fleet\|push\|bundle\|install-peers\|import-sync [--execute]` | write-host | `create --kind postgres-…` 自動推斷 `--engine postgres`；支援 `/agents` 機群工作階段 |

## CLI 速查

```bash
ysk-server db status --engine postgres --json
ysk-server db databases --engine postgres --json
ysk-server db users --engine mariadb --json
ysk-server redis keys --pattern '*' --json
export YSK_EXECUTE=1
ysk-server db dump --engine postgres --db appdb --execute --json
ysk-server db temp-users create --engine postgres --db appdb --ttl-hours 12 --execute --json
ysk-server db remote-hosts add --engine postgres --host db.internal --port 5432 --label PrimaryPG --json
```

完整 argv：[../cli/reference-ZH.md](../cli/reference-ZH.md#db--redis--db-cluster)。

## 工作區切換與 PostgreSQL／安全加固

- **統一 `WorkspaceSwitcher`（`DatabaseWorkspaceBar`）：** 所有資料庫頁面頂部均配備單行工作區切換列，無縫串聯**資料庫與用戶（`/databases/<engine>`）↔ 服務組態（`/databases/<engine>/service`）↔ HA 叢集（`/cluster`）**，並支援跨引擎快速切換。SQL 引擎頁面內建單一資料庫一鍵匯出 `.sql` 及帳號**套用／重試**按鈕。
- **Ubuntu 24.04 PostgreSQL Peer 認證兼容（`runuser -u postgres`）：** 當以 `root` 透過 Unix Socket 操作本機 PostgreSQL 時，佈建、角色與資料庫查詢、`pg_dump` 及 `psql` 匯入均透過 `runuser -u postgres --` 執行，徹底解決 Peer 認證拒絕問題，並安全寫入 `0750` `<dataDir>/db-dumps/postgres/`。臨時 SQL 暫存檔一律採用 `0600` 權限，`PGPASSWORD` 與 `MYSQL_PWD` 僅經由進程 `env` 傳遞（絕不暴露於 `argv`）。
- **SQL 匯入路徑沙箱與危險指令攔截：** `POST /api/v1/system/db/import` 嚴格檢查 `sqlPath` 必須位於受管 `<dataDir>/db-dumps/` 目錄內（傳入 `/etc/passwd` 或 `..` 穿越均回傳 HTTP `403`）；PostgreSQL 匯入前亦會掃描並攔截含 `\!` 或 `COPY … PROGRAM` 的危險元指令，並強制加上 `ON_ERROR_STOP=1 --no-psqlrc`。

## 誠實邊界

- 未同時設定 `YSK_EXECUTE=1` 與 `--execute` 時，`install`、`lifecycle`、`apply`、`dump` 及 `import` 均回傳退出碼 `3`（`blocked: true`），絕不觸碰主機。
- SQL 引擎切換為**互斥**操作（MySQL 與 MariaDB 共用 `/var/lib/mysql`）；切換前務必執行 `preview` 並輸入確認短語。
- `/cluster` 預設開啟主機**已安裝**的引擎分頁（MariaDB／PostgreSQL／Redis／MySQL）；當主機安裝 MariaDB 時會停用 MySQL 主從精靈。超過 7 日的草稿計劃可手動刪除，絕不會自動套用。
- 未設定 `requirepass` 的 Redis 會持續標示為不安全；唯讀探測絕不會自動生成或覆寫密碼。

## 僅面板 ⚠️

| 介面 | 理由 |
|------|------|
| 互動式組態表單控制項與瀏覽器一鍵下載 `.sql` | 相同底層操作皆可透過 `ysk-server db apply --set` 與 `ysk-server db dump` 完成 |

## 相關

- [面板 ↔ CLI 矩陣](../cli/panel-parity-matrix-ZH.md)
- [系統與主機](./system-host-ZH.md)
- [CLI 參考](../cli/reference-ZH.md)
