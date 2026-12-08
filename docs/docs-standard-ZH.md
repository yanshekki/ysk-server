# 文件標準（面板 + CLI）

> 語言：中文（香港書面語）| [English](./docs-standard.md)

**範圍：** `docs/` 正式產品文件、`CONTRIBUTING*` 與根目錄 `README*`（v1.3.0 共 **100** 對受 CI 把關的中英文文件）。  
**不在範圍：** UI 語言包（`packages/shared/locales`）、歷史歸檔筆記（`docs/_archive/`）。

---

## 1. 目標

1. 每一項**生產面板能力**均有對應功能手冊說明。  
2. 每一個 **CLI 入口**（全部 56 個一級命令／59 個處理器）均列入 CLI 參考，並標明風險與誠實邊界。  
3. **英文**與**香港書面語**（`*-ZH.md`）維持結構對等（`pnpm docs:bilingual`）。  
4. 操作員與 AI 代理可由任務 → 面板路徑 → CLI 命令直接對照，無須臆測。

---

## 2. 讀者分層（只寫該層所需詳盡度）

| 層 | 讀者 | 主要文件 | 內容 |
|----|------|----------|------|
| **L0 導航** | 所有人 | `INDEX-ZH.md`、`README-ZH.md` | 地圖 + 最近三個版本 + 一句誠實邊界 |
| **L1 操作路徑** | 操作員 | `user-manual/manual-ZH.md` | Day-0…N 流程，連到 L2 |
| **L2 功能手冊** | 操作員／支援 | `features/<domain>-ZH.md` | 面板 + CLI 能力對照表 |
| **L3 CLI 百科** | 操作員／AI | `cli/overview-ZH.md`、`cli/reference-ZH.md` | 旗標、結束碼、全部一級命令 |
| **L4 機器目錄** | AI／CI | `agent/commands.json`、`cli/parity-inventory.json` | 機器可讀盤點目錄 |
| **L5 架構／部署** | 開發／SRE | `architecture/`、`deploy/`、`security/` | 持久化、隔離、RBAC 與安全深度設計 |

**請勿**在 L2 貼上完整 argv 參數百科；L2 連到 L3 即可。

---

## 3. 唯一真相來源（SSOT）

```
程式（CLI_COMMANDS + routes + FEATURE_SECTIONS）
        │
        ▼
cli-panel-parity.mjs --strict   （由 pnpm gates 強制執行）
        →  control-plane-inventory.json + parity-inventory.json
        │
        ├─► features/*        （面板流程 + CLI 對照）
        ├─► cli/reference*    （56 個命令百科）
        ├─► api/overview*     （面板 × CLI × API 前綴）
        └─► agent/commands.json
```

| 關注點 | 權威來源 |
|--------|----------|
| 命令是否存在？ | `apps/server/src/cli.ts` 的 `CLI_COMMANDS`（56 個）與 59 個處理器／`cli/cmd-*.ts` |
| 面板導航項目？ | `apps/web/src/shared/nav/features.ts`（50 個導航項；預設顯示「核心與已安裝」） |
| HTTP 介面？ | `apps/server/src/routes/*` + `packages/shared/src/route-capabilities.ts` |
| 缺口狀態 | `node scripts/cli-panel-parity.mjs --strict`（已在 `pnpm gates` **封板**，維持 `0` 個缺口） |

---

## 4. 語言

