# YSK 產品功能矩陣

> 語言：中文（香港書面語）| [English](./product-feature-matrix.md)

**狀態：** 產品契約（唯一真相來源）  
**重新評分：** 2026-12-08 — **v1.4.0**（`ysk-server`、`ysk-server-core`、`ysk-server-shared` 同步 `1.4.0`）。所有標記均對應已交付的網頁面板、56 個一級 CLI 命令（59 個處理器維持 `0` 個未解缺口）及 HTTP API 實作，絕非行銷口號。  
**研究基準：** 對照 Hestia Control Panel v1.9.x 與 DirectAdmin 官方功能範圍，並結合 YSK Server 單機自主與 AI 安全控制平面定位。  
**規則：** 介面絕不提及競品名稱；所有按鈕必須執行真實操作，或開啟帶預設上下文的深層連結。

## 圖例

| 符號 | 含義 |
|------|------|
| **H** | Hestia 具備 |
| **D** | DirectAdmin 具備 |
| **兩** | 兩者皆有 → **YSK 基本必備要求** |
| **✓** | YSK 已交付並可投入生產 |
| **△** | YSK 部分支援／受外部環境邊界限制 |
| **✗** | YSK 不納入計劃／延後 |
| **P0** | 正式版必備基準 |
| **P1** | 高價值進階能力 |
| **P2** | 平台擴展項目 |
| **Better** | YSK 超越傳統面板的差異化能力 |

---

## 核心模型（`v1.3.0`）

| 維度 | Hestia | DirectAdmin | YSK Server（`1.3.0`） |
|------|--------|-------------|-----------------------|
| 租戶模型 | Admin → User + Package | Admin → Reseller → User + Package | 單機管理員優先 + 用戶／方案配額 + 完整 `GET`／寫入 RBAC（不設 Reseller 層） |
| 站點 | Web domain（PHP-FPM + Nginx/Apache） | Domain / subdomain / pointer | **專案（Projects）**：支援 9 種執行環境、OS 用戶隔離、`<homeDir>/releases/<ts>` 快照與一鍵回滾 |
| DNS | BIND + DNSSEC + cluster | named + 多機同步 | PowerDNS（Ubuntu 24.04 自動修復 53 連接埠衝突）+ Cloudflare + DNSSEC + 叢集（`written` ≠ `applied`） |
| 郵件 | Exim/Dovecot + SA/Clam + webmail | Exim/Dovecot + Rspamd/SA | Postfix + Dovecot + Rspamd + OpenDKIM + SnappyMail 3.2.1／Roundcube 1.7.7 + 誠實可送達性檢查 |
| 資料庫 | MySQL/Maria + 可選 PG + PMA | MySQL/Maria + PMA；可選 Redis | MySQL／MariaDB（互斥切換）／PostgreSQL（`runuser -u postgres`）／Redis **資料 + 服務 + 叢集頁** |
| 檔案 | FileGator | 內建檔案管理 + FTP + Git | 沙盒檔案管理（回收桶／分享／WebDAV）+ FTPS + SFTP 金鑰 + BT Tracker／WebTorrent |
| 系統與介面 | 服務／防火牆／RRD | CustomBuild／BFM／任務佇列 | Design System 2.0（深淺主題、`⌘K`、`390px`–`1440px+` 響應式、5 層去重）、Docker + Compose、SSE 日誌、加密告警 |

---

## A — 儀表板 `/`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| A1 | 即時服務健康狀態（並行 SWR 快取載入） | H | D | ✓ | P0 |
| A2 | CPU／記憶體／磁碟／網絡用量 + 30 秒 `Sparkline` 與 `MetricRing` | H | D | ✓ | P0 |
| A3 | 通知中心（備份、憑證到期、待審批事項） | H | D | ✓ | P1 |
| A4 | 快速建立精靈（自動預填公網 IPv4／IPv6） | H | D | ✓ | P1 |
| A5 | 安全警示（`fail2ban`、磁碟空間閾值） | H | D | ✓ | P1 |
| A6 | 誠實就緒狀態與主機上線清單（`executeEnabled`／root／TLS／2FA） | — | — | ✓ | Better |

---

