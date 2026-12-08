# 運維誠實契約

> 語言：中文 | [English](./ops-honesty.md)

YSK Server **絕不會**在僅完成輸入驗證、產生執行計劃或只寫入 `dataDir` 受管設定檔時，假裝真實主機變更已經生效。

## 套用狀態

規範型別與輔助函式定義於 `ysk-server-shared`（`OpsResultDto`、`ApplyStatus`、`localizeOpsResult`、`dedupeOpsNotes`）及 `ysk-server-core`（`honestyFromFlags`）。

| 狀態 | HTTP（經 `sendOpsResult`） | 含義 |
|------|----------------------------|------|
| `draft` | `200` | 僅儲存控制平面資料列；未觸碰主機檔案或系統服務 |
| `written` | `200` | 已於 `dataDir` 寫入受管檔案；**尚未**套用至線上系統 |
| `applied` | `200` | 主機命令、socket 重載或服務切換已真實執行成功 |
| `blocked` | `403` | 因未啟用 `YSK_EXECUTE=1` 及／或缺乏 `root` 權限而被阻擋 |
| `failed` | `422` | 已嘗試執行主機命令，但回傳非零結束碼或健康檢查失敗 |
| `partial` | `200`／`422` | 多步驟流程部分完成；請查閱 `notes` 了解各步驟詳情 |

**由 `pnpm honesty:lint` 強制把關的不變量：** 嚴禁同時回傳 `ok: true` 與 `blocked: true`、嚴禁在被阻擋時標示 `apply_status: 'applied'`，且前端在 `apply_status` 為 `written` 或 `failed` 時絕不顯示綠色「已生效」徽章。

## 回饋訊息去重（`v1.3.0`）

誠實的運維訊息在全部 13 種語系下亦須保持精煉清晰：

- **共用層訊息去重：** `translateNotes()` 內建 `dedupeOpsNotes()`，在回應送達面板或 CLI 前自動摺疊重複的本地化 `notes[]` 條目。
- **前端五層去重：** `PageStatusBar` 移除重複狀態膠囊、`toast-store.ts` 原地合併相同通知、`<SoftwareInstallBanner>` 顯示時自動隱藏下方的 `<SoftwareVersionBar>`，並消除 Nginx、SSL、VPN、SSH、Dashboard 與 `OpsStreamDock` 的重複橫幅。

## CLI 契約

| 結束碼 | 含義 |
|--------|------|
| `0` | 成功（包含未帶 `--execute` 時合法產生的 dry-run 計劃） |
| `1` | 未預期的內部錯誤 |
| `2` | 參數或旗標驗證失敗 |
| `3` | 執行被阻擋（未設定 `YSK_EXECUTE=1`、未加 `--execute` 或需要 `root`） |
| `4` | 找不到目標資源 |
| `5` | 主機命令執行失敗 |

具變更性質的 CLI 子命令預設為 **dry-run**；若要變更真實主機，必須同時傳入 `--execute`（或 `--apply`）**並**設定 `YSK_EXECUTE=1`（若帶 `--execute` 但未開 `YSK_EXECUTE=1`，將回傳結束碼 `3`）。所有子命令（包括 `ask` 與 `serve`）執行 `--help` 時保證零副作用。

## 操作員檢查清單

1. 檢查 `--json` 或 API 回應中的 `apply_status`、`notes` 與 `blockMessage`。  
2. 確認 `dryRun`、`executed` 以及套用後的健康檢查結果（例如專案版本切換與回滾探測）。  
3. 正式上線前執行 `ysk-server readiness --json`。  

另見：[../deploy/root-execute-ZH.md](../deploy/root-execute-ZH.md) · [../deploy/real-ops-ZH.md](../deploy/real-ops-ZH.md)。
