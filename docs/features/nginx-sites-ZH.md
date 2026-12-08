# Nginx 站點

> 語言：中文（香港書面語）| [English](./nginx-sites.md)

## 用途

管理 **Nginx**（`/nginx`）作為專案與獨立站點的預設對外 HTTP／HTTPS 邊緣：服務狀態探測、專案與獨立站點 CRUD、PHP-FPM Unix Socket 快速通道產生、全域 HTTP 參數設定、快取清除、`nginx -t` 語法驗證，以及原子同步至 `/etc/nginx/conf.d`。

**非目標：** 拖放式視覺化網頁建構器；由專案頁雙重發佈 Apache 設定（Apache 集中於 `/apache` 獨立管理）。

## 面板

| 項目 | 值 |
|------|-----|
| 路由 | `/nginx`（另於專案 →「網絡」分頁提供**儲存並發佈至 Nginx**） |
| 導航鍵 | `nginx` |
| 主要操作 | 狀態與 `nginx -t` · 專案與獨立站點 CRUD／套用 · 全域設定（`client_max_body_size`、`gzip` 等）· 清除快取 · 同步至主機 |
| 能力 | Nginx（`nginx.read`、`nginx.write`、`hosting.write`） |
| RBAC | 託管操作員 |

## 能力對照表

| 面板操作 | CLI | 風險 | 備註 |
|----------|-----|------|------|
| 狀態／總覽 | `ysk-server nginx status --json` | read | 已安裝執行檔時包含 `nginx -t` 語法檢查結果 |
| 列出受管專案設定 | `ysk-server nginx list --json` | read | 逐一顯示 `written`／`applied`／`failed` 狀態 |
| 獨立站點 CRUD 與套用 | `ysk-server nginx sites list\|create\|apply\|delete [--server-name H] [--kind proxy\|static\|php] [--upstream URL] [--id ID] [--execute] --json` | write-panel / write-host | PHP 站點自動綁定主機 `/run/php/php<ver>-fpm.sock` |
| 全域 Nginx 設定 | `ysk-server nginx settings get\|set [--client-max-body 50m] [--gzip\|--no-gzip] --json` | read / write-panel | 儲存控制平面 HTTP 調校參數 |
| 清除代理／FastCGI 快取 | `ysk-server nginx purge-cache --execute --json` | write-host | 須具備 `YSK_EXECUTE=1` + `--execute`（未啟用時回傳退出碼 `3`） |
| 設定語法測試 | `ysk-server nginx test --json` | read | 執行非破壞性 `nginx -t` 檢查 |
| 同步所有受管設定至主機 | `ysk-server nginx sync --execute --json` | write-host | 寫入 `/etc/nginx/conf.d`、通過 `nginx -t` 後重載 Nginx |
| 刪除受管設定 | `ysk-server nginx delete --domain D [--execute] --json` | write-host | 從資料目錄與主機移除受管設定 |

## CLI 速查

```bash
ysk-server nginx status --json
ysk-server nginx sites create --server-name api.example.com --kind proxy --upstream http://127.0.0.1:4000 --json
ysk-server nginx settings set --client-max-body 50m --json
export YSK_EXECUTE=1
ysk-server nginx sites apply --id SITE_ID --execute --json
ysk-server nginx sync --execute --json
ysk-server nginx purge-cache --execute --json
```

## 邊緣架構與狀態誠實性

- **PHP-FPM Unix Socket 快速通道：** 為 PHP 專案或獨立 PHP 站點產生 Nginx 設定時，系統會自動偵測主機作用中的 PHP-FPM Socket（如 Ubuntu 24.04 上的 `/run/php/php8.3-fpm.sock`）並寫入 `fastcgi_pass unix:/run/php/php8.3-fpm.sock;`，免除 TCP 埠衝突；若同機安裝 Apache，Apache 會自動退居本機迴路埠（預設 `127.0.0.1:8080`）。
- **誠實的 `written`／`failed`／`applied` 狀態標籤：** `NginxPage` 如實呈現每個站點的 `apply_status`——僅寫入 `dataDir`（`written`）或未通過 `nginx -t`（`failed`）的設定會顯示待同步或錯誤標籤，絕不誤標為綠色「已套用」。
- **橫幅與訊息去重：** `/nginx` 於 `<SoftwareInstallBanner>` 下方採用 `<SoftwareVersionBar softwareId="nginx" hideWhenNotInstalled />`，未安裝 Nginx 時不重複顯示兩張提示卡，並透過 `dedupeOpsNotes()` 去除重複操作備註。

## 誠實邊界

- 未同時啟用 `--execute` 與 `YSK_EXECUTE=1` 時，`sync`、`sites apply` 與 `purge-cache` 均維持試跑或回傳退出碼 `3`（`blocked: true`）。
- 只要 `nginx -t` 失敗即中止重載，絕不宣稱「已套用」。
- 設定預覽不會將 `set_real_ip_from` 受信任代理 CIDR 轉為封鎖連結；即使資料庫域名欄位為空，仍會由 `.conf` 檔案提取並顯示實際 `server_name`。

## 僅面板 ⚠️

| 介面 | 理由 |
|------|------|
| — | `ysk-server nginx` 與 `ysk-server projects publish-nginx` 已提供完整 CLI 對等支援 |

## 相關

- [DNS、SSL 與 Nginx](./dns-ssl-nginx-ZH.md) · [專案管理](./projects-ZH.md) · [Apache](./apache-ZH.md)
