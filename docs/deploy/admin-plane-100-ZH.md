# Admin 控制面 — 範圍內 100% 基線

> 語言：中文（香港書面語）| [English](./admin-plane-100.md)

**定義：** 單機 Linux 伺服器管理員 Day-1 至 Day-N 運維路徑齊全、誠實 fail-closed、網頁／CLI／API 三端對齊，不含多租戶經銷商冗餘層級。

## In-scope（截至 v1.3.0 已交付）

| 域 | 狀態 |
|----|------|
| 專案／9 種執行環境／OS 隔離／版本快照與一鍵原子回滾 | ✓ |
| 網絡 HTTPS／redirect／HTTP auth／快取清理／PHP-FPM Unix Socket 直連 | ✓ |
| 執行環境 `php.ini` + 調校 + `/usr/local/ysk/node/<ver>` SHA-256 隔離安裝 | ✓ |
| DNS zone/record／外部清單／DNSSEC 素材／PowerDNS 53 埠自動修復 | ✓ |
| SSL Let's Encrypt／上傳／bindings／到期通知 | ✓ |
| 郵件 domain／mailbox／DNS 建議／可送達性／別名／佇列／中繼／Webmail | ✓（全球收件匣送達率屬外部因素） |
| DB 開庫／匯出／匯入／臨時用戶／遠端主機／HA 叢集（`MariaDB`、`MySQL`、`PostgreSQL`、`Redis`） | ✓ |
| 沙箱檔案管理／FTPS（`vsftpd`）／SFTP 金鑰（禁 `root`）／WebDAV／BT Tracker | ✓ |
| 可視化 Cron 排程器 + 防符號連結穿越租戶隔離 | ✓ |
| 備份（`tar` + 加密 `.env.enc` + `.sql`、SFTP／S3／本機遠端、Restic、`backup run` CLI） | ✓ |
| 防護中心（UFW、Fail2ban、四檔位、GeoIP／ASN、Cloudflare UA）+ 2FA／WebAuthn Passkey／API 金鑰／審批 | ✓ |
| Docker Engine + 內建受管 Compose YAML 編排 + L1 驗證者節點（Beta）+ VPN／VNC／網頁終端機 | ✓ |
| 原生 `node:sqlite`（WAL）與 `0600` `ysk.json` 狀態庫 + `StoreSession` CLI ↔ Daemon 即時同步 | ✓ |
| CLI ≡ Panel（`59` 個處理器，`0` 未封口缺口） | ✓ 見 [panel-parity-matrix-ZH.md](../cli/panel-parity-matrix-ZH.md) |
| 儀表板通知中心與加密主動告警（Telegram／Slack／Discord／HMAC Webhook） | ✓ |
| 系統日誌中心（journal、白名單檔案、書籤、真實增量 SSE 串流、`logs vacuum`） | ✓ |
| Design System 2.0 深淺雙主題（零 CSP 錯誤）+ 手機／平板／電腦響應式介面（`0px` 溢出） | ✓ |
| web-stats 樣本 | ✓ |
| readiness 就緒檢查 + 管理員上線清單 | ✓ |

## Explicitly out of scope（明確非目標）

| 項 | 原因 |
|----|------|
| 多層 Reseller 經銷租戶 | 單機自管控制平面定位 |
| 商業帳單與計費 SaaS | 超出單機控制平面範圍 |
| 保證全球郵件必入收件匣 | PTR、Port 25 與信譽由主機商／域名商決定 |
| 自動修改域名商 DS 委派 | 面板提供 DNSSEC 素材；域名商設定屬外部操作 |
| 跨機房 Kubernetes／Swarm 編排 | 產品聚焦單機 Docker 與 Compose |

## 操作員必做（主機環境，非程式碼）

見 [admin-ops-checklist-ZH.md](./admin-ops-checklist-ZH.md)：root 權限、`YSK_EXECUTE=1`、安裝 cron、防火牆規則與 nginx reload。

## 驗收

```bash
pnpm gates && pnpm docs:bilingual && pnpm typecheck && pnpm test
ysk-server readiness --data-dir /var/lib/ysk-server --json
```
