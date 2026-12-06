<p align="center">
  <img src="apps/web/public/logo.svg" width="72" alt="YSK Server" />
</p>

<h1 align="center">YSK Server</h1>

<p align="center">
  <strong>給你自己主機用的 Linux 控制平面。</strong><br />
  網頁面板、CLI 與 API — 在一台 VPS 或實體機上管理網站、電郵、資料、邊緣與防護。
</p>

<p align="center">
  <a href="./README.md">English</a>
  ·
  <a href="https://ysk.hk/products/ysk-server">產品頁</a>
  ·
  <a href="https://ysk.hk/">ysk.hk</a>
  ·
  <a href="mailto:email@ysk.hk">email@ysk.hk</a>
  ·
  <a href="https://www.npmjs.com/package/ysk-server">npm</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/ysk-server"><img alt="npm ysk-server" src="https://img.shields.io/npm/v/ysk-server.svg?style=flat-square&color=2ea043" /></a>
  <a href="https://github.com/yanshekki/ysk-server/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/yanshekki/ysk-server/actions/workflows/ci.yml/badge.svg?branch=main" /></a>
  <img alt="Node.js 22+" src="https://img.shields.io/badge/node-%3E%3D22-58a6ff?style=flat-square" />
  <img alt="13 locales" src="https://img.shields.io/badge/locales-13-58a6ff?style=flat-square" />
  <img alt="MIT" src="https://img.shields.io/badge/license-MIT-2ea043?style=flat-square" />
</p>

> 語言：**中文（香港書面語）** · [English](./README.md)

免費、開源、**單機**。不是多租戶面板即服務。你把它裝在自己的機器上；介面、`ysk-server` CLI 與 HTTP API 共用同一核心 — 亦適合 AI agent。

## 為什麼

| 主機屬於你 | 同一控制平面 | 誠實套用 | 生產堆疊 |
|:-----------|:-------------|:---------|:---------|
| 你操作的一台 Linux — VPS 或實體機 | 面板、CLI 與 API 同一模型 | 改主機需要 **root** + `YSK_EXECUTE=1`。預演不會報成功 | 網站、電郵、資料庫、DNS／SSL、防護、Docker |

## 1.2.0 新內容

### 新功能
- **Design System 2.0 與深淺雙主題** — 首幀同步解析外觀主題（`system`／`light`／`dark`，消除啟動閃白）、WCAG AA 對比度色彩、三級按鈕尺寸、50+ 枚向量 SVG 圖標、滑出式 `Drawer`、SVG 即時趨勢 `Sparkline` 與 `MetricRing`、置中模態 `⌘K`／`Ctrl+K` 全域命令面板、主機上線清單，以及行動端網頁終端機觸控快捷鍵列。
- **WebAuthn Passkey 無密碼登入** — `/login` 新增一鍵 Passkey 登入（`POST /api/v1/auth/webauthn/login/begin|finish`）。

### 改進
- **原生 `node:sqlite`（WAL）狀態庫與極速互動** — 進程內 `node:sqlite` 取代 `sql.js` 子進程寫入（保留 `sql.js` 後備）；側邊欄預設「核心與已裝」精簡視圖；儀表板並行 SWR 快取配 30 秒環形時序歷史；專案網絡支援一鍵簽發 SSL 與「儲存並發布至 Nginx」；SQL 引擎頁支援逐庫匯出。

### 修正
- **完整備份還原與多語系清零** — `restoreProjectBackup` 自動解密還原 `.env.enc` 並匯入 `.sql` 備份；修正 `NginxPage` 狀態假綠燈、原始 ISO 到期日字串，以及 `zh-HK`／`zh-CN` 中損壞的 `{{...}}` 插值變數與被誤譯的 CLI 旗標。

### 安全
- Restic 與 SQL 密碼改經進程 `env` 傳遞（不入 `argv`），Restic／S3 憑證採用 `yskenc:v1:` 靜態加密，Postgres 暫存檔收緊為 `0600`，並修正中央路由守衛 `users.impersonate` 優先順序。

### 內部／CI
- 於 `pnpm gates` 新增 `pnpm i18n:check-placeholders` 並同步更新雙語產品文件。
- 本頁只保留最近三個版本。
- **套件** — `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.2.0**。

## 1.1.39 新內容

### 安全
- 每週供應鏈檢查。新裝 SnappyMail 預設 **3.2.1**（上游 3.2.0 安全發布，2026-11-30；3.2.1，2026-12-02，是今次用嘅第一個 3.2.x）。Roundcube 維持 **1.7.7**。經 `bittorrent-tracker` 的殘餘 `ip@2.0.1` 沒有變（上游沒有修補版）。`cross-spawn` 覆寫 **7.1.2**。報告：[docs/security/2026-12-06-supply-chain-ZH.md](docs/security/2026-12-06-supply-chain-ZH.md)。

### 依賴升級
- Vite **8.4.1**、`@vitejs/plugin-react` **6.3.1**、i18next **27.2.11**、`maxmind` **5.1.1**、`playwright-core` **1.65.2**、`@testing-library/user-event` **14.6.14**。覆寫：`cross-spawn` **7.1.2**。發布用 npm CLI 維持 **11.21.3**。pnpm 維持 **9.15.9**。

### 內部／CI
- `actions/setup-node` SHA 釘在 **v7.2.0**。checkout 維持 **v7.0.1**，`pnpm/action-setup` 維持 **v6.1.1**。
- 本頁只保留最近三個版本。
- **套件** — `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.39**。

