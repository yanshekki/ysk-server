# 控制平面狀態庫

> 語言：中文 | [English](./state-store.md)

控制平面狀態（`users`、`packages`、`sessions`、`projects`、`approvals`、`audit_events`、`settings`、`api_keys` 及各項受管資源清單）儲存於 **document store**（`packages/core/src/db/`）：以單一具版本號的快照文件（`StoreData`，版本 `3`）持久化，而**不是**每表拆分的 ORM。

## 儲存後端

| 種類 | 啟用條件 | 實作機制與權限 |
|------|----------|----------------|
| **json** | 預設（`YSK_STORE=json`） | `<dataDir>/ysk.json`（root 預設 `/var/lib/ysk-server/ysk.json`），透過 `.tmp` + 原子 `renameSync` 寫入，強制 **`0600`** 檔案權限並以 `.lock` 鎖檔協調 |
| **sqlite** | `YSK_STORE=sqlite` 或 `.sqlite`／`.db` 路徑 | `ShellSqliteJsonStore`：採用 Node.js 22+ 進程內原生 **`node:sqlite`**（`DatabaseSync`，啟用 `PRAGMA journal_mode = WAL; synchronous = NORMAL; busy_timeout = 5000`），附純 JS `sql.js` 後備與 `0600` `.mirror.json` 鏡像檔 |
| **postgres** | `YSK_STORE=postgres` + `YSK_DATABASE_URL` | `PostgresJsonStore`：實驗性雙寫 `ysk_document` 單列快照，採用 `0600` 暫存檔（置於 `0700` 專屬 UID 目錄）；需安裝選用套件 `pg` |

## CLI ↔ Daemon 即時自動同步（`v1.3.0`）

操作員經常在 `ysk-server serve`（`ysk-server.service`）運行期間執行 `ysk-server` CLI 變更（例如新增用戶、專案、SSL 憑證、防火牆規則或備份）：

- **決定性 `StoreSession` ID：** `deriveSessionRowId()` 於 `hydrateStoreData()` 及 `persist()` 時為每筆登入工作階段產生決定性 `id`（取 SHA-256 `token_hash` 前 16 位十六進位字元，或 `pfx_<token_prefix>`），確保三方陣列合併時不會重複或遺失線上登入狀態。
- **`reloadIfStale()` 檔案狀態與摘要追蹤：** `JsonStore` 記錄 `(ino, mtimeMs, size)` 與 `ysk.json` 的 SHA-256 內容摘要。在處理 HTTP 請求及每次 `persist()` 前，`reloadIfStale()` 會偵測磁碟是否被其他進程更新，並在鎖定保護下執行三方合併（`mergeStoreData`）。
- **憑證欄位保護：** `MERGE_PROTECT_FIELDS`（`totp_secret`、`totp_enabled`、`totp_last_step`、`totp_recovery_hashes`、`password_hash`、`password_salt`）保證不會被未修改該欄位的進程覆蓋。
- **零重啟生效：** CLI 所作的變更會即時反映於運行中的網頁面板與 API，無須重啟 `ysk-server.service`。

## CLI 操作

```bash
ysk-server store status --json
ysk-server store export --out /root/ysk-snapshot.json
ysk-server store import --in /root/ysk-snapshot.json
ysk-server store migrate --to sqlite --out /var/lib/ysk-server/ysk.sqlite
```

## 誠實邊界

- Document 模式在 `ysk.json` 或 `ysk_document(id='main')` 中保存單一 JSON 快照；`schema.ts` 僅保留供未來關聯式資料表擴充。
- 單機上的 CLI 與單一 `ysk-server serve` 常駐進程透過 `ysk.json.lock`（`withStoreLock`）及三方合併安全協作；不支援多台主機透過共用 NFS／SQLite 同時寫入。
- 切換或遷移儲存後端前，請務必先執行 `ysk-server store export`（或建立控制平面備份）。

部署與維運手冊：[../deploy/state-store-ZH.md](../deploy/state-store-ZH.md)。
