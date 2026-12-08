# 面板 ↔ CLI 對等矩陣

> 語言：中文（香港書面語）| [English](./panel-parity-matrix.md)  
> **狀態：已封口並入閘（v1.3.0 共 56 個指令／59 個處理器零未封口缺口）** — 執行 `node scripts/cli-panel-parity.mjs --strict` 驗證。  
> 清單：[control-plane-inventory.json](./control-plane-inventory.json) · [parity-inventory.json](./parity-inventory.json)

**硬規則：** 每一項生產面板能力都必須有 CLI 入口（或明確標為 ⚠️ 僅限面板）。

| 標記 | 含義 |
|------|------|
| ✅ | CLI 可用（控制平面與主機變更完全對齊） |
| ⚠️ | 刻意僅限面板的互動 UX（已附理由） |
| ❌ | 面板有、CLI 缺 — **發佈前必須實作** |

---

## 生產對齊項目（已封口 ✅）

| ID | 面板功能 | CLI 覆蓋面 | 狀態 | 優先序 |
|----|----------|------------|------|--------|
| vpn | VPN ensure／peers／clients／monitor／firewall | `vpn status\|monitor\|ensure\|stop\|peers\|clients\|firewall\|presets` | ✅ C2 | P0 |
| vnc | VNC accounts／clients／share／novnc／firewall | `vnc status\|settings\|accounts\|clients\|share\|novnc\|session\|firewall` | ✅ C2（瀏覽器畫布 ⚠️） | P0 |
| apache | Apache 站點與全域設定套用 | `apache sites\|settings …` | ✅ C3 | P0 |
| service-exposure | 網絡介面與服務網絡暴露同步（`ysk-svc`） | `network ifaces` · `network exposure list\|get\|put\|sync` | ✅ C3 / v1.3 | P0 |
| real-ip | Real-IP 供應商信任與 CIDR 更新 | `real-ip status\|set\|refresh`（`network real-ip …`） | ✅ C3 | P1 |
| panel-tls | 面板 TLS 狀態／啟用／停用／ACME 簽發 | `ssl panel-tls status\|enable\|disable\|issue`（+ `ssl bootstrap`） | ✅ C3 / v1.3 | P1 |
| updates-inventory | 更新中心／套件清冊／單一與批次套用 | `updates hub\|inventory\|refresh\|apply\|apply-batch\|summary\|self` | ✅ C4 | P1 |
| software-install | 功能軟件安裝／移除／版本查詢 | `software list\|get\|install\|uninstall\|upgrades\|versions`（+ `stack`） | ✅ C4 | P1 |
| db-lifecycle | DB 主控台、生命週期、資料庫、用戶、匯出匯入、臨時帳號、遠端主機 | `db status\|console\|apply\|lifecycle\|install\|databases\|users\|dump\|dumps\|import\|temp-users\|remote-hosts` | ✅ C5 / v1.3 | P1 |
| sql-engine-switch | MySQL ↔ MariaDB 互斥切換 | `db sql-engine preview\|switch` | ✅ C5 | P1 |
| redis-keys | Redis 狀態、設定與鍵值讀寫刪除 | `redis status\|install\|start\|settings\|keys\|get\|set\|del` | ✅ C5 | P2 |
| ftp-accounts | FTPS 設定與帳戶 CRUD | `ftp status\|settings\|accounts\|options\|apply` | ✅ C6 | P2 |
| files-shares-create | 建立公開檔案分享（`direct\|bt\|both`） | `files shares list\|create\|delete\|bt-stats` | ✅ C6 | P2 |
| files-shares-bt-stats | 檔案分享 BitTorrent swarm 統計 | `files shares bt-stats --id` | ✅ C6 | P2 |
| bt-tracker | BT Tracker 服務與 WebTorrent 媒體庫 | `bt-tracker status\|start\|stop\|settings\|torrents\|restore\|jobs\|inspect\|add\|library\|pause\|resume\|remove\|trackers` | ✅ C6 | P2 |
| validators | L1 Validators（Beta）節點生命週期與映像管理 | `validators list\|chains\|disk\|get\|create\|start\|stop\|restart\|logs\|stats\|upgrade\|policy\|clear\|delete\|…` | ✅ v1.3 | P1 |
| docker | Docker Engine、容器、映像、卷、網絡與 Compose | `docker status\|ps\|images\|rmi\|pull\|run\|start\|stop\|restart\|rm\|logs\|inspect\|exec\|compose\|volumes\|networks\|df\|daemon\|prune\|engine` | ✅ v1.3 | P1 |
| email-depth | 郵件網域、信箱、別名、旗標、策略、佇列、中繼、DKIM/DNS、Webmail | `email domains\|mailboxes\|aliases\|flags\|policy\|queue\|relay\|send\|dns\|bootstrap\|deliverability` | ✅ C6 / v1.3 | P2 |
| dns-records | DNS 區域、記錄增刪與驗證、DNSSEC、修復、查詢、DDNS | `dns zones\|zone\|delete\|records\|validate\|dnssec\|heal\|health\|lookup\|ddns` | ✅ C6 / v1.3 | P2 |
| runtimes-full | 9 種執行環境（`node\|php\|python\|go\|rust\|java\|kotlin\|bun` 及 `static` 專案） | `runtimes list\|install\|switch\|uninstall` | ✅ C7 / v1.3 | P2 |

## 刻意僅限面板（⚠️）

