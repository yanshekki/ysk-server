# Admin control plane — 100% in-scope baseline

> Language: English | [中文](./admin-plane-100-ZH.md)

**Definition:** Complete Day-1 through Day-N operational coverage for a single-host Linux server administrator — honest fail-closed host mutations, full Web/CLI/API parity, and zero multi-tenant reseller bloat.

## In-scope (delivered through v1.3.0)

| Domain | Status |
|--------|--------|
| Projects / 9 runtimes / OS isolation / release snapshots & 1-click rollback | ✓ |
| Network HTTPS / redirect / HTTP auth / cache purge / PHP-FPM Unix socket fast-path | ✓ |
| Runtime `php.ini` + tuning + isolated `/usr/local/ysk/node/<ver>` SHA-256 installs | ✓ |
| DNS zones/records / external checklist / DNSSEC material / PowerDNS port-53 auto-fix | ✓ |
| SSL Let's Encrypt / upload / bindings / expiry alerts | ✓ |
| Mail domains / mailboxes / DNS bundle / deliverability / aliases / queue / relay / Webmail | ✓ (global inbox placement remains external) |
| DB provision / dump / import / temp-users / remote-hosts / HA cluster (`MariaDB`, `MySQL`, `PostgreSQL`, `Redis`) | ✓ |
| Sandboxed File Manager / FTPS (`vsftpd`) / SFTP keys (root/system UID blocked) / WebDAV / BT Tracker | ✓ |
| Visual Cron builder + symlink-safe tenant cron isolation | ✓ |
| Backups (`tar` + encrypted `.env.enc` + `.sql`, SFTP/S3/local remote, Restic, `backup run` CLI) | ✓ |
| Defense Center (UFW, Fail2ban, presets, GeoIP/ASN, Cloudflare UA) + 2FA / WebAuthn Passkeys / API keys / approvals | ✓ |
| Docker Engine + managed Compose YAML stack editor + L1 Validator nodes (Beta) + VPN / VNC / Web Terminal | ✓ |
| Native `node:sqlite` (WAL) & `0600` `ysk.json` state store + `StoreSession` live CLI ↔ Daemon sync | ✓ |
| CLI ≡ Panel (`59` handlers, `0` open parity gaps) | ✓ See [panel-parity-matrix.md](../cli/panel-parity-matrix.md) |
| Dashboard Notification Center & proactive encrypted alerts (Telegram / Slack / Discord / HMAC Webhook) | ✓ |
| System Log Center (journal, file allowlist, bookmarks, live incremental SSE stream, `logs vacuum`) | ✓ |
| Design System 2.0 Light/Dark (`0` CSP errors) + Mobile/Tablet/Desktop responsive UI (`0px` overflow) | ✓ |
| Web stats sampling | ✓ |
| Readiness probe + admin go-live checklist | ✓ |

## Explicitly out of scope (non-goals)

| Item | Rationale |
|------|-----------|
| Multi-tier Reseller hierarchy | Single-host self-hosted positioning |
| Commercial billing / invoicing SaaS | Outside single-host control plane scope |
| Guaranteed global email inbox placement | PTR, Port 25, and sender reputation belong to the hosting/DNS provider |
| Automatic registrar DS record delegation | Panel generates DNSSEC material; registrar delegation is external |
| Multi-datacenter Kubernetes / Swarm orchestration | Single-host Docker & Compose scope |

## Operator responsibilities (host environment, not code)

See [admin-ops-checklist.md](./admin-ops-checklist.md): root privileges, `YSK_EXECUTE=1`, cron installation, firewall ports, and nginx reload.

## Verification

```bash
pnpm gates && pnpm docs:bilingual && pnpm typecheck && pnpm test
ysk-server readiness --data-dir /var/lib/ysk-server --json
```
