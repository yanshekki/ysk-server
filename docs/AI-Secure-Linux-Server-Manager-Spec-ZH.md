# AI 安全 Linux 伺服器管理器 — 完整需求與設計規格

> 語言：中文（香港書面語）| [English](./AI-Secure-Linux-Server-Manager-Spec.md)

**版本**: 1.3.0（生產環境基準）  
**日期**: 2026-12-08  
**狀態**: 已正式發佈並投入生產（`ysk-server`、`ysk-server-core`、`ysk-server-shared` 同步 `1.3.0`）  
**目標**: 作為 YSK Server 唯一權威的產品、安全與架構規格文件

---

## 0. 正式命名（已確認）

| 項目 | 名稱 |
|------|------|
| **產品名稱** | YSK Server |
| **CLI 指令** | `ysk-server` |
| **GitHub 倉庫** | https://github.com/yanshekki/ysk-server |
| **npm 套件主頁** | https://www.npmjs.com/package/ysk-server |
| **npm 套件名稱** | `ysk-server`、`ysk-server-core`、`ysk-server-shared`（`1.3.0`） |
| **一鍵安裝腳本** | `curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh \| bash -s -- --non-interactive` |
| **乾淨卸載腳本** | `sudo ./uninstall.sh --all --keep-data --yes`（或 `--remove-product --purge-data --yes`） |
| **初始化與更新指令** | `ysk-server setup` · `ysk-server update` |

所有文件、程式碼、CLI 說明與網頁標題統一採用上述命名（由 `pnpm i18n:check-brand` 把關）。

## 1. 產品願景與目標

### 1.1 願景

打造一套**支援 AI 協作、安全優先、單機自主**的 Linux 伺服器控制平面，在你自己擁有的 VPS 或實體機上同時提供**完整 Web Hosting 控制面板**、**100% 對齊 CLI** 與 **HTTP API**。

截至 **v1.3.0** 已交付的核心能力：
- 在嚴格 `<dataDir>/workspace` 沙盒內執行自然語言與結構化 AI 操作，並配搭綁定參數且防重放的審批權杖
- 支援本地私有 LLM 及所有相容於 OpenAI 的 API
- 遠端節點代理（Fleet Agents）管理與 CDN 協同控制
- 主流 AI Agent 執行環境監管（OpenClaw、Hermes、IonClaw 等）
- 網絡中斷／DDoS 保護模式、防火牆與 `fail2ban` 防護中心
- Design System 2.0 網頁管理面板（深淺雙主題、`⌘K`／`Ctrl+K` 命令面板、手機 `390px`／平板 `768px`–`1024px`／桌面 `1440px+` 完整響應式介面）+ 56 個一級命令 CLI（59 個處理器維持 `0` 個對齊缺口）
- **13 種語言**（預設 `zh-HK` 香港書面語，每語 `12,970` 個鍵、56 篇多語「關於」指南，支援 `ar`／`ur` RTL 排版）
- **完整架站功能**，涵蓋 9 種執行環境（Node.js 具備 `<homeDir>/releases/<ts>` 建置快照與一鍵回滾、PHP 具備 Nginx → PHP-FPM Unix Socket 快速通道、Python、Go、Rust、Java、Kotlin、Bun、靜態站點）、資料庫（MySQL、MariaDB、PostgreSQL、Redis）、檔案／FTPS／WebDAV／BT Tracker、SSL、PowerDNS／Cloudflare DNS、Nginx／Apache、Docker 與 Compose 堆疊編輯器、VPN、VNC 及 L1 驗證者節點（Beta）
- **加密主動告警與即時可觀測性**（Telegram、Slack、Discord、HMAC-SHA256 Webhook 密鑰以 `yskenc:v1:` 靜態加密、30 秒指標歷史、即時 SSE `journalctl -f`／`tail -F` 日誌串流）
- **智能軟件更新**與**引導式專業郵件伺服器**（Postfix、Dovecot、Rspamd、OpenDKIM、SnappyMail 3.2.1、Roundcube 1.7.7），並誠實列出外部可送達性檢查

