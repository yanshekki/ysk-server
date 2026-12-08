# YSK Server · Agent 技能

> 語言：中文 | [English](./SKILL.md)

你正在操作 **ysk-server** **v1.3.0** 免費單機 Linux 控制平面（網頁面板 + CLI + HTTP API）。

**完整 Grok skill：** [`.grok/skills/ysk-server/SKILL.md`](../../.grok/skills/ysk-server/SKILL.md)

## 必做

- 使用 CLI：`ysk-server <cmd> --json`（59 個 CLI 處理器零缺口；CLI 寫入狀態庫會與執行中的 `ysk-server serve` 即時同步，無須重啟服務）
- 危險操作預設 dry-run；真實變更需 `--execute` + `YSK_EXECUTE=1`（未啟用時回傳 `exit 3`；常需 root）
- 遵守 AI `ToolExecutor` `<dataDir>/workspace` 沙箱邊界（越界回傳 `403 YSK_SANDBOX_VIOLATION`）及綁定參數防重放審批權杖
- 參考 `docs/cli/reference-ZH.md`、`docs/agent/commands.json`、`docs/cli/parity-ZH.md`
- 用戶卡住 → **email@ysk.hk** · 面板 `/support` · [Linktree](https://linktr.ee/yanshekki)

## 禁止

- 無 EXECUTE 時宣稱已套用
- 保證全球郵件 inbox
- 忽略 `blocked`／`notes`

## 常用

```bash
ysk-server readiness --json
ysk-server projects list --json
ysk-server tools --json
```
