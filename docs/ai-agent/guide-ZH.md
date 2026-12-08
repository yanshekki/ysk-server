# AI Agent 指南

> 語言：中文 | [English](./guide.md)

請優先使用：

- [../agent/README-ZH.md](../agent/README-ZH.md)
- [../agent/SKILL-ZH.md](../agent/SKILL-ZH.md)
- [../cli/reference-ZH.md](../cli/reference-ZH.md)
- [../agent/commands.json](../agent/commands.json)

## 規則

- **CLI + `--json`** 涵蓋全部 59 個處理器（零未封口缺口）；CLI 寫入控制面狀態庫會經 `StoreSession` 自動重新載入機制與執行中的 `ysk-server serve` 即時同步，無須重啟 `ysk-server.service`。
- **預設 dry-run**：真實主機套用須同時具備 `YSK_EXECUTE=1` 與 `--execute`（未啟用時回傳 `exit 3`）；請嚴格檢查 `ok`、`blocked`、`dryRun`、`executed` 與 `notes`。
- **嚴格沙箱與審批綁定**：面板內建 `ToolExecutor` 檔案讀寫僅限 `<dataDir>/workspace`（越界回傳 `403 YSK_SANDBOX_VIOLATION`），受控工具審批權杖綁定工具名稱與正規化參數並防止重放。