### 1.2 核心原則

1. **LLM 完全不被信任** — 嚴格限制於 `<dataDir>/workspace` 沙盒（越界回傳 `403 YSK_SANDBOX_VIOLATION`）、受白名單約束，並須通過綁定參數的一次性審批權杖
2. **安全優先於便利** — 21 點縱深防禦強化、WebAuthn Passkey、TOTP 2FA、`yskenc:v1:` AES-256-GCM 靜態加密、`0600` 權限 `ysk.json`
3. **誠實套用（`written` ≠ `applied`）** — 主機寫入在未具備 **root** + `YSK_EXECUTE=1` 前維持預演或阻擋（CLI 結束碼 `3`）；5 層訊息去重確保狀態清晰不重疊
4. **人類最終決策權** — 高風險 AI 工具與更新操作必須經由人工審批佇列確認
5. **可審計、可回滾、完整 RBAC** — 寫入與 `GET` 路由全面執行權限守衛（`route-capabilities.ts`）、支援版本快照回滾，以及 `.env.enc` + `.sql` 完整備份還原
6. **專案級 OS 隔離** — 每個站點以獨立 Linux 用戶及群組執行，並具備防符號連結穿越保護（`project-user-run`）
7. **單一控制平面真相來源** — `StoreSession` 讓 CLI 寫入即時在執行中的 daemon 自動重載，無須重啟 `ysk-server.service`

---

## 2. 技術棧與架構規範（v1.3.0 生產基準）

### 2.1 強制技術棧

- **執行環境**：Node.js `>=22`（CI 與 `install.sh` 預設採用 **Node `24`**）
- **Monorepo 與套件管理**：`pnpm@9.15.9` 工作區（`apps/server`、`apps/web`、`packages/core`、`packages/shared`）
- **語言與建置**：全棧 **TypeScript `7`**（`7.0.2`）、**Vite `8`**（`apps/web`）、`tsc` ESM 建置
- **前端介面**：**React `19`** + Design System 2.0 CSS 設計代幣 + `react-i18next`
- **持久化儲存**：原生程序內 **`node:sqlite`**（`DatabaseSync` WAL 模式，`sql.js` 後備）、JSON 儲存或 PostgreSQL（統一由 `StoreSession` 管理）
- **測試與治理**：**Vitest `5`** + **17 項 `pnpm gates` 治理門檻** + `pnpm docs:bilingual`（100 對正式中英文文件）

### 2.2 分層 Monorepo 架構

```text
ysk-server/
├── packages/shared/       # DTO、OpsResult + dedupeOpsNotes、RBAC route-capabilities、13 語系目錄
├── packages/core/         # 架站核心、版本回滾、docker-ops、SQL/DNS/SSL/郵件、安全、主動告警、db StoreSession
├── apps/server/           # HTTP API 伺服器、RBAC/認證中介層、SSE/WS 串流、56 個一級命令 ysk-server CLI
└── apps/web/              # React 19 SPA（Design System 2.0、SWR query-cache、50 個導航路由、19 個 WorkspaceSwitcher）
```

**強制架構不變量**：
- 依賴方向：`apps/server` 與 `apps/web` → `packages/core` → `packages/shared`（瀏覽器端僅匯入 `ysk-server-shared/browser`）
- `ysk-server` 發佈時內嵌封裝 `ysk-server-core` 與 `ysk-server-shared`（由 `pnpm test:runtime-deps` 驗證依賴解析）
- 統一結構化錯誤（`YskError` + `ErrorCodes`）與誠實操作結果 `OpsResultDto`（`assertHonestOps`）
- 零第三方執行期 CDN 資源（`node scripts/no-external-assets.mjs`）及零不安全內聯主題腳本（外置 `/theme-init.js`）

### 2.3 一鍵安裝、升級與零殘留卸載

#### A. 全域 npm 安裝（已具備 Node.js `>=22`）

