# DNS、SSL 與 Nginx

> 語言：中文（香港書面語）| [English](./dns-ssl-nginx.md)

## 用途

管理**權威 DNS 區域**（PowerDNS、DNSSEC 與 DDNS）、**TLS 憑證**（Let's Encrypt 簽發、自訂 PEM 上傳及面板 TLS），以及作為預設對外 HTTP／HTTPS 邊緣的 **Nginx**。

**非目標：** 接管外部 DNS 供應商帳戶作為通用區域編輯器（DDNS 僅於本機 WAN IP 變更時以供應商權杖更新指定 `A`／`AAAA` 記錄）；在服務重載成功前將已寫入檔案視同線上生效。

## 面板

| 項目 | 值 |
|------|-----|
| 路由 | `/dns`、`/ssl`、`/nginx`（另於專案「網絡」分頁提供一鍵 Let's Encrypt + **儲存並發佈至 Nginx**） |
| 導航鍵 | `dns`、`ssl`、`nginx` |
| 主要操作 | 區域與記錄 CRUD／驗證 · DNSSEC · PowerDNS 修復 · DDNS · SSL 簽發／上傳／刪除／面板 TLS · Nginx 站點、設定、快取清除與同步 |
| 能力 | DNS／SSL／Nginx（`dns.read`、`dns.write`、`ssl.read`、`ssl.write`、`nginx.read`、`nginx.write`） |
| RBAC | 託管操作員 |

## 能力對照表

| 面板操作 | CLI | 風險 | 備註 |
|----------|-----|------|------|
| 列出／寫入 DNS 區域 | `ysk-server dns zones\|zone --zone Z [--ip IP] [--execute] --json` | read / write-host | 啟用 execute 時寫入區域會一併重載 PowerDNS |
| 記錄驗證／新增／刪除 | `ysk-server dns records [add\|delete] [--zone Z --name N --type T --data D] [--records '[]'] --json` | read / write-panel | 除 JSON 記錄集驗證外，完整支援記錄新增與刪除 |
| DNSSEC 與 PowerDNS 修復 | `ysk-server dns dnssec list\|generate --zone Z [--execute]`／`dns heal --execute` | write-host | `generate` 與 `heal` 須具備 `YSK_EXECUTE=1` + `--execute` |
| DNS 健康／查詢／叢集 | `ysk-server dns health\|lookup\|cluster … --json` | read / write-host | 探測本機解析器與 PowerDNS 權威回應 |
| DDNS 公網同步 | `ysk-server dns ddns status\|probe\|update\|enable\|disable [--force] [--execute] --json` | read / write-host | `probe` 為唯讀偵測；`update` 需 execute；私網或空白 IP 絕不寫入 |
| SSL 列表／單筆查詢 | `ysk-server ssl list\|get [--domain D] --json` | read | 檢視受管憑證與 Let's Encrypt 憑證清冊 |
| SSL 簽發／上傳／刪除 | `ysk-server ssl issue --domain D --email E --execute`／`ssl upload --domain D --cert-file F --key-file K`／`ssl delete --domain D` | write-host / write-panel | 上傳時自動驗證 PEM 憑證鏈與私鑰配對 |
| 面板 TLS 與初始憑證 | `ysk-server ssl panel-tls status\|enable\|disable\|issue [--data-dir PATH] [--execute]`／`ssl bootstrap` | read / write-host | `panel-tls status` 會由 `--data-dir`／`YSK_DATA_DIR` 自動推斷 `<dataDir>/config.json` |
| Nginx 狀態／測試／同步 | `ysk-server nginx status\|list\|test\|sync [--execute] --json` | read / write-host | 已安裝執行檔時 `status` 會包含 `nginx -t` 檢查 |
| Nginx 獨立站點、設定與快取 | `ysk-server nginx sites list\|create\|apply\|delete …`／`nginx settings get\|set …`／`nginx purge-cache --execute` | write-panel / write-host | `purge-cache` 及主機 `apply`／`sync` 需 `YSK_EXECUTE=1` + `--execute` |

## CLI 速查

```bash
ysk-server dns zones --json
ysk-server dns records add --zone example.com --name _acme-challenge --type TXT --data token --json
ysk-server ssl panel-tls status --json
ysk-server ssl upload --domain app.example.com --cert-file ./fullchain.pem --key-file ./privkey.pem --json
ysk-server nginx sites list --json
ysk-server nginx settings set --client-max-body 50m --json
export YSK_EXECUTE=1
ysk-server ssl issue --domain app.example.com --email ops@example.com --execute --json
ysk-server nginx sync --execute --json
ysk-server dns ddns update --force --execute --json
```

## Ubuntu 24.04、PHP-FPM Socket 與一鍵 HTTPS 亮點

- **PowerDNS 53 埠衝突自動修復（`install.sh`）：** Ubuntu 24.04 的 `systemd-resolved` 預設佔用 `127.0.0.53:53`，導致 `pdns-server` 無法啟動。安裝程序（`resolve_pdns_systemd_resolved_conflict`）會自動寫入 `/etc/systemd/resolved.conf.d/ysk-pdns.conf`（`DNSStubListener=no`）、確保 `/etc/hosts` 具備 `127.0.1.1 <hostname>`、將 `/etc/resolv.conf` 重新指向 `/run/systemd/resolve/resolv.conf`，並重啟 `systemd-resolved` 與 `pdns`。
- **Nginx → PHP-FPM Unix Socket 自動偵測：** PHP 站點與專案會自動偵測主機已安裝的 PHP-FPM Socket（如 Ubuntu 24.04 上的 `/run/php/php8.3-fpm.sock` 或 `/run/php/php8.2-fpm.sock`），直接生成高效能 `fastcgi_pass unix:/run/php/php8.3-fpm.sock;` 設定，徹底避免 TCP 埠號衝突。
- **一鍵 Let's Encrypt 簽發＋儲存並發佈至 Nginx：** 專案「網絡」分頁整合一鍵 Let's Encrypt 憑證簽發與**儲存並發佈至 Nginx**（`ysk-server projects publish-nginx --id UUID`）；`/ssl` 與 `/nginx` 亦透過 `dedupeOpsNotes()` 消除重複訊息，並在未安裝 `certbot` 或 `nginx` 時隱藏重複的 `<SoftwareVersionBar hideWhenNotInstalled />` 卡片。

## 誠實邊界

- 資料目錄內**已寫入**的 DNS 區域檔或 Nginx `.conf` ≠ 公網解析真相或線上 Nginx 設定，須待主機套用與重載成功方為生效。
- `NginxPage` 如實呈現 `apply_status` 狀態標籤：`written`（待同步至主機）與 `failed`（`nginx -t` 或重載失敗）絕不會誤顯示為綠色「已套用」。
- Let's Encrypt 簽發需要對外網絡連線並同時具備 `YSK_EXECUTE=1` 與 `--execute`。
- DDNS `probe` 僅偵測公網 IP；實際發佈需要 `--execute`，且絕不寫入空白或私網位址。

## 僅面板 ⚠️

| 介面 | 理由 |
|------|------|
| — | `ysk-server dns`、`ssl` 與 `nginx` 已提供完整 CLI 對等支援 |

## 相關

- [Nginx 站點](./nginx-sites-ZH.md)
- [Apache](./apache-ZH.md)
- [CLI 參考](../cli/reference-ZH.md)