| 語系 | 規則 |
|------|------|
| **en** | 專業、簡潔、無浮誇行銷用語。命令名稱、路徑、旗標與上游品牌保持英文。 |
| **zh-HK 書面（`*-ZH.md`）** | **香港書面語**。嚴禁粵語口語字詞（`嘅/喺/唔/咗/啲/嚟/晒`）。軟件與技術專名保留英文（WireGuard、PowerDNS、Passkey、RFB），並輔以清晰中文語境。 |
| **結構** | 標題層級數量（`#`、`##`、`###`、`####`）完全一致、程式碼區塊（` ``` `）數量完全一致、表格列數對齊，且行數比例合規。執行 `pnpm docs:bilingual` 驗證。 |

正式雙語檔案頁首：

```markdown
> Language: English | [中文](./foo-ZH.md)
```

```markdown
> 語言：中文（香港書面語）| [English](./foo.md)
```

### 誠實術語對照

| EN | ZH |
|----|----|
| dry-run | 預演／試跑模式（不變更主機） |
| blocked | 已阻擋（例如欠缺 `YSK_EXECUTE=1` 或 `root`，CLI 結束碼 `3`） |
| written | 已寫入（控制平面資料目錄） |
| applied | 已套用（主機服務實際生效） |
| EXECUTE / `YSK_EXECUTE=1` | 系統變更權限（環境變數閘門） |
| `--execute` | 要求嘗試真實主機變更 |
| panel-only | 僅面板（互動式瀏覽器介面，共 5 項） |

---

## 5. 功能手冊範本（L2）

每個 `docs/features/<domain>.md` 與 `-ZH.md` **必須**包含：

1. **用途** — 一句產品定義 + 非目標  
2. **面板** — 路由、主要分頁／`WorkspaceSwitcher` 關聯頁、能力鍵、RBAC 說明  
3. **能力對照表** — 欄位：面板操作 | CLI | 風險（`read`／`write-panel`／`write-host`）| 備註  
4. **CLI 速查** — 可直接複製的範例（含 `--json`；主機變更標示 `--execute`）  
5. **誠實邊界** — 預演、`YSK_EXECUTE=1`、`root`、`written` ≠ `applied`  
6. **僅面板 ⚠️**（如有）— 例如 VNC 畫布、網頁終端機、Host Browser  
7. **相關連結** — 矩陣、CLI 參考、部署文件連結  

骨架範本：[`features/_TEMPLATE.md`](./features/_TEMPLATE.md) · [`features/_TEMPLATE-ZH.md`](./features/_TEMPLATE-ZH.md)。

風險欄含義：

| 風險 | 含義 |
|------|------|
| `read` | 不作寫入（`GET` 路由仍受 `GET_ROUTE_CAP_RULES` RBAC 權限保護） |
| `write-panel` | 寫入控制平面資料庫（`StoreSession`）；執行中的 daemon 會自動偵測並即時重載 |
| `write-host` | 需 `--execute` + `YSK_EXECUTE=1`，通常亦需 `root` 權限 |

---

## 6. CLI 參考規則（L3）

對 `CLI_COMMANDS` 中每個**一級**命令：

- 一個 H2 章節  
- 用途（一行）  
- 子命令表（子命令 | 用途 | 是否需 `--execute`）  
- 1–3 個實用範例  
- 連到所屬功能手冊（如適用）  

全域旗標（`--json`、`--execute`、`--data-dir`、`--locale`、`--limit`）與結束碼（`0`–`5`）統一載於 `cli/overview-ZH.md`（參考手冊指向該處）。

---

## 7. 維護規則

1. 變更 CLI 介面 → 在**同一**變更集同步更新 `cli/reference{,-ZH}.md` 與 `agent/commands.json`。  
2. 變更面板生產能力 → 同步更新功能手冊能力對照表及 `product-feature-matrix{,-ZH}.md`。  
3. EN 與 ZH **同一提交／PR** 更新，嚴禁雙語分叉。  
4. 表格優先於冗長段落。  
5. 範例須為合法預演命令，除非專門示範 `--execute` 行為。  
6. 不可臆造命令；一切以源碼或 `ysk-server <cmd> --help` 為準。

### 檢查

```bash
pnpm gates                             # 全部 17 項治理門檻（含嚴格 CLI 對齊）
pnpm docs:bilingual                    # 100 對正式中英文文件結構檢查
pnpm docs:check                        # 雙語結構 + CLI 對齊檢查
```

---

## 8. 文件工作盤點

見 [docs-inventory-ZH.md](./docs-inventory-ZH.md)（涵蓋全部 23 個功能領域與 56 個 CLI 命令的對齊盤點）。

---

## 9. 本計劃明確非目標

- 翻譯 `docs/_archive/` 下的歷史歸檔筆記  
- 直接手動修改產出的 UI 語言 JSON（`packages/shared/locales` 由 `pnpm i18n:rebuild` 與 [i18n-ZH.md](./i18n-ZH.md) 管理）  
- 為 5 項刻意保留的互動式瀏覽器介面虛構無意義的 CLI 包裝

*最後更新：2026-12-08 — YSK Server v1.3.0。*