- 支援 `npm install -g ysk-server` 全域安裝
- 透過 `sudo ysk-server setup --admin-user admin --admin-password '<強密碼>' --data-dir /var/lib/ysk-server` 初始化（拒絕弱預設密碼 `admin`，並將 `ysk.json` 鎖定為 `0600`）

#### B. 全新 Ubuntu／Debian 伺服器引導安裝（`install.sh`）

- 官方一鍵安裝命令：
  ```bash
  curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh | bash -s -- --non-interactive
  ```
- `install.sh` 確保：
  - 完整支援 **Ubuntu 22.04／24.04／26.04**（並自動區分 Ubuntu `ppa:ondrej/php` 與 Debian `packages.sury.org` 軟件庫）
  - 啟動 PowerDNS 前自動處理 Ubuntu 24.04 `systemd-resolved` 的 53 連接埠衝突（`DNSStubListener=no`）並補齊 `/etc/hosts` 主機名稱解析
  - 安裝控制平面 Node `24`，並將通過 SHA-256 校驗的租戶 Node tarball 隔離安裝於 `/usr/local/ysk/node/<ver>`（絕不覆蓋 `/usr/local/bin/node`）
  - 安裝日誌與 `ysk.json` 強制設定 `0600` 權限，並在日誌中遮罩 `--admin-password`
  - 自動建立 `9287` 連接埠自簽 TLS、`ysk-server.service` systemd 服務及 `$dataDir/BOOTSTRAP-CREDENTIALS.txt` 一次性初始憑證

#### C. 自我更新與零殘留卸載

- 透過 `ysk-server update` 或面板 `/updates` 一鍵自我更新（`install.sh --upgrade` 完整同步內嵌依賴）
- 透過 `uninstall.sh` 乾淨卸載：
  - `sudo ./uninstall.sh --all --keep-data --yes` 移除服務堆疊並保留資料
  - `sudo ./uninstall.sh --all --remove-product --purge-data --yes` 會先移除 `control-plane-product` 再移除 `node`，且在 `--purge-data` 下不再重寫 `stack-manifest.json`，確保 `/usr/bin/ysk-server` 與 `/var/lib/ysk-server` 零殘留

### 2.4 測試與治理門檻（強制）

- 以 **Vitest `5`** 執行 `shared`、`core`、`server` 與 `web` 單元及整合測試
- 每個 PR 必須通過 `pnpm gates`（17 項檢查：誠實度、UI 元件／骨架／說明分頁／CSS／停用提示、9 項 i18n 檢查、嚴格 CLI 對齊、零外部資源）、`pnpm docs:bilingual`（100 對雙語文件）、`pnpm test:runtime-deps`、`pnpm typecheck`、`pnpm test` 及 Ubuntu 22.04／24.04／26.04 `ci-install-smoke.sh`

### 2.5 前端架構（`apps/web`）

```text
apps/web/src/
├── app/                       # 應用入口、Providers、Router、tokens.css 與 design-system-v2.css
├── pages/                     # 薄路由頁面組合 + WorkspaceSwitcher 串聯
├── features/                  # 業務領域模組（dashboard、projects、docker、databases、security、logs 等）
└── shared/                    # Design System 2.0 元件、SWR query-cache、API 服務層、狀態庫、56 篇指南
```

#### 前端分層與響應式規範

