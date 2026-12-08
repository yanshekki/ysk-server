# Server administrator: production go-live checklist

> Language: English | [中文](./admin-ops-checklist-ZH.md)

> **Shortest path:** See [go-live.md](./go-live.md) (one-page go-live).

YSK Server is an **Admin control plane**. Live host mutations depend on **root + `YSK_EXECUTE=1`**.  
Remember: **writing staged files (`written`) ≠ applied to `/etc` (`applied`) ≠ publicly reachable (`online`)**.

## 0b. Security hardening (`setup` / `readiness`)

- [ ] Run `setup` with a **strong password** (never `admin`); `--allow-insecure-defaults` is for local dev only
- [ ] If `/login` flags `mustChangePassword` → change password immediately
- [ ] Enable admin **panel 2FA** and/or **WebAuthn Passkey**; optionally set `security.require_admin_totp_strict=1`
- [ ] Default listener **127.0.0.1**; public `0.0.0.0` must be protected by UFW / HTTPS TLS
- [ ] `dataDir` `chmod 750` (`ysk.json` enforced `0600`); readiness checks `admin-password` / `datadir-perms` / `listen-bind`

## 0. Operating modes

| Mode | Condition | Expected behavior |
|------|-----------|-------------------|
| `degraded` | Non-root or `YSK_EXECUTE` off | UI and `dataDir` writes work; live host apply returns `blocked` |
| `production_capable` | root + `YSK_EXECUTE=1` | `useradd`, systemd, `nginx -t` + reload, PHP-FPM, mail/DB apply |

```bash
# Recommended production check
export YSK_EXECUTE=1
# Run control plane as root (systemd unit)
ysk-server readiness --data-dir /var/lib/ysk-server --json
# productionReady should be true (nginx + node on PATH, etc.)
```

## 1. Control plane

- [ ] `dataDir` exists and is writable (e.g. `/var/lib/ysk-server`)
- [ ] `ysk-server serve` or `ysk-server.service` systemd unit is enabled and active
- [ ] Admin password rotated; **Security → 2FA / Passkeys** configured
- [ ] Panel port (default `9287`; Vite dev `9173`) permitted or restricted appropriately in UFW

## 2. Primary site workflow (Projects)

- [ ] Create project → **Isolation** provisions dedicated Linux user (`ysks_*` + `/home/ysk-server-{id}`)
- [ ] Target runtime toolchain installed (`Node`, `PHP`, `Python`, `Go`, `Rust`, `Java`, `Kotlin`, `Bun`, or `static`)
- [ ] **Deploy** succeeds (Node builds into `releases/<ts>` snapshots with 1-click rollback; PHP auto-detects PHP-FPM Unix sockets)
- [ ] **Network** publishes Nginx (`nginx -t` + reload with `YSK_EXECUTE=1`)
- [ ] SSL issued via Let's Encrypt or uploaded; expiry tracked on Dashboard and proactive alerts
- [ ] PHP `php.ini` tuning saved and applied to system FPM pools when customized

Do **not** use the standalone runtime diagnostic tools in place of `/projects` for production site hosting.

## 2b. IPv4 + IPv6 dual-stack

Public edges (`Nginx`, `UFW`, `DNS`, `Defense`) support **IPv4 and IPv6**; project app upstreams still bind `127.0.0.1` (loopback upstream by design, never public `::`).

- [ ] Host has public IPv6 (or loopback `::1` for local verification)
- [ ] `/etc/default/ufw` has **`IPV6=yes`**
- [ ] Nginx vhost includes both `listen 80` and `listen [::]:80` (same for `443`) — `nginx -t` + reload
- [ ] DNS zones publish **AAAA** records for apex / `www` / `mail` when IPv6 is present; SPF includes `ip6:`
- [ ] Defense Center allowlists and manual bans accept IPv6 addresses and CIDRs (e.g. `2001:db8::/32`)
- [ ] Cloudflare-only firewall mode includes **IPv4 + IPv6** Cloudflare prefixes
- [ ] FTPS defaults to IPv4; opt into IPv6 in FTPS service settings when required
- [ ] Managed Postfix config uses `inet_protocols = all`
- [ ] Verify with `curl -4` / `curl -6` and confirm v6 entries in `ufw status`

Never expose raw Node/PHP upstream ports directly on public IPv6; keep Nginx reverse proxy → `127.0.0.1:PORT` / Unix socket.

## 3. DNS / external network

- [ ] Panel DNS zone written; authoritative PowerDNS/BIND reloaded (on Ubuntu 24.04+, `install.sh` auto-disables `DNSStubListener` on port 53)
- [ ] `A` / `AAAA` / `CNAME` records published at your registrar or authoritative DNS
- [ ] Mail `MX`, `SPF`, `DKIM`, and `DMARC` published (see DNS external checklist)

## 4. Email (when used)

- [ ] Mail bootstrap / apply executed (`YSK_EXECUTE=1`)
- [ ] `postfix` and `dovecot` units are `active`
- [ ] **PTR / Port 25** configured with your hosting provider (or outbound SMTP relay configured)
- [ ] Local delivery verified; external deliverability checked via `ysk-server email deliverability`

## 5. Databases

- [ ] Engine service (`MariaDB`, `MySQL`, `PostgreSQL`, `Redis`) running
- [ ] Database and isolated user provisioned (`PostgreSQL` uses `runuser -u postgres`)
- [ ] Application `.env` uses project-scoped database credentials

## 6. Backups / Cron

- [ ] Run an initial backup via **Backups** or `ysk-server backup run` (includes encrypted `.env.enc` + `.sql` dump)
- [ ] Test archive download and dry-run / full restore
- [ ] Register daily backup schedule and install into system `crontab` under **Cron**
- [ ] Optional Restic / S3 / SFTP remote target configured (`yskenc:v1:` encrypted secrets passed via `env`)
- [ ] Optional proactive alert channels (Telegram / Slack / Discord / HMAC Webhook) configured on `/metrics`

## 7. Host security

- [ ] UFW firewall and Fail2ban applied (`YSK_EXECUTE=1`)
- [ ] SFTP `sshd` snippet installed if using jailed project SFTP keys (`root` and system UIDs are blocked)
- [ ] API keys scoped to automation only and never committed to Git

## 8. Honest verification states

```text
written  — staged artifact saved under dataDir
applied  — /etc config or systemd unit updated and reloaded
online   — port listening, HTTP 200 healthy, mail/DB answering
```

Whenever `notes` report `blocked`, `requiresRoot`, or `requiresExecute` → **grant the required host privilege and retry**; never treat fail-closed protection as a UI bug.

## Related

- [spec-readiness.md](./spec-readiness.md)  
- [root-apply.md](./root-apply.md)  
- [project-isolation.md](./project-isolation.md)  
- [backup.md](./backup.md)  
- [runtime-tuning.md](./runtime-tuning.md)  

## Selection-first forms
- Enumerable options use `radio` / `checkbox` / `select` rather than free-text entry
- Free-text inputs are reserved for passwords, domains, IPs, custom commands, and PEM blocks
