# YSK Product Feature Matrix

> Language: English | [中文](./product-feature-matrix-ZH.md)

**Status:** product contract (source of truth)  
**Rescored:** 2026-12-08 — **v1.4.0** (`ysk-server`, `ysk-server-core`, `ysk-server-shared` lockstep `1.4.0`). Marks reflect shipped production code across the Web Panel, 56-command CLI (`0` open gaps across 59 handlers), and HTTP API.  
**Research basis:** Hestia Control Panel v1.9.x and DirectAdmin official documentation benchmarked against YSK Server's single-host AI-ready Linux control plane.  
**Rule:** UI never markets competitors. Every button executes a real operation or opens a context-carrying preset deep-link.

## Legend

| Symbol | Meaning |
|--------|---------|
| **H** | Hestia has it |
| **D** | DirectAdmin has it |
| **兩** | Both have it → **YSK baseline requirement** |
| **✓** | YSK shipped & production-usable |
| **△** | YSK partial / external boundary |
| **✗** | YSK not planned / deferred |
| **P0** | Release baseline |
| **P1** | High-value capability |
| **P2** | Extended platform |
| **Better** | YSK differentiator beyond traditional panels |

---

## Core model (`v1.3.0`)

| Dimension | Hestia | DirectAdmin | YSK Server (`1.3.0`) |
|-----------|--------|-------------|----------------------|
| Tenancy | Admin → User + Package | Admin → Reseller → User + Package | Single-host Admin + Users/Packages + full `GET`/write RBAC (no Reseller tier) |
| Sites | Web domain (PHP-FPM + Nginx/Apache) | Domain / subdomain / pointer | **Projects** across 9 runtimes, OS user isolation, `<homeDir>/releases/<ts>` snapshots & 1-click rollback |
| DNS | BIND + DNSSEC + cluster | named + multi-server sync | PowerDNS (Ubuntu 24.04 port-53 auto-fix) + Cloudflare + DNSSEC + cluster (`written` ≠ `applied` until reload) |
| Mail | Exim/Dovecot + SA/Clam + webmail | Exim/Dovecot + Rspamd/SA | Postfix + Dovecot + Rspamd + OpenDKIM + SnappyMail 3.2.1 / Roundcube 1.7.7 + honest deliverability |
| DB | MySQL/Maria + optional PG + PMA | MySQL/Maria + PMA; optional Redis | MySQL / MariaDB (exclusive switch) / PostgreSQL (`runuser -u postgres`) / Redis **data + service + cluster** |
| Files | FileGator | Built-in FM + FTP + Git | Sandboxed Files (trash/share/WebDAV) + FTPS + SFTP keys + BT Tracker / WebTorrent |
| System & UI | Services / firewall / RRD | CustomBuild / BFM / task queue | Design System 2.0 (Light/Dark, `⌘K`, `390px`–`1440px+` responsive, 5-layer dedupe), Docker + Compose, SSE logs, encrypted alerting |

---

## A — Dashboard `/`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| A1 | Live service health (parallel SWR bootstrap) | H | D | ✓ | P0 |
| A2 | Resource usage CPU/RAM/disk/net + 30s `Sparkline` & `MetricRing` | H | D | ✓ | P0 |
| A3 | Notification center (backups, cert expiry, approvals) | H | D | ✓ | P1 |
| A4 | Quick create wizard (auto-prefilled public IPv4/IPv6) | H | D | ✓ | P1 |
| A5 | Security alerts (`fail2ban`, disk thresholds) | H | D | ✓ | P1 |
| A6 | Honest readiness & Host Go-Live Checklist (`executeEnabled`/root/TLS/2FA) | — | — | ✓ | Better |

---