## B — 專案 `/projects`, `/projects/:id`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| B1 | 站點列表 + 誠實狀態標籤 + 伺服器端搜尋 | 兩 | 兩 | ✓ | P0 |
| B2 | 建立站點（網域 + 全部 9 種執行環境 + `--env`／`--quota`） | 兩 | 兩 | ✓ | P0 |
| B3 | 刪除／**暫停**站點（停止程序 + 503 維護頁虛擬主機） | 兩 | 兩 | ✓ | P0 |
| B4 | 網域別名（多 `server_name`） | 兩 | 兩 | ✓ | P0 |
| B5 | 子網域支援 | H | D | ✓ | P0 |
| B6 | 網域指向／停泊轉址 | — | D | ✓ | P1 |
| B7 | 變更主網域與路徑格式校驗 | H | D | ✓ | P0 |
| B8 | 自訂網站根目錄（安全相對路徑） | H | D | ✓ | P0 |
| B9 | 多 IP 指定綁定 | 兩 | 兩 | ✗ | P2 |
| B10 | Nginx 發佈 + `nginx -t` + 重載（「儲存並發佈至 Nginx」） | 兩 | 兩 | ✓ | P0 |
| B11 | 強制 HTTPS + HSTS | H | D | ✓ | P0 |
| B12 | 專案網絡頁一鍵簽發 Let’s Encrypt SSL 及郵件／Webmail 憑證 | 兩 | 兩 | ✓ | P0 |
| B13 | 上傳自訂憑證 | 兩 | 兩 | ✓ | P0 |
| B14 | 反向代理與執行環境閘道範本 | H | D | ✓ | P0 |
| B15 | 快取（FastCGI／反向代理）+ 清除快取 | H | D | ✓ | P1 |
| B16 | 指定路徑 HTTP Basic 認證 | H | D | ✓ | P1 |
| B17 | 全站 301／302 轉址 | H | D | ✓ | P1 |
| B18 | 綁定站點目錄的受限 FTP 帳戶 | H | D | ✓ | P0 |
| B19 | 網站流量統計摘要（`web-stats`） | H | D | ✓ | P1 |
| B20 | 存取／錯誤／應用日誌檢視 + 深層連結至即時 SSE 日誌中心 | H | D | ✓ | P0 |
| B21 | 應用程式範本與引導式 WordPress 部署 | H | D | ✓ | P2 |
| B22 | 每站獨立 PHP 版本 + 自動偵測 PHP-FPM Unix Socket 快速通道 | H | D | ✓ | P0 |
| B23 | 9 種執行環境生命週期（Node、PHP、Python、Go、Rust、Java、Kotlin、Bun、靜態） | 弱 | D | ✓ | Better |
| B24 | Git 部署／停止／HTTP 健康檢查／防符號連結穿越的 OS 用戶隔離 | 弱 | 弱 | ✓ | Better |
| B25 | Node 建置流水線、`<homeDir>/releases/<ts>` 版本快照與一鍵原子回滾 | — | — | ✓ | Better |
| B26 | 專案資源配額（記憶體／CPU／磁碟軟限額 + `setquota`） | H | D | ✓ | P0 |
| B27 | 建立專案時同步勾選建立 DNS 區域與郵件網域 | H | D | ✓ | P0 |

**專案詳情分頁：** 概覽 · 部署（含版本快照與回滾）· 網絡 · 資源 · 日誌 · 進階 · 關於

---

## C — DNS `/dns`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| C1 | DNS 區域 CRUD（`ysk-server dns`） | 兩 | 兩 | ✓ | P0 |
| C2 | 記錄 CRUD（A/AAAA/CNAME/MX/TXT/NS/SRV/CAA） | 兩 | 兩 | ✓ | P0 |
| C3 | 區域範本（精簡／網站／郵件／**cdn**） | H | D | ✓ | P0 |
| C4 | SOA／TTL／NS 編輯 | 兩 | 兩 | ✓ | P0 |
| C5 | 寫入區域檔 + 真實 PowerDNS／named 重載狀態回報 | H | D | ✓ | P0 |
| C6 | DNSSEC 金鑰產生與簽署素材 | H | D | ✓ | P1 |
| C7 | DNS 叢集推送 + 遠端重載 + 節點探活 | H | D | ✓ | P2 |
| C8 | 外部託管 DNS「待新增記錄」清單 | H | D | ✓ | P0 |
| C9 | 記錄集驗證（CNAME 衝突／IP 格式）+ `named-checkzone` | — | D | ✓ | Better |
| C10 | DNS 區域一鍵跳轉 SSL Let's Encrypt 簽發預設頁 | — | — | ✓ | Better |
| C11 | 內建 `dig`／DNS 查詢工具（面板 + CLI + API） | — | D | ✓ | P1 |
| C12 | CDN 受管記錄集（`managedBy=cdn`） | — | — | ✓ | P1 |
| C13 | 主機 WAN DDNS（Cloudflare／RFC2136／本機 `managedBy=ddns`） | H | D | ✓ | P1 |

