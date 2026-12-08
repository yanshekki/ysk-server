# Apache

> 語言：中文（香港書面語）| [English](./apache.md)

## 用途

於 `/apache` 集中管理 **Apache**（`apache2`）虛擬主機、PHP 專案 Apache 設定產物及全域服務設定（唯一專屬入口；專案頁預設發佈至 Nginx）。

**非目標：** 取代 Nginx 作為預設專案邊緣；為同一站點維護雙重權威來源（SSOT）。

## 面板

| 項目 | 值 |
|------|-----|
| 路由 | `/apache` |
| 導航鍵 | `apache` |
| 主要操作 | 站點列表 · 建立 · 更新 · 套用 · 設定預覽 · 全域設定 · 批次清理衝突 · 移除殘留檔案 |
| 能力 | 託管／Apache（`hosting.read`、`hosting.write`） |
| RBAC | 託管操作員 |

## 能力對照表

| 面板操作 | CLI | 風險 | 備註 |
|----------|-----|------|------|
| 列出站點（合併） | `ysk-server apache sites list [--source project\|standalone\|artifact] [--project-id ID] [--q TEXT] --json` | read | 合併 PHP 專案設定、獨立 `sites.json` 及磁碟發現產物 |
| 建立獨立站點 | `ysk-server apache sites create --server-name HOST [--kind proxy\|static\|php] [--upstream …] [--root …] [--ssl] --json` | write-panel | 寫入 `sites.json` |
| 更新獨立站點 | `ysk-server apache sites update --id ID [--server-name …] [--kind …] [--ssl\|--no-ssl] [--force-https\|--no-force-https] --json` | write-panel | 僅限獨立站點 ID（不適用於 `project:*` 或 `artifact:*`） |
| 刪除站點／殘留檔 | `ysk-server apache sites delete --id ID [--execute] --json` | write-panel / write-host | 從主機移除 `artifact:*` 需 `YSK_EXECUTE=1` + `--execute` |
| 套用站點至主機 | `ysk-server apache sites apply --id ID --execute --json` | write-host | 支援獨立站點 ID 與 `project:<id>`（PHP 專案） |
| 檢視設定檔內容 | `ysk-server apache sites conf --id ID --json` | read | 讀取獨立站點、`project:<id>` 或 `artifact:<file>` 的 `.conf` |
| 清理 ServerName 衝突 | `ysk-server apache sites cleanup-conflicts --execute --json` | write-host | 批次停用衝突殘留檔，最後僅執行一次 `configtestAndReload` |
| 讀取／修改全域設定 | `ysk-server apache settings get\|set [--gzip\|--no-gzip] [--http2\|--no-http2] [--server-tokens\|--no-server-tokens] [--client-max-body 10m] [--keepalive …] [--access-log on\|off] --json` | write-panel | 更新控制平面設定 JSON |
| 套用全域設定 | `ysk-server apache settings apply --execute --json` | write-host | 執行語法測試與重載，並同步 UFW 服務暴露埠（`80/tcp`、`443/tcp`） |

## CLI 速查

```bash
ysk-server apache sites list --json
ysk-server apache sites create --server-name app.example.com --kind proxy --upstream 127.0.0.1:3000 --ssl --json
ysk-server apache settings set --http2 --no-server-tokens --client-max-body 25m --json
export YSK_EXECUTE=1
ysk-server apache sites apply --id SITE_ID --execute --json
ysk-server apache sites cleanup-conflicts --execute --json
ysk-server apache settings apply --execute --json
```

完整 argv：[../cli/reference-ZH.md](../cli/reference-ZH.md#apache)。

## 權威模型

| 來源 | 權威 | 同步至系統 |
|------|------|------------|
| 專案（PHP） | 專案域名 + `ysk-{linuxUser}.conf` | 是（受管；同域名的孤立舊設定檔會自動退役） |
| 獨立站點 | `sites.json` | 是（受管） |
| 磁碟殘留產物 | 僅供探索 | **否**（絕不視為第二套 SSOT） |

## 效能與介面去重

- **批次單次重載 `configtestAndReload`：** 清理 `ServerName` 衝突（`cleanupApacheServerNameConflicts`）或淘汰孤立專案設定（`retireOrphanApacheConfsForDomain`）時，系統會先批次移除或停用所有目標 `.conf`（`skipSystem: true`），最後僅執行**一次** `apache2ctl configtest` 與 `systemctl reload apache2`。
- **安裝橫幅與狀態列去重：** `/apache` 將 `<SoftwareInstallBanner>` 配搭 `<SoftwareVersionBar softwareId="apache2" hideWhenNotInstalled />`，未安裝 `apache2` 時只顯示單一安裝引導而不再重複渲染「未安裝」版本列；所有 `OpsResult.notes` 均經 `dedupeOpsNotes()` 去除重複訊息。

## 誠實邊界

- 主機變更必須**同時**具備 `--execute` 與 `YSK_EXECUTE=1`（未啟用時回傳退出碼 `3` 及 `blocked: true`），寫入 `/etc/apache2` 及操作 `systemctl` 亦需 root 權限。
- 資料目錄內**已寫入**的 `.conf` ≠ 線上 Apache **已套用**，必須待 `apply` 成功方為生效。
- `artifact:*` 列代表磁碟上未受管的殘留設定檔；刪除前建議先以 `apache sites conf` 檢視內容。

## 僅面板 ⚠️

| 介面 | 理由 |
|------|------|
| — | `ysk-server apache` 已提供完整 CLI 對等支援 |

## 相關

- [Nginx 站點](./nginx-sites-ZH.md) — 預設專案邊緣
- [面板 ↔ CLI 矩陣](../cli/panel-parity-matrix-ZH.md)
- [CLI 參考 — apache](../cli/reference-ZH.md#apache)
