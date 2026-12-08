# 功能單入口

> 語言：中文 | [English](./feature-single-entry.md)

## 原則

每項產品能力在側欄與路由上只設**一個**主入口，避免操作員在重複的「安全」、「執行環境」或「系統」選單之間迷失。在 **v1.3.0** 中，面板預設採用「**已安裝優先**」精簡側欄（預設約 16 個核心入口，可一鍵展開全部擴充功能），並配搭橫跨 19 組相關工作區的 **`WorkspaceSwitcher`** 切換列及全域命令面板（`⌘K`／`Ctrl+K`）。

## 規範主入口

| 領域 | 主入口 | 關聯導覽（`WorkspaceSwitcher`／分頁） |
|------|--------|---------------------------------------|
| 主機防護 | `/protection` | 防護總覽、UFW 防火牆、Fail2ban、GeoIP 與自動封鎖規則 |
| 帳號與面板安全 | `/security` | 密碼、TOTP 2FA、WebAuthn Passkey、SSH 身份／2FA、API 金鑰、登入裝置管理 |
| 站點與發佈 | `/projects` | 9 種語言環境、`<homeDir>/releases/<ts>` 發佈快照與一鍵回滾、Nginx + SSL 發佈 |
| 容器管理 | `/docker` | 容器、映像檔、儲存卷及受管 Docker Compose 堆疊編輯器 |
| 資料庫 | `/databases/*` | SQL 資料庫／帳號管理，並附齒輪捷徑直達服務控制台與叢集 |
| 可觀測性與告警 | `/logs`／`/metrics` | 即時 SSE `journalctl -f`／`tail -F` 串流、指標環形緩衝區、加密告警通道 |

## 響應式外殼保證

- 手機（`390px`）、平板（`768px` 與 `1024px` 滑出式抽屜斷點）及桌面（`1440px+`）共用同一套單入口路由，並以單行觸控捲動呈現 `WorkspaceSwitcher` 與分頁列（橫向溢位 `0px`）。
- 透過 `pnpm chrome:check`、`pnpm primitives:check`、`pnpm about-tab:check` 及 `pnpm css:reuse`（`0` 行內樣式），確保所有主入口在深淺色主題下維持一致體驗。

## 相關

[overview-ZH.md](./overview-ZH.md) · [monorepo-ZH.md](./monorepo-ZH.md)
