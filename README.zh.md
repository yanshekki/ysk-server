<p align="center">
  <img src="apps/web/public/logo.svg" width="72" alt="YSK Server" />
</p>

# YSK Server

供自有主機使用的 Linux 控制平面：網頁面板、CLI 與 API，在一台 VPS 或實體機上管理網站、電郵、資料、邊緣與防護。

Language: [English](README.md) · 中文

| | |
|---|---|
| **公司** | [YSK Limited](https://ysk.hk/) |
| **網站** | [https://ysk.hk/](https://ysk.hk/) |
| **產品** | [https://ysk.hk/products/ysk-server](https://ysk.hk/products/ysk-server) |
| **聯絡** | [email@ysk.hk](mailto:email@ysk.hk) |
| **版本** | 1.4.0 |
| **授權** | MIT |

<p align="center">
  <a href="https://www.npmjs.com/package/ysk-server"><img alt="npm ysk-server" src="https://img.shields.io/npm/v/ysk-server.svg?style=flat-square&color=2ea043" /></a>
  <a href="https://github.com/yanshekki/ysk-server/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/yanshekki/ysk-server/actions/workflows/ci.yml/badge.svg?branch=main" /></a>
  <img alt="Node.js 22+" src="https://img.shields.io/badge/node-%3E%3D22-58a6ff?style=flat-square" />
  <img alt="13 locales" src="https://img.shields.io/badge/locales-13-58a6ff?style=flat-square" />
  <img alt="MIT" src="https://img.shields.io/badge/license-MIT-2ea043?style=flat-square" />
</p>

## 概述

免費、開源、**單機**。不是多租戶面板即服務。你將它安裝在自己的機器上；介面、`ysk-server` CLI 與 HTTP API 共用同一核心 — 亦適用於 AI agent。

| 主機屬於你 | 同一控制平面 | 誠實套用 | 生產堆疊 |
|:-----------|:-------------|:---------|:---------|
| 你操作的一台 Linux — VPS 或實體機 | 面板、CLI 與 API 同一模型 | 變更主機需要 **root** + `YSK_EXECUTE=1`。預演不會呈報為成功 | 網站、電郵、資料庫、DNS／SSL、防護、Docker |

## 功能

| 範疇 | 已交付 |
|:-----|:-------|
| **網站** | 專案、Git 部署、逐站隔離 |
| **檔案** | 檔案管理、公開分享、WebDAV、FTPS、BT Tracker／WebTorrent |
| **電郵** | 網域、郵箱、投遞檢查（不保證郵件必達全球收件匣） |
| **資料** | MySQL、MariaDB、PostgreSQL、Redis |
| **邊緣** | DNS、SSL、Nginx、Apache、CDN agents |
| **安全** | 防護、SSH／2FA、VPN、VNC |
| **容器** | Docker 引擎 |
| **運維** | 指標、日誌、終端、cron、備份、更新 |
| **驗證者** | 10 條公鏈 L1 節點與 HTTPS/WSS RPC Gateway |

## 需求

建議 **Ubuntu 22.04／24.04／26.04**，以 **root** 執行。其他 Linux：盡力支援。Node.js **22** 或以上。

## 快速開始

```bash
curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh | bash -s -- --non-interactive
```

`install.sh` 會寫入 systemd 單元、啟動 TLS，並**一次性**列印管理員密碼。

1. 開啟 **`https://<伺服器IP>:9287`**（首次請接受自簽憑證警告）。
2. 以安裝結束時顯示的帳戶及密碼登入（亦寫在 `$dataDir/BOOTSTRAP-CREDENTIALS.txt`）。
3. 更改密碼。啟用 2FA。
4. 取得域名後，為面板簽發受信任憑證。

## 1.4.0 新內容

### 新功能
- **10 條公鏈生產級 `rpc` 模式與內建 Nginx HTTPS/WSS RPC Gateway** — 全部 10 條 L1 公鏈（`eth`、`avax`、`near`、`ada` 配 Ogmios v7 JSON-RPC/WS Sidecar、`btc` Bitcoin Core 31.3 + `testnet4`／`txindex`／`rest`、`cosmos` Tendermint + LCD REST `1317`／gRPC `9090`、`sui` Indexer、`aptos`、`dot`、`sol` Agave HTTP `8899` + PubSub WS `8900`）均完整支援生產級 `rpc` 模式，並提供一鍵發佈 Nginx HTTPS + WSS 網關（`ysk-server validators rpc-publish|rpc-unpublish|rpc-gateway`）、雙模式 `yskrpc_<32hex>` API 金鑰認證（`X-YSK-RPC-Key`／`Bearer` Header 與 `/k/<key>` 網址路徑）、速率限制、CORS 白名單、高危管理方法攔截，以及一鍵複製 `viem`／`@solana/web3.js`／`@mysten/sui`／`cosmjs`／`@ysk-kit/rpc` 連線片段。
- **Validator 主動式運維告警與防雙簽罰沒保護** — 啟動節點時自動比對同機共識／出塊公鑰指紋，防止意外同時啟動而雙重簽署（Slashing Guard），並連接 `/metrics` 加密告警管道，於容器 `OOMKilled`（Exit 137）、`peers === 0`、區塊高度停滯 ≥15 分鐘及 Cardano KES 證書剩餘有效期 ≤7 日時自動推送 Telegram、Slack、Discord 或 HMAC Webhook 告警。

### 改進與客戶端升級
- **16+1 款 L1 客戶端升級至 2026-12 實測穩定版** — Reth **v2.12.1**、Geth **v1.17.11**、Nethermind **2.3.0**、Lighthouse **v8.3.3**、Prysm **v7.4.0**（修正 GCR 路徑）、Teku **26.11.1**、Nimbus **multiarch-v26.11.2**、AvalancheGo **v1.15.3**、NEAR **2.15.0**、Cardano **11.1.3** + Ogmios **v7.0.0** + Mithril **2624.0-c1c8be9**、Bitcoin Core **31.3**、Gaia **v29.2.1**、Sui **v1.85.2／v1.85.3**、Aptos **v1.50.1**、Polkadot **stable2611** 及 Agave **v3.1.14**，並加入 OCI Registry Manifest 標籤存在性預檢。

### 修正
- **真實鏈上記憶體配額、10 鏈升級健康探針與防火牆精準開埠** — 上調 Sui（`24g`／`32g`）、Aptos（`16g`）與 Solana（`32g`／`48g`）預設防 OOM 記憶體、將 Ethereum `el`／`cl` 雙服務記憶體按 `65%/35%` 拆分、於升級與編輯時完整保留自訂 `limits`、補齊 10 條鏈 `defaultHealthProbe`、為 Solana 分配不重疊的 21 埠 Gossip 區段，並按協定精準同步 TCP／UDP／埠段 UFW 規則與刪除時自動清理。

### 安全
- **Validator Compose 沙箱防逃逸與 RPC 強制認證** — `validateValidatorComposeSafety` 嚴格攔截 `privileged`、宿主機 Namespace、`cap_add`、`devices`、`docker.sock` 及越界宿主機路徑掛載；鎖定 Validator 目錄為 `0700`、私鑰與金鑰檔為 `0600`；嚴格驗證 IPv4 格式杜絕 `sed` 注入；Bitcoin Core 強制啟用 HMAC-SHA256 `-rpcauth`（`0600`）與 `-disablewallet=1`。

### 內部／CI
- 新增 RPC Gateway 與主動式 Validator 告警測試套件、對齊 Ubuntu CI PHP 版本自動偵測斷言，並擴充 13 語系完整對齊詞庫（每語系 `12,997` 鍵）。
- 本頁只保留最近三個版本。
- **套件** — `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一同發佈 **1.4.0**。

## 1.3.0 新內容

### 新功能
- **版本快照、一鍵原子回滾與 PHP-FPM Socket 高速直連** — Node 建置管線於 `<homeDir>/releases/<timestamp>` 獨立部署並支援一鍵原子回滾（`/api/v1/projects/:id/releases|rollback`）；PHP 專案自動偵測主機 PHP-FPM Unix Socket（`fastcgi_pass unix:...`）。
- **加密主動告警、內建 Compose 編排與即時 SSE 日誌** — 支援 Telegram、Slack、Discord 與 HMAC Webhook 主動告警（`yskenc:v1:` 靜態加密）、面板與 CLI 內建受管 Docker Compose YAML 編寫部署、真實增量 `journalctl -f`／`tail -F` SSE 串流，以及 `StoreSession` CLI ↔ Daemon 即時同步（59 個 CLI 處理器均無缺口）。

### 改進
- **手機、平板與電腦三端響應式升級 + 全站訊息去重** — `1024px` 側滑導航抽屜、19 頁單行觸控橫向滑動 `WorkspaceSwitcher`、行動端 `16px` 輸入框（避免 iOS 自動放大）、主機瀏覽器虛擬鍵盤（`⌨`）、四視窗 240 頁次 `0px` 橫向溢出驗證、外置 `/theme-init.js` 不會觸發 CSP 錯誤，以及五層 `OpsResult.notes`／狀態列／Toast／橫幅去重。

### 修正
- **Ubuntu 24.04 全棧安裝與 CLI 穩定度修復** — `install.sh` 自動排除 `systemd-resolved` 53 埠衝突、區分 Ubuntu／Debian PHP 套件源、以 `runuser -u postgres` 執行 PostgreSQL 開庫與匯出、隔離租戶 Node／Python 不污染 `/usr/local/bin`、修正 `uninstall.sh --purge-data` 零殘留卸載，並強化 CLI `--data-dir`、`--help` 與 `YSK_EXECUTE=1`（`exit 3`）安全閘門。

### 安全
- **21 項縱深防禦資安加固** — AI `ToolExecutor` `<dataDir>/workspace` 嚴格沙箱、綁定工具參數防重放審批權杖、SFTP 禁止寫入 `root`／系統帳號、防符號連結穿越之租戶 PM2／Cron／Tar／Chown 隔離、嚴格 WebAuthn Origin 比對、RFC 6143 VNC `viewOnly` 過濾、補齊 `GET` RBAC 規則、`ysk.json` 與遮罩安裝日誌 `0600` 權限，以及 Node Tarball SHA-256 校驗。

### 內部／CI
- 通過 `cli-panel-parity.mjs --strict`（並無未封口缺口）、刷新 `install/checksums.sha256`，並同步更新雙語產品文件。
- 本頁只保留最近三個版本。
- **套件** — `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一同發佈 **1.3.0**。

## 1.2.0 新內容

### 新功能
- **Design System 2.0 與深淺雙主題** — 首幀同步解析外觀主題（`system`／`light`／`dark`，消除啟動閃白）、WCAG AA 對比度色彩、三級按鈕尺寸、50+ 枚向量 SVG 圖標、滑出式 `Drawer`、SVG 即時趨勢 `Sparkline` 與 `MetricRing`、置中模態 `⌘K`／`Ctrl+K` 全域命令面板、主機上線清單，以及行動端網頁終端機觸控快捷鍵列。
- **WebAuthn Passkey 無密碼登入** — `/login` 新增一鍵 Passkey 登入（`POST /api/v1/auth/webauthn/login/begin|finish`）。

### 改進
- **原生 `node:sqlite`（WAL）狀態庫與快捷互動** — 進程內 `node:sqlite` 取代 `sql.js` 子進程寫入（保留 `sql.js` 後備）；側邊欄預設「核心與已裝」精簡視圖；儀表板並行 SWR 快取配 30 秒環形時序歷史；專案網絡支援一鍵簽發 SSL 與「儲存並發布至 Nginx」；SQL 引擎頁支援逐庫匯出。

### 修正
- **完整備份還原與多語系清理** — `restoreProjectBackup` 自動解密還原 `.env.enc` 並匯入 `.sql` 備份；修正 `NginxPage` 狀態標誌錯誤顯示為綠色、原始 ISO 到期日字串，以及 `zh-HK`／`zh-CN` 中損壞的 `{{...}}` 插值變數與被誤譯的 CLI 旗標。

### 安全
- Restic 與 SQL 密碼改經進程 `env` 傳遞（不入 `argv`），Restic／S3 憑證採用 `yskenc:v1:` 靜態加密，Postgres 暫存檔收緊為 `0600`，並修正中央路由守衛 `users.impersonate` 優先順序。

### 內部／CI
- 於 `pnpm gates` 新增 `pnpm i18n:check-placeholders` 並同步更新雙語產品文件。
- 本頁只保留最近三個版本。
- **套件** — `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一同發佈 **1.2.0**。

[完整變更紀錄](./CHANGELOG.zh.md)

## 面板

<p align="center">
  <img src="docs/assets/screenshots/panel-dashboard-zh-HK.jpg" alt="YSK Server 儀表板 — 服務健康、就緒檢查與套用狀態" width="920" />
</p>
<p align="center"><sub>儀表板 — 即時服務健康、就緒檢查與套用誠實度</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-system-tools-zh-HK.jpg" alt="YSK Server 系統工具 — 身份、面板 HTTPS、網絡與儲存" width="920" />
</p>
<p align="center"><sub>系統工具 — 身份、面板 HTTPS、網絡與儲存</sub></p>

## 安裝

### 其他方式

```bash
npm install -g ysk-server
sudo ysk-server setup --admin-user admin --admin-password '<strong-password>' --data-dir /var/lib/ysk-server
export YSK_EXECUTE=1
sudo ysk-server serve
```

預設弱密碼 `admin` 會被拒絕。全新主機請優先使用 `install.sh`。

```bash
git clone https://github.com/yanshekki/ysk-server.git
cd ysk-server
sudo ./install.sh
```

### 卸載

```bash
sudo ./uninstall.sh --all --keep-data --yes
# 同時清除已登記資料：
sudo ./uninstall.sh --all --purge-data --yes
```

## CLI

```bash
ysk-server readiness --json
ysk-server help --locale zh-HK
export YSK_EXECUTE=1    # 實際變更主機時必須設定
```

[CLI 參考](docs/cli/reference-ZH.md) · [agent 命令](docs/agent/commands.json) · [agent skill](.grok/skills/ysk-server/SKILL.md)

## 誠實說明

- 安裝面板**不等於**全球電郵必達收件匣已獲保證。DNS、PTR 與 25 埠仍須自行處理。
- 危險主機操作維持**預演**，直至 `YSK_EXECUTE=1`。被阻擋的結果不是成功。
- 首次面板憑證為自簽。主機有域名後，請改用 Let’s Encrypt（或你自己的憑證）。

## 支援

YSK Server **免費**。若對你有幫助：

- 面板 **Support**（`/support`）— 作者、贊助、加密貨幣地址
- [Linktree](https://linktr.ee/yanshekki) · GitHub Sponsors
- 加密貨幣：`yanshekki.eth`（EVM）· `yanshekki.near` · `$yanshekki`（ADA）
- 需要代為操作： **YSK Limited** — 請來信（本頁不標價）
- 問題與回報：[email@ysk.hk](mailto:email@ysk.hk) · [Issues](https://github.com/yanshekki/ysk-server/issues) · [Discussions](https://github.com/yanshekki/ysk-server/discussions)
- 法律文件：[使用條款](./docs/legal/terms-ZH.md) · [私隱政策](./docs/legal/privacy-ZH.md) · [免責聲明](./docs/legal/disclaimer-ZH.md)（面板 `/legal`）

## 開發

```bash
pnpm install && pnpm build
pnpm --filter ysk-server exec node --import tsx/esm src/cli.ts setup --data-dir .ysk --json
pnpm --filter ysk-server exec node --import tsx/esm src/cli.ts serve --data-dir .ysk
```

架構與貢獻說明見 **[docs/](docs/INDEX-ZH.md)** 與 **[CONTRIBUTING-ZH.md](./CONTRIBUTING-ZH.md)**。

## 文件

- [安裝](docs/getting-started/install-ZH.md)
- [卸載](docs/getting-started/uninstall-ZH.md)
- [文件目錄](docs/INDEX-ZH.md)
- [CLI 參考](docs/cli/reference-ZH.md)
- [agent 命令](docs/agent/commands.json)
- [agent skill](.grok/skills/ysk-server/SKILL.md)
- [完整變更紀錄](./CHANGELOG.zh.md)
- [貢獻說明](./CONTRIBUTING-ZH.md)

## 授權

MIT — 見 [LICENSE](./LICENSE)。

---

[YSK Limited](https://ysk.hk/) · [https://ysk.hk/](https://ysk.hk/) · [email@ysk.hk](mailto:email@ysk.hk)

Copyright © 2026 YSK Limited.
