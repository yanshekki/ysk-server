# 控制平面狀態庫維運

> 語言：中文 | [English](./state-store.md)

控制平面狀態（`users`、`packages`、`projects`、`sessions`、`approvals`、`audit_events`、`settings`、`api_keys` 等）以單一 **document store** 快照持久化（`packages/core/src/db/` 內的 `StoreData` v3），**並非**每表拆分的關聯式 ORM（`schema.ts` 僅預留供未來擴充）。

## 儲存後端（`v1.3.0`）

| 種類 | 啟用條件 | 執行引擎 | 檔案／連線與權限 | 成熟度 |
|------|----------|----------|------------------|--------|
| **json** | 預設（`YSK_STORE=json`） | 原生 `fs` 原子重命名 + `.lock` | `<dataDir>/ysk.json`（強制 **`0600`**） | **生產預設** |
| **sqlite** | `YSK_STORE=sqlite` 或 `*.sqlite`／`*.db` | Node 22+ 進程內原生 **`node:sqlite`**（`DatabaseSync` WAL 模式）+ `sql.js` 後備 | `<dataDir>/ysk.sqlite` + `0600` `.mirror.json` | **正式支援**（單機） |
| **postgres** | `YSK_STORE=postgres` + `YSK_DATABASE_URL` | 選用 `pg` 套件（`0700` UID 目錄下 `0600` 暫存檔） | `postgres://…`（`ysk_document` 單列資料表） | **實驗性質** |

## 環境變數設定

```bash
# 生產環境預設（/var/lib/ysk-server/ysk.json，權限 0600）
YSK_STORE=json

# 原生 node:sqlite WAL 文件儲存庫（Node >= 22 免啟動子進程）
YSK_STORE=sqlite

# 實驗性 Postgres 單列快照儲存
YSK_STORE=postgres
YSK_DATABASE_URL=postgres://ysk:secret@127.0.0.1:5432/ysk_cp
```

## CLI ↔ Daemon 即時自動同步

在 `v1.3.0` 中，操作員執行 `ysk-server` CLI 變更後，**無須**停止或重啟 `ysk-server.service`：

- 每筆 `StoreSession` 均具備決定性 `id`（`deriveSessionRowId`，取 SHA-256 `token_hash` 前 16 位十六進位字元），確保 CLI 寫入合併時不會踢走或重複產生面板登入工作階段。
- `JsonStore.reloadIfStale()` 同時追蹤 `(ino, mtimeMs, size)` 與 SHA-256 內容摘要，並在鎖檔保護下對全部 30 個陣列集合與 `settings` 執行三方合併（`mergeStoreData`），同時嚴格保護 `MERGE_PROTECT_FIELDS`（`totp_*`、`password_*`）。

## CLI 命令

```bash
ysk-server store status --data-dir /var/lib/ysk-server --json
ysk-server store export --data-dir /var/lib/ysk-server --out /root/ysk-store.json
ysk-server store import --data-dir /var/lib/ysk-server --in /root/ysk-store.json
ysk-server store migrate --to sqlite --out /var/lib/ysk-server/ysk.sqlite --data-dir /var/lib/ysk-server
ysk-server store migrate --to json --out /var/lib/ysk-server/ysk.json --data-dir /var/lib/ysk-server
```

## 誠實與維運邊界

| 項目 | 契約說明 |
|------|----------|
| 文件快照模式 | 於 `ysk.json` 或 `ysk_document(id='main')` 保存單一 JSON 文件；非每表獨立 SQL 查詢 |
| SQLite 實作 | 在 Node >= 22 直接於進程內執行原生 `node:sqlite`（`PRAGMA journal_mode = WAL; busy_timeout = 5000`），僅在不支援時回退至純 JS `sql.js` |
| 機密靜態加密 | 狀態庫內的敏感憑證（TOTP、Restic/S3、`.env.enc`、告警 Webhook／Token）均透過 `<dataDir>/.master.key` 以 `yskenc:v1:` AES-256-GCM 加密 |
| 並行存取 | 同機 CLI 與 `ysk-server serve` 透過 `.lock` 與三方合併安全協作；不支援多主機掛載共用 NFS 同時寫入 |
| 備份策略 | `ysk-server backup control-plane` 會封存 `dataDir`；切換後端前務必先執行 `ysk-server store export`（`0600`）留存快照 |

## 遷移步驟（`json` → `sqlite`）

1. 匯出完整快照：`ysk-server store export --data-dir /var/lib/ysk-server --out /root/snapshot.json`。
2. 切換後端期間先停止常駐服務：`systemctl stop ysk-server.service`。
3. 執行遷移：`ysk-server store migrate --to sqlite --out /var/lib/ysk-server/ysk.sqlite --data-dir /var/lib/ysk-server`。
4. 於 `ysk-server.service` 加入 `Environment=YSK_STORE=sqlite`，再執行 `systemctl daemon-reload && systemctl start ysk-server.service`。
5. 以 `ysk-server store status --data-dir /var/lib/ysk-server --json` 驗證 `kind: "sqlite"` 且 `users`、`projects` 筆數吻合。

## 故障救援

| 故障情境 | 救援做法 |
|----------|----------|
| `.sqlite` 檔案損毀 | 將 `YSK_STORE=json` 切回預設，並以 `.mirror.json` 或 `/root/snapshot.json` 執行 `store import` 還原 |
| 匯入後筆數顯示 `0` | 確認匯入之 JSON 為完整 `StoreData` 結構（包含 `users` 與 `projects` 陣列） |
| Postgres 無法連線 | 常駐服務採 fail-closed 拒絕啟動（`500 YSK_CONFIG_INVALID`）；改回 `YSK_STORE=json` 即可恢復本機服務 |

## 相關

[../architecture/state-store-ZH.md](../architecture/state-store-ZH.md) · [backup-ZH.md](./backup-ZH.md) · [systemd-ZH.md](./systemd-ZH.md)