## B — Projects `/projects`, `/projects/:id`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| B1 | Site list + honest status badges + server search | 兩 | 兩 | ✓ | P0 |
| B2 | Create site (domain + all 9 runtimes + `--env` / `--quota`) | 兩 | 兩 | ✓ | P0 |
| B3 | Delete / **suspend** site (stop + 503 maintenance vhost) | 兩 | 兩 | ✓ | P0 |
| B4 | Domain aliases (`server_name` list) | 兩 | 兩 | ✓ | P0 |
| B5 | Subdomains | H | D | ✓ | P0 |
| B6 | Domain pointer / parked redirect | — | D | ✓ | P1 |
| B7 | Rename domain / validated path updates | H | D | ✓ | P0 |
| B8 | Custom document root (relative sandboxed path) | H | D | ✓ | P0 |
| B9 | Multi-IP bind override | 兩 | 兩 | ✗ | P2 |
| B10 | Nginx publish + `nginx -t` + reload (`Save & Publish to Nginx`) | 兩 | 兩 | ✓ | P0 |
| B11 | Force HTTPS + HSTS | H | D | ✓ | P0 |
| B12 | One-click Let’s Encrypt SSL in Project Network + mail/webmail | 兩 | 兩 | ✓ | P0 |
| B13 | Upload custom certificate | 兩 | 兩 | ✓ | P0 |
| B14 | Reverse proxy & runtime gateway templates | H | D | ✓ | P0 |
| B15 | Cache (FastCGI / proxy) + purge | H | D | ✓ | P1 |
| B16 | HTTP Basic auth on path | H | D | ✓ | P1 |
| B17 | Whole-site 301 / 302 redirect | H | D | ✓ | P1 |
| B18 | Per-site jailed FTP account | H | D | ✓ | P0 |
| B19 | Web traffic stats summary (`web-stats`) | H | D | ✓ | P1 |
| B20 | Access / error / app logs + deep-link to live SSE Log Center | H | D | ✓ | P0 |
| B21 | App templates & guided WordPress bootstrap | H | D | ✓ | P2 |
| B22 | Per-site PHP version + auto-detected PHP-FPM Unix socket fast-path | H | D | ✓ | P0 |
| B23 | 9-runtime lifecycle (Node, PHP, Python, Go, Rust, Java, Kotlin, Bun, Static) | 弱 | D | ✓ | Better |
| B24 | Git deploy / stop / HTTP health check / symlink-safe OS user isolation | 弱 | 弱 | ✓ | Better |
| B25 | Node build pipeline, `<homeDir>/releases/<ts>` snapshots & 1-click atomic rollback | — | — | ✓ | Better |
| B26 | Project quotas (memory / CPU / disk soft + `setquota`) | H | D | ✓ | P0 |
| B27 | Create-time linked DNS zone + mail domain checkboxes | H | D | ✓ | P0 |

**Project detail tabs:** Overview · Deploy (incl. Releases & Rollback) · Network · Resources · Logs · Advanced · About

---

## C — DNS `/dns`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| C1 | Zone list CRUD (`ysk-server dns`) | 兩 | 兩 | ✓ | P0 |
| C2 | Record CRUD (A/AAAA/CNAME/MX/TXT/NS/SRV/CAA) | 兩 | 兩 | ✓ | P0 |
| C3 | Zone templates (minimal / web / mail / **cdn**) | H | D | ✓ | P0 |
| C4 | SOA / TTL / NS edit | 兩 | 兩 | ✓ | P0 |
| C5 | Write zone + real PowerDNS/named reload status | H | D | ✓ | P0 |
| C6 | DNSSEC key generation & signing material | H | D | ✓ | P1 |
| C7 | DNS cluster push + remote reload + peer health probe | H | D | ✓ | P2 |
| C8 | External-DNS “records to add” checklist | H | D | ✓ | P0 |
| C9 | Record set validation (CNAME conflict / IP format) + `named-checkzone` | — | D | ✓ | Better |
| C10 | Zone → SSL Let's Encrypt preset deep-link | — | — | ✓ | Better |
| C11 | Built-in `dig` / DNS lookup tool (UI + CLI + API) | — | D | ✓ | P1 |
| C12 | CDN-managed RRset (`managedBy=cdn`) | — | — | ✓ | P1 |
| C13 | Host WAN DDNS (Cloudflare / RFC2136 / local `managedBy=ddns`) | H | D | ✓ | P1 |

---

## C′ — Self-hosted CDN `/cdn`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| CDN1 | Node registry (`control` / `origin` / `edge` / `dns`) | — | — | ✓ | P0 |
| CDN2 | Node health probe + drain | — | — | ✓ | P0 |
| CDN3 | Site policy (domains, origin, edges, cache rules) | — | — | ✓ | P0 |
| CDN4 | Nginx edge renderer (`proxy_cache` + bypass) | — | — | ✓ | P0 |
| CDN5 | Fan-out apply (fleet/SSH) + partial-apply honesty | — | — | ✓ | P0 |
| CDN6 | Multi-A / failover DNS sync (`minHealthyEdges` guard) | — | — | ✓ | P0 |
| CDN7 | Cache purge across all edges | H | D | ✓ | P1 |
| CDN8 | Weighted DNS RR expansion | — | — | ✓ | P2 |
| CDN9 | Edge SSL distribution / Let's Encrypt | — | — | ✓ | P1 |
| CDN10 | Edge status & cache dashboard | — | — | ✓ | P1 |
| CDN11 | Project one-click CDN enable | — | — | ✓ | P1 |

