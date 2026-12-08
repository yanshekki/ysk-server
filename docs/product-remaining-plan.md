# YSK 產品完成度 — v1.3.0 結案與基線紀錄

**更新：** 2026-12-08（v1.3.0 全棧真機回歸 + 3,354+ 測試 + 17 道治理閘門全綠）

**產品定義完成（100%）**＝單機 Linux 控制平面（Web 面板 + 59 處理器 CLI + HTTP API）全領域已封口對齊。  

**驗收：**

```bash
pnpm gates && pnpm docs:bilingual && pnpm typecheck && pnpm test
ysk-server readiness --data-dir /var/lib/ysk-server --json
```

---

## 明確非目標（不做 = 不計欠債）

| 項 | 原因 |
|----|------|
| 多租戶 Reseller 經銷層 | 單機自管控制平面定位 |
| UI 競品名 / 空 redirect | 產品治理閘門禁止 |
| 任意路徑無沙箱讀全碟 / ELK | 安全邊界（日誌採白名單 + journal，AI 工具限 `<dataDir>/workspace`） |
| 多主機商業 SaaS 編排 | 單機優先（CDN／邊緣 agent 為選配） |

---

## v1.2.0–v1.3.0 關鍵封口項目

| 項 | Status |
|----|--------|
| Design System 2.0 深淺雙主題（外置 `/theme-init.js` 零 CSP 報錯）+ `⌘K` 全域命令面板 | **done** |
| 手機（`390px`）／平板（`768px`、`1024px`）／電腦（`1440px+`）240 頁次零橫向溢出 + 五層訊息去重 | **done** |
| WebAuthn Passkey 無密碼登入（`/login`）與裝置管理表（`/security`） | **done** |
| Node 建置管線、`<homeDir>/releases/<ts>` 版本快照與一鍵原子回滾 | **done** |
| Nginx → PHP-FPM Unix Socket 高速直連與加密 `.env.enc` + `.sql` 完整備份還原 | **done** |
| Telegram／Slack／Discord／HMAC Webhook 加密主動告警中心 + 即時 SSE 日誌串流 | **done** |
| Docker Engine + 面板／CLI 受管 Compose YAML 堆疊編排 + L1 驗證者節點（Beta） | **done** |
| `node:sqlite`（WAL）狀態引擎 + `StoreSession` CLI ↔ Daemon 免重啟即時同步 + 59 CLI 處理器零缺口 | **done** |
| 21 項縱深資安加固（`<dataDir>/workspace` 沙箱、防重放審批、SFTP 禁 `root`、全路由 RBAC、`0600` `ysk.json`） | **done** |
| 全倉 4 套件單元與整合測試全綠（`shared` + `core` + `server` + `web` 共 3,354+ 測試） | **done** |

---

## 領域完成度（產品定義）

| 領域 | % |
|------|---|
| Dashboard | 100% |
| Projects | 100% |
| DNS / SSL | 100% |
| Email | 100%* |
| Files / FTP | 100% |
| DB | 100% |
| Backup | 100% |
| Security / Auth / Approvals | 100% |
| Firewall / F2B / Defense | 100% |
| Log Center | 100% |
| System / Updates | 100% |
| AI / Agents | 100%† |

\* Roundcube SSO 需密碼 + 外掛；國際 deliverability 永遠外部。  
† Playbook 齊；vendor fleet installers 不計。

---

## 工程債（不阻擋功能 100%）

| 項 | 說明 |
|----|------|
| Line coverage → 90% | 大量 0% 模組（users-admin、部分 DB engines…）；另開 track |
| Phase 3 platform | Users/Packages 多租戶、商業套餐 — 新產品線 |

---

## 規則（不變）

- 按鈕 = 實 ops 或 preset  
- `written` / `applied` / `blocked` 誠實  
- 不寫競品名  
`