| 層級 | 職責 | v1.3.0 標準 |
|------|------|-------------|
| **pages/** | 路由入口 | 薄層組合，統一配備 `PageHeader`、`PageStatusBar` 與 `About` 說明分頁 |
| **features/** | 業務功能 | 獨立封裝領域 Hooks、抽屜、對話框與操作視圖 |
| **shared/services/** | HTTP 通訊層 | 與 `ysk-server-shared` DTO 嚴格對齊的型別化 API 呼叫 |
| **shared/components/** | Design System 2.0 | 三級按鈕（`sm`／`md`／`lg`）、`DataTable`、`Drawer`、`Modal`、`WorkspaceSwitcher`、`Sparkline`、`MetricRing` |
| **shared/stores/** | 響應式狀態 | 零閃白 `theme-store`、`auth-store`、原地合併去重 `toast-store` |
| **響應式體驗** | `390px`–`1440px+` | `1024px` 側滑抽屜（`100dvh`）、`720px` 觸控分卡表格、`640px` 全螢幕對話框、`16px` 流動輸入框、全站 `0px` 橫向溢出 |

---

## 3. 控制平面核心能力總覽

### 3.1 核心 AI 管理能力

- 自然語言多步驟規劃（`Plan → Review → Execute`）以及 `ysk-server ask`／`ysk-server tools`
- 嚴格 `<dataDir>/workspace` 路徑沙盒（`403 YSK_SANDBOX_VIOLATION`）及綁定參數且防重放的人工審批權杖
- 根因分析（RCA）與常見故障修復 Playbook

### 3.2 縱深防禦安全機制

- **身分認證**：密碼 + TOTP 2FA + 無密碼 **WebAuthn Passkey** 一鍵登入（`/login`）與 Passkey 裝置管理（`/security`），並強制校驗 Origin
- **靜態與執行期密鑰保護**：專案備份 `.env.enc`、Restic／S3 憑證與告警通道 Webhook／Token 統一採用 `yskenc:v1:` AES-256-GCM 靜態加密；資料庫與備份密鑰透過程序 `env` 傳遞（絕不寫入 `argv`），並從 PTY／PM2 環境變數自動清洗控制平面密鑰
- **主機隔離**：防符號連結穿越的租戶 PM2／Cron／Tar／Chown 執行、SFTP 金鑰管理阻擋 `root` 與系統帳戶（`422`），以及符合 RFC 6143 的 VNC `viewOnly` 輸入過濾

### 3.3 RBAC 與路由權限守衛

- 內建角色（`owner`、`admin`、`operator`、`developer`、`viewer`）與自訂權限策略（`packages/shared/src/capabilities.ts`）
- 預設拒絕（fail-closed）的寫入路由守衛（`MUTATING_ROUTE_CAP_RULES`，`users.impersonate` 優先於 `users.manage`）+ 已認證讀取路由守衛（`GET_ROUTE_CAP_RULES`）+ 前端導航與路徑守衛（`FEATURE_NAV_CAPS`、`PATH_CAP_GUARDS`）

### 3.4 遠端節點、CDN 與 AI Agent 執行環境

- 外連式節點代理（Fleet Agents）、節點分組、CDN 源站與快取輔助，以及 OpenClaw、Hermes、IonClaw 等 AI Agent 服務監管

### 3.5 可觀測性、即時日誌與主動告警

- 30 秒時間序列指標環形緩衝區（`GET /api/v1/metrics/history`，最多 120 個樣本），驅動儀表板 `Sparkline`、`MetricRing` 及主機上線檢查清單
- 增量式 SSE 即時日誌串流（`GET /api/v1/logs/stream`，支援 `journalctl -f`／`tail -F`）與 `ysk-server logs vacuum`
- 加密主動告警中心，支援將閾值與服務健康告警推送至 **Telegram**、**Slack**、**Discord** 及 **HMAC-SHA256 Webhook**（`/api/v1/metrics/alerts/channels|test|history`）

### 3.6 CLI 與面板對齊（`0` 個未解缺口）

- 56 個一級 CLI 命令（59 個處理器），全面支援 `--json`、`--locale`、`--data-dir`、`--limit` 及 `--execute`（未設 `YSK_EXECUTE=1` 時以結束碼 `3` 退出）
- 透過 `StoreSession` 確定性 ID 與 `reloadIfStale`，實現 CLI 與執行中 daemon 即時資料同步
- 僅保留 5 項刻意設計的瀏覽器互動介面：網頁終端機 PTY、VNC RFB 畫布、Host Browser 遠端視窗、檔案預覽編輯器及公開 `/share/:token` 下載頁

### 3.7 多語言支援（13 種語言）

- Tier-1：**`zh-HK`**（預設香港書面語）、**`zh-CN`**、**`en`**
- Tier-2：**`ja`**、**`ko`**、**`hi`**、**`es`**、**`ar`**（RTL）、**`fr`**、**`bn`**、**`pt`**、**`id`**、**`ur`**（RTL）
- 每種語言均具備 `12,970` 個對齊詞條鍵與 `56` 篇本地化「關於」分頁指南

---

## 4. Web Hosting 完整規格（已交付）

### 4.1 專案、版本建置快照與一鍵原子回滾

- 每個專案使用獨立 Linux 用戶與群組、磁碟配額、Staging／Production 環境、加密 `.env` 管理及 Git 部署掛鈎
- **Node 建置流水線與原子發佈**：可在獨立 `<homeDir>/releases/<timestamp>` 目錄內執行建置步驟、原子切換線上版本、自動執行切換後 HTTP 健康檢查，並支援一鍵回滾（`GET /api/v1/projects/:id/releases`、`POST /api/v1/projects/:id/rollback`、`ysk-server projects releases|rollback`）

### 4.2 9 種應用程式執行環境

- **Node.js**（多版本隔離於 `/usr/local/ysk/node/<ver>`，PM2／systemd）、**PHP**（多版本 PHP-FPM pool、`php.ini` 調校、擴充套件管理）、**Python**、**Go**、**Rust**、**Java**、**Kotlin**、**Bun** 與**靜態站點**，並以單行 `WorkspaceSwitcher` 橫向串聯

### 4.3 Nginx、Apache 與 PHP-FPM Socket 快速通道

- 自動偵測主機已安裝的 PHP-FPM Unix Socket（如 Ubuntu 24.04 上的 `/run/php/php8.3-fpm.sock`），產出零連接埠衝突的高吞吐 `fastcgi_pass unix:...` Nginx 設定
- 專案網絡設定內建一鍵簽發 Let's Encrypt SSL + **儲存並發佈至 Nginx**、Cloudflare 真實 IP 整合，以及 Apache 虛擬主機管理

### 4.4 資料庫（MySQL、MariaDB、PostgreSQL、Redis）

- 多資料庫與多用戶開通、精細權限、臨時用戶、遠端主機白名單、SQL 服務設定台、叢集輔助，以及單庫 `.sql` 匯出／匯入（`0600` 暫存檔；PostgreSQL 於面板與 `ysk-server db --engine postgres` 統一透過 `runuser -u postgres` 可靠執行）
- Redis 鍵值瀏覽器、服務參數調校與狀態檢查

### 4.5 檔案、公開分享、FTPS、WebDAV 與 BT Tracker

- 經 `realpathSync` 正規化沙盒保護的網頁檔案管理器、具到期時間的公開分享（`/share/:token`）、WebDAV、`vsftpd` FTPS（相容 Ubuntu 24.04，移除過時 `tcp_wrappers`）、SFTP 金鑰管理（阻擋 `root` 與系統帳戶），以及內建 BT Tracker + WebTorrent 做種分享

### 4.6 DNS、SSL、VPN、VNC、Docker 與驗證者節點

- **DNS 與 SSL**：PowerDNS 權威區域、DNSSEC、DDNS、Cloudflare API 同步、Let's Encrypt ACME 自動簽發／續期、自訂憑證上傳與面板 HTTPS 管理
- **Docker**：容器／映像檔／儲存卷／網絡生命週期管理，以及**受管 Docker Compose 堆疊編輯器**（`/docker` 與 `ysk-server docker compose up|down|logs`，內建特權與主機掛載安全護欄）
- **VPN、VNC 與驗證者節點**：WireGuard／OpenVPN 管理、VNC 帳戶與瀏覽器畫布（強制執行 `viewOnly` 過濾），以及 L1 區塊鏈驗證者節點管理（Beta）

### 4.7 備份與排程

- 專案備份自動將 `yskenc:v1:` 加密的 `.env.enc` 連同 `.sql` 資料庫匯出檔及站點檔案一併封裝；`restoreProjectBackup` 自動還原檔案、解密環境變數並重新匯入 SQL
- 支援加密 Restic 本地／S3 快照、控制平面資料庫備份、回收桶保留機制，以及防符號連結穿越的租戶級 Cron 排程

---

## 5. 專業郵件伺服器與誠實可送達性

### 5.1 核心目標

- 快速部署經安全強化的自建郵件堆疊（Postfix + Dovecot + Rspamd + OpenDKIM + Let's Encrypt + SnappyMail **3.2.1**／Roundcube **1.7.7**）
- 自動產生 DNS 記錄與即時健康評分，並**誠實列明**取決於外部 DNS 商、雲端供應商 Port 25 政策與 IP 信譽的外部事項

### 5.2 主機自動化堆疊

- Postfix MTA + Dovecot IMAP／POP3 初始化與 TLS 憑證綁定
- Rspamd 反垃圾郵件 + OpenDKIM 金鑰產生與簽署 + DMARC 策略輔助
- 多網域、多信箱、別名、配額、佇列清理及 Webmail 安裝器（PHP `>=8.2` 預設安裝 `SnappyMail 3.2.1` 及 `Roundcube 1.7.7`）

### 5.3 操作員外部必辦清單（面板與 CLI 同步提示）

| 記錄／項目 | 名稱／位置 | 內容說明 | 重要性 |
|------------|------------|----------|--------|
| MX | `@` | 指向郵件主機名稱（Cloudflare 須設為 **DNS only** 灰色雲） | 必須 |
| TXT (SPF) | `@` | `v=spf1 mx a ip4:<伺服器IP> ~all`（或 `-all`） | 必須 |
| TXT (DKIM) | `default._domainkey` | YSK Server 產生的 DKIM 公鑰 | 必須 |
| TXT (DMARC) | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:…` | 強烈建議 |
| A／AAAA | `mail` | 伺服器公網 IPv4／IPv6 | 必須 |
| PTR (rDNS) | 伺服器 IP | 於 **VPS／雲端供應商控制台**設定反向解析並與 HELO 一致 | 極關鍵 |
| TCP Port 25 | 出站 25 連接埠 | 向雲端供應商申請解封，或改設外部 SMTP Relay | 極關鍵 |

### 5.4 內建診斷與檢查

- 即時檢測 SPF／DKIM／DMARC／MX／PTR／Port 25 狀態（`ysk-server email` 與 `/email`）
- 黑名單檢查、測試發信診斷與新 IP 暖機指引 — 絕不虛假承諾全球收件匣直達率

---

## 6. 智能軟件更新與漏洞管理

### 6.1 軟件與系統盤點

- 統一軟件探測目錄（`software-catalog.ts`），集中追蹤控制平面、執行環境、Web／郵件／資料庫服務及作業系統套件版本

### 6.2 安全公告與 LLM 風險分析

- 結合更新日誌與 CVE／安全公告評估相容性風險，輸出結構化建議（`update`／`wait`／`emergency`）

### 6.3 受控套用與審計記錄

- 區分預演檢視與 `--execute` + `YSK_EXECUTE=1` 真實套用（`ysk-server updates`、`ysk-server software`、`ysk-server update`），高風險更新納入審批佇列，並完整記錄更新前後版本與審計軌跡

---

## 7. v1.3.0 生產技術棧總表

| 層級 | 已交付技術（`v1.3.0`） | 備註 |
|------|------------------------|------|
| 前端面板 | React `19` + TypeScript `7` + Vite `8` | Design System 2.0、深淺主題、`390px`–`1440px+` 響應式 |
| 控制平面與 CLI | Node.js `>=22`（預設 `24`）+ TypeScript `7` | `ysk-server`（`56` 個 CLI 命令、`59` 個處理器、`0` 缺口） |
| 控制平面儲存 | 原生 `node:sqlite`（WAL）／JSON／PostgreSQL | `sql.js` 後備；`StoreSession` CLI ↔ daemon 即時重載 |
| 測試與 CI 閘門 | Vitest `5` + 17 項 `pnpm gates` + `docs:bilingual` | Ubuntu `22.04`／`24.04`／`26.04` 冒煙與源碼安裝 CI |
| 租戶資料庫與快取 | MySQL／MariaDB／PostgreSQL／Redis | `runuser -u postgres`、`.sql` 匯出匯入、SQL 引擎切換 |
| 網頁與邊緣網絡 | Nginx（PHP-FPM Socket 快速通道）+ Apache + PowerDNS | Let's Encrypt ACME、Cloudflare DNS／真實 IP、CDN 代理 |
| 容器與可觀測性 | Docker 引擎 + 受管 Compose + SSE + 主動告警 | Telegram／Slack／Discord／HMAC Webhook（`yskenc:v1:`） |
| 國際化與雙語文件 | 13 種介面語言（`12,970` 鍵）+ 100 對中英文件 | 預設 `zh-HK` 香港書面語 |

---

## 8. 交付里程碑（已完成至 v1.3.0）

### Phase 1 — 核心架構與誠實控制平面（已於 v1.0 交付）

- 模組化 TypeScript Monorepo（`shared`、`core`、`server`、`web`）、RBAC、`YSK_EXECUTE=1` 誠實執行模型、`install.sh`／`uninstall.sh`、核心架站、郵件、DNS／SSL 與 AI 工具閘道

### Phase 2 — 全面 CLI 對齊、13 語系與供應鏈治理（已於 v1.1.x 交付）

- 56 個 CLI 命令、13 種語言（含 `ar`／`ur` RTL 與 56 篇說明指南）、Docker、驗證者節點、BT Tracker、VPN、VNC、Host Browser、Ubuntu 22.04／24.04／26.04 CI 矩陣與每週供應鏈強化

### Phase 3 — Design System 2.0、Passkey 與原生 `node:sqlite`（已於 v1.2.0 交付）

- 零閃白深淺雙主題、WCAG AA 對比度代幣、`⌘K` 命令面板、「核心與已安裝」側欄、WebAuthn Passkey 登入、程序內 `node:sqlite` WAL 儲存、30 秒指標趨勢圖，以及 `.env.enc` + `.sql` 完整備份還原

### Phase 4 — 版本快照回滾、主動告警、三端響應式與 21 點安全強化（已於 v1.3.0 交付）

- Node 建置快照（`releases/<ts>`）與一鍵原子回滾、Nginx → PHP-FPM Unix Socket 快速通道、加密 Telegram／Slack／Discord／Webhook 主動告警、受管 Docker Compose 編輯器、即時 SSE 日誌串流、`StoreSession` CLI ↔ daemon 自動同步、封板 CLI 對齊（`0` 缺口）、手機／平板／桌面完整響應式介面 + 5 層訊息去重、Ubuntu 24.04 PowerDNS／Postgres／零殘留卸載修復，以及 21 點縱深防禦安全強化

---

## 9. 權威參考文件

- 文件索引：[INDEX-ZH.md](./INDEX-ZH.md) · 功能矩陣：[product-feature-matrix-ZH.md](./product-feature-matrix-ZH.md) · 頁面地圖：[product-page-map-ZH.md](./product-page-map-ZH.md)
- 操作員手冊：[user-manual/manual-ZH.md](./user-manual/manual-ZH.md) · CLI 百科：[cli/reference-ZH.md](./cli/reference-ZH.md) · 安全模型：[security/overview-ZH.md](./security/overview-ZH.md)

*版本 1.3.0 — 於 2026-12-08 更新，完整反映已投產架構、Design System 2.0 響應式介面、版本回滾、主動告警、Compose 堆疊、已封板 CLI 對齊與 21 點安全基準。*
