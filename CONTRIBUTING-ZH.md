# 為 YSK Server 貢獻

> 語言：中文（香港書面語）| [English](./CONTRIBUTING.md)

YSK Server（**v1.3.0**）是**單機** Linux 控制平面（`ysk-server`、`ysk-server-core` 與 `ysk-server-shared` 版本同步發佈）。你將它安裝在自己管理的機器上。行業應用產品（salon、交易、地圖等）不屬於本倉庫。

## 議題與討論區

- 已確認錯誤、功能建議與安裝失敗：GitHub Issues（模板位於 `.github/ISSUE_TEMPLATE/`）。
- 問題與想法：[GitHub Discussions](https://github.com/yanshekki/ysk-server/discussions)。
- 私人聯絡：[email@ysk.hk](mailto:email@ysk.hk)。
- 請勿貼上密碼、OTP／救援碼、API 金鑰、`ysk.json` 或 `BOOTSTRAP-CREDENTIALS.txt`。

## 開發

執行環境基準：**Node.js `>=22`**（CI 與 `install.sh` 預設使用 **Node `24`**）、**`pnpm@9.15.9`**、TypeScript `7`、React `19`、Vite `8` 與 Vitest `5`。

```bash
pnpm install && pnpm build
pnpm gates && pnpm docs:bilingual && pnpm test
```

文件地圖：[docs/INDEX-ZH.md](docs/INDEX-ZH.md)。主機寫入預設維持預演（dry-run），直至具備 **root** + `YSK_EXECUTE=1`（若傳入 `--execute` 但未設定 `YSK_EXECUTE=1`，CLI 會以結束碼 `3` 退出）。

## 品質門檻（`pnpm gates`）

每個 PR 必須通過 `pnpm gates` 全部 **17** 項自動化治理檢查，以及 `pnpm docs:bilingual`（100 對正式中英文文件結構對齊）：

| 門檻命令 | 用途 |
|----------|------|
| `pnpm honesty:lint` | 攔截伺服器與核心路由中的假綠燈 `OpsResult` 及預演不誠實回報 |
| `pnpm primitives:check` | 在 `apps/web` 強制使用 Design System 2.0 標準 UI 元件 |
| `pnpm chrome:check` | 驗證標準頁面骨架（`PageHeader`、`PageStatusBar`、版面結構） |
| `pnpm about-tab:check` | 驗證每個功能頁面均已接上對應的多語言「關於」分頁指南 |
| `pnpm css:reuse` | 守護共用 CSS 設計代幣重用，防止寫死淺色背景與樣式漂移 |
| `pnpm disabled-title:check` | 要求停用狀態的按鈕提供說明原因的 `title` 提示 |
| `pnpm i18n:check-keys` | 驗證全部 13 種語言的詞條鍵值完全一致（每語 `12,970` 個鍵） |
| `pnpm i18n:check-placeholders` | 強制全部 13 種語言的 `{{...}}` 插值代幣維持合法 ASCII 格式 |
| `pnpm i18n:check-ui` | 攔截 React 元件中未翻譯的硬編碼字串 |
| `pnpm i18n:check-api` | 驗證 API 錯誤碼與 `OpsResult` 備註鍵值均可正確解析 |
| `pnpm i18n:check-glossary` | 強制執行香港書面語（`zh-HK`）詞彙規範並攔截口語字詞 |
| `pnpm i18n:check-brand` | 保護英文品牌與上游軟件專有名稱不被誤譯 |
| `pnpm i18n:check-drift` | 確保產出的語言 JSON 檔案與源碼產生器保持零漂移 |
| `pnpm i18n:check-guides` | 驗證 56 篇「關於」分頁指南在各語言目錄中結構一致 |
| `pnpm i18n:check-no-uiinline-default` | 禁止在 UI 內嵌繞過語言包的行內預設文案 |
| `node scripts/cli-panel-parity.mjs --strict` | 封存 100% 面板 ≡ CLI 對齊（59 個處理器維持 `0` 個未解缺口） |
| `node scripts/no-external-assets.mjs` | 禁止載入第三方 CDN 字型或腳本，確保面板 CSP 完全自給自足 |

## 依賴更新

Dependabot 每週為 pnpm workspace（`ysk-server`、`ysk-server-core`、`ysk-server-shared`、`apps/web`）與 GitHub Actions 開立分組的 **minor／patch** PR。安全性更新已在倉庫啟用。請勿為了合併升級而放寬 CI。主版本升級維持每週人工審查，流程與 [docs/security/](docs/security/) 相同。

## 安裝 CI

| 時機 | 檢查內容 |
|------|----------|
| 每個 PR／推送至 `main` | 在 Ubuntu **22.04／24.04／26.04** 容器執行 `scripts/ci-install-smoke.sh`（語法、`--help`、SHA-256 校驗碼、版本釘選一致性）。 |
| 每週排程 + **Run workflow** | 在同一矩陣執行 `install.sh --non-interactive --plan minimal --from-source --no-install-systemd`。全新從源碼安裝會保留 pnpm 依賴樹（不會覆蓋 npm tarball）。 |

`.github/workflows/ci.yml` 中的 Gates／Probe SSOT／Build & test 均在 Node **24** 上執行。`recommended`／`full` 方案仍應在真實 VPS 上驗證（`ufw`、`nginx`、PowerDNS、SQL 引擎）。