---

## C′ — 自建邊緣 CDN `/cdn`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| CDN1 | 節點註冊表（`control`／`origin`／`edge`／`dns`） | — | — | ✓ | P0 |
| CDN2 | 節點健康探測與流量排空（drain） | — | — | ✓ | P0 |
| CDN3 | 站點策略（網域、源站、邊緣節點、快取規則） | — | — | ✓ | P0 |
| CDN4 | Nginx 邊緣渲染器（`proxy_cache` + 繞過條件） | — | — | ✓ | P0 |
| CDN5 | 多機派發套用（fleet／SSH）+ 部分套用誠實回報 | — | — | ✓ | P0 |
| CDN6 | Multi-A／故障轉移 DNS 同步（`minHealthyEdges` 保護） | — | — | ✓ | P0 |
| CDN7 | 全邊緣節點一鍵清除快取 | H | D | ✓ | P1 |
| CDN8 | 加權 DNS 記錄展開 | — | — | ✓ | P2 |
| CDN9 | 邊緣節點 SSL 派發／Let's Encrypt | — | — | ✓ | P1 |
| CDN10 | 邊緣節點健康與快取狀態面板 | — | — | ✓ | P1 |
| CDN11 | 專案一鍵啟用 CDN | — | — | ✓ | P1 |

---

## D — SSL `/ssl`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| D1 | 憑證列表 + 本地化到期時間 + 狀態標籤 | 兩 | 兩 | ✓ | P0 |
| D2 | Let’s Encrypt HTTP-01／DNS-01 簽發與續期 | 兩 | 兩 | ✓ | P0 |
| D3 | 萬用字元 Wildcard LE（經 DNS-01／Cloudflare） | H | D | △ | P1 |
| D4 | 上傳自訂 `fullchain` + `privkey` | 兩 | 兩 | ✓ | P0 |
| D5 | 自動續期排程狀態檢視 | 兩 | 兩 | ✓ | P0 |
| D6 | 面板主機名稱 HTTPS 憑證（`ssl panel-tls`） | H | D | ✓ | P1 |
| D7 | 郵件網域 TLS 綁定（Postfix／Dovecot） | H | D | ✓ | P0 |
| D8 | 憑證 ↔ 站點／郵件綁定總覽 | 兩 | 兩 | ✓ | P0 |
| D9 | 到期預警與一鍵續期 | 弱 | 弱 | ✓ | Better |

---

## E — Nginx `/nginx` 與 Apache `/apache`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| E1 | Nginx 虛擬主機控制台與殘留設定檔探測 | 兩 | 兩 | ✓ | P0 |
| E2 | 全域 Nginx 參數調校 + Cloudflare 真實 IP 設定 | H | D | ✓ | P0 |
| E3 | 誠實 `nginx -t` + 重載狀態徽章（`written`／`failed` 絕不誤亮綠燈） | 弱 | 弱 | ✓ | Better |
| E4 | 自動偵測 PHP-FPM Unix Socket 快速通道（`fastcgi_pass unix:...`） | H | D | ✓ | Better |
| E5 | Apache 虛擬主機、模組管理與 8080 後端共存架構 | H | D | ✓ | P1 |

---

