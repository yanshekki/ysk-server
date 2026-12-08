# Security overview

> Language: English | [中文](./overview-ZH.md)

YSK Server is a **single-host** control plane. Security is fail-closed for host mutations and honest about what the panel can and cannot do.

## Principles

| Principle | Practice |
|-----------|----------|
| Execute gate | Host changes require both `YSK_EXECUTE=1` and `--execute` (`exit 3` when disabled; usually root) |
| Auth | Session token (`WeakMap` per-request cache) + TOTP step-up + **WebAuthn Passkeys** (strict expected-Origin check); API keys hashed |
| RBAC | Central capability checks (`route-capabilities.ts`) on **both `GET` read routes and mutating routes** (`users.impersonate` precedes `users.manage`) |
| Sandbox & approvals | File ops constrained to public/project roots; AI `ToolExecutor` strictly confined to `<dataDir>/workspace` (`403 YSK_SANDBOX_VIOLATION`) with single-use parameter-bound approval tokens |
| Tenant & secret isolation | SFTP keys block `root`/system UIDs (`422`); symlink-safe PM2/Cron/Tar/Chown execution; secrets scrubbed from PTY/PM2 `process.env` and encrypted at rest (`yskenc:v1:` in `0600` `ysk.json`) |
| Audit & supply chain | Control-plane actions append to audit log; official Node tarballs verified via SHA-256; VNC `viewOnly` enforced server-side via RFC 6143 frame filtering |

## Features

- **Panel login / sessions / API keys / Passkeys** — see [security-auth.md](../features/security-auth.md)
- **2FA (panel TOTP & WebAuthn Passkeys)** — [2fa.md](./2fa.md) (distinct from SSH 2FA)
- **SSH identities / FIDO2 / SSH 2FA** — [ssh.md](./ssh.md)
- **Host defense (UFW, fail2ban, protection center)** — [defense.md](../features/defense.md)
- **Public file shares** — token URL; optional password (`scrypt` salted; `X-Share-Password` header only); expiry; auth rate-limited
- **WebDAV** — Basic `ysk` + one-time token; disable revokes access; auth rate-limited

Reviews: [phase-0-review.md](./phase-0-review.md) · [phase-7-review.md](./phase-7-review.md) · [audit-1.0.8.md](./audit-1.0.8.md) · [2026-10-05 supply chain](./2026-10-05-supply-chain.md) · [2026-10-11 supply chain](./2026-10-11-supply-chain.md) · [2026-10-18 supply chain](./2026-10-18-supply-chain.md) · [2026-10-25 supply chain](./2026-10-25-supply-chain.md) · [2026-11-01 supply chain](./2026-11-01-supply-chain.md) · [2026-11-08 supply chain](./2026-11-08-supply-chain.md) · [2026-11-15 supply chain](./2026-11-15-supply-chain.md) · [2026-11-22 supply chain](./2026-11-22-supply-chain.md) · [2026-11-29 supply chain](./2026-11-29-supply-chain.md) · [2026-12-06 supply chain](./2026-12-06-supply-chain.md)

## CLI

```bash
ysk-server security status --json
ysk-server security sessions list --json
ysk-server security api-keys list --json
ysk-server defense status --json
ysk-server ssh-key list --json
ysk-server files webdav status --json
```

## Operator checklist

1. Strong admin password; enable panel TOTP for admins
2. Prefer HTTPS for panel, WebDAV, and public shares
3. Keep `YSK_EXECUTE` off when not applying host changes
4. Review audit and readiness after major changes
5. Rotate WebDAV tokens after staff changes

## Related

- Phase 0 review: [phase-0-review.md](./phase-0-review.md)
- RBAC route audit: [rbac-route-audit.md](./rbac-route-audit.md)
