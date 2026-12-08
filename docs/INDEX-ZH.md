# YSK Server 文件索引

> 語言：中文（香港書面語）| [English](./INDEX.md)

**產品：** 單機 Linux 控制平面 + 架站面板（`ysk-server` **v1.4.0**）  
**不是：** 多租戶 Reseller SaaS、託管雲端房東平台，亦不保證全球郵件必然直達收件匣。

## 由此開始

| 文件 | 用途 |
|------|------|
| [../README-ZH.md](../README-ZH.md) | 產品概覽、v1.4.0 重點與快速上手 |
| [../CONTRIBUTING-ZH.md](../CONTRIBUTING-ZH.md) | 議題、討論區、17 項 `pnpm gates`、Dependabot、安裝 CI |
| [testing/README-ZH.md](./testing/README-ZH.md) | 單元測試、Vitest 5 覆蓋率與誠實運維原則 |
| [getting-started/install-ZH.md](./getting-started/install-ZH.md) | **`install.sh`** 完整系統堆疊（Ubuntu 22.04／24.04／26.04）+ npm／源碼安裝 |
| [getting-started/uninstall-ZH.md](./getting-started/uninstall-ZH.md) | **`uninstall.sh`** 乾淨卸載（`--keep-data`／零殘留 `--purge-data`） |
| [getting-started/setup-ZH.md](./getting-started/setup-ZH.md) | 首次初始化與初始憑證 |
| [getting-started/go-live-ZH.md](./getting-started/go-live-ZH.md) | 生產上線清單（2FA、Passkey、面板 TLS、備份、主動告警） |
| [getting-started/readiness-ZH.md](./getting-started/readiness-ZH.md) | 就緒探測（`ysk-server readiness --json`） |

## 架構

| 文件 | 用途 |
|------|------|
| [architecture/overview-ZH.md](./architecture/overview-ZH.md) | 分層設計、HTTP／CLI 對齊與誠實運維 |
| [architecture/monorepo-ZH.md](./architecture/monorepo-ZH.md) | 套件邊界（`ysk-server`、`ysk-server-core`、`ysk-server-shared`） |
| [architecture/ops-honesty-ZH.md](./architecture/ops-honesty-ZH.md) | `written` ≠ `applied` + 5 層狀態與訊息去重 |
| [architecture/state-store-ZH.md](./architecture/state-store-ZH.md) | `json`／原生 `node:sqlite`（WAL）／`postgres` + `StoreSession` 即時同步 |

## 文件與介面標準

| 文件 | 用途 |
|------|------|
| [docs-standard-ZH.md](./docs-standard-ZH.md) | **如何撰寫**面板 + CLI 文件（100 對 EN／香港書面語正式文件） |
| [docs-inventory-ZH.md](./docs-inventory-ZH.md) | 域 × 檔案 × 已封板對齊盤點（56 個 CLI 命令、59 個處理器） |
| [copy-i18n-standard-ZH.md](./copy-i18n-standard-ZH.md) | 文案、品牌凍結與香港書面語詞彙標準 |
| [i18n-ZH.md](./i18n-ZH.md) | 13 種語言（每語 `12,970` 鍵、RTL 支援、56 篇多語「關於」指南） |
| [frontend-ui-ZH.md](./frontend-ui-ZH.md) | Design System 2.0、深淺色主題、響應式（`390px`–`1440px+`）與訊息去重 |
| [product-feature-matrix-ZH.md](./product-feature-matrix-ZH.md) | 面板、CLI 與 HTTP API 已交付能力矩陣 |
| [product-page-map-ZH.md](./product-page-map-ZH.md) | 完整路由、側欄、`WorkspaceSwitcher` 與權限地圖 |

## CLI（AI 優先）

| 文件 | 用途 |
|------|------|
| [cli/overview-ZH.md](./cli/overview-ZH.md) | 全域旗標、結束碼（`0`–`5`）、語系與 `StoreSession` 自動同步 |
| [cli/reference-ZH.md](./cli/reference-ZH.md) | **全部 56 個一級命令**（59 個處理器） |
| [cli/parity-ZH.md](./cli/parity-ZH.md) | 面板 ≡ CLI 對齊摘要（`0` 個未解缺口） |
| [cli/panel-parity-matrix-ZH.md](./cli/panel-parity-matrix-ZH.md) | 已封板對齊矩陣（`cli-panel-parity.mjs --strict`） |
| [api/overview-ZH.md](./api/overview-ZH.md) | 面板 × CLI × HTTP API 分組 |
| [agent/README-ZH.md](./agent/README-ZH.md) | AI Agent 沙盒（`<dataDir>/workspace`）、審批權杖與操作手冊 |
| [agent/commands.json](./agent/commands.json) | 機器可讀命令目錄 |

## 功能手冊

