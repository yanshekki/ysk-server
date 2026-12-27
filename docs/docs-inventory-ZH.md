# 文件盤點（面板 + CLI）

> 語言：中文（香港書面語）| [English](./docs-inventory.md)

追蹤截至 **YSK Server v1.5.1**（`2026-12-27`）的**文件**覆蓋率與對齊狀態。  
標準：[docs-standard-ZH.md](./docs-standard-ZH.md)。計劃切片：**D0–D5** + **v1.2.0／v1.3.0／v1.4.0／v1.4.1／v1.4.2／v1.5.0／v1.5.1 封板**。

| 狀態 | 含義 |
|------|------|
| ⬜ | 尚未按 L2／L3 範本完成 |
| 🔶 | 部分完成／待刷新 |
| ✅ | 符合範本（EN+ZH 結構對等並通過 v1.3.0 驗證） |

---

## 計劃進度

| 切片 | 交付內容 | % | 狀態 |
|------|----------|---|------|
| **D0** | 標準 + 範本 + 本盤點 + INDEX 連結骨架 | 10% | ✅ 完成 |
| **D1** | `cli/overview` + `cli/reference` + `commands.json` | 35% | ✅ 完成 |
| **D2** | 領域手冊（`vpn`、`vnc`、`apache`、`system-host`、`databases`、`runtimes`、`docker`、`validators`） | 60% | ✅ 完成 |
| **D3** | 其餘 `features/*` 手冊深化 + v1.3.0 新增能力 | 85% | ✅ 完成 |
| **D4** | INDEX 整理、`user-manual` Day-0…N、Agent 文件、對齊矩陣中文化 | 95% | ✅ 完成 |
| **D5** | `docs:bilingual`（102 對正式雙語文件）+ `cli-panel-parity.mjs --strict`（`0` 個缺口） | 100% | ✅ 已封板（v1.3.0） |

---

## L3 — CLI 百科

| 檔案 | 覆蓋狀態（v1.3.0） | 切片 |
|------|--------------------|------|
| `cli/overview{,-ZH}.md` | 全部命令分組、結束碼 `0`–`5`、`--data-dir`、`StoreSession` 自動重載 | ✅ D1／v1.3.0 |
| `cli/reference{,-ZH}.md` | 全部 56 個一級命令（含版本快照回滾、Compose 堆疊、告警、Postgres 操作、RBAC） | ✅ D1／v1.3.0 |
| `agent/commands.json` | 與 `CLI_COMMANDS` 完全對齊的機器可讀命令目錄 | ✅ D1／v1.3.0 |
| `cli/parity{,-ZH}.md` | 雙語對齊摘要（`0` 缺失、`0` 部分、`5` 項刻意僅限面板） | ✅ D4／v1.3.0 |
| `cli/panel-parity-matrix{,-ZH}.md` | 受 `pnpm gates` 嚴格把關的對齊矩陣 | ✅ D4／v1.3.0 |

### 一級 CLI 命令（程式 SSOT，共 `56` 個命令／`59` 個處理器）

`setup` `update` `serve` `system` `stack` `tools` `ask` `projects` `users` `packages` `rbac` `audit` `security` `backup` `templates` `hosting` `dns` `logs` `host` `nginx` `ssl` `db-cluster` `ssh-key` `ssh-2fa` `services` `defense` `protection` `cdn` `agents` `fleet` `agent` `store` `files` `cron` `email` `health` `notifications` `readiness` `doctor` `migrate` `vpn` `vnc` `apache` `network` `real-ip` `updates` `software` `db` `redis` `ftp` `runtimes` `bt-tracker` `validators` `docker` `version` `help`

全部 56 個一級命令均已寫入 `cli/reference{,-ZH}.md`，並由 `node scripts/cli-panel-parity.mjs --strict` 自動驗證。

---

## L2 — 功能手冊（共 23 個領域）

