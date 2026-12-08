# Security & authentication

> Language: English | [中文](./security-auth-ZH.md)

## Purpose

Panel **login security**: sessions, API keys, panel 2FA, audit trail; separate from **SSH** identity and SSH 2FA.

**Non-goals:** Replacing OS PAM entirely outside managed helpers.

## Panel

| Item | Value |
|------|--------|
| Route | `/security` |
| Nav key | `security` |
| Main actions | Status · sessions · API keys · 2FA · audit |
| Capability | Security |
| RBAC | Admins |

## Capability matrix

| Panel action | CLI | Risk | Notes |
|--------------|-----|------|-------|
| Security status | `ysk-server security status --json` | read | |
| Sessions | `ysk-server security sessions list\|revoke…` | write-panel | |
| API keys | `ysk-server security api-keys …` | write-panel | token once |
| Audit | `ysk-server audit --json` | read | |
| SSH keys | `ysk-server ssh-key …` | write-host | install needs execute. Login `authorized_keys` can target an existing Linux user with 0 projects. Key test treats nologin after pubkey as PASS. |
| SSH 2FA | `ysk-server ssh-2fa …` | write-host | ≠ panel TOTP |
| Panel-user 2FA policy | `ysk-server security status` · `/security` | write-panel | `requireUserTotp` |
| User 2FA status / clear | `ysk-server users totp\|totp-clear` | write-panel | |

## CLI quick start

```bash
ysk-server security status --json
ysk-server security sessions list --json
ysk-server ssh-key list --json
ysk-server audit --limit 50 --json
```

## Honesty

- SSH TOTP ≠ panel TOTP.  
- Host install paths need EXECUTE + root.  
- If `mustChangePassword` is set, login shows a change-password form (`POST /api/v1/auth/password`) before the dashboard. Weak bootstrap passwords are rejected unless `YSK_ALLOW_INSECURE_DEFAULTS=1`.  
- Saving 2FA policy does not require a TOTP when this account has no 2FA enrolled.  
- Control-plane state `ysk.json` enforces `0600` file permissions on load and write; CLI mutations sync live with the running daemon via `StoreSession` auto-reload without restarting `ysk-server.service`.  

## Panel-only ⚠️

| Surface | Rationale |
|---------|-----------|
| TOTP QR enrollment UI | Interactive; confirm via CLI where exposed |
| WebAuthn Passkey login, enrollment & device management | Browser `navigator.credentials` ceremony (`/login` + `/security` Passkey table, backed by `/api/v1/auth/webauthn/*` with strict Origin verification; requires HTTPS) |

## Related

- [Users & RBAC](./users-rbac.md) · [Security overview](../security/overview.md)  