---

## D — SSL `/ssl`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| D1 | Certificate list + formatted expiry + status | 兩 | 兩 | ✓ | P0 |
| D2 | Let’s Encrypt HTTP-01 / DNS-01 issue & renew | 兩 | 兩 | ✓ | P0 |
| D3 | Wildcard LE (via DNS-01 / Cloudflare) | H | D | △ | P1 |
| D4 | Upload custom `fullchain` + `privkey` | 兩 | 兩 | ✓ | P0 |
| D5 | Auto-renew timer/job visibility | 兩 | 兩 | ✓ | P0 |
| D6 | Panel hostname HTTPS certificate (`ssl panel-tls`) | H | D | ✓ | P1 |
| D7 | Mail domain TLS binding (Postfix / Dovecot) | H | D | ✓ | P0 |
| D8 | Certificate ↔ site/mail binding overview | 兩 | 兩 | ✓ | P0 |
| D9 | Expiry alert + one-click renew | 弱 | 弱 | ✓ | Better |

---

## E — Nginx `/nginx` & Apache `/apache`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| E1 | Nginx vhost console & leftover config probe | 兩 | 兩 | ✓ | P0 |
| E2 | Global Nginx tuning + Cloudflare Real-IP settings | H | D | ✓ | P0 |
| E3 | Honest `nginx -t` + reload status badge (never green on `written`/`failed`) | 弱 | 弱 | ✓ | Better |
| E4 | Automatic PHP-FPM Unix socket fast-path (`fastcgi_pass unix:...`) | H | D | ✓ | Better |
| E5 | Apache vhosts, modules & port-8080 backend coexistence | H | D | ✓ | P1 |

---

## F — Email `/email`, `/email/domains/:id`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| F1 | Mail domain CRUD | 兩 | 兩 | ✓ | P0 |
| F2 | Mailbox CRUD + quota + password | 兩 | 兩 | ✓ | P0 |
| F3 | Alias & forwarding CRUD | 兩 | 兩 | ✓ | P0 |
| F4 | Catch-all routing | H | D | ✓ | P0 |
| F5 | Autoreply / vacation notice | H | D | ✓ | P0 |
| F6 | DKIM key generation + one-click copyable DNS record | 兩 | 兩 | ✓ | P0 |
| F7 | SPF / DMARC record generator + live verification | 兩 | 兩 | ✓ | P0 |
| F8 | Managed Webmail installer (SnappyMail **3.2.1** & Roundcube **1.7.7**) | 兩 | 兩 | ✓ | P1 |
| F9 | Webmail SSO launch | — | D | ✓ | Better |
| F10 | Per-domain Rspamd anti-spam policy | H | D | ✓ | P0 |
| F11 | Optional ClamAV anti-virus | H | D | ✗ | P2 |
| F12 | Outbound SMTP relay configuration | H | D | ✓ | P0 |
| F13 | Outbound hourly rate limits | H | D | ✓ | P0 |
| F14 | Autodiscover / Thunderbird autoconfig XML | — | D | ✓ | P0 |
| F15 | Postfix mail queue inspection & flush | H | D | ✓ | P0 |
| F16 | Live deliverability check (MX / SPF / DKIM / DMARC / PTR / TCP 25) | 弱 | 弱 | ✓ | Better |
| F17 | Guided one-click Postfix + Dovecot + Rspamd bootstrap | H | D | ✓ | P0 |
| F18 | Suspend mail domain or mailbox | 兩 | 兩 | ✓ | P0 |

---

## G — Files `/files`, `/files/public` & BT Tracker `/bt-tracker`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| G1 | Canonicalized (`realpathSync`) sandbox browse / upload / download / delete | 兩 | 兩 | ✓ | P0 |
| G2 | `mkdir` / rename / move / copy | 兩 | 兩 | ✓ | P0 |
| G3 | `chmod` permissions | 兩 | 兩 | ✓ | P0 |
| G4 | Archive `zip` / `unzip` / `tar` (symlink-safe) | H | D | ✓ | P0 |
| G5 | In-browser text/code preview & edit (panel-only UX; CLI `files read/write`) | 兩 | 兩 | ✓ | P0 |
| G6 | Trash & restore | 弱 | 弱 | ✓ | Better |
| G7 | Expiring public share links (`/share/:token` + `files shares`) | 弱 | 弱 | ✓ | Better |
| G8 | Favorites & multi-root switcher (public + per-project) | 弱 | 弱 | ✓ | Better |
| G9 | File versions / WebDAV access | 弱 | 弱 | ✓ | P2 |
| G10 | Server-backed filename search (`?q=`) | H | D | ✓ | P0 |
| G11 | Built-in BT Tracker & WebTorrent seeding shares (`/bt-tracker`) | — | — | ✓ | Better |

