# 檔案、WebDAV 與 FTP

> 語言：中文（香港書面語）| [English](./files-ftp.md)

## 用途

沙箱 **檔案管理**（public 或專案根）、**公開分享連結**（直接 HTTP 及／或 **BitTorrent／WebTorrent**）、**WebDAV**，以及 **FTPS 帳戶**／vsftpd 服務。

**非目標：** 以遠端 SSH 產品方式瀏覽整機檔案系統；公開 share 落地頁屬面板 HTTP（建立仍用 CLI／API）。

## 面板

| 項目 | 值 |
|------|-----|
| 路由 | `/files`、`/ftp`、`/bt-tracker`、公開 `/share/:token` |
| 導航鍵 | `files`、`publicFiles`、`ftp`、`btTracker` |
| 主要操作 | CRUD · 回收桶 · 分享（直接／BT／兩者） · 收藏 · WebDAV · FTPS · BT Tracker |
| 能力 | 檔案／FTPS |
| RBAC | 檔案與 FTP 操作員 |

## 能力對照表

| 面板操作 | CLI | 風險 | 備註 |
|----------|-----|------|------|
| 列表／讀寫／mkdir／rm… | `ysk-server files list\|read\|write\|… --root public\|project:ID` | write-panel | |
| 回收桶 | `ysk-server files trash list\|restore\|purge` | write-panel | |
| 分享列表 | `ysk-server files shares list` | read | |
| 分享建立／刪除 | `ysk-server files shares create\|delete [--mode direct\|bt\|both]` | write-panel | BT 會產生 `.torrent` 並做種 |
| 分享 BT 統計 | `ysk-server files shares bt-stats --id ID` | read | 種子／peers／速度 |
| 上載本機檔 | `ysk-server files upload --dir … --file … [--if-exists fail\|overwrite\|rename]` | write-panel | 預設 **fail**（409）；面板會先詢問 |
| 複製／移動／重新命名撞名 | `… --if-exists fail\|overwrite\|rename` | write-panel | 與 `POST /api/v1/files/copy` 相同 |
| WebDAV | `ysk-server files webdav status\|token\|disable` | write-panel | |
| FTP 狀態／設定 | `ysk-server ftp status\|settings …` | read／write-panel | |
| FTP 帳戶 CRUD | `ysk-server ftp accounts list\|create\|update\|delete` | write-panel | `--project ID` 會 Jail 到該站 |
| 專案 FTP | `ysk-server projects ftp --id UUID --password P` | write-panel | 等同 `POST /api/v1/projects/:id/ftp` |
| FTP 套用主機 | `ysk-server ftp apply\|accounts apply --execute` | write-host | |
| BT Tracker | `ysk-server bt-tracker status\|start\|stop\|settings\|torrents\|restore\|jobs\|add\|library\|trackers` | read／write-host | 見 [bt-tracker-ZH.md](./bt-tracker-ZH.md) |
| 公開檔案站 | `ysk-server hosting public-files …` | write-host | |

## CLI 速查

```bash
ysk-server files list --root public --json
ysk-server files shares create --path docs --root public --json
ysk-server files shares create --path big.zip --mode both --root public --json
ysk-server bt-tracker start --execute --json
ysk-server ftp accounts list --json
export YSK_EXECUTE=1
ysk-server ftp apply --execute --json
```

## 誠實邊界

- 檔案操作受限於所選 root；檔案管理員於 `≤860px` 自動切換為響應式上下佈局並提供手機全高程式碼編輯器。  
- FTPS 套用需 EXECUTE + root（`vsftpd` 已移除棄用的 `tcp_wrappers=YES` 以相容 Ubuntu 24.04）；SFTP 金鑰管理嚴格阻擋 `root` 與系統 UID（回傳 `422`）。
- vsftpd 啟動／停止／重啟：面板服務分頁，或 `ysk-server services stop vsftpd --execute`。  
- 公開 `/share/:token` 頁為 UX；**建立**屬 CLI／API。有密碼的分享只用 `X-Share-Password`（不用 `?password=`）。密碼正確後會再取 meta，magnet／瀏覽器內 BT 才會解鎖。  
- BT 模式需 Tracker 運行才可靠發現 peers；對外分享請設定 `publicAnnounceHost`。瀏覽器 WebTorrent 經同源 Tracker 代理（`/api/v1/public/bt-tracker`），使用面板 build 自帶資源（非第三方 CDN）。匯入第三方 `.torrent` 下載或做種屬於 **BT Tracker 資料庫**（`/bt-tracker`），不是「檔案 → 建立分享」。
- 撞名：面板對話（略過／兩者都保留／取代／合併）。CLI／API 預設 `--if-exists fail`。`files write` 仍會覆寫。

## 僅面板 ⚠️

| 介面 | 理由 |
|------|------|
| 瀏覽器內預覽編輯器 | 使用 `files read/write` |
| 公開分享落地頁 | 公開 HTTP |
| 撞名對話介面 | CLI／API 改用 `--if-exists` |

## 相關

- [BT Tracker 與 WebTorrent 分享](./bt-tracker-ZH.md)  
- [CLI 參考 — files／ftp／bt-tracker](../cli/reference-ZH.md)  
- [面板 ↔ CLI 矩陣](../cli/panel-parity-matrix-ZH.md)  
