# 防護與安全中心

> 語言：中文（香港書面語）| [English](./defense.md)

## 用途

整合主機**防護中心、UFW 防火牆與 Fail2ban** 操作並以統一工作區切換列串聯，內建 Ubuntu 24.04 `systemd` 日誌後端兼容設定，在未啟用 `YSK_EXECUTE=1` 時如實回報阻擋狀態。

**非目標：** 在缺乏主機核心／防火牆工具下保證零入侵；在未安裝 `ufw` 或 `fail2ban` 時靜默宣稱封鎖生效。

## 面板

| 項目 | 值 |
|------|-----|
| 路由 | `/protection`、`/protection/firewall`、`/protection/fail2ban` |
| 導航鍵 | `protection`、`firewall`、`fail2ban`（由 `DefenseWorkspaceBar` `WorkspaceSwitcher` 串聯） |
| 主要操作 | 防護總覽 · 生效封鎖與可疑清單 · 封鎖／解封／白名單 · UFW 規則 · Fail2ban 監獄 · 預設策略 · 時間線 · 整套套用 |
| 能力 | 防護（`defense.read`、`defense.write`、`protection.write`） |
| RBAC | 安全操作員 |

## 能力對照表

| 面板操作 | CLI | 風險 | 備註 |
|----------|-----|------|------|
| 防護狀態／總覽 | `ysk-server defense status --json` | read | `protection` 為 `defense` 的 CLI 別名 |
| 封鎖清單與可疑來源 | `ysk-server defense bans\|suspects --json` | read | 列出目前被封鎖 IP 與威脅評分來源 |
| 封鎖／解封／白名單 | `ysk-server defense ban\|unban\|whitelist --ip IP [--execute] --json` | write-host | 防止誤封本機出口 IP、目前登入 IP 或 `ignoreip` |
| 防火牆檢視與規則變更 | `ysk-server defense firewall [status\|allow\|deny\|delete …] [--port N] [--proto tcp\|udp] [--execute] --json` | read / write-host | 變更須同時具備 `YSK_EXECUTE=1` + `--execute`（未啟用時回傳退出碼 `3`） |
| Fail2ban 狀態與策略 | `ysk-server defense fail2ban [status\|apply …] [--execute] --json` | read / write-host | 產生支援 Ubuntu 24.04 `backend = systemd` 的 `jail.local` |
| 預設策略與事件時間線 | `ysk-server defense presets\|timeline --json` | read | 讀取防護預設集與近期防護事件 |
| 套用整套防護基線 | `ysk-server defense stack-apply --execute --json` | write-host | 將防火牆與 Fail2ban 基線一併套用至主機 |

## CLI 速查

```bash
ysk-server defense status --json
ysk-server defense bans --json
ysk-server defense fail2ban --json
export YSK_EXECUTE=1
ysk-server defense firewall allow --port 8443 --proto tcp --execute --json
ysk-server defense ban --ip 198.51.100.42 --execute --json
ysk-server defense stack-apply --execute --json
```

## 工作區切換與 Ubuntu 24.04 兼容

- **統一 `WorkspaceSwitcher`（`DefenseWorkspaceBar`）：** `/protection`（防護總覽）、`/protection/firewall`（UFW 防火牆）與 `/protection/fail2ban`（Fail2ban 監獄）共用支援觸控橫向捲動的 `WorkspaceSwitcher` 切換列，可於三個防護頁面間一鍵切換。
- **Ubuntu 24.04 Fail2ban `systemd` 日誌後端支援：** Ubuntu 24.04 預設不再安裝 `rsyslog` 或產生 `/var/log/auth.log`、`/var/log/mail.log`。`writeFail2banJailLocal`（`packages/core/src/hosting/fail2ban-ops.ts`）會自動為由 journald 記錄的監獄（`sshd`、`postfix`、`dovecot`）寫入 `backend = systemd`（`[DEFAULT]` 維持 `backend = auto`），確保 `fail2ban.service` 正常啟動而不因缺少傳統日誌檔失敗。

## 誠實邊界

- 線上 UFW 與 Fail2ban 變更必須**同時**具備 `--execute` 與 `YSK_EXECUTE=1`（未啟用時回傳退出碼 `3` 及 `blocked: true`），並需 `root` 權限。
- 當主機未安裝 `ufw` 或 `fail2ban-client` 時採預設拒絕（fail-closed）並如實回報，絕不偽裝成成功。
- 防自鎖保護：面板會明確標示本機對外出口 IP、操作員目前登入 IP 及 Fail2ban `ignoreip`，並拒絕一鍵封鎖該等位址。
- 已驗證的控制平面輪詢請求會歸類為面板流量，不會推高主機威脅評分。
- Nginx 設定預覽不會將受信任代理的 `set_real_ip_from` CIDR 渲染為可點擊封鎖連結。

## 僅面板 ⚠️

| 介面 | 理由 |
|------|------|
| — | `ysk-server defense` 已提供完整 CLI 對等支援 |

## Related / 相關

- [安全與認證](./security-auth-ZH.md) · [系統與主機](./system-host-ZH.md)
- [CLI 參考](../cli/reference-ZH.md)
