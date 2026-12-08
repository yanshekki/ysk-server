# AI Agent

> 語言：中文 | [English](./README.md)

## 規則

1. 優先 **CLI + `--json`**，不要只靠實驗性 fleet UI。CLI 寫入變更會經 `StoreSession` 時間戳同步機制與執行中的 `ysk-server serve` 即時同步。  
2. 先執行 `readiness` 與唯讀 `list`，再使用 `--execute`（`--help` 絕不產生副作用）。  
3. 解析 `ok`、`blocked`、`dryRun`、`executed`、`notes`（真實主機變更須同時具備 `YSK_EXECUTE=1` 與 `--execute`，被阻擋時回傳 `exit 3`）。  
4. 面板內建 AI 工具（`ToolExecutor`）嚴格限制於 `<dataDir>/workspace` 沙箱內（越界回傳 `403 YSK_SANDBOX_VIOLATION`），受控操作須持綁定參數之一次性審批權杖。  
5. 閱讀 [../cli/reference-ZH.md](../cli/reference-ZH.md) 與 [commands.json](./commands.json)。  

## 常用命令

```bash
ysk-server readiness --json
ysk-server projects list --json
ysk-server docker status --json
ysk-server docker compose ls --json
ysk-server tools --json
ysk-server defense status --json
ysk-server email deliverability --domain example.com --json
ysk-server vpn status --json
ysk-server vnc status --json
ysk-server apache sites list --json
ysk-server network ifaces --json
ysk-server network exposure list --json
ysk-server db status --engine postgres --json
ysk-server redis keys --json
ysk-server rbac roles --json
ysk-server updates inventory --json
ysk-server runtimes list --json
```

完整目錄：[commands.json](./commands.json) · [../cli/reference-ZH.md](../cli/reference-ZH.md)。

## 技能貼入

系統提示請用 [SKILL-ZH.md](./SKILL-ZH.md)。

## Fleet（實驗）

```bash
ysk-server agents fleet list --json
ysk-server agent run --control-plane URL --id AGENT_ID
```

已註冊 ≠ 已連線（需 heartbeat）。已入佇列 ≠ 邊緣已套用。

## 誠實邊界

無 EXECUTE／root 時勿宣稱主機已套用。勿保證全球郵件 inbox 送達。