## F — 郵件 `/email`, `/email/domains/:id`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| F1 | 郵件網域 CRUD | 兩 | 兩 | ✓ | P0 |
| F2 | 信箱 CRUD + 容量配額 + 密碼重設 | 兩 | 兩 | ✓ | P0 |
| F3 | 別名與轉寄 CRUD | 兩 | 兩 | ✓ | P0 |
| F4 | Catch-all 全收信箱設定 | H | D | ✓ | P0 |
| F5 | 自動回覆／休假通知 | H | D | ✓ | P0 |
| F6 | DKIM 金鑰產生與一鍵複製 DNS 記錄 | 兩 | 兩 | ✓ | P0 |
| F7 | SPF／DMARC 建議記錄產生器與即時檢測 | 兩 | 兩 | ✓ | P0 |
| F8 | 受管 Webmail 安裝器（SnappyMail **3.2.1** 與 Roundcube **1.7.7**） | 兩 | 兩 | ✓ | P1 |
| F9 | Webmail 單一登入（SSO） | — | D | ✓ | Better |
| F10 | 每網域獨立 Rspamd 反垃圾郵件策略 | H | D | ✓ | P0 |
| F11 | 可選 ClamAV 防毒掃描 | H | D | ✗ | P2 |
| F12 | 出站 SMTP Relay 中繼設定 | H | D | ✓ | P0 |
| F13 | 出站每小時發信速率限制 | H | D | ✓ | P0 |
| F14 | Autodiscover／Thunderbird Autoconfig XML 自動配置 | — | D | ✓ | P0 |
| F15 | Postfix 郵件佇列檢視與清理（flush） | H | D | ✓ | P0 |
| F16 | 即時可送達性診斷（MX／SPF／DKIM／DMARC／PTR／TCP 25） | 弱 | 弱 | ✓ | Better |
| F17 | 引導式一鍵部署 Postfix + Dovecot + Rspamd 郵件堆疊 | H | D | ✓ | P0 |
| F18 | 暫停郵件網域或個別信箱 | 兩 | 兩 | ✓ | P0 |

---

## G — 檔案 `/files`, `/files/public` 與 BT Tracker `/bt-tracker`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| G1 | 經 `realpathSync` 正規化沙盒保護的瀏覽／上傳／下載／刪除 | 兩 | 兩 | ✓ | P0 |
| G2 | 建立目錄／重新命名／移動／複製 | 兩 | 兩 | ✓ | P0 |
| G3 | `chmod` 權限修改 | 兩 | 兩 | ✓ | P0 |
| G4 | 壓縮與解壓 `zip`／`unzip`／`tar`（防符號連結穿越） | H | D | ✓ | P0 |
| G5 | 瀏覽器內文字／程式碼預覽與編輯（CLI 使用 `files read/write`） | 兩 | 兩 | ✓ | P0 |
| G6 | 回收桶與還原 | 弱 | 弱 | ✓ | Better |
| G7 | 具到期時間的公開分享連結（`/share/:token` + `files shares`） | 弱 | 弱 | ✓ | Better |
| G8 | 常用書籤與多根目錄切換（公用目錄 + 各專案目錄） | 弱 | 弱 | ✓ | Better |
| G9 | 檔案歷史版本與 WebDAV 存取 | 弱 | 弱 | ✓ | P2 |
| G10 | 伺服器端檔名搜尋（`?q=`） | H | D | ✓ | P0 |
| G11 | 內建 BT Tracker 與 WebTorrent 做種分享（`/bt-tracker`） | — | — | ✓ | Better |

---

## H — FTP 與 SFTP `/ftp`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| H1 | FTPS 帳戶 CRUD + 目錄鎖定（chroot）+ 密碼重設 | 兩 | 兩 | ✓ | P0 |
| H2 | `vsftpd` TLS + 被動連接埠設定（相容 Ubuntu 24.04，移除過時 `tcp_wrappers`） | 兩 | 兩 | ✓ | P0 |
| H3 | 服務安裝／啟動／停止／重載 | 兩 | 兩 | ✓ | P0 |
| H4 | SFTP 公鑰管理並阻擋 `root` 及系統帳戶（`422`） | H | D | ✓ | P1 |
| H5 | 從專案詳情頁一鍵建立受限 FTP 帳戶 | H | D | ✓ | P0 |

---