## 1.1.38 新內容

### 安全
- 每週供應鏈檢查。新裝 Roundcube 預設 **1.7.7**（上游 1.7 安全發布，2026-11-23）。SnappyMail 維持 **3.1.4**。經 `bittorrent-tracker` 的殘餘 `ip@2.0.1` 沒有變（上游沒有修補版）。報告：[docs/security/2026-11-29-supply-chain-ZH.md](docs/security/2026-11-29-supply-chain-ZH.md)。

### 依賴升級
- `@testing-library/jest-dom` **8.0.0**（Dependabot #31；唯一破壞性改動是去掉 Vitest &lt;5）。i18next **27.2.10** 配 react-i18next **18.0.3**（#34 已落地 27.2.2／18.0.3；Dependabot #28／#29／#32／#33 當被取代關閉）。
- Vitest **5.1.2**、Vite **8.4.0**、`react-router-dom` **7.18.7**、`ws` **8.23.1**、`@types/node` **26.6.11**、`@types/react` **19.3.3**、`bencode` **4.0.1**。`ip-address` 覆寫 **10.7.7**。發布用 npm CLI 維持 **11.21.3**。pnpm 維持 **9.15.9**。

### 內部／CI
- GitHub Actions SHA 釘沒有變（checkout **v7.0.1**、setup-node **v7.1.0**、`pnpm/action-setup` **v6.1.1**）。
- 本頁只保留最近三個版本。
- **套件** — `ysk-server`、`ysk-server-shared`、`ysk-server-core` 一齊出 **1.1.38**。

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

建議 **Ubuntu 22.04／24.04／26.04**，以 **root** 執行。其他 Linux：盡力支援。

### 建議做法

```bash
curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh | bash -s -- --non-interactive
```

`install.sh` 會寫入 systemd 單元、啟動 TLS，並**一次性**打印管理員密碼。

### 安裝之後

1. 開啟 **`https://<伺服器IP>:9287`**（首次請接受自簽憑證警告）。
2. 以安裝結尾的帳密登入（亦寫在 `$dataDir/BOOTSTRAP-CREDENTIALS.txt`）。
3. 更改密碼。啟用 2FA。
4. 有域名後，為面板簽發受信任憑證。

### 其他方式

```bash
npm install -g ysk-server
sudo ysk-server setup --admin-user admin --admin-password 'YourStrongPass1!' --data-dir /var/lib/ysk-server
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
# 連已登記資料一併清除：
sudo ./uninstall.sh --all --purge-data --yes
```

說明：[安裝](docs/getting-started/install-ZH.md) · [卸載](docs/getting-started/uninstall-ZH.md) · [文件目錄](docs/INDEX-ZH.md)

## 功能

| 範疇 | 已交付 |
|:-----|:-------|
| **網站** | 專案、Git 部署、逐站隔離 |
| **檔案** | 檔案管理、公開分享、WebDAV、FTPS、BT Tracker／WebTorrent |
| **電郵** | 網域、郵箱、投遞檢查（不保證全球入匣） |
| **資料** | MySQL、MariaDB、PostgreSQL、Redis |
| **邊緣** | DNS、SSL、Nginx、Apache、CDN agents |
| **安全** | 防護、SSH／2FA、VPN、VNC |
| **容器** | Docker 引擎 |
| **運維** | 指標、日誌、終端、cron、備份、更新 |
| **驗證者** | L1 節點（Beta） |

## CLI

```bash
ysk-server readiness --json
ysk-server help --locale zh-HK
export YSK_EXECUTE=1    # 真正改主機時必須
```

[CLI 參考](docs/cli/reference-ZH.md) · [agent 命令](docs/agent/commands.json) · [agent skill](.grok/skills/ysk-server/SKILL.md)

## 誠實說明

- 安裝面板**不等於**全球電郵入匣已保證。DNS、PTR 與 25 埠仍須自行處理。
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

---

<p align="center">
  <strong>YSK Server</strong> · 掌控自己的主機 ·
  <a href="https://ysk.hk/products/ysk-server">產品頁</a> ·
  <a href="https://ysk.hk/">ysk.hk</a> ·
  <a href="mailto:email@ysk.hk">email@ysk.hk</a>
</p>
