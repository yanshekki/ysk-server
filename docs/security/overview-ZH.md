# 安全概覽

> 語言：中文 | [English](./overview.md)

YSK Server 是**單機**控制平面。安全模型對主機變更 **fail-closed**，並誠實標示面板能做／不能做的事。

## 原則

| 原則 | 做法 |
|------|------|
| 執行閘 | 主機變更須同時具備 `YSK_EXECUTE=1` 與 `--execute`（未啟用時回傳 `exit 3`；常需 root） |
| 認證 | 工作階段權杖（單次請求 `WeakMap` 快取）+ TOTP 提權 + **WebAuthn Passkey**（嚴格驗證預期 Origin）；API 金鑰雜湊存放 |
| RBAC | 中央權限守衛（`route-capabilities.ts`）同時保護 **`GET` 讀取端點與變更路由**（`users.impersonate` 優先於 `users.manage`） |
| 沙箱與審批綁定 | 檔案操作限於公用或專案根；AI `ToolExecutor` 嚴格限制於 `<dataDir>/workspace`（越界回傳 `403 YSK_SANDBOX_VIOLATION`）並採用綁定參數之一次性審批權杖 |
| 租戶與密鑰隔離 | SFTP 金鑰禁止 `root`／系統 UID（`422`）；防符號連結穿越之 PM2／Cron／Tar／Chown 隔離；剝離 PTY／PM2 `process.env` 密鑰，並於 `0600` `ysk.json` 以 `yskenc:v1:` 靜態加密 |
| 審計與供應鏈 | 控制面操作寫入 audit；官方 Node Tarball 強制 SHA-256 校驗；VNC `viewOnly` 由伺服器按 RFC 6143 過濾封包 |

## 功能

- **面板登入／工作階段／API 金鑰／Passkey** — 見 [security-auth-ZH.md](../features/security-auth-ZH.md)
- **面板 2FA（TOTP 與 WebAuthn Passkey）** — [2fa-ZH.md](./2fa-ZH.md)（與 SSH 2FA 分開）
- **SSH 身分／FIDO2／SSH 2FA** — [ssh-ZH.md](./ssh-ZH.md)
- **主機防護（UFW、fail2ban、防護中心）** — [defense-ZH.md](../features/defense-ZH.md)
- **公開檔案分享** — token 連結；可選密碼（`scrypt` 加鹽；僅經 `X-Share-Password` 標頭傳送）；可到期；認證限流
- **WebDAV** — Basic `ysk` + 一次性權杖；停用即撤銷；認證限流

覆核：[phase-0-review-ZH.md](./phase-0-review-ZH.md) · [phase-7-review-ZH.md](./phase-7-review-ZH.md) · [audit-1.0.8-ZH.md](./audit-1.0.8-ZH.md) · [2026-10-05 供應鏈](./2026-10-05-supply-chain-ZH.md) · [2026-10-11 供應鏈](./2026-10-11-supply-chain-ZH.md) · [2026-10-18 供應鏈](./2026-10-18-supply-chain-ZH.md) · [2026-10-25 供應鏈](./2026-10-25-supply-chain-ZH.md) · [2026-11-01 供應鏈](./2026-11-01-supply-chain-ZH.md) · [2026-11-08 供應鏈](./2026-11-08-supply-chain-ZH.md) · [2026-11-15 供應鏈](./2026-11-15-supply-chain-ZH.md) · [2026-11-22 供應鏈](./2026-11-22-supply-chain-ZH.md) · [2026-11-29 供應鏈](./2026-11-29-supply-chain-ZH.md) · [2026-12-06 供應鏈](./2026-12-06-supply-chain-ZH.md)

## CLI

```bash
ysk-server security status --json
ysk-server security sessions list --json
ysk-server security api-keys list --json
ysk-server defense status --json
ysk-server ssh-key list --json
ysk-server files webdav status --json
```

## 操作員清單

1. 強管理員密碼；管理員開面板 TOTP
2. 面板、WebDAV、公開分享優先 HTTPS
3. 非套用變更時關閉 `YSK_EXECUTE`
4. 重大變更後檢查 audit 與就緒
5. 人員異動後輪換 WebDAV 權杖

## 相關

- Phase 0 審查：[phase-0-review-ZH.md](./phase-0-review-ZH.md)
- RBAC 路由審計：[rbac-route-audit-ZH.md](./rbac-route-audit-ZH.md)