## I — 資料庫 `/databases/*` 與 `/cluster`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| I1 | 建立／刪除資料庫（MySQL、MariaDB、PostgreSQL） | 兩 | 兩 | ✓ | P0 |
| I2 | 資料庫用戶 CRUD、密碼輪換、權限授予與套用／重試 | 兩 | 兩 | ✓ | P0 |
| I3 | 單庫 `.sql` 匯出與匯入（`0600` 暫存檔、透過 `env` 傳遞密鑰） | 兩 | 兩 | ✓ | P0 |
| I4 | PostgreSQL 透過 `runuser -u postgres` 實現面板與 CLI（`db --engine postgres`）完整對齊 | H | 弱 | ✓ | Better |
| I5 | MySQL ↔ MariaDB 互斥帶資料切換與 Debian `FROZEN` 自動診斷修復 | — | — | ✓ | Better |
| I6 | Adminer／網頁資料庫瀏覽入口 | 兩 | 兩 | ✓ | P1 |
| I7 | 遠端存取主機白名單（`remote-hosts`）與臨時唯讀用戶（`temp-users`） | H | D | ✓ | Better |
| I8 | Redis 鍵值瀏覽器與 Redis 服務設定台 | — | D | ✓ | Better |
| I9 | 各引擎服務設定台 + `/cluster` 叢集複製控制台 + `WorkspaceSwitcher` | 弱 | 弱 | ✓ | Better |

---

## J — 執行環境 `/runtimes/*`（9 種執行環境）

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| J1 | 多版本 PHP 安裝（自動區分 Ubuntu `ppa:ondrej/php` 與 Debian `sury.org`）、FPM pool、`php.ini` 與擴充套件 | H | D | ✓ | P0 |
| J2 | 多版本 Node 安裝（SHA-256 校驗並隔離於 `/usr/local/ysk/node/<ver>`，不污染 `/usr/local/bin`） | 弱 | D | ✓ | Better |
| J3 | Python、Go、Rust、Java、Kotlin 與 Bun 安裝及配套工具（`addons`） | — | — | ✓ | Better |
| J4 | 橫跨全部執行環境頁的單行觸控橫向捲動 `WorkspaceSwitcher` | — | — | ✓ | Better |

---

## K — 排程 `/cron` 與 L — 備份 `/backups`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| K1 | 防符號連結穿越的按用戶 Cron CRUD、時間產生器、啟用停用與立即測試執行 | 兩 | 兩 | ✓ | P0 |
| K2 | 與主機既有非 YSK crontab 行安全合併（不覆蓋原有排程） | 弱 | 弱 | ✓ | Better |
| L1 | 專案手動與排程備份 + 已認證封存檔下載 | 兩 | 兩 | ✓ | P0 |
| L2 | 完整驗證還原：站點檔案 + `yskenc:v1:` 加密 `.env.enc` + `.sql` 資料庫自動匯入 | 兩 | 兩 | ✓ | P0 |
| L3 | 加密 Restic 增量快照與 S3／SFTP 遠端儲存（密鑰經 `env` 隔離） | H | D | ✓ | P0 |
| L4 | 控制平面資料庫備份／還原 + 整機 SSH 遷移（`/system/migrate`） | — | — | ✓ | Better |

---

## M — 防護中心 `/protection`（UFW + Fail2ban）、VPN `/vpn` 與 VNC `/vnc`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| M1 | UFW 防火牆規則、常用連接埠預設集、封鎖清單與防鎖死 SSH 保護 | H | D | ✓ | P0 |
| M2 | `fail2ban` 監獄管理、封鎖／解封 IP、白名單與防護中心自動化 | H | D | ✓ | P0 |
| M3 | WireGuard／OpenVPN 伺服器與客戶端管理（`/vpn`、`ysk-server vpn`） | — | — | ✓ | Better |
| M4 | VNC 遠端桌面工作階段與公開分享（強制執行 RFC 6143 `viewOnly` 輸入過濾，`/vnc`） | — | — | ✓ | Better |

---

## N — 容器 `/docker` 與驗證者節點 `/validators`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| N1 | Docker 容器、映像檔、儲存卷與網絡管理 + 清理（`docker.wipe` RBAC 保護） | — | — | ✓ | Better |
| N2 | 受管 **Docker Compose 堆疊編輯器**（YAML + `.env`、特權與掛載安全護欄、`docker compose up\|down\|logs`） | — | — | ✓ | Better |
| N3 | L1 區塊鏈驗證者節點（Beta — NEAR／Cosmos／ETH／AVAX 非託管金鑰 Compose 生命週期） | — | — | ✓ | Better |

---

