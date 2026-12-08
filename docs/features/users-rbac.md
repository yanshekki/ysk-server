# Users, packages & RBAC

> Language: English | [中文](./users-rbac-ZH.md)

## Purpose

Control-plane **users**, **packages** (plans), and **RBAC** policy inspection.

**Non-goals:** Full multi-tenant reseller tree (admin-first product).

## Panel

| Item | Value |
|------|--------|
| Route | `/users` |
| Nav key | `users` |
| Main actions | Users CRUD · packages · role matrix |
| Capability | Admin users / packages / rbac |
| RBAC | Admins |

## Capability matrix

| Panel action | CLI | Risk | Notes |
|--------------|-----|------|-------|
| Users CRUD | `ysk-server users list\|create\|delete\|passwd\|role …` | write-panel | `--totp 0\|1`; live-synced to running daemon via `StoreSession` |
| User 2FA status / clear | `ysk-server users totp\|totp-clear --user NAME` | write-panel | Clear needs `--confirm-username` |
| Packages CRUD | `ysk-server packages list\|create\|update\|delete` | write-panel | Control-plane hosting quota plans |
| RBAC roles / check / audit | `ysk-server rbac list\|roles\|capabilities\|check\|show\|audit` | read | Central route guards enforce capabilities on both `GET` and mutating routes (`users.impersonate` precedes `users.manage`) |

## CLI quick start

```bash
ysk-server users list --json
ysk-server packages list --json
ysk-server rbac list --json
```

## Honesty

- Panel packages are control-plane plans, not apt packages (`updates` / `software`).  
- You cannot delete, suspend, or demote the signed-in account, or the last remaining admin. Demoting another admin asks for confirmation. API `PATCH`/`DELETE` enforce the same rules.  

## Panel-only ⚠️

| Surface | Rationale |
|---------|-----------|
| — | None |

## Related

- [Security auth](./security-auth.md)  