---

## H — FTP & SFTP `/ftp`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| H1 | FTPS account CRUD + path jail / chroot + password reset | 兩 | 兩 | ✓ | P0 |
| H2 | `vsftpd` TLS + passive ports (Ubuntu 24.04 compatible, no `tcp_wrappers`) | 兩 | 兩 | ✓ | P0 |
| H3 | Service install / start / stop / reload | 兩 | 兩 | ✓ | P0 |
| H4 | SFTP authorized keys with `root`/system account block (`422`) | H | D | ✓ | P1 |
| H5 | One-click jailed FTP creation from Project detail | H | D | ✓ | P0 |

---

## I — Databases `/databases/*` & `/cluster`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| I1 | Create / delete databases (MySQL, MariaDB, PostgreSQL) | 兩 | 兩 | ✓ | P0 |
| I2 | DB user CRUD, password rotation, grants + Apply/Retry | 兩 | 兩 | ✓ | P0 |
| I3 | Per-database `.sql` dump export & import (`0600` spool, `env` credentials) | 兩 | 兩 | ✓ | P0 |
| I4 | PostgreSQL full parity via `runuser -u postgres` (panel + `db --engine postgres`) | H | 弱 | ✓ | Better |
| I5 | Exclusive MySQL ↔ MariaDB live data switch & Debian `FROZEN` auto-repair | — | — | ✓ | Better |
| I6 | Adminer / web DB browser helper | 兩 | 兩 | ✓ | P1 |
| I7 | Remote DB host allowlist (`remote-hosts`) & temporary read-only users (`temp-users`) | H | D | ✓ | Better |
| I8 | Redis key browser + Redis service console | — | D | ✓ | Better |
| I9 | Engine service consoles + `/cluster` replication console + `WorkspaceSwitcher` | 弱 | 弱 | ✓ | Better |

---

## J — Runtimes `/runtimes/*` (9 runtimes)

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| J1 | Multi-PHP install (Ubuntu `ppa:ondrej/php` / Debian `sury.org`), FPM pools, `php.ini` & extensions | H | D | ✓ | P0 |
| J2 | Multi-Node install (SHA-256 verified under `/usr/local/ysk/node/<ver>`, isolated from `/usr/local/bin`) | 弱 | D | ✓ | Better |
| J3 | Python, Go, Rust, Java, Kotlin, and Bun runtime install + companion tools (`addons`) | — | — | ✓ | Better |
| J4 | Single-row touch-scrollable `WorkspaceSwitcher` across runtime pages | — | — | ✓ | Better |

---

## K — Cron `/cron` & L — Backups `/backups`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| K1 | Symlink-safe per-user Cron CRUD, schedule helper, enable/disable & run-now test | 兩 | 兩 | ✓ | P0 |
| K2 | Non-destructive merge with existing non-YSK system crontab lines | 弱 | 弱 | ✓ | Better |
| L1 | Project manual & scheduled backups + authenticated archive download | 兩 | 兩 | ✓ | P0 |
| L2 | Full verified restore: files + `yskenc:v1:` `.env.enc` sidecars + `.sql` dump import | 兩 | 兩 | ✓ | P0 |
| L3 | Encrypted Restic incremental snapshots & S3/SFTP remote storage (`env`-isolated secrets) | H | D | ✓ | P0 |
| L4 | Control-plane store backup/restore + full host SSH migration (`/system/migrate`) | — | — | ✓ | Better |

---

## M — Defense `/protection` (UFW + Fail2ban), VPN `/vpn` & VNC `/vnc`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| M1 | UFW firewall rules, port presets, deny/ban management & SSH anti-lockout | H | D | ✓ | P0 |
| M2 | `fail2ban` jails, ban/unban IP, whitelist & Defense Center automation | H | D | ✓ | P0 |
| M3 | WireGuard / OpenVPN server & client management (`/vpn`, `ysk-server vpn`) | — | — | ✓ | Better |
| M4 | VNC desktop sessions & public share links with RFC 6143 `viewOnly` input filtering (`/vnc`) | — | — | ✓ | Better |