## O — 可觀測性 `/services`, `/metrics`, `/logs`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| O1 | `systemctl` 服務矩陣（運作／開機啟用／已安裝狀態 + 啟動／停止／重啟／重載） | 兩 | 兩 | ✓ | P0 |
| O2 | 即時 CPU／記憶體／磁碟／網絡 + 30 秒歷史趨勢（`GET /api/v1/metrics/history`）+ 每專案資源統計 | H | D | ✓ | P0 |
| O3 | **加密主動告警中心**（Telegram、Slack、Discord、HMAC-SHA256 Webhook，密鑰以 `yskenc:v1:` 加密） | 弱 | 弱 | ✓ | Better |
| O4 | **即時 SSE 日誌串流**（`journalctl -f`／`tail -F`，`GET /api/v1/logs/stream`）+ `logs vacuum` | H | D | ✓ | Better |

---

## P — 用戶、RBAC 與安全 `/users`, `/security`, `/login`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| P1 | 用戶、配額方案與代登入（`users.impersonate` RBAC 規則優先匹配） | 兩 | 兩 | ✓ | P1 |
| P2 | 預設拒絕的寫入 RBAC + 完整 `GET` 讀取路由 RBAC（`route-capabilities.ts`） | — | — | ✓ | Better |
| P3 | 密碼 + TOTP 2FA + **WebAuthn Passkey 一鍵登入（`/login`）與裝置管理（`/security`）** | 兩 | 兩 | ✓ | Better |
| P4 | API 金鑰（`ysk_`）、工作階段管理、SSH 金鑰／2FA 與審計匯出 | H | D | ✓ | P0 |
| P5 | `<dataDir>/workspace` 沙盒化 AI `ToolExecutor` + 綁定參數且防重放的審批權杖 | — | — | ✓ | Better |

---

## Q — 系統、更新與響應式體驗 `/system/*`, `/updates`, `/terminal`, `/browse`

| ID | 功能 | H | D | YSK | Pri |
|----|------|---|---|-----|-----|
| Q1 | 主機身分、NTP、網絡介面（`network ifaces`）、服務對外曝光（`/network`）與電源控制 | H | D | ✓ | P0 |
| Q2 | 面板自我更新、軟件生命週期目錄、CVE 風險建議與可審批套件更新（`/updates`） | H | D | ✓ | P0 |
| Q3 | 原生 `node:sqlite`（WAL）儲存 + `StoreSession` CLI ↔ 執行中 daemon 即時自動重載 | — | — | ✓ | Better |
| Q4 | 受 RBAC 保護的網頁終端機（`/terminal`，附流動快捷鍵列並清洗密鑰）與 Host Browser（`/browse`，附虛擬鍵盤 `⌨`） | H | D | ✓ | Better |
| Q5 | Design System 2.0：零閃白深淺主題（`/theme-init.js`）、`⌘K` 命令面板、「核心與已安裝」側欄、`390px`–`1440px+` 響應式（`0px` 溢出）與 5 層訊息去重 | — | — | ✓ | Better |

---

## v1.3.0 封板總結

| 指標 | v1.3.0 狀態 |
|------|-------------|
| P0／P1 核心架站與控制平面能力 | **100% 已交付（`✓`）** |
| CLI ↔ 面板對齊（`cli-panel-parity.mjs --strict`） | **已封板 — 56 個命令／59 個處理器維持 `0` 個缺口**（另設 5 項刻意僅限面板的互動介面） |
| 多語言對齊（`i18n:check-keys` + `check-guides`） | **13 種語言 × 每語 `12,970` 鍵 + `56` 篇說明分頁指南** |
| 多視窗響應式驗證（`390px`、`768px`、`1024px`、`1440px`） | **240 次頁面渲染、`0px` 橫向溢出、`0` 個 CSP 錯誤** |
| 明確不納入範圍 | 多租戶 Reseller 分銷層（堅持單機自主控制模型）；全球收件匣直達保證（取決於外部 DNS／PTR／Port 25） |

---

## 相關文件

- [`product-page-map-ZH.md`](./product-page-map-ZH.md) — 資訊架構、路由、外殼導覽、`WorkspaceSwitcher` 群組與頁面操作  
- [`product-gap-backlog.md`](./product-gap-backlog.md) — 已完成交付階段記錄與明確邊界  
