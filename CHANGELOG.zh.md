# 變更紀錄

這是完整發布紀錄。`README.zh.md` 只保留最近三個版本。

分類順序：**新功能**、**改進**、**修正**、**安全**、**依賴升級**、**內部／CI**。空的分類會省略。英文：[CHANGELOG.md](./CHANGELOG.md)。

## 1.5.1 — 2026-12-27

### 安全
- 每週供應鏈檢查。i18next **27.2.17**（含 27.2.16）。上游發布說明：GHSA-5xg9-f724-hv46（`$t()` 的 `defaultValue`／`joinArrays` 嵌套插值，27.2.16）同 GHSA-w4q2-6pcp-m7vr（未關閉佔位符二次方搜尋，27.2.17）。維持 27.x。GitHub Advisory Database 喺覆核時未公開呢兩個 GHSA 頁。
- SnappyMail 維持 **3.3.3**。Roundcube 維持 **1.7.7**（`snappymail-3.3.3.tar.gz` 仍 HTTP 200，7 126 157 bytes；`roundcubemail-1.7.7-complete.tar.gz` 仍 HTTP 200，6 480 086 bytes）。
- `ip@2.0.1`（經 `bittorrent-tracker@11.2.3`）原套件上游仍未修。tracker 只喺 UDP announce 解析呼叫 `ip.toString()`。面板 DDNS 用自己的公網 IP 檢查。不加 override 或 fork。見 [docs/security/2026-12-27-supply-chain-ZH.md](docs/security/2026-12-27-supply-chain-ZH.md)。

### 依賴升級
- 直接修補／次版本：i18next **27.2.15** → **27.2.17**、`react-i18next` **18.0.4** → **18.0.5**、Vite **8.4.4** → **8.4.6**、`@vitejs/plugin-react` **6.3.1** → **6.4.0**。
- 發布用 npm CLI 維持 **11.21.3**（11.x 最新）。安裝程式釘維持 `pnpm@9.15.9`、`pm2@6.0.14`、`node-gyp-build@4.8.4`、`@simplewebauthn/server@14.2.1`。
- 留在現有線：pnpm **9.15.9**（12.31.0 延後；需要同意）、npm CLI 12（需要同意）、pm2 7（需要同意）、Kotlin 編譯器 **2.1.0**。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.5.1**。