---

## N — Containers `/docker` & Validators `/validators`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| N1 | Docker container, image, volume & network management + prune (`docker.wipe` RBAC) | — | — | ✓ | Better |
| N2 | Managed **Docker Compose stack editor** (YAML + `.env`, privilege/mount guardrails, `docker compose up\|down\|logs`) | — | — | ✓ | Better |
| N3 | L1 Validator nodes (Beta — NEAR / Cosmos / ETH / AVAX non-custodial Compose lifecycle) | — | — | ✓ | Better |

---

## O — Observability `/services`, `/metrics`, `/logs`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| O1 | `systemctl` service matrix (active / enabled / installed + start/stop/restart/reload) | 兩 | 兩 | ✓ | P0 |
| O2 | Live CPU/RAM/disk/net + 30s time-series history (`GET /api/v1/metrics/history`) + per-project usage | H | D | ✓ | P0 |
| O3 | **Proactive encrypted alerting** (Telegram, Slack, Discord, HMAC-SHA256 Webhooks via `yskenc:v1:`) | 弱 | 弱 | ✓ | Better |
| O4 | **Live SSE log streaming** (`journalctl -f` / `tail -F` via `GET /api/v1/logs/stream`) + `logs vacuum` | H | D | ✓ | Better |

---

## P — Users, RBAC & Security `/users`, `/security`, `/login`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| P1 | Users, quota Packages & Impersonate (`users.impersonate` RBAC rule priority) | 兩 | 兩 | ✓ | P1 |
| P2 | Fail-closed mutating RBAC + full `GET` route RBAC (`route-capabilities.ts`) | — | — | ✓ | Better |
| P3 | Password + TOTP 2FA + **WebAuthn Passkey sign-in (`/login`) & device management (`/security`)** | 兩 | 兩 | ✓ | Better |
| P4 | API keys (`ysk_`), session management, SSH keys/2FA & audit export | H | D | ✓ | P0 |
| P5 | `<dataDir>/workspace` sandboxed AI `ToolExecutor` + parameter-bound non-replayable approval tokens | — | — | ✓ | Better |

---

## Q — System, Updates & Responsive UX `/system/*`, `/updates`, `/terminal`, `/browse`

| ID | Feature | H | D | YSK | Pri |
|----|---------|---|---|-----|-----|
| Q1 | Host identity, NTP, network interfaces (`network ifaces`), service exposure (`/network`) & power controls | H | D | ✓ | P0 |
| Q2 | Panel self-update, software lifecycle catalog, CVE advisories & approvable package updates (`/updates`) | H | D | ✓ | P0 |
| Q3 | Native `node:sqlite` (WAL) store + `StoreSession` live CLI ↔ running daemon auto-reload | — | — | ✓ | Better |
| Q4 | RBAC-gated Web Terminal (`/terminal`, mobile quick-key bar, secret-scrubbed PTY) & Host Browser (`/browse`, soft-keyboard `⌨`) | H | D | ✓ | Better |
| Q5 | Design System 2.0: flash-free Light/Dark (`/theme-init.js`), `⌘K` Command Palette, Core & Installed sidebar, `390px`–`1440px+` responsive (`0px` overflow), 5-layer message deduplication | — | — | ✓ | Better |

---

## v1.3.0 Seal Summary

| Metric | v1.3.0 Status |
|--------|---------------|
| P0 / P1 core hosting & control-plane capabilities | **100% shipped (`✓`)** |
| CLI ↔ Panel parity (`cli-panel-parity.mjs --strict`) | **Sealed — `0` open gaps across 56 commands / 59 handlers** (5 intentional browser-only UIs) |
| Localization parity (`i18n:check-keys` + `check-guides`) | **13 locales × `12,970` keys + `56` About-tab guides** |
| Responsive multi-viewport audit (`390px`, `768px`, `1024px`, `1440px`) | **240 renders, `0px` horizontal overflow, `0` CSP errors** |
| Explicitly out of scope | Multi-tenant Reseller tier (single-host ownership model); automatic inbox reputation guarantees (external DNS/PTR/Port 25) |

---

## Related docs

- [`product-page-map.md`](./product-page-map.md) — IA, routes, shell chrome, `WorkspaceSwitcher` groups, and page actions  
- [`product-gap-backlog.md`](./product-gap-backlog.md) — completed delivery phases and explicit scope boundaries  
