# `root` 與 `YSK_EXECUTE` 執行閘門

> 語言：中文 | [English](./root-execute.md)

**用途：** 明確定義 YSK Server 控制平面與 CLI 在何種雙重閘門條件下，方獲允許變更真實 Linux 主機。

## 執行狀態矩陣

| 執行環境狀態 | HTTP（經 `sendOpsResult`） | CLI 行為（`v1.3.0`） |
|--------------|----------------------------|----------------------|
| 未設 `YSK_EXECUTE`、未加 `--execute` | 僅於 `dataDir` 寫入受管檔案（`written`）或回傳 `403`（`blocked`） | 安全輸出 **dry-run** 計劃（`exit 0`，`dryRun: true`） |
| 未設 `YSK_EXECUTE` **但傳入** `--execute` | `403`（`blocked: true`，`requiresExecute: true`） | 拒絕變更主機並回傳結束碼 **`exit 3`** |
| 已設 `YSK_EXECUTE=1`、非 root 用戶 | 僅一般用戶權限任務可執行；`useradd`／`apt`／`systemctl`／UFW 回傳 `403`（`requiresRoot: true`） | 遇到需 `root` 之操作回傳 **`exit 3`** |
| `root` + `YSK_EXECUTE=1`（CLI 另加 `--execute`） | 執行完整系統套用（`applied`）及套用後健康檢查 | 真實執行主機命令（成功 `exit 0`，主機命令錯誤 `exit 5`） |

## CLI 呼叫模式（`v1.3.0`）

```bash
# 1. 零副作用說明與 dry-run 預覽（包含 ask 與 serve 的 --help 亦保證零副作用）
ysk-server nginx sync --help
ysk-server nginx sync --data-dir /var/lib/ysk-server --json

# 2. 真實主機變更（必須同時具備 YSK_EXECUTE=1 與 --execute / --apply）
export YSK_EXECUTE=1
ysk-server nginx sync --data-dir /var/lib/ysk-server --execute --json
```

全域 `--data-dir` 旗標不論置於子命令之前或之後均可正確解析；以 `root` 執行且未指定時，會自動預設為 `/var/lib/ysk-server`。

## 主機執行縱深防禦（`v1.3.0`）

- **杜絕命令列參數洩密：** 資料庫密碼與 Restic/S3 金鑰一律經由子進程 `env` 或 `0600` 暫存檔（配合 `runuser -u postgres`）傳遞，絕不暴露於 `/proc/<pid>/cmdline`。
- **安全命令建構：** 全面以固定 `execFile`／`spawn` 參數陣列取代雙引號 `bash -c` 內插 `JSON.stringify` 的寫法，並在啟動 PTY 與 PM2 子進程前剔除控制平面敏感 `process.env`。
- **防符號連結越界：** 租戶 PM2、Cron、`tar` 與 `chown` 在切換為 `ysks_*` 執行前均會驗證正規化真實路徑。

## 相關

[root-apply-ZH.md](./root-apply-ZH.md) · [real-ops-ZH.md](./real-ops-ZH.md) · [../architecture/ops-honesty-ZH.md](../architecture/ops-honesty-ZH.md)