| 文件 | 面板／域 |
|------|----------|
| [features/projects-ZH.md](./features/projects-ZH.md) | 站點、建置快照（`releases/<ts>`）、一鍵回滾、OS 隔離 |
| [features/email-ZH.md](./features/email-ZH.md) | 郵件網域、SnappyMail／Roundcube 與可送達性檢查 |
| [features/files-ftp-ZH.md](./features/files-ftp-ZH.md) | 檔案管理、公開分享、WebDAV、FTPS、SFTP 金鑰護欄 |
| [features/bt-tracker-ZH.md](./features/bt-tracker-ZH.md) | BT Tracker 與 WebTorrent 分享 |
| [features/databases-ZH.md](./features/databases-ZH.md) | MySQL／MariaDB／PostgreSQL（`runuser -u postgres`）／Redis |
| [features/dns-ssl-nginx-ZH.md](./features/dns-ssl-nginx-ZH.md) | PowerDNS、Let's Encrypt SSL、Nginx + PHP-FPM Socket 快速通道 |
| [features/nginx-sites-ZH.md](./features/nginx-sites-ZH.md) | Nginx 站點控制台 |
| [features/apache-ZH.md](./features/apache-ZH.md) | Apache 站點與設定 |
| [features/runtimes-ZH.md](./features/runtimes-ZH.md) | Node／PHP／Python／Go／Rust／Java／Kotlin／Bun／靜態站點 |
| [features/vpn-ZH.md](./features/vpn-ZH.md) | VPN 伺服器與客戶端 |
| [features/docker-ZH.md](./features/docker-ZH.md) | Docker 引擎控制面與受管 Docker Compose 堆疊編輯器 |
| [features/validators-ZH.md](./features/validators-ZH.md) | L1 驗證者節點（Beta） |
| [features/vnc-ZH.md](./features/vnc-ZH.md) | VNC 帳戶、RFC 6143 `viewOnly` 過濾與分享 |
| [features/security-auth-ZH.md](./features/security-auth-ZH.md) | 登入、WebAuthn Passkey、TOTP 2FA、API 金鑰與審計 |
| [features/defense-ZH.md](./features/defense-ZH.md) | 防火牆、fail2ban 與防護中心 |
| [features/backups-cron-ZH.md](./features/backups-cron-ZH.md) | 專案／Restic 備份（`.env.enc` + `.sql`）與排程 |
| [features/logs-metrics-ZH.md](./features/logs-metrics-ZH.md) | 即時 SSE 日誌串流、30 秒指標歷史與加密主動告警 |
| [features/cdn-agents-ZH.md](./features/cdn-agents-ZH.md) | CDN 與節點代理（fleet agents） |
| [features/users-rbac-ZH.md](./features/users-rbac-ZH.md) | 用戶、方案與完整 `GET` + 寫入 RBAC 路由守衛 |
| [features/system-host-ZH.md](./features/system-host-ZH.md) | 主機、網絡、更新、網頁終端機與面板 TLS |
| [features/host-browse-ZH.md](./features/host-browse-ZH.md) | Host Browser（僅面板 UI，支援流動觸控與虛擬鍵盤） |
| [features/ai-tools-ZH.md](./features/ai-tools-ZH.md) | 沙盒化 AI 工具、`ask` 與 playbook |
| [features/migrate-ZH.md](./features/migrate-ZH.md) | 整機遷移 |

## 運維與安全

| 文件 | 用途 |
|------|------|
| [deploy/root-execute-ZH.md](./deploy/root-execute-ZH.md) | `root` + `YSK_EXECUTE=1` 執行契約 |
| [deploy/systemd-ZH.md](./deploy/systemd-ZH.md) | 控制平面 `ysk-server.service` 單元 |
| [deploy/backup-ZH.md](./deploy/backup-ZH.md) | 備份與完整還原驗證操作 |
| [deploy/real-ops-ZH.md](./deploy/real-ops-ZH.md) | 真實主機套用與降級／預演模式 |
| [deploy/isolation-ZH.md](./deploy/isolation-ZH.md) | 防符號連結穿越的專案 OS 用戶隔離 |
| [security/overview-ZH.md](./security/overview-ZH.md) | 21 點縱深防禦安全模型 |
| [security/rbac-route-audit-ZH.md](./security/rbac-route-audit-ZH.md) | 寫入與 `GET` RBAC 路由權限覆蓋審計 |
| [security/2fa-ZH.md](./security/2fa-ZH.md) | 面板 Passkey、TOTP 2FA 與 SSH 2FA |
| [security/ssh-ZH.md](./security/ssh-ZH.md) | SSH 身分與 SFTP 規則 |
| [api/overview-ZH.md](./api/overview-ZH.md) | HTTP API 地圖 |

## 法律文件

| 文件 | 用途 |
|------|------|
| [legal/README-ZH.md](./legal/README-ZH.md) | 使用條款、私隱政策、免責聲明 — 正式英文 + 香港書面語 |
| [../LICENSE](../LICENSE) | MIT 原始碼授權 |

## 操作員手冊

| 文件 | 用途 |
|------|------|
| [user-manual/manual.md](./user-manual/manual.md) | Operator handbook — Day-0 to Day-N (EN) |
| [user-manual/manual-ZH.md](./user-manual/manual-ZH.md) | 操作員手冊 — Day-0 至 Day-N（香港書面語） |

## 規格與歷史

| 文件 | 說明 |
|------|------|
| [AI-Secure-Linux-Server-Manager-Spec.md](./AI-Secure-Linux-Server-Manager-Spec.md) | 產品規格（v1.3.0 基準，英文全文） |
| [AI-Secure-Linux-Server-Manager-Spec-ZH.md](./AI-Secure-Linux-Server-Manager-Spec-ZH.md) | 產品規格摘要（v1.3.0 基準，香港書面語） |
| [_archive/](./_archive/) | 歷史缺口清單、階段筆記與程式碼審查記錄 |

## 雙語規範

- 每份正式文件均設有結構對等的 **`-ZH.md`** 姊妹檔，採用**香港書面語**撰寫，標題層級、代碼塊與表格數量完全一致。
- 隨時可透過 `pnpm docs:bilingual`（`node scripts/docs-bilingual-check.mjs`，共 100 對正式文件）驗證結構對齊。
- AI 代理優先使用 **CLI + `--json`**；主機變更預設維持 **dry-run**，直至傳入 `--execute` 及設定 `YSK_EXECUTE=1`（並於需要時以 `root` 執行）。
- 歷史審計快照：[安全 Phase 0](security/phase-0-review-ZH.md) · [安全 Phase 7](security/phase-7-review-ZH.md) · [安全審計 1.0.8](security/audit-1.0.8-ZH.md)。