| 域 | 檔案 | 面板路由 | 主要 CLI | 文件狀態 | 切片 |
|----|------|----------|----------|----------|------|
| projects | `projects{,-ZH}.md` | `/projects` | `projects`、`templates` | ✅ | D3／v1.3.0 |
| email | `email{,-ZH}.md` | `/email` | `email` | ✅ | D3／v1.3.0 |
| files-ftp | `files-ftp{,-ZH}.md` | `/files`、`/ftp` | `files`、`ftp` | ✅ | D3／v1.3.0 |
| bt-tracker | `bt-tracker{,-ZH}.md` | `/bt-tracker` | `bt-tracker` | ✅ | D3 |
| databases | `databases{,-ZH}.md` | `/databases/*`、`/redis` | `db`、`redis`、`db-cluster` | ✅ | D2／v1.3.0 |
| dns-ssl-nginx | `dns-ssl-nginx{,-ZH}.md` | `/dns`、`/ssl`、`/nginx` | `dns`、`ssl`、`nginx` | ✅ | D3／v1.3.0 |
| nginx-sites | `nginx-sites{,-ZH}.md` | `/nginx` 站點介面 | `nginx` | ✅ | D3 |
| apache | `apache{,-ZH}.md` | `/apache` | `apache` | ✅ | D2 |
| runtimes | `runtimes{,-ZH}.md` | 9 個執行環境頁 | `runtimes`、`hosting` | ✅ | D2／v1.3.0 |
| docker | `docker{,-ZH}.md` | `/docker`（容器 + Compose 堆疊） | `docker` | ✅ | D2／v1.3.0 |
| validators | `validators{,-ZH}.md` | `/validators`（Beta） | `validators` | ✅ | D2 |
| security-auth | `security-auth{,-ZH}.md` | `/login`、`/security`（Passkey + 2FA） | `security`、`ssh-key`、`ssh-2fa`、`audit` | ✅ | D3／v1.3.0 |
| defense | `defense{,-ZH}.md` | `/protection/*` | `defense`、`protection` | ✅ | D3／v1.3.0 |
| vpn | `vpn{,-ZH}.md` | `/vpn` | `vpn` | ✅ | D2 |
| vnc | `vnc{,-ZH}.md` | `/vnc` | `vnc` | ✅ | D2／v1.3.0 |
| users-rbac | `users-rbac{,-ZH}.md` | `/users` | `users`、`packages`、`rbac` | ✅ | D3／v1.3.0 |
| system-host | `system-host{,-ZH}.md` | `/system/*`、`/updates`、`/terminal` | `host`、`network`、`real-ip`、`updates`、`software`、`services` | ✅ | D2／v1.3.0 |
| backups-cron | `backups-cron{,-ZH}.md` | `/backups`、`/cron` | `backup`、`cron` | ✅ | D3／v1.3.0 |
| logs-metrics | `logs-metrics{,-ZH}.md` | `/logs`、`/metrics`（SSE + 告警） | `logs`、`host`、`notifications` | ✅ | D3／v1.3.0 |
| cdn-agents | `cdn-agents{,-ZH}.md` | `/cdn`、`/agents` | `cdn`、`agents`、`fleet` | ✅ | D3 |
| ai-tools | `ai-tools{,-ZH}.md` | AI 抽屜／審批 | `tools`、`ask` | ✅ | D3／v1.3.0 |
| migrate | `migrate{,-ZH}.md` | `/system/migrate` | `migrate` | ✅ | D3 |
| host-browse | `host-browse{,-ZH}.md` | `/browse` | ⚠️ 僅面板 | ✅ | D3／v1.3.0 |

---

## L0／L1

| 檔案 | 覆蓋狀態（v1.3.0） | 切片 |
|------|--------------------|------|
| `INDEX{,-ZH}.md` | 涵蓋全部 23 篇功能手冊、UI／i18n 標準、產品地圖及安裝卸載指南 | ✅ D4／v1.3.0 |
| `user-manual/manual{,-ZH}.md` | Day-0…Day-N 完整流程，涵蓋 Passkey、版本回滾、Compose、主動告警與流動版介面 | ✅ D4／v1.3.0 |
| `agent/README{,-ZH}.md` | `<dataDir>/workspace` 沙盒、綁定參數的審批權杖與 JSON CLI 流程 | ✅ D4／v1.3.0 |
| `README{,-ZH}.md` | 保留最近三個版本（`1.3.0`、`1.2.0`、`1.1.39`）、安裝卸載與誠實原則 | ✅ D5／v1.3.0 |

---

## 明確僅限面板介面（5 項互動式 UI）

| ID | 理由 |
|----|------|
| 瀏覽器終端機 PTY（`/terminal`） | 互動式瀏覽器終端與流動版快捷鍵列（已登入 SSH 的操作員本身已有 shell） |
| 面板內 VNC 畫布（`/vnc`） | 具 RFC 6143 `viewOnly` 過濾的互動式 RFB 畫布（`vnc session mint` 為 CLI 元資料） |
| Host Browse Chromium 介面（`/browse`） | 互動式遠端瀏覽器視窗，支援流動觸控捲動與虛擬鍵盤（`⌨`） |
| 檔案預覽編輯器（`/files`） | 互動式文字／程式碼編輯體驗；CLI 使用 `files read`／`files write` |
| 公開 `/share/:token` 下載頁 | 公開 HTTP 下載落地頁；分享連結由 `files shares` 建立及管理 |

---

## 檢查

```bash
pnpm gates
pnpm docs:bilingual
```

*最後更新：2026-12-27 — YSK Server v1.5.1（102 對正式中英文文件，0 個 CLI 對齊缺口）。*
