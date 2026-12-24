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
| **版本** | 1.5.0 |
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

## 1.5.0 新內容

### 新功能
- **`ysk.hk` 建築風格深色介面與桌面 Mega-Menu** — 全面翻新 `apps/web` 至深色曜石配色（`#000000`／`#131314`／`#1d1d1d`／`#212020`、`#e1dfe9` 淺色對比塊、實色鈷藍、`0px` 直角、5 欄建築格線、`.btn-wipe`、零外部 CDN 字型並保留 CSP `font-src 'self'`）。預設主題改為 `dark`（保留三段式 `dark → light → system → dark` 切換），以 `66px` 固定頂欄＋4 組按權限過濾的 5 欄 Mega-Menu（`≤1024px` 保留側滑抽屜）取代側邊欄，並加入 5 欄 `#000000` 頁尾。

### 修正
- **全站 61 頁／4 視口 Layout 稽核修復（P0／P1／P2）** — 消除 46 頁 `1025px` 頂欄重疊與 `+5px` 溢出、修正深／淺色 `/login` 輸入框與字標對比、修復手機 `/share/:token` 頂欄／卡片／頁尾與 `/files` `390px` 工具列換行、`ErrorBoundary` 改為主題直角樣式、清除殘留膠囊圓角（含 `/protection` `.def-ramp__step`）、以內陰影消除斜切接角，並微調 `.btn--primary`、`/legal`、`/support`、`/projects` 及 `VncViewer`。

### 依賴升級
- `typescript` **7.0.2** → **7.1.2**（Dependabot [#45](https://github.com/yanshekki/ysk-server/pull/45)）。

### 內部／CI
- 本頁只保留最近三個版本。
- **套件** — `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一同發佈 **1.5.0**。

## 1.4.2 新內容

### 安全
- **ws 8.23.4** — 高風險 DoS 修補（8.23.2 記憶體耗盡／未捕捉例外；8.23.4 未中止的 deflate 與二次方 frame 塊）並覆寫 `ws@<8.23.4`。
- **SnappyMail 3.3.3** — 預設下載由 3.2.1 改走這版（3.3.1 XSS／SSRF）。Roundcube 維持 **1.7.7**。
- **semver 7.8.6** 覆寫修中等 ReDoS GHSA-rfgr-cjwv-66j6。`ip@2.0.1` 經 `bittorrent-tracker@11.2.3` 上游仍未修；不加 fork。

### 修正
- `install.sh` 修復 `@simplewebauthn/server@14.2.1`，與 core 一致。Dependabot [#42](https://github.com/yanshekki/ysk-server/pull/42) 因修復釘仍是 14.1.0 令 Install matrix smoke 失敗。

### 依賴升級
- #42 生產依賴加之後的修補：`@simplewebauthn/server` **14.2.1**、`@simplewebauthn/browser` **14.2.0**、`playwright-core` **1.66.1**、`yaml` **2.9.1**、`ws` **8.23.4**。另有 Vite **8.4.4**、i18next **27.2.15**、`react-i18next` **18.0.4**、`react-router-dom` **7.18.8**、`@types/react` **19.3.4**、tsx **4.23.16**。

### 內部／CI
- 本頁只保留最近三個版本。
- **套件** — `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一同發佈 **1.4.2**。取代 Dependabot [#42](https://github.com/yanshekki/ysk-server/pull/42)。

## 1.4.1 新內容

### 安全
- **關閉 API 安全審查發現 1–20 及第 21 項中的 Low 項** — 未匹配 GET fail-closed、出站 SSRF 釘選、新 API 金鑰 90 日到期、結構化 Compose YAML 政策、專案物件級變更檢查、串流下載、已認證 RPS／SSE 限制、HttpOnly `ysk_session` Cookie、WebAuthn `userVerification`、冒充審計、RPC `confirmPublic`、工具根目錄沙箱，以及 HSTS／CORS／scrypt 等 Low 項。既有公開綁定與 Bearer 工作階段維持兼容。見 [#39](https://github.com/yanshekki/ysk-server/pull/39)。

### 依賴升級
- `yaml` **2.8.1** → **2.8.3**（Dependabot [#41](https://github.com/yanshekki/ysk-server/pull/41)）。

### 內部／CI
- 本頁只保留最近三個版本。
- **套件** — `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一同發佈 **1.4.1**。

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

<p align="center">
  <img src="docs/assets/screenshots/panel-login-zh-HK.jpg" alt="YSK Server 登入 — 支援 Passkey 的雙語主控台登入" width="920" />
</p>
<p align="center"><sub>登入 — 支援 Passkey 的雙語主控台登入</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-projects-zh-HK.jpg" alt="YSK Server 專案 — 網站、運行時與 Git 部署" width="920" />
</p>
<p align="center"><sub>專案 — 網站、運行時與 Git 部署</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-files-zh-HK.jpg" alt="YSK Server 檔案 — 檔案管理器、公開分享與 WebDAV" width="920" />
</p>
<p align="center"><sub>檔案 — 管理器、公開分享與 WebDAV</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-databases-zh-HK.jpg" alt="YSK Server 資料庫 — MySQL、MariaDB、PostgreSQL 與 Redis" width="920" />
</p>
<p align="center"><sub>資料庫 — MySQL、MariaDB、PostgreSQL 與 Redis</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-protection-zh-HK.jpg" alt="YSK Server 防護中心 — 防火牆、fail2ban 與應變預設" width="920" />
</p>
<p align="center"><sub>防護中心 — 防火牆、fail2ban 與應變預設</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-metrics-zh-HK.jpg" alt="YSK Server 指標 — 即時主機遙測與歷史" width="920" />
</p>
<p align="center"><sub>指標 — 即時主機遙測與歷史</sub></p>

<p align="center">
  <img src="docs/assets/screenshots/panel-terminal-zh-HK.jpg" alt="YSK Server 終端機 — 按用戶身份的網頁 Shell" width="920" />
</p>
<p align="center"><sub>終端機 — 按用戶身份的網頁 Shell</sub></p>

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
