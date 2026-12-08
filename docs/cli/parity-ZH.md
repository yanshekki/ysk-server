# 面板 ↔ CLI 對齊

> 語言：中文（香港書面語）| [English](./parity.md)

**狀態：已封口並入閘（v1.3.0 共 56 個指令／59 個處理器零未封口缺口）。** 所有生產側欄功能域均具備頂層 CLI 入口，`--data-dir` 置於任何位置皆可解析，`--help` 保證零副作用，且 CLI 狀態庫變更經 `StoreSession` 與 `reloadIfStale` 與背景服務即時同步（無須重啟 `ysk-server.service`）。檢查閘：`node scripts/cli-panel-parity.mjs --strict`。刻意僅限面板：終端 PTY、VNC 畫布、Host Browse、檔案預覽、公開分享落地頁、Support。

**硬規則：** 面板每一項生產能力都必須有 CLI 入口（或明確標為 ⚠️ 僅限面板 UX）。自動化優先使用 `--json`。

| 標記 | 含義 |
|------|------|
| ✅ | CLI 可用 |
| ⚠️ | 部分／需旗標／刻意僅限面板（已附說明） |
| ❌ | 面板有、CLI 缺（**不可無標記上線**） |

完整對照表與軌跡：**[panel-parity-matrix-ZH.md](./panel-parity-matrix-ZH.md)**  
機器盤點：**[parity-inventory.json](./parity-inventory.json)**（`node scripts/cli-panel-parity.mjs`）  
功能手冊：**[../docs-inventory-ZH.md](../docs-inventory-ZH.md)** · **[../docs-standard-ZH.md](../docs-standard-ZH.md)**

---

## 控制平面

| 面板 / API | CLI | 狀態 |
|-------------|-----|------|
| 初始化／首位管理員 | `ysk-server setup` | ✅ |
| 啟動 API+UI | `ysk-server serve` | ✅ |
| 就緒檢查／doctor | `readiness` · `doctor` | ✅ |
| 健康檢查／通知提示 | `health [--url]` · `notifications` | ✅ |
| 系統單元安裝 | `system unit-install` | ✅ |
| 狀態資料庫 | `store status\|export\|import\|migrate` | ✅ |
| 面板自我更新 | `update [--check\|--apply]` | ✅ |
| 主機套件清冊 | `updates hub\|inventory\|apply\|apply-batch` | ✅ |
| 軟件目錄與堆疊 | `software …` · `stack …` | ✅ |

## 高優先功能面（已封口）

| 面板 | CLI | 狀態 |
|------|-----|------|
| 用戶／配額方案／RBAC | `users …` · `packages …` · `rbac …` | ✅ v1.3 |
| 專案（9 種執行環境、env、配額） | `projects …` | ✅ v1.3 |
| Nginx／SSL／面板 TLS | `nginx …` · `ssl …` · `ssl panel-tls …` | ✅ v1.3 |
| Apache | `apache sites\|settings …` | ✅ C3 |
| 服務網絡暴露／Real-IP／網卡 | `network ifaces\|exposure\|real-ip` · `real-ip …` | ✅ v1.3 |
| 資料庫／匯出匯入／臨時帳號／SQL 切換 | `db …` · `db sql-engine …` | ✅ v1.3 |
| Redis 鍵管理 | `redis …` | ✅ C5 |
| FTP 帳戶／檔案分享／BT Tracker | `ftp …` · `files shares …` · `bt-tracker …` | ✅ C6 |
| 郵件網域／別名／佇列／中繼 | `email …` | ✅ v1.3 |
| DNS 區域／記錄／DNSSEC／修復／DDNS | `dns …` | ✅ v1.3 |
| 防護中心／UFW／Fail2ban／日誌清理 | `defense …` · `logs …` | ✅ v1.3 |
| Docker Engine 與 Compose | `docker status\|ps\|images\|run\|compose\|volumes\|networks\|prune\|engine` | ✅ v1.3 |
| Validators（Beta） | `validators …` | ✅ v1.3 |
| VPN／VNC | `vpn …` · `vnc …`（畫布 ⚠️） | ✅ C2 |
| Runtimes（9 種語言環境） | `runtimes list\|install\|switch\|uninstall` | ✅ C7 |

僅限面板 ⚠️ 列請參閱對等矩陣。

---

## 說明探索

```bash
ysk-server --help
ysk-server --help --json
ysk-server help [--locale zh-HK|zh-CN|en]
node scripts/cli-panel-parity.mjs --strict
```

機器可讀目錄：[../agent/commands.json](../agent/commands.json)。

## 驗收標準

- [x] 管理面板範圍內無未標記生產 ❌  
- [x] 全部 56 個 CLI 指令支援零副作用 `--help` 與結構化 `--json` 輸出  
- [x] 刻意僅限面板的互動 UX 已明確記錄  
- [x] 自動化對齊與雙語結構檢查閘通過  
- [x] CLI 與背景服務狀態庫即時同步（`StoreSession` + `reloadIfStale`）  

*最後更新：2026-12-08 — v1.3.0 控制平面清單已封口並入閘。*