| ID | 面板功能 | 理由 |
|----|----------|------|
| host-browse | Host Browse Chromium UI | 互動式瀏覽器介面；工作階段設定受 `network.browse` 權限控管 |
| terminal-pty | 瀏覽器終端 PTY | 互動式瀏覽器終端；並非遠端 SSH 替代品 |
| file-preview-editor | 瀏覽器內文字／媒體預覽編輯器 | 純視覺操作介面；CLI 請用 `files read\|write\|upload` |
| public-share-landing | 公開 `/share/:token` 落地頁 | 訪客瀏覽器下載／WebTorrent 頁面；建立分享由 CLI `files shares create` 提供 |
| vnc-browser-canvas | 面板內 noVNC／RFB 畫布檢視器 | 互動桌面畫布；CLI 提供 `vnc session mint`、`vnc share` 與 `vnc connection` |
| support | 支援／捐助／YSK Limited | 靜態資訊頁（`email@ysk.hk`）；無 CLI 或 API 變更動作 |

---

## 已覆蓋功能域（高層 ✅）

| 功能域 | CLI 入口 |
|--------|----------|
| 控制平面 | `setup` `serve` `readiness` `doctor` `health` `notifications` `store` `system unit-install` `update` |
| 專案 | `projects list\|get\|create\|deploy\|restart\|stop\|suspend\|unsuspend\|publish-nginx\|env\|quota\|limits\|backup\|template\|git\|git-deploy\|ftp\|health\|isolation\|delete` |
| 檔案與 FTP | `files list\|stat\|read\|write\|mkdir\|rm\|rename\|copy\|move\|chmod\|upload\|trash\|webdav\|shares` · `ftp status\|settings\|accounts\|options\|apply` |
| BT Tracker | `bt-tracker status\|start\|stop\|settings\|torrents\|restore\|jobs\|inspect\|add\|library\|pause\|resume\|remove\|trackers` |
| 郵件 | `email domains\|mailboxes\|aliases\|flags\|policy\|queue\|relay\|send\|dns\|bootstrap\|deliverability`（+ `hosting webmail-apply`） |
| Nginx／Apache／SSL／DNS | `nginx status\|list\|sites\|settings\|purge-cache\|test\|sync\|delete` · `apache sites\|settings` · `ssl list\|get\|issue\|upload\|delete\|bootstrap\|panel-tls` · `dns zones\|zone\|delete\|records\|validate\|dnssec\|heal\|health\|lookup\|ddns` |
| 防護與主機安全 | `defense`／`protection`（`status\|bans\|suspects\|ban\|unban\|whitelist\|firewall\|ufw\|fail2ban\|timeline\|presets\|stack-apply`） |
| 身分與 RBAC | `users list\|create\|update\|passwd\|delete\|totp\|totp-clear\|passkeys` · `packages list\|create\|update\|delete` · `rbac list\|show\|set-policy\|restore\|audit` · `audit` · `security` · `ssh-key` · `ssh-2fa` |
| CDN／Fleet／DB 高可用 | `cdn` · `agents` · `fleet` · `agent` · `db-cluster` |
| Cron／備份／遷移 | `cron`（`host list\|edit\|…`） · `backup list\|status\|run\|all\|restore\|delete\|schedule\|settings\|restic\|control-plane` · `migrate`（`orphan-homes`） |
| 服務／主機／日誌 | `services matrix\|start\|stop\|restart\|reload\|enable\|disable` · `host overview\|metrics\|network` · `logs sources\|overview\|units\|journal\|query\|vacuum` |
| 網絡／Real-IP | `network ifaces\|exposure\|real-ip` · `real-ip status\|set\|refresh` |
| 更新／軟件／堆疊 | `updates hub\|inventory\|refresh\|apply\|apply-batch\|summary\|self` · `software list\|get\|install\|uninstall\|upgrades\|versions` · `stack plans\|bundles\|status\|scan\|expand\|install\|uninstall` |
| DB／Redis／Runtimes | `db status\|console\|apply\|lifecycle\|install\|sql-engine\|databases\|users\|dump\|dumps\|import\|temp-users\|remote-hosts` · `redis status\|install\|start\|settings\|keys\|get\|set\|del` · `runtimes list\|install\|switch\|uninstall` |
| Docker 與 Validators | `docker status\|ps\|images\|rmi\|pull\|run\|start\|stop\|restart\|rm\|logs\|inspect\|exec\|compose\|volumes\|networks\|df\|daemon\|prune\|engine` · `validators …` |
| AI | `ask` · `tools`（`tools list`／`tools run`） |

---

## 實作軌跡

| 階段 | 交付內容 | 目標完成度 |
|------|----------|------------|
| **C0** | 本矩陣 + `scripts/cli-panel-parity.mjs` | ~10% |
| **C1** | CLI 模組骨架 | ~20% |
| **C2** | `vpn` + `vnc` | ~40% |
| **C3** | `apache` + `network exposure` + `real-ip` + `ssl panel-tls` | ~55% |
| **C4** | `updates` + `software` | ~70% |
| **C5** | `db` 深度管理 + `redis` 鍵操作 | ~80% |
| **C6** | `files`／`email`／`dns`／`ftp`／`bt-tracker` | ~90% |
| **C7 + v1.3.0** | `runtimes`（9 種）+ `docker` + `validators` + IAM／DB／Nginx／SSL／Logs CRUD + `StoreSession` 即時同步 | 100% |

---

## 重新產生盤點清單

```bash
node scripts/cli-panel-parity.mjs
node scripts/cli-panel-parity.mjs --json
node scripts/cli-panel-parity.mjs --strict   # 如有未標記 ❌ 或 reference.md 遺漏指令即報錯
```

*最後更新：2026-12-08 — v1.3.0 對齊已封口並通過清單檢查閘。*