### 內部／CI
- Actions 仍然 SHA 釘 checkout **v7.0.1**、setup-node **v7.2.0**、pnpm/action-setup **v6.1.1**。今週這三個都沒有更新的發布。
- README 頁只保留最近三個版本（`1.5.1`、`1.5.0`、`1.4.2`）。更舊的記喺呢度。開住的 PR [#47](https://github.com/yanshekki/ysk-server/pull/47) 冇改。

## 1.5.0 — 2026-12-21

### 新功能
- **`ysk.hk` 建築風格深色介面與桌面 Mega-Menu** — 全面翻新 `apps/web` 以對齊 `https://ysk.hk/` 深色曜石配色（`#000000`／`#131314`／`#1d1d1d`／`#212020`／`#28282a`、`#e1dfe9` 淺色對比塊、實色鈷藍 `#2563eb`/`#3b82f6`/`#1d4ed8`、`0px` 直角、5 欄建築格線、`.btn-wipe`、零外部 CDN 系統字型並保留 CSP `font-src 'self'`）。預設主題改為 `dark`，保留三段式 `dark → light → system → dark` 切換。以 `66px` 固定頂部導航列與 4 組按權限過濾的 5 欄 Mega-Menu（`sites`、`databases`、`security`、`system`；`≤1024px` 保留側滑抽屜）取代側邊欄，並新增 5 欄 `#000000` 頁尾（`/terminal`、`/vnc`、`/browse` 使用精簡版）。同步改版 `DashboardPage`、分割式 `LoginPage`、`PublicSharePage`、`LegalPage` 與共用 UI 基礎元件。

### 修正
- **全站 61 頁／4 視口（`1440`／`1280`／`1025`／`390`）Layout 稽核修復（P0／P1／P2）**：
  - P0：將 `design-system-v2.css` 的 `.shell__host-pill` 隱藏斷點由 `1024px` 上調至 `1360px`，消除 46 個登入後頁面於 `1025px` 的頂欄重疊與 `+5px` 溢出；補齊深色模式 `.login-card` 輸入框選擇器權重與 `.btn-wipe--ink` 樣式；淺色模式固定 `.login-hero .arch-wordmark` 為白色；`/share/:token` 頂部列改 `min-height` 並移除舊版手機圓角卡片與外邊距覆寫。
  - P1：允許 `/files` 手機工具列 `.fm-toolbar__primary` 換行（`390px` 溢出歸零）；`ErrorBoundary.css` 改用主題 CSS 變數與 `0px` 直角；清除殘留膠囊圓角（`list-toolbar`、`lc-chip`／`lc-toggle`、`met-toggle`、`sdu-step__num` 及 `/protection` `.def-ramp__step`，並改善暗底藍／紅步驟字色對比）。
  - P2：將厚邊框配 `1px` 細框改用 `box-shadow: inset ...` 消除斜切接角；調整 `.btn--primary` 左內距並於停用態隱藏 `::before` 黑條；置中 `.legal-page__mit`；收緊 `/support` 行動按鈕寬度；`.list-row__side` 改為橫向排列；修正 `VncViewer` 畫質標籤 `u-sr-only` → `sr-only` 與間距。

### 依賴升級
- 開發次版本／修補群組 `typescript` **7.0.2** → **7.1.2**（Dependabot [#45](https://github.com/yanshekki/ysk-server/pull/45)）。

### 內部／CI
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一同發佈 **1.5.0**。根目錄與 `apps/web` 工作區版本維持 `1.0.0`。
- README 頁只保留最近三個版本（`1.5.0`、`1.4.2`、`1.4.1`），更舊紀錄見本檔。

## 1.4.2 — 2026-12-20

### 安全
- 每週供應鏈檢查。SnappyMail 預設下載改為 **3.3.3**（應用程式 tarball 存在，2026-12-17，7 126 157 bytes）。3.3.1（2026-12-09）是上游安全修補：郵件地址 XSS（GHSA-63mh-fhjg-6288）、純文字轉 HTML SSRF（GHSA-pj4h-72xq-c8wq）、ProxyExternal SSRF 只查 A 紀錄（GHSA-c7cr-pr8h-mpp5）、IMAP 帳號設定共用（GHSA-m3v9-gh63-3jc8）。3.3.2 預設打開 `block_private_ips` 同 `verify_peer`。今次用 3.3.3（第一個 3.3.x：未定義 `$sCID`、純文字連結、CSP `worker-src`）。解壓目錄仍是平坦的 `index.php` + `_include.php` + `snappymail/`。PHP ≥ **8.2**。網域 JSON 仍有 `shortLogin`（預設 `false`）。已經喺磁碟上的目錄，要再裝一次 webmail 先會換。
- Roundcube 維持 **1.7.7**（1.7.x 最新；`roundcubemail-1.7.7-complete.tar.gz` 仍 HTTP 200，6 480 086 bytes）。
- `ws` **8.23.4**，覆寫 `ws@<8.23.4`。8.23.2 修 GHSA-rx28-c24h-x234（無上限 pong 記憶體耗盡）同 GHSA-w7p6-25gg-jppr（未捕捉例外 DoS）。8.23.4 修 GHSA-8862-65x6-997w（超過 payload 上限仍繼續 permessage-deflate）同 GHSA-25qv-j4h4-x525（大量細緩衝塊二次方處理）。
- `semver` 覆寫把 `>=7 <7.8.6` 抬到 **7.8.6**（GHSA-rfgr-cjwv-66j6／CVE-2026-137201 範圍解析 ReDoS，經 WebTorrent `prebuild-install` → `node-abi`）。
- `ip@2.0.1`（經 `bittorrent-tracker@11.2.3`）上游仍未修。tracker 只喺 UDP announce 解析呼叫 `ip.toString()`。面板 DDNS 用自己的公網 IP 檢查。不加 override 或 fork。見 [docs/security/2026-12-20-supply-chain-ZH.md](docs/security/2026-12-20-supply-chain-ZH.md)。

### 修正
- `install.sh` 喺 `@simplewebauthn/server` 缺失時修復到 **14.2.1**，同 `packages/core` 一致。Dependabot [#42](https://github.com/yanshekki/ysk-server/pull/42) 修復釘仍係 **14.1.0**，Install matrix smoke 喺 22.04／24.04／26.04 失敗。`scripts/ci-install-smoke.sh` 仍然要求釘同 core 一致。

### 依賴升級
- 直接修補／次版本（含 #42 加之後嘅修補）：`@simplewebauthn/server` **14.2.1**、`@simplewebauthn/browser` **14.2.0**、`playwright-core` **1.66.1**、`yaml` **2.9.1**、`ws` **8.23.4**、Vite **8.4.4**、i18next **27.2.15**、`react-i18next` **18.0.4**、`react-router-dom` **7.18.8**、`@types/react` **19.3.4**、tsx **4.23.16**。
- 覆寫：`ws` **8.23.4**、`semver` **7.8.6**。發布用 npm CLI 維持 **11.21.3**（11.x 最新）。
- 留在現有線：pnpm **9.15.9**（12.30.1 延後；需要同意）、安裝程式 `pm2@6.0.14` 同 `node-gyp-build@4.8.4`、npm CLI 12（需要同意）、pm2 7（需要同意）、TypeScript **7.0.2**（7.1.2 延後）、Kotlin 編譯器 **2.1.0**。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.4.2**。

### 內部／CI
- Actions 仍然 SHA 釘 checkout **v7.0.1**、setup-node **v7.2.0**、pnpm/action-setup **v6.1.1**。今週這三個都沒有更新的發布。
- README 頁只保留最近三個版本。更舊的記喺呢度。今次發佈取代 Dependabot [#42](https://github.com/yanshekki/ysk-server/pull/42)。

## 1.4.1 — 2026-12-13

### 安全
- **關閉 API 安全審查發現 1–20 及第 21 項中的 Low 項** — 未匹配 GET 改為 fail-closed；出站請求加入主機名檢查、DNS 釘選與重新導向再檢；新 API 金鑰 90 日到期（沒有 `expires_at` 的既有金鑰維持有效）；Compose YAML 改用結構化政策，並在 `up` 前重驗磁碟檔；專案變更須 admin、擁有者或 `projects.write`；下載改串流；已認證用戶限 200 req/s 與兩條 SSE；登入加 HttpOnly `SameSite=Strict` `ysk_session` Cookie（Bearer 仍可用）；WebAuthn 強制 `userVerification`；冒充操作記錄執行者且不可經 API 金鑰進行；記住裝置 TTL 7 日；新開公開 RPC 須 `confirmPublic`，空白 CORS 不再變成 `*`；工具 `fsRoots` 限於工作區、`/tmp` 與獲准專案家目錄；BT tracker 新預設綁 `127.0.0.1`；Git hook 拒絕 SHA-1 簽章；`dig` 參數加固；錯誤允許清單與通用 500；以 HTTPS 提供服務時加 HSTS；CORS 只在允許清單內反映 Origin；scrypt 使用明確 `N=16384,r=8,p=1`。既有公開綁定、查詢字串分享／WS／SSO 密鑰，以及廠預設 viewer／operator 系統匯出 GET 維持兼容。見 [#39](https://github.com/yanshekki/ysk-server/pull/39)。

### 依賴升級
- `yaml` **2.8.1** → **2.8.3**（Dependabot [#41](https://github.com/yanshekki/ysk-server/pull/41)）。

### 內部／CI
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.4.1**。

## 1.4.0 — 2026-12-08

### 新功能
- **10 條公鏈完整生產級 `rpc` 模式** — 全面升級 10 條 L1 Validator Adapter 以支援生產級 RPC 負載：Ethereum（`8546` WebSocket、`--http.vhosts=*`、`debug`／`trace`／`txpool` 命名空間、Geth `--history.transactions=0`）、Avalanche（`--http-allowed-hosts=*` 與完整 C-Chain EVM API）、NEAR（`tracked_shards_config: "AllShards"`）、Cardano（透過 `/ipc/node.socket` 自動掛載 `ghcr.io/cardanosolutions/ogmios:v7.0.0` `1337` HTTP/WebSocket JSON-RPC Sidecar）、Bitcoin（`txindex=1` + `rest=1` + 預設 `testnet4`）、Cosmos Hub（Tendermint RPC `26657` + LCD REST `1317` + gRPC `9090`）、Sui（`enable-index-processing: true`）、Aptos（`enable_indexer_grpc` + 5,000 萬版本裁剪視窗）、Polkadot（`--rpc-methods=Safe` + Archive 狀態與區塊保留）及 Solana/Agave（HTTP `8899` + PubSub WebSocket `8900` + `--full-rpc-api --private-rpc --enable-rpc-transaction-history`）。
- **內建多鏈 Nginx HTTPS/WSS + API-Key RPC Gateway** — 支援將任何節點的本機 RPC／REST／WebSocket 埠一鍵發佈為受保護的 Nginx 反向代理網關（`GET/POST/DELETE /api/v1/validators/:id/rpc-gateway`、`POST /api/v1/validators/:id/rpc-unpublish`、`ysk-server validators rpc-gateway|rpc-publish|rpc-unpublish` 及 `/validators` 詳情頁），自動掛載 Let's Encrypt 憑證、提供雙模式 `yskrpc_<32hex>` API 金鑰認證（同時兼容 `X-YSK-RPC-Key`／`Authorization: Bearer` Header 與方便瀏覽器及錢包直連的 `/k/<key>` 網址路徑）、`limit_req_zone` 速率限制、可選 CORS 域名白名單、高危 `admin_*`／`personal_*`／`debug_setHead` 方法攔截、金鑰輪換，以及一鍵複製 `viem`／`@solana/web3.js`／`@mysten/sui`／`cosmjs`／`@ysk-kit/rpc` 連線片段。
- **Validator 主動式運維告警與防雙簽罰沒保護** — `detectDuplicateConsensusIdentity` 於啟動時攔截同機重用活躍共識／出塊公鑰（`ada`、`near`、`cosmos`）避免雙簽罰沒；`evaluateProactiveAlerts` 自動偵測 Validator 容器 `OOMKilled`（Exit 137）、`peers === 0`、區塊／Slot 高度停滯 ≥15 分鐘及 Cardano KES 證書剩餘有效期 ≤7 日，並經加密通道推送至 Telegram、Slack、Discord 或 HMAC-SHA256 Webhook。

### 改進與客戶端升級
- **16+1 款 L1 客戶端升級至 2026-12 實測穩定版** — 升級 Reth **v2.12.1**、Geth **v1.17.11**、Nethermind **2.3.0**、Lighthouse **v8.3.3**、Prysm **v7.4.0**（修正 `gcr.io/offchainlabs/prysm/beacon-chain` 路徑）、Teku **26.11.1**、Nimbus **multiarch-v26.11.2**、AvalancheGo **v1.15.3**、NEAR **2.15.0**、Cardano **11.1.3** + Ogmios **v7.0.0** + Mithril **2624.0-c1c8be9**、Bitcoin Core **31.3**（`bitcoin/bitcoin`）、Gaia **v29.2.1**、Sui **testnet-v1.85.2／mainnet-v1.85.3**、Aptos **aptos-node-v1.50.1**、Polkadot **stable2611** 與 Agave **v3.1.14**，並加入 OCI Registry Manifest `HEAD` 標籤存在性預檢（`verifyDockerTagExists`）。

### 修正
- **真實鏈上記憶體配額、10 鏈升級健康探針與 P2P 防火牆修復** — 上調 Sui（`24g`／`32g`）、Aptos（`16g`）與 Solana（`32g`／`48g`）預設記憶體上限防止 OOM、將 Ethereum `el`／`cl` 雙服務記憶體按 `65%/35%` 拆分、在升級與編輯時完整保留自訂 `limits`、隔離自訂 `dataPath` 的 `jwt.hex`、拒絕非 JSON Cardano `opcert`、補齊 10 條鏈 `defaultHealthProbe`、修正 `switchValidatorNetwork` 前置檢查與孤兒目錄清理、為 Solana 分配不重疊的 21 埠 Gossip 區段，並按協定精準同步 TCP／UDP／埠段 UFW 規則與刪除時自動清理。

### 安全
- **Validator Compose 沙箱防逃逸與 RPC 憑證加固** — 新增 `validateValidatorComposeSafety` 嚴格攔截 `privileged: true`、`network_mode|pid|ipc|userns_mode|cgroup: host`、`cap_add`、`devices`、`security_opt: unconfined`、`docker.sock` 及越界宿主機路徑掛載；將 `<dataDir>/validators` 與實例目錄鎖定 `0700`、私鑰與憑證檔強制 `0600`；嚴格驗證 IPv4 格式杜絕 `sed` 命令注入；為 Bitcoin Core 強制啟用確定性 HMAC-SHA256 `-rpcauth`（`btc-rpc-auth.json`，`0600`）、`-disablewallet=1` 與受限 `-rpcallowip`。

### 內部／CI
- 新增 `rpc-gateway.test.ts` 與主動式 Validator 告警單元測試、對齊 Ubuntu CI 預裝 PHP 8.5 的 `runtime.test.ts` 斷言、擴充 13 語系對齊詞庫（每語系 `12,997` 鍵），並同步更新中英雙語 Validator、監控告警與 CLI 手冊。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.4.0**。

## 1.3.0 — 2026-12-08

### 新功能
- **Node 建置管線、版本快照與一鍵原子回滾** — 專案部署支援於獨立 `<homeDir>/releases/<timestamp>` 目錄執行建置流程（`GET /api/v1/projects/:id/releases`）、原子切換線上版本，並支援一鍵回滾至歷史版本（`POST /api/v1/projects/:id/rollback`）及自動 HTTP 健康檢查。
- **Nginx → PHP-FPM Unix Socket 高速直連** — PHP 專案自動偵測主機已安裝的 PHP-FPM Socket（如 Ubuntu 24.04 之 `/run/php/php8.3-fpm.sock`），直接生成高吞吐 `fastcgi_pass unix:...` 設定，免除埠號衝突。
- **加密主動告警中心** — 主機指標閾值與健康告警支援推送至 **Telegram**、**Slack**、**Discord** 及 **HMAC-SHA256 Webhook**（`/api/v1/metrics/alerts/channels`、`/test`、`/history`），所有通道密鑰均以 `yskenc:v1:` AES-256-GCM 靜態加密儲存。
- **面板內建 Docker Compose 堆疊編排與即時 SSE 日誌串流** — `/docker` 與 `ysk-server docker compose up|down|logs` 支援直接編寫及部署受管 Compose YAML 與 `.env`（內建禁特權容器與敏感路徑掛載防護）；日誌中心新增真實增量 `journalctl -f`／`tail -F` SSE 即時串流（`GET /api/v1/logs/stream`），帳號安全頁新增 WebAuthn Passkey 裝置管理列表。
- **CLI 全功能對齊與 CLI ↔ Daemon 即時同步** — `StoreSession` 確定性識別碼配 `reloadIfStale` 讓 CLI 變更無須重啟 `ysk-server.service` 即可於背景服務即時生效，並補齊 30+ 項子指令（涵蓋 `users`、`packages`、`rbac`、`projects` 全 9 種執行環境與 `--env`／`--quota`、`nginx`、`ssl`、`db --engine postgres` 匯出匯入與臨時用戶、`email`、`dns`、`defense`、`docker`、`network ifaces`、`backup run` 及 `logs vacuum`）。

### 改進
- **手機、平板與電腦三端響應式全面升級** — 將 `AppShell` 側滑導航抽屜斷點提升至 `1024px`（支援切換路由自動收合、`Escape` 關閉、背景捲動鎖定、`100dvh` 與 iOS 安全邊距），將 `WorkspaceSwitcher` 與分頁列升級為單行觸控橫向滑動列，強制行動端輸入框 `16px` 字級防止 iOS Safari 自動放大，補齊手機全屏對話框／抽屜及主機瀏覽器虛擬鍵盤（`⌨`）與觸控滾輪支援，並通過 240 頁次四視窗（`390×844`、`768×1024`、`1024×768`、`1440×900`）`0px` 橫向溢出自動化驗證。
- **全站五層重複訊息與狀態去重** — 於 `translateNotes()` 統一接入 `dedupeOpsNotes()`、自動剔除 `PageStatusBar` 重複狀態標籤、於 `toast-store.ts` 原地合併相同活躍 Toast、在 `<SoftwareInstallBanner>` 下方自動隱藏重複未安裝卡片，並清理儀表板、SSL、Nginx、VPN、登入頁、SSH 與 `OpsStreamDock` 的重複橫幅。
- **深淺雙主題零破版校準與跨頁工作區切換列** — 徹底清除 26 個 CSS 樣式表的深色模式白底殘留，外置 `/theme-init.js` 達成零 CSP 內聯腳本報錯，並於 19 個核心頁面引入 `WorkspaceSwitcher` 串聯執行環境、資料庫／服務設定／叢集、安全防護、指標／日誌及系統／更新工作區。

### 修正
- **Ubuntu 24.04 全棧安裝與主機相容性修復** — `install.sh` 自動停用 `DNSStubListener` 並補齊 `/etc/hosts` 解決 PowerDNS 53 埠衝突、區分 Ubuntu（`ppa:ondrej/php`）與 Debian（`packages.sury.org`）PHP 套件源、PostgreSQL 開庫與 `pg_dump` 改以 `runuser -u postgres` 執行、租戶 Node／Python 安裝不再覆寫全域 `/usr/local/bin`、移除 `vsftpd` 已棄用的 `tcp_wrappers=YES`，並修正 `uninstall.sh --purge-data` 卸載順序以確保零檔案殘留。
- **CLI 安全閘門與參數解析修復** — 修正子指令前的全域 `--data-dir` 解析、攔截 `ask`／`serve --help` 副作用、嚴格執行 `YSK_EXECUTE=1` + `--execute`（未啟用時回傳 `exit 3`），並修正 root 下預設資料目錄為 `/var/lib/ysk-server`。

### 安全
- **21 項縱深防禦資安加固** — 將 AI `ToolExecutor` 嚴格限制於 `<dataDir>/workspace` 沙箱（越界回傳 `403 YSK_SANDBOX_VIOLATION`）、將審批權杖綁定工具參數並防重放、禁止 SFTP 金鑰寫入 `root` 與系統帳號（`422`）、強化租戶 PM2／Cron／Tar／Chown 符號連結隔離、消除 `bash -c` 雙引號 `JSON.stringify` 展開風險、嚴格比對 WebAuthn Origin、依 RFC 6143 過濾 VNC `viewOnly` 輸入、補齊 `GET` 路由 RBAC 權限守衛、清理 PTY／PM2 `process.env` 敏感環境變數、強制 `ysk.json` 與安裝日誌 `0600` 權限並遮罩 `--admin-password`，以及加入官方 Node Tarball SHA-256 校驗。

### 內部／CI
- 更新 `scripts/cli-panel-parity.mjs --strict`（59 個處理器零未封口缺口）、刷新 `install/checksums.sha256`，並同步更新中英文架構、功能、前端 UI 與 CLI 手冊。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.3.0**。

## 1.2.0 — 2026-12-06

### 新功能
- **Design System 2.0 與原生深淺雙主題** — 首幀同步解析外觀主題（`system`／`light`／`dark`，消除啟動閃白）、全站符合 WCAG AA 對比度（`≥ 4.5:1`）、恢復 `sm`／`md`／`lg` 三級按鈕尺寸、內建 50+ 枚向量 SVG `FeatureIcon` 圖標、右側滑出 `Drawer` 面板，以及零外部依賴的 SVG `Sparkline` 即時折線與 `MetricRing` 環形指標元件。
- **端到端 WebAuthn Passkey 無密碼登入** — `/login` 新增一鍵 Passkey 登入按鈕，串接後端 `POST /api/v1/auth/webauthn/login/begin` 與 `POST /api/v1/auth/webauthn/login/finish`。
- **置中模態全域命令面板（`⌘K`／`Ctrl+K`）** — 自動識別作業系統快捷鍵，零輸入時即顯示快捷操作、已釘選資源與最近瀏覽，並支援即時搜尋頁面與主機資源。
- **環形時序指標庫與行動端終端機工具列** — 後端每 30 秒採樣時序歷史（`GET /api/v1/metrics/history`，保留最近 120 筆），驅動儀表板即時 CPU／記憶體趨勢圖與「主機安全上線清單」，並為網頁終端機加入行動端觸控快捷鍵列（`Esc`、`Tab`、`Ctrl+C`、方向鍵與字型縮放）。

### 改進
- **原生 `node:sqlite`（WAL）狀態引擎** — `YSK_STORE=sqlite` 改用 Node.js 22+ 進程內 `node:sqlite`（`DatabaseSync` WAL 模式，保留 `sql.js` 後備），徹底消除每次 `persist()` 同步開子進程的延遲瓶頸。
- **「核心與已裝」精簡側邊欄** — 預設收斂為約 16 個高頻入口、合併資料庫服務設定齒輪捷徑並動態收納未裝擴充模組，同時提供一鍵切換顯示全部項目。
- **儀表板並行 SWR 快取與一鍵發布 HTTPS** — `useDashboard` 改為並行請求配記憶體 SWR 快取（`query-cache.ts`）實現跨頁秒開、一鍵建立自動填入公網 IPv4／IPv6、專案網絡設定支援一鍵簽發 Let's Encrypt 憑證與「儲存並發布至 Nginx」，並於 SQL 引擎頁補齊逐庫匯出與資料庫用戶套用重試。
- **請求級認證快取** — HTTP 中介層以 `WeakMap` 快取單次請求的 `UserDto`，避免多重路由守衛重複雜湊驗證權杖。

### 修正
- **專案備份與還原完整性** — `backupProject` 新增儲存 `yskenc:v1:` 加密的 `.env.enc` 旁路檔，且 `restoreProjectBackup` 在完整還原時會自動還原加密環境變數檔並匯入對應 `.sql` 資料庫備份。
- **誠實狀態燈號與多語系修復** — 修正 `NginxPage` 在 `written`／`failed` 狀態下誤亮綠燈的問題、將系統工具頁的原始 ISO 憑證到期日改為人性化本地時間與剩餘日數、修正儀表板空審計紀錄文案與裸露英文狀態碼，並清零 `zh-HK` 與 `zh-CN` 中損壞的 `{{...}}` 插值變數與被誤譯的 CLI 旗標。

### 安全
- **密鑰環境隔離與 RBAC 順序加固** — Restic 與 SQL 匯出／匯入改由進程 `env` 傳遞密碼（不暴露於 `/proc/<pid>/cmdline`），Restic／S3 憑證納入 `yskenc:v1:` 靜態加密，Postgres 暫存檔收緊為 `0600` 權限，並將 `MUTATING_ROUTE_CAP_RULES` 中 `/api/v1/users/:id/impersonate`（`users.impersonate`）排在 `users.manage` 之前。

### 內部／CI
- 於 `pnpm gates` 新增 `pnpm i18n:check-placeholders`（`scripts/i18n-check-placeholders.mjs`），自動攔截 13 種語系的非法插值變數。
- 同步更新中英文架構、功能、國際化、前端 UI 與操作員手冊。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.2.0**。

## 1.1.39 — 2026-12-06

### 安全
- 每週供應鏈檢查。SnappyMail 預設下載改為 **3.2.1**（應用程式 tarball 存在，2026-12-02，6 936 088 bytes）。3.2.0（2026-11-30）是上游安全次版本：已認證 IMAP CRLF 指令注入（GHSA-fxmr-mpr7-79vr）、IMAP／Sieve／SMTP 未轉義換行指令注入（GHSA-9cg5-w57w-g5f8）、IMAP 資料夾名儲存型 XSS 加 GnuPG 選項注入同 SSRF 繞過 GHSA-xpr6-5vj6-wq26（GHSA-q76m-wrw4-pc7q）、任意日誌檔（GHSA-9cmw-3ghj-9q55）。今次用 3.2.1（第一個 3.2.x：IMAP 認證誤報、OpenPGP 持久化／PGP/MIME、Nextcloud `array_any` 衝突）。解壓目錄仍是平坦的 `index.php` + `_include.php` + `snappymail/`。PHP ≥ **8.2**。網域 JSON 仍有 `shortLogin`（預設 `false`）。已經喺磁碟上的目錄，要再裝一次 webmail 先會換。
- Roundcube 維持 **1.7.7**（1.7.x 最新；`roundcubemail-1.7.7-complete.tar.gz` 仍 HTTP 200，6 480 086 bytes）。
- `cross-spawn` 覆寫把 `>=7 <7.1.2` 抬到 **7.1.2**。1.1.38 上 `pnpm audit` 經 WebTorrent → `@silentbot1/nat-api` → `default-gateway` → `execa` → `cross-spawn@7.0.6` 顯示三條只影響 Windows 的公告：GHSA-ghv9-86vm-4v8m（npm 資料庫嚴重／GitHub 高）、GHSA-m6qr-m48x-3xhh（npm 資料庫高／GitHub 中）、GHSA-w3gc-668g-rf8f（高）。7.1.0 修前兩條，7.1.1 修第三條，7.1.2 還原 PATH 批次檔嘅 `%~dp0`。唔用主版本 `cross-spawn@8.0.0`。產品安裝係 Ubuntu；覆寫仍然清走鎖檔告警。
- 經 `bittorrent-tracker@11.2.3` 的 `ip@2.0.1` 仍然沒有上游修補。tracker 只喺 UDP announce 解析呼叫 `ip.toString()`。面板 DDNS 用自己的公網 IP 檢查。沒有加 override 或 fork。見 [docs/security/2026-12-06-supply-chain-ZH.md](docs/security/2026-12-06-supply-chain-ZH.md)。

### 依賴升級
- 今週直接修補／次版本：Vite **8.4.1**、`@vitejs/plugin-react` **6.3.1**、i18next **27.2.11**、`maxmind` **5.1.1**、`playwright-core` **1.65.2**、`@testing-library/user-event` **14.6.14**。
- 覆寫：`cross-spawn` **7.1.2**。發布用 npm CLI 維持 **11.21.3**（11.x 最新）。
- 留在現有線：pnpm **9.15.9**（12.26.0 延後）、安裝程式 `pm2@6.0.14` 同 `node-gyp-build@4.8.4`、npm CLI 12、Kotlin 編譯器 **2.1.0**。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.39**。

### 內部／CI
- `actions/setup-node` SHA 釘在 **v7.2.0**（`8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`，2026-12-02）。checkout 維持 **v7.0.1**，`pnpm/action-setup` 維持 **v6.1.1**。
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.38 — 2026-11-29

### 安全
- 每週供應鏈檢查。Roundcube 預設下載改為 **1.7.7**（上游 2026-11-23 安全發布：spellcheck ATD HTTP 請求注入、CSS 作用域繞過、SVG FuncIRI 遠端內容繞過、CSS proxy 回應洩露、PHP &lt; 8.4 上 washtml 命名空間前綴屬性繞過、ImageMagick 不安全附件、Sieve comparator 同 body／address／envelope 注入、TNEF 解碼器 DoS、XIMSS 密碼外掛 XML 注入、TLS capability 回落到明文）。產生的 `install-roundcube.sh` 用同一個預設。已經喺磁碟上的目錄，要再裝一次 webmail 先會換。`roundcubemail-1.7.7-complete.tar.gz` 存在（HTTP 200）。
- SnappyMail 維持 **3.1.4**（最新應用程式 tarball；沒有 3.1.5）。
- `ip-address` 覆寫抬到 **10.7.7**（10.7.7 在 `getType` 標出 IPv4-translated 同 reserved 空間）。
- 經 `bittorrent-tracker@11.2.3` 的 `ip@2.0.1` 仍然沒有上游修補。tracker 只喺 UDP announce 解析呼叫 `ip.toString()`。面板 DDNS 用自己的公網 IP 檢查。沒有加 override 或 fork。見 [docs/security/2026-11-29-supply-chain-ZH.md](docs/security/2026-11-29-supply-chain-ZH.md)。

### 依賴升級
- 2026-11-23 已在 main，今次一齊出：`@testing-library/jest-dom` **8.0.0**（Dependabot #31；唯一破壞性改動是去掉 Vitest &lt;5；本倉已用 Vitest 5.1）。i18next **27.2.2** 同 react-i18next **18.0.3** 一齊（#34）。Dependabot #28／#29／#32／#33 當被取代關閉，唔會重開。面板 init 維持 `fallbackLng`、`enableSelector: false`、`initAsync: false`，並設 `returnEmptyString: true`，空嘅提示字串保持空白。型別設 `strictInterpolationChecks: false`，`(key, opts?) => string` 嘅 helper 仍然接受 `TFunction`。
- 今週直接修補／次版本：i18next **27.2.10**、Vitest **5.1.2**／`@vitest/coverage-v8` **5.1.2**、Vite **8.4.0**、`react-router-dom` **7.18.7**、`ws` **8.23.1**、`@types/node` **26.6.11**、`@types/react` **19.3.3**、`bencode` **4.0.1**。
- 覆寫：`ip-address` **10.7.7**。發布用 npm CLI 維持 **11.21.3**（11.x 最新）。
- 留在現有線：pnpm **9.15.9**（12.23.0 延後）、安裝程式 `pm2@6.0.14` 同 `node-gyp-build@4.8.4`、npm CLI 12、Kotlin 編譯器 **2.1.0**。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.38**。

### 內部／CI
- Actions 仍然 SHA 釘在 checkout **v7.0.1**、setup-node **v7.1.0**、pnpm/action-setup **v6.1.1**。呢三個沒有更新的發布。
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.37 — 2026-11-22

### 安全
- 每週供應鏈檢查。SnappyMail 預設下載改為 **3.1.4**（應用程式 tarball 存在，2026-11-20）。解壓目錄仍是平坦的 `index.php` + `_include.php` + `snappymail/`。PHP ≥ **8.2**。3.1.0–3.1.2 新安裝有嚴重錯誤；今次用 3.1.4（亦修了 PHP 8.2 上的 `json_validate`／`array_first`）。已經喺磁碟上的目錄，要再裝一次 webmail 先會換。
- Roundcube 維持 **1.7.6**（1.7.x 最新；`roundcubemail-1.7.6-complete.tar.gz` 仍 HTTP 200）。
- `source-map-js` 覆寫抬到 **1.2.4**（1.2.3 去掉 `new Function`／CSP `unsafe-eval`）。
- 經 `bittorrent-tracker@11.2.3` 的 `ip@2.0.1` 仍然沒有上游修補。tracker 只喺 UDP announce 解析呼叫 `ip.toString()`。面板 DDNS 用自己的公網 IP 檢查。沒有加 override 或 fork。見 [docs/security/2026-11-22-supply-chain-ZH.md](docs/security/2026-11-22-supply-chain-ZH.md)。

### 依賴升級
- 直接修補／次版本：Vitest **5.1.1**／`@vitest/coverage-v8` **5.1.1**、`react-router-dom` **7.18.6**、`sql.js` **1.17.0**（仍有 `sql-asm.js`；儲存層沒有綁 `BigInt`）、`@testing-library/user-event` **14.6.13**。
- 覆寫：`source-map-js` **1.2.4**。發布用 npm CLI **11.21.3**（11.x 最新）。
- 留在現有線：pnpm **9.15.9**（12.21.0 延後）、安裝程式 `pm2@6.0.14` 同 `node-gyp-build@4.8.4`、i18next 27／react-i18next 18（Dependabot #28／#29；未同意）、npm CLI 12、`@testing-library/jest-dom` **7.0.1**（8.0.0 主版本延後）、Kotlin 編譯器 **2.1.0**。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.37**。

### 內部／CI
- Actions 仍然 SHA 釘在 checkout **v7.0.1**、setup-node **v7.1.0**、pnpm/action-setup **v6.1.1**。呢三個沒有更新的發布。
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.36 — 2026-11-15

### 安全
- 每週供應鏈檢查。Roundcube 預設下載改為 **1.7.6**（上游 2026-11-09 安全發布：IMAP 錯誤復原的開放重新導向、Sieve 注入、CSRF 繞過、SSRF 過濾缺口包括 nip.io 同 6to4、開咗 `messages_cache` 時的 IMAP CRLF 注入、標頭注入）。產生的 `install-roundcube.sh` 用同一個預設。已經喺磁碟上的目錄，要再裝一次 webmail 先會換。
- SnappyMail 預設下載改為 **3.0.1**（應用程式 tarball 存在）。解壓目錄仍是平坦的 `index.php` + `_include.php` + `snappymail/`。標籤 **3.0.1.1** 同 **3.0.1.2** 沒有源碼 tarball（HTTP 404），唔會用。PHP ≥ **8.2**（`integrity.php`；產品預設）。已經喺磁碟上的目錄，要再裝一次 webmail 先會換。
- 經 `bittorrent-tracker@11.2.3` 的 `ip@2.0.1` 仍然沒有上游修補。tracker 只喺 UDP announce 解析呼叫 `ip.toString()`。面板 DDNS 用自己的公網 IP 檢查。見 [docs/security/2026-11-15-supply-chain-ZH.md](docs/security/2026-11-15-supply-chain-ZH.md)。

### 依賴升級
- 直接修補／次版本：`maxmind` **5.1.0**、Vite **8.3.8**、`@vitejs/plugin-react` **6.3.0**、`playwright-core` **1.65.1**、`ws` **8.23.0**、`sql.js` **1.16.0**、`@testing-library/user-event` **14.6.10**。
- 覆寫：brace-expansion **1.1.22**／**2.1.8**／**3.0.10**／**5.0.13**。發布用 npm CLI 維持 **11.21.2**（11.x 最新）。
- 留在現有線：pnpm **9.15.9**（12.21.0 延後）、安裝程式 `pm2@6.0.14` 同 `node-gyp-build@4.8.4`、i18next 27／react-i18next 18、npm CLI 12、Kotlin 編譯器 **2.1.0**。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.36**。

### 內部／CI
- Actions 仍然 SHA 釘在 checkout **v7.0.1**、setup-node **v7.1.0**、pnpm/action-setup **v6.1.1**。呢三個沒有更新的發布。
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.35 — 2026-11-08

### 安全
- 每週供應鏈檢查。SnappyMail 預設下載改為 **3.0.0**（上游 2026-11-05 安全主版本：SVG HTML 注入、未認證 SSRF、Host 標頭 SSRF、預設關閉 TLS 驗證導致 MITM RCE、GnuPG 家目錄劫持、儲存型 XSS）。應用程式 tarball 存在。解壓目錄是平坦的 `index.php` + `_include.php` + `snappymail/`，安裝程式本來就處理呢種佈局。網域 JSON 仍用 `shortLogin`。PHP ≥ **8.2**（`integrity.php`；產品預設）。已經喺磁碟上的 2.38.2 目錄，要再裝一次 webmail 先會換。PHP 8.1 的操作者可以用 `YSK_SNAPPYMAIL_VERSION` 繼續 2.38.2。
- 經 `bittorrent-tracker@11.2.3` 的 `ip@2.0.1` 仍然沒有上游修補。tracker 只喺 UDP announce 解析呼叫 `ip.toString()`。面板 DDNS 用自己的公網 IP 檢查。見 [docs/security/2026-11-08-supply-chain-ZH.md](docs/security/2026-11-08-supply-chain-ZH.md)。

### 依賴升級
- 直接修補／次版本：`maxmind` **5.0.8**、Vite **8.3.6**、`@simplewebauthn/server` **14.1.0**、`@vitejs/plugin-react` **6.2.1**、Vitest **5.1.0**／`@vitest/coverage-v8` **5.1.0**、`playwright-core` **1.65.0**、i18next **26.7.2**、`react-i18next` **17.1.13**。
- 覆寫：`ip-address` **10.7.6**。發布用 npm CLI **11.21.2**（11.x 最新）。`install.sh` 修復 `@simplewebauthn/server@14.1.0`。
- 留在現有線：pnpm **9.15.9**（12.18.0 延後）、安裝程式 `pm2@6.0.14` 同 `node-gyp-build@4.8.4`、i18next 27／react-i18next 18、npm CLI 12、Kotlin 編譯器 **2.1.0**。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.35**。

### 內部／CI
- `pnpm/action-setup` SHA 釘在 **v6.1.1**。checkout 維持 **v7.0.1**，setup-node 維持 **v7.1.0**。
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.34 — 2026-11-02

### 依賴升級
- TypeScript **7.0.2**（由 **5.9.3**，Dependabot #24），用喺 `apps/server`、`apps/web`、`packages/core`、`packages/shared`。開發依賴。pnpm 維持 **9.15.9**（12 延後）。發布用 npm CLI 維持 **11.21.1**。安裝程式 `pm2` 維持 **6.0.14**。
- 經 `bittorrent-tracker` 的殘餘 `ip@2.0.1` 沒有變（上游沒有修補版）。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.34**。

### 內部／CI
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.33 — 2026-11-01

### 修正
- `install.sh` 喺 `@simplewebauthn/server` 缺失時修復到 **14.0.3**，即係 `ysk-server-core` 自 1.1.32 起依賴的版本。修復釘仍然係 **13.3.3**，scoped 套件缺失時會裝上一個主版本。`scripts/ci-install-smoke.sh` 而家要求釘同 `packages/core` 一致。

### 安全
- 每週供應鏈檢查。Roundcube 預設下載改為 **1.7.5**（上游 2026-10-19 安全發布：IMAP 指令注入、SSRF 過濾繞過、遠端內容／XSS、CSRF、session 物件注入）。產生的 `install-roundcube.sh` 用同一個預設。已經喺磁碟上的目錄，要再裝一次 webmail 先會換。
- `ip@2.0.1`（經 `bittorrent-tracker@11.2.3`）上游仍然沒有修補版。tracker 只在 UDP announce 解析呼叫 `ip.toString()`。面板 DDNS 用自己的公網 IP 檢查。見 [docs/security/2026-11-01-supply-chain-ZH.md](docs/security/2026-11-01-supply-chain-ZH.md)。
- SnappyMail 維持 **2.38.2**。GitHub 標籤 `v2.38.2.1` 是 Docker 映像的 PHP 釘（CVE-2026-109618／CVE-2026-109619），沒有源碼 tarball。YSK 把應用程式 tarball 裝到主機 PHP，不是那個映像。

### 依賴升級
- 直接依賴的修補／次版本：`ws` **8.22.1**、`sql.js` **1.15.2**、`react-router-dom` **7.18.5**、i18next **26.6.0**（鎖檔原本 26.5.11）、`@types/node` **26.6.6**。
- 留在現有線：TypeScript **5.9.3**（7.0.2 是主版本）、pnpm **9.15.9**（9.x 最新；12.17.0 延後）、發布用 npm CLI **11.21.1**、安裝程式 `pm2@6.0.14` 同 `node-gyp-build@4.8.4`。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.33**。

### 內部／CI
- Actions 仍然用 SHA 釘住 checkout **v7.0.1**、setup-node **v7.1.0**、pnpm/action-setup **v6.1.0**。這三個今個星期沒有更新的發布。
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.32 — 2026-10-26

### 修正
- 檔案管理員用 `realpathSync` 正規化沙箱根路徑，macOS `/var` → `/private/var` 唔會再被誤判成 symlink 逃逸而 403。

### 依賴升級
- 一次過收齊 Dependabot 主版本（#10、#11、#12、#14、#15、#16、#18、#19），見 #21：
  - `@types/node` **26.6.5**（執行時仍係 **Node ≥22**；CI 仍係 Node 24）
  - `@simplewebauthn/server` **14.0.3** 同 `@simplewebauthn/browser` **14.0.0**（唔再有 `AuthenticatorTransportFuture`；transports 用 `string[]`；Node 22+ LTS）
  - Vitest **5.0.5** 同 `@vitest/coverage-v8` **5.0.5**（唔再有 `forks.singleFork`）
  - 面板 WebTorrent **3.0.21**（core 早已 3.x；瀏覽器仍用 `dist/webtorrent.min.js`）
  - `@vitejs/plugin-react` **6.1.2** 配 Vite **8.3.5**（plugin-react 6 需要 Vite 8）
  - i18next **26.5.6** 配 `react-i18next` **17.1.9**（`initImmediate` 改 `initAsync`；`enableSelector: false` 保持 `t('nav.x')` 字串 key）

### 內部／CI
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.32**。
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.31 — 2026-10-26

### 修正
- 從源碼跑 `install.sh` 時，`pnpm install && pnpm build` 之後唔會再 overlay 已發布的 npm tarball。先前 overlay（同 `npm link --force`）會用 tarball 入面 bundled 嘅副本取代 pnpm 嘅 `apps/server/node_modules/ysk-server-core` workspace 連結。嗰個副本冇 nested `maxmind`、`@simplewebauthn/server`、`sql.js`、`playwright-core`、`webtorrent`，`ysk-server setup` 就 `ERR_MODULE_NOT_FOUND`。全新 `--from-source` 會保留 pnpm 樹。`--upgrade` 同面板自我更新仍會 overlay；而家會複製 tarball 所有 `node_modules` 項目，再跑 `npm install --omit=dev`，等 flattened 嘅 core 傳遞依賴可以喺 bundled 套件旁邊解析（同已發布 `ysk-server` package.json 嘅合約）。

### 內部／CI
- Dependabot 每週為 pnpm workspace 與 GitHub Actions 開分組的 minor／patch 更新（`.github/dependabot.yml`）。
- GitHub Issue 模板（錯誤／功能／安裝）與簡短 [CONTRIBUTING-ZH.md](./CONTRIBUTING-ZH.md)。倉庫已開啟 Discussions。
- Ubuntu **22.04／24.04／26.04** 安裝矩陣：PR 煙霧測試，加上每週／手動 `--plan minimal` 從源碼安裝。現有 Gates／Probe SSOT／Build & test 不變。
- Build & test 會跑 `pnpm test:runtime-deps`（用從源碼佈局解析每項 `ysk-server-core` 執行時依賴，並確認 publish flatten 有保留）。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.31**。
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.30 — 2026-10-25

### 安全
- 每週供應鏈檢查。新的高嚴重性 `happy-dom`（GHSA-834v-8h66-3h79／CVE-2026-33943 修補不完整，ESM 編譯器未淨化 import alias）用 `pnpm.overrides` 拉到 **21.0.4**。只影響開發（Vitest 環境）。20.x 沒有修補。
- `ip@2.0.1`（經 `bittorrent-tracker`）上游仍沒有修補版。Tracker 沒有用 `ip.isPublic` 做 SSRF 閘門。面板 DDNS 用自己的公網位址檢查。見 [docs/security/2026-10-25-supply-chain-ZH.md](docs/security/2026-10-25-supply-chain-ZH.md)。

### 依賴升級
- 直接依賴的次版本／修補：Vite **6.4.5**、`sql.js` **1.15.1**、happy-dom **21.0.4**。
- 覆寫：`ip-address` **10.7.5**、`happy-dom@>=17 <21.0.4` → **21.0.4**。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.30**。

### 內部／CI
- 發布工作流程的 npm CLI 為 **11.21.1**（仍是 11.x；Trusted Publishing）。Actions 維持 v4.4.0 SHA 釘死。
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.29 — 2026-10-18

### 安全
- 每週供應鏈檢查。1.1.28 之後沒有新公告。`ip@2.0.1`（經 `bittorrent-tracker`）上游仍沒有修補版。Tracker 沒有用 `ip.isPublic` 做 SSRF 閘門。面板 DDNS 用自己的公網位址檢查。見 [docs/security/2026-10-18-supply-chain-ZH.md](docs/security/2026-10-18-supply-chain-ZH.md)。

### 依賴升級
- 直接依賴的次版本／修補：Vitest **4.1.12**、`playwright-core` **1.64.1**、`sql.js` **1.15.0**、`@testing-library/user-event` **14.6.8**。
- 覆寫：nanoid 3.x **3.3.20**、`ip-address` **10.7.4**。tsx 的 esbuild **0.28.2**（Vite 維持 esbuild 0.25.12）。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.29**。

### 內部／CI
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.28 — 2026-10-11

### 安全
- 每週供應鏈檢查。新的高嚴重性 `source-map-js`（GHSA-68fv-2mgg-jv7q／CVE-2026-93749，索引 source map 偏移卡住事件迴圈）用 `pnpm.overrides` 拉到 **1.2.2**。只影響開發（Vitest 底下的 Vite／PostCSS／magicast）。
- `ip@2.0.1`（經 `bittorrent-tracker`）上游仍沒有修補版。Tracker 沒有用 `ip.isPublic` 做 SSRF 閘門。面板 DDNS 用自己的公網位址檢查。見 [docs/security/2026-10-11-supply-chain-ZH.md](docs/security/2026-10-11-supply-chain-ZH.md)。

### 依賴升級
- 直接依賴的次版本／修補：Vite **6.4.4**、`playwright-core` **1.64.0**、`happy-dom` **20.14.6**。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.28**。

### 內部／CI
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.27 — 2026-10-05

### 修正
- `install.sh` 完成橫額顯示實際安裝的 `ysk-server` 版本（CLI `--version`／npm 套件），不再寫死 `1.0.31`。
- JsonStore 按檔案內容合併另一個行程的寫入。粗糙檔案系統的時間戳可以在兩次寫入之間保持不變；只看 mtime 會在下一次 persist 丟掉另一個行程的資料列。

### 改進
- 支援的安裝目標：Ubuntu **22.04／24.04／26.04**（Debian 仍是盡力支援）。26.04 是一次 recommended 方案安裝後列入，不是完整 LTS 矩陣。

### 安全
- 供應鏈維護。Vitest **4.1.11** 與 Vite **6.4.3** 清掉開發伺服器公告（Vitest UI 遠端程式碼執行、Vite `server.fs.deny` 繞過、`@vitest/mocker` 讀檔）。`pnpm.overrides` 把 `brace-expansion`、`nanoid`、`ip-address` 拉到已修補版本。`esbuild` ≤0.24.2 隨 Vite 6.4.3 離開依賴樹。
- `install.sh` 不再安裝未釘版本的 `pnpm@latest`，也不再 `npm install -g --force node-gyp-build`。pnpm 為 **9.15.9**（已有的 11.x 保留；不會裝 pnpm 12）。`node-gyp-build` 為 **4.8.4**。沒有 pm2 時安裝 **6.0.14**。
- GitHub Actions 的 `checkout`、`setup-node`、`pnpm/action-setup` 釘在 commit SHA（v4.4.0）。
- `ip@2.0.1`（經 `bittorrent-tracker`）上游沒有修補版。Tracker 沒有用 `ip.isPublic` 做 SSRF 閘門。面板 DDNS 用自己的公網位址檢查。見 [docs/security/2026-10-05-supply-chain-ZH.md](docs/security/2026-10-05-supply-chain-ZH.md)。

### 依賴升級
- 直接依賴的次版本／修補：`ws` 8.22.0、`playwright-core` 1.63.0、`maxmind` 5.0.7、`sql.js` 1.14.2、`tsx` 4.23.15、`react-router-dom` 7.18.4、TypeScript 5.9.3、`@simplewebauthn/server` 13.3.3、面板 WebTorrent **2.8.5**（仍是 2.x）、Vite 6.4.3、Vitest 4.1.11、pnpm 9.15.9。
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.27**。

### 內部／CI
- `.github/workflows/release.yml` 在標籤 `v*.*.*`（以及該標籤上的 `workflow_dispatch`）用 npm Trusted Publishing 發布。沒有 `NPM_TOKEN`／`NODE_AUTH_TOKEN`。`setup-node` 不設 `registry-url`（該輸入會注入 repo token）。發布腳本丟掉注入的 token，發布維持 GitHub OIDC。手動的 `scripts/publish-ysk-server-npm.sh` 沒有改。
- README 只保留最近三個版本。更早的紀錄在本檔。

## 1.1.26 — 2026-08-24

### 新功能

- NEAR instance page: form for pool name + owner fills `create_staking_pool` (real public key). After the pool exists, **Set account_id** writes only that field on `validator_key.json` (confirm = instance id). Never signs the factory tx, never wallet connect, never touches `secret_key`. CLI: `ysk-server validators near-account --id --pool-slug S --confirm [--restart] [--execute]`.
- Cosmos instance page: form fills **gaiad v28** `validator.json` + `create-validator validator.json` (amount, moniker, `--from` + consensus pubkey). Copy only — the panel does not write `priv_validator_key.json` and does not broadcast. Gas stays `0.005uatom`. Hub docs still show flags; those fail on this node.
- ETH instance page: Lighthouse CL gets a copyable `lighthouse vc --beacon-nodes` example. Other CLs: copy the beacon URL only. Compose still has no VC.
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.26**.

### 修正

- Cardano playbook: public advertise is the pool registration certificate, not `topology.json`. `topology.json` `localRoots` is for your own block producer.
- Avalanche playbook: P-Chain registration uses NodeID + BLS, not the server IP.
- Solana playbook: creating a vote account does not make this `--no-voting` process vote.
- NEAR Set account_id confirm shows the real `{pool}{factory}` account, not a `{pool}` placeholder.
- Cosmos amount accepts `1atom` (= 1 ATOM). A bare `1` is 1 uatom. Copy is disabled until the JSON/command is filled.

## 1.1.25 — 2026-08-22

### 新功能

- Cron: in-place edit / disable / enable / run / adopt for live host crontab lines (`source=host`). Not `installCrontab`. Confirm dialogs use `data-confirm`.
- Validators: instance page lists next steps after the node is up. Copyable public identity for NEAR (stake public key + factory + `create_staking_pool`), Cosmos (consensus pubkey + `create-validator`), Avalanche (NodeID + BLS). ETH shows localhost beacon URL (no validator client in compose). Solana shows `getIdentity` pubkey (`--no-voting`). Honest copy: Sui/Aptos are fullnodes; Polkadot has no `--validator`; `validator-ready` is disk only. CLI: `ysk-server validators checklist --id` (read), `rewrite-compose --id [--execute]`, `compose-write --file`, `software`, `pull`, `leftover-remove`, `stats`.
- Cron: `ysk-server cron update --id` patches managed job fields (same as panel PATCH). Host crontab CLI already had edit/disable/enable/delete/run/adopt.
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.25**.

### 改進

- Locales: operator strings and About-tab guides for all 13 languages. zh-HK stays Hong Kong written Chinese. Product names (Docker, Compose, RPC, WireGuard, chain names, …) stay English. Do not machine-translate zh-HK via zh-TW.

### 修正

- NEAR / Cosmos advertise **host** P2P port in `public_addr` / `external_address` (not the container listen port). Rewrite compose on older instances.
- Cosmos `create-validator` template gas matches the node (`0.005uatom`).
- Staking command rows wrap instead of a single nowrap line.

## 1.1.24 — 2026-08-22

### 新功能

- Host WAN DDNS: panel DNS tab, `ysk-server dns ddns`, `/api/v1/dns/ddns`. Cloudflare upsert, RFC 2136 nsupdate (remote needs a TSIG key file under the data directory; secret never on argv), local PowerDNS `managedBy=ddns`. Probe is detect-only. Update now can force republish. Scheduler is in-process (not crontab). Empty or private IPs are never published. Publish needs root + `YSK_EXECUTE=1`.
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.24**.

## 1.1.23 — 2026-08-21

### 修正

- NEAR (and Cosmos) compose: escape `$` so Docker Compose does not interpolate `$PUB` / `$TRUST_*` before the container shell runs. Match `pids_limit` with `deploy.resources.limits.pids`. RAM+CPU overlay also matches `deploy.resources.limits.cpus`.
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.23**.

## 1.1.22 — 2026-08-20

### 改進

- Validator wizard: RAM below the chain cap no longer disables Install. Confirm by typing the node id (`acceptLowMem` / `--accept-low-mem`). The warning stays visible.
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.22**.

## 1.1.21 — 2026-08-20

### 新功能

- Public `/legal` pack: Terms of Use, Privacy Policy, Disclaimer (official English + Hong Kong written Chinese; English controls). Login footer and Support links. Root MIT `LICENSE`.

### 改進

- After a successful panel self-update, a confirm dialog reloads the SPA so the new UI loads.
- Cardano producer attach uses drag-and-drop fields for KES, VRF, and opcert.
- FTP service overview actions stay on one row (Stop / enable FTPS no longer wrap).
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.21**.

## 1.1.20 — 2026-08-20

### 改進

- Cardano: attach KES / VRF / opcert on the instance page and restart as a block producer via official `CARDANO_BLOCK_PRODUCER` merge mode. Cold keys refused. Keys on disk under `keys/`, not in `instances.json`. Clear data keeps keys; delete instance removes them. Switch-network refused while attached. Wizard stays relay.
- Official GitHub version list is newest-first with a `latest` field; wizard copy does not say the pin was tested.
- Container last-error strips ANSI and matches `unexpected argument`.
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.20**.

### 修正

- Lighthouse v8: drop `--disable-deposit-contract-sync` (clap fatal on v8.2.2).
- Nimbus: `--web3-url` → `--el`; checkpoint `--external-beacon-api-url`.
- Solana pin: `solanalabs/solana:v2.1.11` does not exist; use `anzaxyz/agave:v2.1.11` + `agave-validator`.
- Avalanche public-ip resolver `ifconfigMe` (opendns left Fuji at 0 peers). Compose injects host TZ so chain logs match the host clock.
- LogViewer keyword field no longer covers the first log line (form.css min-height).
- Validator wizard: RAM-short chains (NEAR 12g, Sui/Aptos/Sol 4g) showed a disabled Next with only a disk info banner. Warn in-body; do not freeze Next; Install still gates. Switching chain clears a stuck memory cap.

## 1.1.19 — 2026-08-20

### 改進

- Validator list shows live ↓/↑ from docker stats NetIO deltas (same pattern as BT).
- Official GitHub version picker on install and running instances; software tab shows image source and stale tags.
- Ops-stream dock maximize; compose YAML editor; staking NodeID/BLS cards; Docker inspect/log modals use full width.
- README What's new keeps at most three versions.
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.19**.

### 修正

- Cosmos Hub testnet: `[statesync]`-scoped enable (not `[blocksync]`), refuse InitChain if state-sync is off.
- Ethereum Hoodi: Lighthouse `v8.2.2` and EthStaker checkpoint `https://hoodi.beaconstate.ethstaker.cc/` (v7 InvalidSsz).
- NEAR: default memory 12g plus deploy memory limit; create-gate vs MemAvailable.
- Avalanche: `--public-ip-resolution-service=opendns`, image `v1.14.1` (Docker UPnP does not work).
- Ethereum / Sui / Solana: publish P2P UDP; Sui seed-peers + 8084/udp; EL/CL NAT without UPnP.

## 1.1.18 — 2026-08-20

### 改進

- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.18**.

### 修正

- Cosmos Hub testnet: Gaia `v28.0.0-rc0` plus official provider state-sync (launch genesis cannot InitChain on v23).
- Ethereum Hoodi: CL checkpoint `https://hoodi.checkpoint.sigp.io`. DNS failures show as last-error.
- Aptos: `ulimits.nofile` 1048576 (node requires 999999).
- NEAR: default and baked memory 8g with matching `memswap_limit` so the host cgroup still caps the container.

## 1.1.17 — 2026-08-20

### 改進

- Panel JSON (Docker inspect, PM2 raw, System snapshot, Agents, Redis, Security probe) uses a collapsible JsonViewer (Files token colours, no extra editor).
- Unified LogViewer: line numbers, severity colour, filter, wrap, follow-scroll, copy/download, next error. Validators, Docker, Logs, project logs, PM2 stream, Agents stderr, and install/ops live stream share it.
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.17**.

### 修正

- Cosmos Hub testnet: download official ICS `provider` genesis instead of empty `gaiad init` (InitChain panic). Seeds written into config and `--p2p.seeds`.
- Avalanche: `--state-sync-enabled` is not a v1.13.5 CLI flag. C-Chain `configs/chains/C/config.json` + `--chain-config-dir`.
- Ethereum Hoodi: CL checkpoint `https://hoodi.beaconstate.info` (ethpandaops SSZ was invalid).
- Aptos: compose `ulimits.nofile` 65536. Panic `ensure_max_open_files_limit` shows a nofile last-error.
- NEAR / heavy chains: default and baked `mem_limit`/`memswap_limit` 4g + `pids_limit` 4096. Compose ExitCode 137 is “Out of memory” even with empty logs.

## 1.1.16 — 2026-08-19

### 改進

- Panel self-update dest regression: `latestVersion` is not copied from current (1.1.14 → 1.1.15).
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.16**.

### 修正

- Validators: a running node with RPC not ready is `rpc_wait`, not Error (`Unexpected end of JSON input`). Bitcoin cookie Basic auth. Created / missing containers are not labelled Stopped. Restarting shows last-error and restart count.
- Avalanche: image entrypoint `/avalanchego/build/avalanchego` with flags only (PATH has no `avalanchego`).
- Cosmos Hub: `gaiad start --minimum-gas-prices=0.005uatom` so init-then-start does not crash-loop.
- Ethereum reth/geth: `--http.api eth,net,web3` (engine stays on authrpc + JWT).
- NEAR / Sui / Aptos / Solana: default `mem_limit: 8g` when the wizard leaves memory unlimited. OOM/`Killed` shows “Out of memory”.
- Sui testnet pulls `mysten/sui-node:testnet-v1.78.0` (not missing `mainnet-v1.44.2`). Writes `fullnode.yaml` + genesis.blob.
- Aptos RPC host port defaults to 18080 and skips ports already listening (`ss -lnt`), so it does not collide with Apache on 8080.

## 1.1.15 — 2026-08-19

### 改進

- FTP home preview snaps back to `…/homes/user` when the username is illegal, instead of keeping a truncated valid prefix (`qa` from `qa ftp!`).
- Apt Apply confirm says “high-risk” only for high/critical/kernel packages. Medium + approval uses “Upgrade {{name}}?”.
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.15**.

### 修正

- Panel self-update ConfirmDialog dest uses `latestVersion` (same as the status card). 1.1.14 copied a stale current version (“1.1.13 → 1.1.13”) while overlay still pulled latest.
- Validator wizard: after Install ConfirmDialog closes, the wizard stays clickable (stacked modal no longer leaves `pointer-events: none` + `#root` inert).
- Validator install: parse `docker compose ps --format json` as an array or NDJSON. Compose up success is no longer reported as “containers did not stay running” on Compose 2.29+. Brief restarting is retried before fail.

## 1.1.14 — 2026-08-19

### 改進

- Host browse “Clear cookies” opens ConfirmDialog (same density as close session).
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.14**.

### 修正

- FTP create: invalid username (`qa ftp!`) shows an inline Field error and disables Save. Home path no longer silently rewrites illegal characters.
- Galera wizard: local/peer/third-node hosts validate live (IPv4/IPv6 or hostname). Generate plan stays disabled on garbage (`not an ip!!`). Cluster create/patch reject the same values.
- Updates package row Apply exposes `data-confirm` on the trigger and names the package in ConfirmDialog (panel self-update already did). Batch “update selected” and overview apt Apply match.

## 1.1.13 — 2026-08-19

### 改進

- E2E-11110 pages: Files restore confirm, FTP home path, email mailbox/alias validation, backups one conclusion per run, protection ban census, DNS missing-`dig` is not NXDOMAIN, VPN QR + CIDR checks, updates self-apply confirm, PHP ini save locked until probe.
- Sidebar includes `/cluster`. `/agents` stays out of the feature grid (deep-link only).
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.13**.

### 修正

- Validators: compose `command` matches image ENTRYPOINT (Bitcoin no longer doubles `bitcoind`; Avalanche includes `avalanchego`). Cardano image is `ghcr.io/intersectmbo/cardano-node:11.0.1`. Gaia bind-mounts are writable. Install success follows container health, not `compose up` exit 0. Mithril snapshot is off unless written into compose.
- Docker: probe host ports before `run`; bind-fail leftover of the same name is removed; start/restart succeed only when Ports/Networks actually attach. Optional command/entrypoint. Destructive buttons expose `data-confirm`.
- Nginx/SSL: managed conf keeps `listen 443` when cert files exist. After Let's Encrypt, rewrite SSL into managed conf so a later sync does not overlay a :80-only template. Invalid `server_name` and empty root/upstream are rejected.
- Identifiers: project names, FTP users, SQL names, IPs/CIDR, nginx `server_name`, mailbox local-part share `packages/shared/src/ident.ts` on both panel and API.
- Panel lists: empty search is not the first-install empty state. KPI chips stay on the unfiltered total. ConfirmDialog names the target. Ops results stay on the tab that ran them. Native English required bubbles are off (`noValidate`) with inline locale errors.
- Public files open the live hostname (HTTPS when the cert is on the vhost). BT Tracker magnet placeholder stays `magnet:?xt=urn:btih:…`.
- VNC start writes the short hostname into `/etc/hosts` and retries. Galera plan rejects invalid IPs.

## 1.1.12 — 2026-08-18

### 改進

- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.12**.

### 修正

- Export the staking playbook from the browser shared entry so the Vite panel build includes About-tab guides. 1.1.11 npm used a stale embedded UI after that build failed.
- `publish-ysk-server-npm.sh` now exits if the web build fails, instead of packing the previous `apps/web/dist`.

## 1.1.11 — 2026-08-18

### 新功能

- Validators About tab is the staking playbook SSOT: overview table plus per-chain steps. Official HTTPS docs only. The panel never connects a wallet or stores keys.
- Avalanche instance page shows NodeID and BLS proof of possession after RPC answers (needed for Core / P-Chain registration).
- Wizard summary (validator-ready or mainnet) and instance detail link to `/validators?tab=about#stake-{chain}`.
- Bitcoin is documented as not proof-of-stake.

### 改進

- Official links updated after docs moves (Avalanche Builder Hub, Cardano SPO, Anza Agave, Polkadot set-up-validator, Cosmos Hub validator-setup).
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.11**.

## 1.1.10 — 2026-08-18

### 改進

- E2E-1119: mainnet ack copy names disk and slashing in plain language. About tab compares Minimal / Pruned / Validator-ready / RPC. Wizard step 3 links to that table.
- `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.10**.

### 修正

- DNS start/restart still runs `verifyAfter` when lifecycle returns HTTP 422. The result card headline is the bind/journal line (`0.0.0.0:53` / in use), not only “failed”.
- Validator wizard Install stays enabled after the mainnet ack (Docker probe unknown no longer locks the button). Clicking Install opens a ConfirmDialog; mainnet requires typing the node id.
- Health badge on `/dns` tools shows “not running” instead of “—”.

## 1.1.9 — 2026-08-18

### 改進

- E2E-1118: `data-confirm` on files trash, email domain delete, cron pending delete, migrate orphan delete, protection ban, services/nginx/docker lifecycle. Validator leftover table always shown (empty copy). Auto-clear checkbox shows threshold + candidate and uses `data-confirm=AUTO-CLEAR`. Orphan homes list `entryCount`. Confirm titles include stop detail / full path.
- Product `ysk-server@1.1.9` bundles workspace shared/core. npm `ysk-server-shared` and `ysk-server-core` ship the **same version (1.1.9)**.

### 修正

- Official `install.sh` overlay now copies dest `package.json` from the npm tarball (1.1.8 CLI overlay left dest at 1.0.30).
- `/cluster` is a real cross-engine overview (planned/applied table + four engine links). It no longer 302s to Redis.
- Agents KPI: zero live agents shows **no agents online**, not **timeout** from a stale fleet row.
- Protection: actionable-IP header is secondary (not a danger button). Ban rows open ConfirmDialog and expose `data-confirm`.
- Services matrix: UFW has no start/stop/restart (`ufwNoLifecycle`). Other stop/restart use ConfirmDialog + `data-confirm`.
- Panel stop: when sshd is not enabled on boot, confirm copy states there may be no SSH rescue path. DNS start verify-after fail surfaces the journal on the result card, not only “failed”.

## 1.1.8 — 2026-08-18

### 改進

- E2E-1117: confirm titles, Nginx cache purge confirm, Docker engine stop as edge, files trash type-to-confirm name, PowerDNS fail card + heal, VNC idle hostname copy, cron tab pending count, CDN apply-failed KPI, `/cluster` engine switcher, project “Create system user”, migrate inventory links, validator wizard profile hints + default-Minimal disk copy, Modal focus trap + `#root` inert, timestamps default to host zone with `UTC±n`.
- Product `ysk-server@1.1.8` bundles the current workspace shared/core. Independent npm libraries stay **1.1.0** unless published separately.

### 修正

- Overlay now copies dest `package.json` so the installed package version matches the CLI (`1.1.8`), not a leftover dest version.
- Leftover-scan execute notes only mention vsftpd/Dovecot TLS when those findings exist. Active units are not told they “cannot start”.
- Agent runtime “activating” uses `ActiveEnterTimestampUSec` / `NRestarts` / `SubState`. A 5-minute stall or crash-loop is **stuck**, not forever starting.
- First paint: backups / validators / Docker no longer flash `0` / `—` / empty before the first load. Docker delete removes the row immediately.

## 1.1.7 — 2026-08-18

### 新功能

- Validators Software tab (`stack`, `?tab=software`): Docker Engine status plus pinned client images; pull is allowlisted and streamed.
- FTP listen scope `localhost` | `public`. New installs bind loopback. Public cleartext start needs typed `PLAINTEXT`. One-click Enable FTPS picks the first issued cert.
- Panel self-update apply can stream overlay steps (download / verify / write) in the ops dock. systemd restart still drops the stream — that is expected.

### 改進

- E2E-1116: validator wizard disk copy, install titles, leftover cleanup, rewrite-compose, migrate inventory layout, cron pending-stale hint, 2FA/password disabled titles, services stop as danger, browse clear-session, agents activating>5m as failed + journal, project pending-OS row exits, BT leftover hashes clickable + unset announce-host warn.
- Product `ysk-server@1.1.7` bundles the current workspace shared/core. Independent npm libraries stay **1.1.0** unless published separately.

### 修正

- Validator disk `usedBytes` is `du` of the validators root, not the whole filesystem Used column.
- Fresh nodes: RPC not ready is **starting**, not error. List no longer shows remote GitHub tags as upgrades. Avalanche compose passes flags only (no duplicated ENTRYPOINT binary).
- Panel clocks default to the host timezone from System (`timedatectl`). Metrics `top` no longer uses the browser zone.
- Self-update no longer toasts leftover-probe / npm-channel notes as apply failure. `GET /updates/self` stays HTTP 200 when the channel check fails. Leftover probe is skipped on apply.
- VNC `/etc/hosts` write matches the short hostname (not an FQDN grep). Idle (0 accounts) hostname banner is info, not a session-fail alarm.
- `/cluster` treats a running service as installed even when `softwareVersions` lags.
- Updates package card shows unevaluated risk as — when OSV was not scanned (not `0`).
- PowerDNS start shows an ops result; bind clash notes point at Heal bind. Zone apply when DNS is down links to the tools tab.
- Public-files header splits live vs draft server name and can discard the draft.
- CDN failed apply shows a reason on the row (or “no stored reason”).
- Backups files tab shows a loader instead of flashing “0 / none”.
- Network `lo` is “always on”; service matrix tab count matches the header unit list.

## 1.1.6 — 2026-08-17

### 新功能

- Backup delete moves the archive to a 7-day recycle bin (`dataDir/backups/.trash`) instead of unlinking. Restore, permanent delete, and empty-trash stay on `/backups`.
- Redis install generates a `requirepass` (shown once). Already-installed empty-password Redis has an explicit generate-and-apply control — probes never invent a password.
- VNC create probes hostname resolution. A ConfirmDialog can append `127.0.1.1 <short> [fqdn]` to `/etc/hosts` (EXECUTE + root). Start-after-create stays off until the name resolves.

### 改進

- E2E-1115 (UX115-001–055): nginx/apache stop names site counts; email domain delete lists mailbox/DNS/alias counts; BT leftover hashes listed on the Tracker tab; project overview can provision the OS user; `/cluster` lands on an installed engine (not a missing MySQL tab); planned clusters show created time + “not applied” and can drop 7-day-stale plans; leftover `public-files-*` nginx on `/system` can be removed (000-default stays unused); footer links “new version x.y.z” to `/updates`.
- Product `ysk-server@1.1.6` bundles the current workspace shared/core. Independent npm libraries stay **1.1.0** unless published separately.

### 修正

- PowerDNS start re-probes health; a crash-loop is not toasted as success.
- DNS health notes are localized. When `dig @server` is unavailable, lookup does not pretend the system resolver is that server.
- CDN sites persist last apply time and error (failed/partial).
- OpenClaw badge follows systemd (`activating` / `failed` / `inactive`).
- Docker list reconciles inspect Status vs State (exited hello-world is not “running”).
- Email health 20/100 after DNS-only is labelled partial, not a full green score.

## 1.1.5 — 2026-08-17

### 改進

- Tab aliases (`processes`, `ipacl`, `maintenance`); Files/Email KPIs; host-timezone clocks; backups destructive actions under More; process checkboxes skip the control plane; whitelist 5s undo; operator cap denominator is factory-grantable.

### 修正

- Panel self-update no longer toasts raw `Failed to fetch` after a successful apply. systemd restart waits until the HTTP 200 has flushed; inventory reload ignores browser disconnects during the bounce.
- E2E-1114 (UX114-001–050): GeoIP stale yes/no, ban confirm on top-IP and batch, public-files header uses live nginx server_name, updates/readiness/migrate header tones stay honest, network link-up i18n, service alias boot label, engine version trim, Redis DB option spacing.
- VPN peer conf stays masked until reveal; download writes the real .conf. Cron create prompts install-to-crontab. Project overview/delete probe live HOME. sshd not-on-boot header + enable. Redis no-password on /services and dashboard. Undeployed project wording unified with Isolation links.
- E2E-1114-02 (UX114-051–078): Docker logs wait before empty copy; validators/CDN/VNC/VPN do not paint 0/empty while loading; WireGuard peer add/delete syncs without restarting the server; VNC header uses dpkg; backup header uses latest archive; GeoIP freshness is no-db/stale/current; public listen + no 2FA is a dashboard warning.

## 1.1.4 — 2026-08-16

### 新功能

- Validators list can delete a node (type the instance id). CLI: `ysk-server validators delete --id … --confirm --execute`
- Docker compose stacks have Delete; container / image / volume / network delete asks for the name first. Validator stacks also remove the validator instance
- Delete and prune on Validators / Docker require typing a confirm token (`PRUNE` or the instance id) before they run
- Docker Compose tab is just the project table — no “open validators / no YAML upload” card
- Docker pull / create volume / create network open as modals, same as Run container

### 改進

- E2E-1113 (UX113-001–150): confirms, last-edge drain/delete, timezone clock + browser-TZ warning, metrics TERM/KILL confirm, honest headers, localized EXECUTE/Root/draft/normal
- Single-admin 2FA copy matches readiness; SSH tab badge is login keys; HA banner names the engine; PM2/SSE glossary
- Validators empty state is copy only — CLI lives in the feature / CLI docs, not a “copy command” block on the page
- Validator list: network named testnet/mainnet is not shown twice; runtime status uses locale strings (Stopped / 已停止)
- Validator detail modal is sectioned (status, access, updates, network, maintenance, danger) with real padding; network/policy use chips, not a raw text box
- Review sheets (wizard summary, DescriptionList, fact cards, system/ops/SSH facts) are a white row/card layout — no more gray dump boxes
- Docker prune type column, logs empty copy + follow, compose empty description, single-option volume/network driver as read-only
- Confirm before deleting a VPN peer, installing a validator, enabling auto-clear, revoking a file share, and removing a DB registration (still no DROP)
- WireGuard client private key is masked until shown; timestamps can show UTC offset
- VNC: XFCE disabled until installed; browse/connect disabled when stopped; extra actions in More
- `/cluster` still toasts and now lands with a banner on the MySQL cluster tab

### 修正

- Validator compose bind mounts are one quoted YAML scalar (`"/host:/data"`). Quoting only the host path broke `docker compose` (`did not find expected '-' indicator`)
- Docker run “Never” restart policy is sent as `--restart no` (it no longer falls back to `unless-stopped`)
- Restarting containers show Stop, a localized status badge, and a restart count
- VPN / VNC one-click install refreshes the page probe (no more stuck “not installed”)
- Project delete dialog interpolates the project name (`{{name}}`, not raw `{{v0}}`)
- Email deliverability pack persists health checks and shows score as `n/100`, not “pack 20”
- Network UP count uses operstate (docker0 DOWN is not counted as UP)
- SSL header cert count matches the table (panel TLS stays a separate hint)
- VNC create is partial when the account is saved but display start fails; hostname errors are readable
- VNC delete reports failure when `userdel` leaves the Linux user
- FTP `failed` is localized; vsftpd failed badge is “啟動失敗”
- GeoIP “stale” uses the newer of last success and MMDB mtime
- Backup restore preview counts are the real tar listing (shown N of total)

## 1.1.3 — 2026-08-16

### 改進

- Docker page redesigned: install-first overview, status cards, and selection-first pull / run / prune / settings (no more typing `PRUNE` in the panel)
- Docker last tab matches System: 說明 / About via the shared page guide (not a prose 關於 dump)
- E2E-1111-02/03/04: brand names stay English (PM2, WireGuard, SSE, Linktree); no raw `runtime.pm2.*` / `common.required`; vsftpd failed banner matches live listen flags; users/DNS/validators/system no longer flash false 0/down/off; `/cluster` announces redirect; panel restart and suspect-IP ban confirm; orphan-home delete labels include the path
- Isolation deep-links, Node LTS-first chips, LE buttons include hostname, WebDAV disable gated, updates header stats stay stable, backup verdict unified, MySQL version parsed, `/ssl` shows panel LE, MySQL `?tab=cluster` works, health keys localized
- Remaining UX111-087–200: one BT stop + listen/port labels; DB registered vs host; Redis SCAN hint; SSL buttons name the domain; certbot uninstall danger; network lo/default-route titles; cron install preview + edit; logs auto-query; protection auto-ban gates; browse Chrome/egress honesty; search short-query threshold; Java rebuild-from-host; Apache leftover filter; notification dedupe; SSH step cards; VPN open-but-stopped; PM2 notes localized
- One 24-hour timestamp formatter (`YYYY-MM-DD HH:mm:ss`); disabled buttons always have a title; software-plan counts are labelled as OS packages, not service-matrix units

### 修正

- Validator wizard / table show English chain and network names (Ethereum, NEAR, Sui, Hoodi…) from a catalog SSOT — they are never machine-translated
- Docker / Compose stay English in every locale (no more “stevedore” / “撰寫” / “作曲する”)

## 1.1.2 — 2026-08-16

### 改進

- Docker compose empty state explains there is no YAML upload; run modal exposes ports / env / volumes
- Validator wizard step labels, disk estimate, copy-CLI, auto-clear risk
- Protection suspect counts split listed vs actionable; CF Under Attack on/off share the same zone gate
- Login remounts on language change; dashboard loading no longer stacks three 載入中

### 修正

- Panel self-update no longer restarts systemd before the HTTP 200; a dropped connection is treated as restart, not `Failed to fetch`
- Docker actions stay disabled until Docker Engine is installed; prune always needs `PRUNE`
- Validator chain / network / Beta / RPC / Pruned names stay English; wizard install is blocked without Docker
- CDN chip interpolation (`statOnline` / `statDraining`) and locale date format
- `metrics.batchTerm` no longer translates TERM as 學期 / 学期

## 1.1.1 — 2026-08-16

### 改進

- GitHub and npm product READMEs redesigned (hero, badges, screenshots, install path)

## 1.1.0 — 2026-08-16

### 新功能

- Docker engine page `/docker` + `ysk-server docker` (install via apt `docker.io` + compose v2; containers, images, volumes, networks, Compose, prune, safe daemon.json)
- Validators (Beta): panel `/validators` + `ysk-server validators` for L1 nodes — Phase 1 (ETH, AVAX, NEAR, ADA) and Phase 2 (BTC pruned, Cosmos Hub, Sui, Aptos, Polkadot, Solana heavy). Non-custodial. Mutations need `YSK_EXECUTE=1`
- Validator upgrades health-check and roll back to the previous image/tag on failure
- Cardano Mithril one-click snapshot restore (`validators mithril`)
- Ethereum EL×CL matrix: Geth / Nethermind / Reth × Lighthouse / Prysm / Teku / Nimbus

### 改進

- Panel honesty for UX39-001–254: confirms, titles, probing skeletons, tab aliases, geo/MMDB gates, PASV public IP, bound TLS cert on project HTTPS, sshd enable-on-boot, HA banner localisation
- 13 locales filled for recent keys; zh-HK stays written Chinese; product names stay English
- `ysk-server fleet` documented as the top-level alias of `agents fleet`

### 修正

- SFTP batch stdin uses a real newline (`printf` + ANSI-C quote); backup remote password path uses the same helper
- Panel TLS status reports the real listen host (`0.0.0.0` stays `0.0.0.0`); bootstrap self-signed cert is labelled; CLI probes `ss`
- Process table cannot TERM/KILL PID 1 / init / systemd; backend already refused PID 1
- Saving “require 2FA” is disabled until the actor has TOTP enrolled; settings API refuses the policy otherwise
- vsftpd start is disabled when `listen` and `listen_ipv6` are both YES; form shows live file values and one-click IPv4-only
- Project web stats no longer fall back to the host-wide `/var/log/nginx/access.log`
- Git `git -c safe.directory=…` is parsed as read-only (value token is skipped)
- CDN loopback origin is rewritten or refused on a remote edge; online + `baseUrl` does not inherit leftover root SSH
- Request-rate “/ min” uses a 60s window (not a growing buffer)
- Production readiness leftover findings are one item each (CLI / Apache / vsftpd)

## 1.0.39 — 2026-08-15

### 改進

- Footer shows live panel version; global search is debounced; page tabs wrap and keep aliases
- SSL renew on the cert table; dates use the UI locale; `/approvals` goes to Security
- Support page copies a diagnostic summary; operator factory role shows a high-risk write warning (caps unchanged)
- GeoIP freshness is n/a when no MMDB exists; metrics alerts text is translated

### 修正

- Project Git: pick branch/tag from `git ls-remote` (no EXECUTE); `git -c safe.directory=<repo>` so root can read a project-owned tree; `GET …/git/diff` + CLI `projects git diff`
- Nginx conf preview does not turn `set_real_ip_from` CIDRs into ban links; empty project domain reads `server_name` from the conf (including `localhost`)
- Protection / fail2ban / intel will not one-click ban the host egress IP, the current login IP, or ignoreip; fail2ban can suggest those IPs for the panel ignoreip file
- Panel HTTP hits are shown as panel traffic and do not raise the threat score; live process table drops the sampling `ps` row
- zh-HK systemd install copy keeps `/etc/systemd/system` and `daemon-reload` in English
- Disable panel HTTPS, remove a software pack, and delete the default route require a confirm phrase; pack remove is disabled when nothing is checked
- Create VNC / MySQL replica / apply Outline is disabled when that engine is not installed; DNS apply is disabled without NetworkManager
- Unknown panel paths show a 404 (not a silent dashboard). `/php-fpm`, `/opendkim`, `/shadowsocks`, `/ask` redirect to the real page; `/agents` is the fleet page again
- Service cards open `/vpn?tab=wireguard|openvpn|outline`
- Schedule `lastRun` is seeded from last inventory / backup / DNSBL / GeoIP; a manual scan updates the job
- 2FA policy save does not require TOTP when this account has no 2FA
- BT announce rejects a short hostname (`demo-server`); prefers FQDN (`hostname -f`) or a usable IP
- Apache “Global settings” works from any tab; Logs empty query says “no rows in this window”; `?tab=help` maps to About
- `crontab -l` is read-only; Files `/` normalizes to `.`; SFTP-only users are not tested with `scp`
- CDN apply rewrites loopback origin with bind IP; implicit `sshUsername=root` is not treated as SSH when a fleet/base URL is present
- doctor / readiness `--help` stay help; leftover Apache copy no longer claims the stock site is on public :80

## 1.0.38 — 2026-08-15

### 修正

- `update --help` / `update help` print usage and do not run a version check
- `backup status` lastRun no longer treats every English note as a skip (`n1252` was empty, so `startsWith('')` matched all notes)
- `cmd leaf --help` prints that leaf’s usage (`email send`, `ssl issue`, `users delete`, `backup restore --target`)
- Self-update notes warn about a leftover `~/.npm-global` CLI (does not delete it)
- Read-only leftover probe (`ysk-server hosting leftovers` + readiness): Apache default site, missing nginx catch-all, failed vsftpd, Dovecot TLS to a missing cert. Overlay still does not rewrite those host files
- Firewall / fail2ban header chips use panel i18n (`active` / `installed`), not a server `activeLabel` that stays in the last request language
- Panel `Accept-Language` keeps ja/ko/fr/… (no longer forced to zh-HK)
- VPN “engine not installed” / “server not listening” alerts are translated (13 locales)
- Service exposure no longer treats UFW `inactive` as active (`/active/i` matched the substring); VPN cards pass whether the engine is installed
- BT Tracker “Torrent N” counts the library/share list; leftover tracker announces are a warning, not a fake row
- Global search does not flash “no results” before the query finishes
- Create-project version chips show the offline fallback immediately, then swap in discovery results
- BT Tracker add-torrent modal, extra-tracker tab, and library list restyled: no native file-picker chrome, sectioned add flow, tracker card with empty state
- BT library can seed files that already exist (no dead-end 「已有同名項目」); empty dest shows 下載中 not 檢查中; Start stays disabled until the dest conflict is resolved
- Project Git: optional repo URL + branch on create (no clone / no empty goLive), panel branch or tag field, confirm before first clone or remote change, Files `?path=` follows the query, quieter `pm2 delete` when no app, header warns when Node fell back to `/usr/bin/node`
- Page tabs no longer show a leftover vertical scrollbar (horizontal overflow uses the arrow buttons)
- Create / edit user language lists all 13 panel locales (not only zh-HK)
- Project Git control: live status (dirty / behind / shallow / detached), classified errors, pull blocked on Files edits, `.env` restored after sync, fetch / checkout / reset, commit log; CLI `projects git status|log|fetch|checkout|reset`
- Project Git auth: encrypted HTTPS token, per-project SSH deploy key, pinned `known_hosts` (no silent `StrictHostKeyChecking=no`); token never stored in the remote URL
- Project Git inbound hook: `POST /api/v1/hooks/git/:id` with HMAC or `X-YSK-Git-Hook`; enable/rotate/disable from the App tab; full URL + copy; other-branch pushes skipped; operator pastes the URL into GitHub/Gitea/GitLab (not Slack)
- Control-plane backup Preview lists the archive (`tar -tzf`); it no longer looks up a project row
- Backup “Test destination” uses the unsaved form (does not persist)
- CDN node probe classifies timeout / DNS / refused / TLS instead of only `fetch failed`
- Redis cluster peer bundle README is Redis (not Galera / MySQL)
- Dry-run cluster push notes no longer display as “system change is off”
- Remote DB hosts have Test connection (TCP); migrate inventory lists leftover `/home/ysk-server-<uuid>`; panel / CLI `migrate orphan-homes` deletes only with confirm + EXECUTE
- Cluster wizard can paste a `/agents` fleet session id (non-SSH path)
- Backup SFTP test uses the saved outbound identity (same as `backup all`); form can pick the identity; missing key/password is not shown as EXECUTE-off
- Remote SFTP push `mkdir -p`s the dest dir and copies the SQL sidecar next to the tar
- `db-cluster create --kind postgres-replica` infers `--engine postgres`; postgres probe runs as `postgres`
- CDN apply does not invent `root@publicIpv4`; loopback origin is rewritten or refused on a remote edge
- Login authorized_keys can target an existing Linux user with 0 projects; SSH key test treats nologin as PASS
- `software get postgresql` treats an active unit as installed when `postgres` is not on PATH

## 1.0.37 — 2026-08-15

### 新功能

- BT Tracker library: upload a `.torrent` (or magnet), pick a Files folder, download or seed with in-process **WebTorrent** (no extra client)
- Extra Trackers tab: operator-managed announce list used when downloading and seeding (empty by default; never a canned public list)
- Torrent tab redesigned as a progress library (not a hash admin table)

### 修正

- Store merge no longer resurrects a project or cron row another process deleted
- `backup status` lastRun uses `ok` / `results` (a successful `projects backup` is not “0/0 failed”)
- `backup all` treats YSK_EXECUTE blocks as failures, not “all skipped / success”
- `tar -tzf` list-only restore preview is read-only (no EXECUTE)
- `backup restore --target` can extract into the project home or public files root
- Control-plane archives on `/backups` offer Preview only (not project 還原網站 / 完整還原)
- `notifications create|send|…` exits 2; only `list` exists (no invented Slack/webhook)
- `cmd --help` shows that command’s help, not the global page; CJK command names get an English-only hint
- Postgres provision notes redact `PASSWORD '…'`
- VNC password failure rolls back a newly created Linux user
- Global search falls back to the project list so a name like `hello` is found
- Readiness export is an authenticated attachment (`GET /api/v1/readiness/export`)
- WebDAV disable/reissue persist and surface a mismatch if the write did not stick
- VPN add-peer failures stay on the page (not silent)
- API key delete asks for confirm; SSH private-key modal X closes without treating the key as saved
- Root-shell confirm is translated (no English default on zh-HK)
- Notifications feed can search, filter, and hide rows (session only — still no outbound channel)
- MariaDB host-only databases have a Register CTA; Node recorded-but-missing has an install CTA
- Firewall rows do not claim 公網 live when UFW is off
- DNS mail-zone CTA creates the zone when an IPv4 is known
- Dashboard failed chips sort first and say 前往處理; Email/FTP pages link Dovecot/vsftpd failures
- `install.sh --upgrade` warns about a leftover `/root/.npm-global` CLI
- Missing mail LE files write Dovecot `ssl=no` instead of pointing at absent paths
- Project backup dumps a SQL sidecar when `.db.env` is present (home tar still excludes secrets)

## 1.0.36 — 2026-08-15

### 修正

- CLI parses `--data-dir` / `--locale` (space or `=`) before the command; `YSK_DATA_DIR` works; root uses `/var/lib/ysk-server` when that store exists
- `--help` never runs list/export/schedule/setup/serve
- `security sessions revoke-others` needs `--user`; API keys need `--name` (default scope read)
- CLI language defaults to English (`--locale` / `YSK_LOCALE`); command names stay English
- `dig` / Redis GET·KEYS are read-only (no EXECUTE)
- Create-project modal is opaque; CDN tab is not `站點 {{n}}`; fail2ban stop copy is honest
- Readiness export toast uses a real string; file names cannot contain `/`
- `defense ban --execute` without `YSK_EXECUTE` does not write a fake panel ban; `fail2ban-client status` / `ufw status` are read-only
- UFW deny while inactive is not `ok` (rules would not hit the kernel); probe lists `user.rules` as configured, not live
- Protection 「活躍封禁」and the 封禁 tab count are enforced bans only (no suspect-count badge; no fail2ban+panel double row)
- CLI and panel no longer clobber each other’s `ysk.json` (lock + merge) — CLI-created projects stay listed
- Deploy prunes orphan `ysks_*` nginx vhosts so a vanished project cannot shadow a live `server_name`
- `hosting postgres-provision` uses `postgres` peer auth (unix socket), not `psql -h 127.0.0.1` as root
- Rust scaffold / deploy defaults to `./target/release/<crate>` — missing `./app` does not write a 203/EXEC unit
- vsftpd apply does not enable TLS without a certificate; FTP CLI create no longer prints `password_plain`
- MariaDB→MySQL switch initializes an empty datadir and rolls back when the target unit will not start
- `ysk-server db databases|users` lists live `SHOW DATABASES` / `mysql.user` (no passwords)
- CLI `--limit` / `--offset` slices large JSON (`software list`, `updates inventory`, `host metrics`, `rbac audit`)
- Email health 10/100 without a probe is labelled **not checked**; project 更多 tab no longer greys the header as busy
- Public files suggests `files.<host>`; uninstalled `/services` rows have one install CTA
- Firewall services tab warns when UFW is off; uninstalled vsftpd/MySQL rows are marked 未安裝
- MariaDB / MySQL pages show live `SHOW DATABASES` names so a running engine is not “0 databases”
- DNS zone list offers a create-zone action for email domains that have no zone
- `runtimes install` / `hosting runtime-install` need `--kind`; software uninstall-preview needs a target
- Same-id store merge no longer clobbers another process’s TOTP or password; /security does not treat a failed TOTP load as 「未設定」
- Passkey register is disabled when the page is not a usable WebAuthn context; step-up is disabled until a passkey exists
- `/security` leftover English (change-password / fail2ban) is translated in all 13 locales
- SSH test-connection keeps the result in the dialog and a top-right toast; Strict preview is no longer hardcoded English
- `?tab=ssh&ssh=system` opens 系統 sshd (URL rewritten); unknown SSH slugs no longer silently stay as outbound
- SSH 「異常」 badges show `lastVerifyNote`
- Store settings merge no longer re-enables WebDAV or drops `last_backup_run` when another process persist()s
- WebDAV PUT is an empty 201; `/webdav/../` is 400; `/share/<token>` serves the file (not the SPA)
- `users delete` / `projects delete` / `nginx delete` / `ssl issue --domain` / `email send` / `dns zone --delete` / `dns records add` are real CLI
- Unknown Host/SNI hits a catch-all `default_server` (`ssl_reject_handshake`) instead of another site
- VNC password fails closed without `vncpasswd` on the EXECUTE path (TigerVNC hint); no-EXECUTE still writes account meta; VPN failures toast
- Cron `%` error explains crontab newlines; merge comments do not pile up; `cron status`.lastInstall follows last install
- `dns health` does not treat systemd-resolved `127.0.0.53` as a product nameserver
- `projects backup` updates `backup status`.lastRun; tarball excludes `.env` / `.db.env` and notes no SQL dump
- Postfix apply sets `virtual_mailbox_domains` and keeps the apex out of `mydestination`; Dovecot is not pointed at missing LE files
- Public files can turn autoindex off; hostname is a link; root terminal asks before opening a PTY
- Nginx catch-all owns `:80`/`:443 default_server` (unknown SNI is not hello); other `default_server` flags and leftover `ysk-*` / old `public-files-*` vhosts are removed
- Apache PHP backend stays on `127.0.0.1:8080`; stock `000-default` is disabled so `php.*` is not “It works”
- Security 「允許清單」 tab is labelled 工具權限 / Agent tools (`?tab=allowlist` still works)

## 1.0.35 — 2026-08-15

### 修正

- Role-policy editor asks before discarding unsaved capability edits; Save is disabled when clean
- Package quota chips use GiB labels; negative values are rejected
- Account security can change the sign-in password; Strict 2FA cannot lock the last unenrolled admin
- API keys stay named API (not 「介面」); default scope is read
- SSH public keys must be a real OpenSSH line; Strict apply stays off until PAM is ready
- VNC XFCE / viewer install banners list only their own packages
- journald vacuum copy is readable; Real IP CDN refresh needs a provider
- Host-browse iframe content is token-auth (not Bearer), so proxy pages render instead of “refused to connect”
- Bookmarks have a list drawer; no-sandbox / dangerous downloads need confirm
- VNC client / settings warn when noVNC or TigerVNC is missing

## 1.0.34 — 2026-08-15

### 修正

- fail2ban stop uses the shared lifecycle bar with confirm; ignoreip rejects `999.999.999.999`
- Let's Encrypt certificates show **issued**, not uploaded
- System cron jobs can be created without a project; invalid cron expressions are rejected
- Updates current/latest versions follow the live probe; same-version rows no longer draw `X → X`
- Kernel apply confirm mentions reboot; jail descriptions follow the UI language
- Isolation form no longer pretends 512M limits are already applied; bash needs confirm
- Remote backup fields disable when remote push is off
- `?tab=self` / `?tab=disk` rewrite to the real tab
- fail2ban banner no longer prints `UFW = UFW =`

## 1.0.33 — 2026-08-14

### 修正

- New-folder names cannot contain `/` or `\\` (UI + API `leafOnly`)
- `/services` cannot restart/stop missing units; start is not offered while running
- Cron copy no longer claims the cron daemon is missing when only the panel crontab is unsynced
- Updates page current version follows the live self-update probe; high-risk counts use the same inventory
- Email health probe stays on the health tab; relay host is required; hourly cap rejects negatives
- Recycle-bin header count refreshes after delete; folder rows open on row click
- journalctl is not machine-translated to 「系統日誌ctl」
- Toasts sit below page tabs; firewall/fail2ban banners no longer say 「fail2ban = fail2ban =」

## 1.0.32 — 2026-08-14

### 修正

- Create-project / wizard runtime chips are real buttons; dialogs portal to `document.body` so a click no longer dismisses the modal
- Global search always matches panel pages locally (備份 / backup / mysql) even if the API is empty
- MariaDB page lists control-plane databases tagged `mysql` (exclusive engine pool); wizard tags the live engine
- Node probe no longer treats `v24.19.0` as major 19
- Dashboard no longer leaks `執行{{狀態}}`; PM2 is not 「顆粒物」; WireGuard peer placeholder is not 「電話」
- Feature portal lists every sidebar feature (no silent 16-card cut)
- Notification tab badge is the notification count only (apply-audit stays on its own chip)
- Firewall-off / undecided exposure no longer claims 「公網開放」
- Let's Encrypt certificates stay **issued**, not uploaded; Nginx SSL column follows cert/conf
- Redis RDB filename presets no longer include `appendonly.aof`
- Empty recycle bin cannot run empty-trash; public-files 「開啟網站」 is disabled until live
- MySQL / MariaDB pages have a real one-click install banner
- `?tab=shadowsocks` / `?tab=plans` / `?tab=perm` deep links work

## 1.0.31 — 2026-08-14

### 修正

- Login no longer flashes the raw `product` key; language can be switched before sign-in
- Empty trash / permanent purge ask for confirmation
- Public files no longer default to `files.` or link to `http://files./`
- Search matches Chinese nav names; stale results are not used for Enter
- Dashboard UFW chip follows `ufw status` (not just the systemd unit)
- MySQL page on a MariaDB host no longer shows a MariaDB client version as MySQL
- Exposure strip defaults to private, not public
- PHP header pill uses the host version, not php.net latest
- Service console presets are per-engine (no more 3306/5432/6379 on every port field)
- Kernel/linux-image apply requires confirm
- Readiness export actually downloads
- Toast sits below the header
- Brand names stay English (WireGuard, InnoDB, RDB, Let's Encrypt, SSE, journalctl)

## 1.0.30 — 2026-08-14

### 改進

- Product requires **Node.js 22+**. Official install upgrades Node 20 hosts to current LTS (**24.x**) instead of pinning older plugins
- WebTorrent stays on **3.x**; global pnpm is **latest** (11) once Node meets the floor

## 1.0.29 — 2026-08-14

### 修正

- Node 20 hosts no longer get `EBADENGINE` for Node 22-only packages: pin WebTorrent to 2.8.5; drop unused `better-sqlite3` 13 (SQLite is sql.js)

## 1.0.28 — 2026-08-14

### 修正

- Optional apt uses `--no-remove` so Ubuntu `mysql-client` cannot purge MariaDB
- SQL client follows the chosen engine (no MySQL client on a MariaDB host)
- Official one-liner: move leftover global `ysk-server` aside before `npm install -g` (ENOTEMPTY + `node-gyp-build: not found`). If npm still fails, overlay the running tree instead of exiting 1

## 1.0.27 — 2026-08-14

### 修正

- Official one-liner verify no longer fails on Ubuntu PostgreSQL: `postgres` lives at `/usr/lib/postgresql/*/bin/postgres`, not on `PATH`

## 1.0.26 — 2026-08-14

### 修正

- Official one-liner: do not use `--ignore-scripts` (that left `@simplewebauthn/server` empty; setup and `ysk-server --version` crashed)
- Stub `npx only-allow` so `ip-set` cannot abort npm, then extract packages fully
- Repair an empty `@simplewebauthn/server` from a 1.0.25 install
- Load the WebAuthn library only when a passkey call runs
- Replace pnpm 11 already on PATH (needs Node 22) with pnpm 9

## 1.0.25 — 2026-08-14

### 修正

- Official `install.sh` one-liner: `npm install -g ysk-server` no longer dies on `ip-set` `only-allow` (skip lifecycle scripts, then rebuild native addons)
- Global pnpm pinned to 9.x so Node 20 hosts are not asked for Node 22

## 1.0.24 — 2026-08-14

### 改進

- API / CLI / install / uninstall / VNC / users / security / files / user-manual: public VNC share, login body cap, share password header, last-admin lock, install password honesty (EN + 香港書面語)

### 修正

- RequireCapability shows a no-access page (CI guard test aligned)

## 1.0.23 — 2026-08-14

### 改進

- npm setup documents `--admin-password`; prefer `install.sh`
- setup docs use `--admin-user` and `/var/lib/ysk-server`

### 修正

- Public VNC share sessions no longer require panel login
- Login JSON body is size-capped; bad JSON returns 400
- `uninstall.sh` refuses a non-HTTPS `YSK_INSTALL_RAW`
- Corrupt SMTP relay settings no longer 500 the dashboard
- Public torrent download is sandboxed to the data directory
- Re-running install no longer prints a password that was not applied
- First-login `mustChangePassword` has a change-password form
- Terminal POST accepts `settings.system` or `services.control`
- PHP-FPM lifecycle follows the installed matrix unit
- Password-protected BT shares unlock via `X-Share-Password` (no query leak)
- VNC share API returns `/vnc-share/:token`; guest Close does not send `/login`
- Auth redirect keeps the original query string
- Project Java / Kotlin / Bun filters, GET-by-id details, and tab aliases work
- SMTP relay form loads saved settings instead of `smtp.example.com`

### 安全

- Confirm stop/restart on DB console and the services matrix (typed confirm for sshd / panel)
- Confirm before disabling UFW
- Cannot delete, suspend, or demote the signed-in user or the last admin

## 1.0.22 — 2026-08-14

### 新功能

- Every host service page has stop: vsftpd, Nginx, Apache, Postfix, Dovecot, OpenDKIM, PowerDNS, PHP-FPM, VPN servers, sshd, YSK Server
- Service matrix catalog includes Apache, PowerDNS, OpenDKIM, sshd, and VPN units
- VPN: `ysk-server vpn stop --engine … --execute` (panel + API)

## 1.0.21 — 2026-08-13

### 改進

- One toast stack (top-right) for operation results; live jobs stream in the bottom-right dock (minimizable, multi-job)
- Runtime / Updates / deploy logs no longer sit in the page body

## 1.0.20 — 2026-08-13

### 改進

- Do not flash English on 繁體中文: boot loads `search` + `updates`; shell waits for the full catalog
- Updates header buttons no longer all show 「處理中」during the first inventory fetch
- Apply toast never shows `npm notice` tarball listings (escape hatch: `install.sh --upgrade`)

## 1.0.19 — 2026-08-13

### 改進

- English catalog no longer contains leaked Chinese email strings
- zh-HK leftover spoken Cantonese converted to Hong Kong written Chinese
- Filled remaining operator-facing UI strings in ja/ko/es/fr/pt/id/hi/bn/ar/ur

- CLI / API / user-manual: Nginx `server_name` fail-closed
- Chinese docs: spoken Cantonese → 香港書面語

### 修正

- Managed Nginx apply returns `ok: false` on empty/invalid `serverName` (no uncaught throw; no `localhost` fallback). Restores CI `branch-floor80`.
- `GET /system/software/upgrades` is a read probe: `apt-cache policy` is not blocked by EXECUTE just because the package list includes `ufw`.

## 1.0.18 — 2026-08-13

### 改進

- Filled leftover English leaves in ja/ko/es/fr/pt/id/hi/bn/ar/ur; product names stay English
- zh-HK glossary remains Hong Kong written Chinese

- CLI / API / install-update / user-manual: panel overlay apply, `install.sh --upgrade`, no `npm i -g`

### 修正

- Nginx proxy render fails closed on empty/invalid `serverName` (CI `nginx-ssl.depth` green)

## 1.0.17 — 2026-08-13

### 改進

- Mobile drawer: language / account / logout sit at the bottom as a compact dock (nav stays on top)

## 1.0.16 — 2026-08-13

### 新功能

- `install.sh --upgrade` overlays the panel only (no apt stack). Do not reinstall MariaDB over a live MySQL 8 `/var/lib/mysql`
- Full install skips MariaDB if the host already has MySQL (and the reverse)
- `--upgrade-stack` is the explicit “also refresh apt packages” flag
- `--upgrade` overlays first; `npm install -g --force` is best-effort (Hermes/n prefixes used to abort on EEXIST)
- Installer arrays are `declare -g` so `curl|bash --upgrade` no longer dies on `HARD_FAILURES: unbound variable`

### 修正

- Self-update no longer runs `npm install -g` (that dumped `npm notice` tarball listings into the toast and often failed after the dest was already copied)
- Apply errors strip `npm notice` noise and keep the real failure
- If dest `version.js` already contains the target version, apply is treated as success and the unit is restarted
- Failed apply notes include `install.sh --upgrade` as the honest escape hatch

## 1.0.15 — 2026-08-13

### 改進

- DataTable is one layout everywhere: desktop keeps a real table; ≤720px is a list of cards (title wraps, facts wrap) plus a ⋯ menu for row actions
- Files shares / browse / trash, Updates, CDN, Support, and Metrics process lists use the same primitive (no per-page table hacks)

## 1.0.14 — 2026-08-13

### 修正

- SPA CSP allows `blob:` for `media-src` / `frame-src` so Files video/audio/PDF preview is not blocked

## 1.0.13 — 2026-08-13

### 改進

- Mobile header is menu + search only (account/language/logout in the drawer)
- Files on narrow screens: space/view pickers, compact one-line rows, ⋯ overflow menu (no stacked action cards)

## 1.0.12 — 2026-08-13

### 修正

- Panel no longer stays on boot i18n namespaces: full `translation.json` loads after first paint so pages stop showing raw keys (`readiness.*`, `systemd.*`, …)

## 1.0.11 — 2026-08-13

### 新功能

- 「套用面板更新」writes the official npm tarball onto the **running** install (`apps/server` or `ysk-server/`), then restarts `ysk-server.service`
- No longer depends on `npm install -g` (that path never updates from-source ExecStart)
- Overlay does not require `YSK_EXECUTE` (authenticated admin, own package files); default systemd unit now sets `Environment=YSK_EXECUTE=1` so other host applies work
- Apply 422 returns `blockMessage` / `message` as the real failure — never the npm-channel probe line
- `install.sh` overlays the running tree and patches EXECUTE onto existing units

## 1.0.10 — 2026-08-13

### 安全

- A08-22–A08-29 after the 1.0.8 live audit deep-dive
- LLM outbound: hostname-only loopback; `GET /settings/llm` masks `apiKey` and requires `settings.system`
- Public Autoconfig/Autodiscover: domain/email allowlist + XML escape
- Nginx and Apache `server_name` / `ServerName` token allowlist
- Central GET inventory gate (`GET_ROUTE_CAP_RULES`) for email, projects, SSL, backups, DNS, CDN, logs, users, fleet, host-browse
- SSH identity and fleet list/history GETs require a matching read/control cap
- Fleet enroll `timingSafeEqual`; boot splash HTML-escapes errors

## 1.0.9 — 2026-08-13

### 安全

- Live audit remediations (A08-1–A08-21): public health/readiness subset, TOTP enroll enforced, backup SSRF, fail-closed bash probes
- Host Browse `chromePath` allowlist; VNC IMDS blocked; public VNC share rate-limited
- OpenVPN hooks stripped again on client up; VPN `listenPort` coerced before shell use
- FTP jail under dataDir/project home; impersonate cannot target admin
- DB/Redis console GET requires write/control cap; WebDAV PROPFIND/PUT capped
- Zip-slip / mapped IMDS / IPv6 metadata aliases closed

## 1.0.8 — 2026-08-13

### 新功能

- Wave A: system fonts (no runtime CDN), boot i18n, mobile-friendly shell
- `projects create --create-dns --create-mail` matches panel checkboxes and API `createDnsZone` / `createMailDomain`
- Project FTP: CLI `projects ftp` / `ftp accounts create --project` matches `POST /api/v1/projects/:id/ftp`; panel `/ftp?project=`
- Email vacation / catch-all: CLI `email flags` matches panel aliases + `PATCH /email/domains/:id/flags`
- Mail queue: parsed sender/recipients table on `/email?tab=queue`; list is a read probe (flush still needs EXECUTE)
- Dashboard notification bar + CLI `ysk-server notifications` (`GET /api/v1/notifications`)
- Remote backup: `backup settings test` / `POST /api/v1/backups/remote/test` probes SFTP/S3/local (EXECUTE for live connect)
- Per-domain antispam: CLI `email policy` matches panel + `POST /email/domains/:id/policy`
- Panel-user 2FA: `requireUserTotp` + CLI `users totp` / `users totp-clear`
- Feature matrix sealed against shipped Waves A–C (no remaining P0 ✗)

## 1.0.7 — 2026-08-13

### 新功能

- CLI `files --if-exists` matches panel/API name-collision policy (default fail)
- CLI `updates hub` matches panel `/updates` `collectUpdateHub` entries
- Three-way inventory gate: `node scripts/cli-panel-parity.mjs --strict`

## 1.0.6 — 2026-08-13

### 新功能

- Desktop-style name conflict on drop, copy, move, and rename (skip / keep both / replace / merge folders / apply to all)

## 1.0.0 — 2026-08-12

### 新功能

- **First public free release** of YSK Server (panel + CLI)
- Install path aims for **ready-to-use**: root installs enable/start `ysk-server.service`, print bootstrap credentials, HTTPS panel URL
- Uninstall: `--all` removes product CLI/unit unless `--keep-product`
- New panel **Support** page (`/support`): Creator, donate (GitHub Sponsors + [Linktree](https://linktr.ee/yanshekki)), crypto handles (`yanshekki.eth` / `yanshekki.near` / `$yanshekki`), YSK Limited services (no prices), contact **email@ysk.hk**
- Product-oriented README; agent skill at `.grok/skills/ysk-server/SKILL.md`
- Global search redesigned (pages + resources, grouped UI)
- BT Tracker / public shares / WebTorrent self-host + tracker proxy (see prior commits)

### 內部／CI

- Gates green: Support page uses DataTable; chrome skip for embed/redirect/public panels; css:reuse utilities; docs bilingual fence-aware headings
- `probe:ssot` moved to soft CI job (known raw `command -v` debt outside software-probe) — hard `pnpm gates` no longer includes it

- Host mutations still require root + `YSK_EXECUTE=1` (honest ops)

## 2026-08-09

### 改進

- Removed AI Tasks / Agents panel navigation (CLI retained)
- Unified professional About / 說明 tab layout with CLI hints
- Tier-1 locale glossary hardening (zh-HK)
- Locales: Tier-1 (zh-HK / zh-CN / en) + Tier-2 including **Japanese** and **Korean** (13 locales, full key parity)
- Tier-2 catalogs translated from English (`scripts/i18n-mt-from-en.py`) with UI glossary overrides
- RTL document direction for Arabic (`ar`) and Urdu (`ur`)

- Panel↔CLI parity matrices refreshed (EN+ZH); CLI help unit tests
- Feature docs: WebDAV, public shares, global webmail
- i18n + security docs updated for Tier-2 locales and Phase 7 review (EN+ZH)

### 安全

- Phase 0: file sandbox boundary, WebDAV Basic user enforcement, constant-time token compares
- Phase 7: public-share passwords use salted `scrypt$salt$hash` (legacy SHA-256 still verified)
- Phase 7: rate-limit public share and WebDAV Basic auth failures (IP-scoped lockout)
- Phase 7: harden `pathAllowed` empty-root / bare-`/` edge cases

## 1.0.0 之前

### 新功能

- **Host Browse audio**: optional PCM bridge (`audioBridge` / `YSK_HOST_BROWSE_AUDIO`) — HTML media `captureStream` → live WS s16le → panel Web Audio unlock
- **Host Browse tabs**: server-backed multi-tab REST + WS (`/tabs`, `tab_open|switch|close`); UI chips call real Playwright pages
- **Host Browse downloads / resume / safety**: download intercept drawer; lastSnapshot resume; safety level + block hosts + dangerous downloads
- **Host Browse isolation**: ephemeral `yskb_*` users + Chrome-as-user CDP when root+EXECUTE
- **Host Browse e2e**: `pnpm e2e:host-browse` (unit + docs surface gate)
- **Host Browse shell**: scroll fix, compact chrome UI, home/bookmarks/history, multi-tab UI, heartbeat reap, ephemeral Linux user lifecycle, danger navigate policy
- **Host Browse live**: quality presets (smooth/balanced/sharp), dynamic viewport + zoom, letterbox mouse map, screencast restart, structured live/nav errors + retries

- **Host Browse 100%**: dual engine — Proxy (form POST, rewrite, abort/history) + **Real browser** (playwright-core + system Chrome, screencast WS, mouse/keyboard); `YSK_HOST_BROWSE_*` env; docs updated
- **Host Browse panel**: one-click `chromium` install (Software tab + hub card); panel settings for engine/path/loopback/no-sandbox (DB overrides env)

- **Host Browse** (`/browse`): host-mediated proxy browser (internet + intranet modes), capability `network.browse`, server-side cookie jar, fixed Host-Browse UA, SSRF policies, sandboxed content frame; API `/api/v1/host-browse/*`
- **HostSoftwareProbe**: single class for presence / version / upgrade; MySQL vs MariaDB exclusive; service-console, db-engine, probeSoftware, stack, service-matrix, redis, FTPS, UFW/fail2ban, restic, PowerDNS, pm2; `pnpm probe:ssot` in gates
- **install redesign**: plan/bundle wizard (`recommended` / `full` / `minimal` / custom); SSOT `deploy/stack/{bundles,components}.json`; `stack-manifest.json`; non-interactive default **recommended** (not full)
- **uninstall.sh**: partial or full removal by bundle/component; `--keep-data` (default) vs `--purge-data`; product removal optional; install/uninstall logs under `/var/log/ysk-server/` or `~/.ysk/logs/`
- **stack core + CLI + API + Web**: `ysk-server-core` `hosting/stack/*`; `ysk-server stack plans|status|scan|expand|install|uninstall`; REST `/api/v1/system/stack/*`; Services page **Stack** tab wizard
- **software probe**: `binExists` expands PATH + absolute sbin/bin paths; mysql-client accepts `mysql`|`mariadb`, mariadb-server accepts `mariadbd`|`mysqld`

## 0.1.0（進行中 — 誠實狀態）

### 新功能

Production-oriented control plane with **real** Node/PHP listen paths, durable JSON store,
Web UI served from `serve`, and fail-closed host mutations (`YSK_EXECUTE`).

- Monorepo: `ysk-server-shared`, `ysk-server-core`, `ysk-server`, `ysk-server-web`
- Auth, Allowlist, Approval, Audit, RBAC hooks, Protection probes + scheduler
- Projects: disk homes, deploy Node/PHP (health), git deploy, env, backup, logs, quota, resources
- **Node deploy modes**: systemd → PM2 → pidfile (ecosystem always written; no fake PM2 success)
- Templates: `node-starter`, `static-site`, `wordpress-php` (+ optional WP download)
- Nginx managed conf + optional system reload; SSL PEM upload; Let’s Encrypt plan
- DB: MySQL / PostgreSQL / Redis provision or structured refuse (no fake success)
- Email: DKIM, DNS checklist, live-check, multi-DNSBL, warm-up, SMTP relay
- Cloudflare DNS apply (token); fail2ban jail.local; FTPS config
- Fleet agents + managed AI runtime probe/install templates
- CLI: setup, serve, projects (create/deploy/…), templates, hosting DB helpers, agents probe
- Docs: Spec, production-mvp, real-ops, npm-publish, CLI reference, API overview
- Release helper: `scripts/prepare-release.sh` / `pnpm prepare-release`
- Web FSD slices: projects, email, agents, dashboard, updates, system, security, files
- Coverage: gitSync local clone/pull, scheduler, probeTcp, pm2-apply, dns-zone, firewall refuse
- BIND zone files (`dataDir/dns/zones`) + UFW script writer (fail-closed apply)
- PowerDNS plan/load/install (`pdnsutil` + apt helper); certbot refuse without EXECUTE
- Email MTA: milter, master.cf snippet, KeyTable, install-mta.sh; fail-closed install
- PM2 `save` after successful start; AI/llm FSD; AiTaskService tests
- CLI: hosting dns-zone, powerdns-*, email-apply, firewall-apply
- Mailbox Maildir provision + virtual maps API/CLI/UI; FTPS fail-closed install
- Self-update `ok` flag; project setEnv/backup coverage in ops tests
- Runtime probe/install (Node/PHP multi-version); Dovecot passdb export; fetchTransport tests
- PHP deploy: FPM+nginx fastcgi production path vs php -S; SHA512-CRYPT mailbox hashes
- OSV inventory mock tests; renderNginxPhpFpm
- Roundcube webmail plan/apply; coverage for protection/operation-level/repos
- deployStatic nginx path; host executor blocks rm/crontab/pm2 without EXECUTE
- Repo tests (session/project); playbooks startPlaybookRun coverage
- e2e: static/DNS/PowerDNS/mailbox/webmail/firewall; cron setEnabled; live-checks DNS mocks
- Spec production readiness probe (`readiness` / doctor); public file server apply
- OS isolation via bash -c useradd/chown; re-provision API
- install.sh embeds Web UI + CLI wrapper; pack includes public/web
- Dashboard Spec readiness banner; more tool-executor / os-provision tests
- GitHub CI; Spec §5 email bootstrap; outbound-agent + deployPhp tests

### 改進

- **L0–L2**: Shared locales, shell/UI, feature pages
- **L3**: Request locale (`tl` / Accept-Language / CLI); `errors.*` + `ops.*`; auth; EXECUTE blocked; `ApiError`
- **L4**: Core/server operator notes under `notes.*`; web blocked detection + i18n operator messages
- **L5**: Hard gates — `i18n:check-ui` + `i18n:check-api` in `pnpm gates`
- **L2.1**: Page guide bodies in `guides/data/{zh-HK,zh-CN,en}.json` (45); locale-aware `getPageGuide`; PATCH `/api/v1/auth/locale` + login applies `user.locale`
- **Polish**: `scripts/polish-i18n-followup.py` clears CJK from `notes` EN; regenerates zh-CN page guides from zh-HK

See [docs/i18n.md](./docs/i18n.md).

**Deferred (documented, not blocking Wave 2 close)**

- Fat `system-controller.ts` / residual `routes/misc.ts` further slice
- God pages (Protection, Logs, Cdn, …) feature-ui split
- DescriptionList vs InfoCard documentation-only overlap

### 內部／CI

Full-system coding review stack **R0–R7** (see [docs/architecture/code-review-wave2.md](./docs/architecture/code-review-wave2.md)).

**Architecture & contracts**

- `ysk-server-shared` domain DTO modules: metrics, network, system, databases, ftp, files, email-domain, fleet, software, ssl, updates, ai — web `features/*/api.ts` re-exports; core metrics/readiness/host overview align
- HTTP: `http-server.ts` reduced to ~120 LOC dispatcher; domain handlers under `apps/server/src/routes/*` (+ existing `controllers/*`)
- Inventory: `pnpm review:inventory`; feature single-entry map in `docs/architecture/feature-single-entry.md`

**Product IA / honesty**

- Defense single entry: `/protection`; tools at `/protection/firewall` and `/protection/fail2ban`; legacy paths redirect (query preserved)
- Removed dual Dashboard/Services/Readiness fail2ban+firewall CTAs; deleted deprecated `DbServicePage`
- CDN fleet: real `enqueue` of `cdn.edge.apply` / `cdn.edge.purge`; agent CLI handler `runCdnFleetPayload`; UI fleet session field; **queued ≠ applied** (never fake applied)
- Ops honesty: remaining `sendJson(ok?200:422)` CDN/DNS paths → `sendOpsResult`

**UI kit & CSS**

- PageGuide「說明」tab gate: `pnpm about-tab:check` (in `pnpm gates`)
- Removed dead UI: `ExecutionResultPanel`, `KeyValueList`, `ResourceTable`, `CapabilityBanner`, `SettingField` (+ related CSS)
- CSS: monorepo `styles/components/*.css` modules (barrel `components/index.css`); `components.css` is re-export shim
- Inline style policy: layout/spacing via utilities; meters use `--meter-pct` CSS variables only

**CI hard gates (root `pnpm gates`)**

```text
honesty:lint → primitives:check → chrome:check → about-tab:check → css:reuse
→ i18n:check-keys → i18n:check-ui → i18n:check-api
```

Then typecheck / build / test / e2e as before.

- Roundcube SSO polish; full agent vendor installers
- ≥90% coverage target (Spec §2.4); public npm packages published

- Phase 1 scaffold: monorepo, i18n, allowlist, LLM gateway, install.sh
- Phase 2 contracts expanded into real-ops vertical (see `docs/deploy/real-ops.md`)
