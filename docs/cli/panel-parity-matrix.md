# Panel ↔ CLI parity matrix

> Language: English | [中文](./panel-parity-matrix-ZH.md)  
> **Status: sealed & gated (`0` open gaps across 56 commands / 59 handlers in v1.3.0)** — verify with `node scripts/cli-panel-parity.mjs --strict`.  
> Inventory: [control-plane-inventory.json](./control-plane-inventory.json) · [parity-inventory.json](./parity-inventory.json)

**Hard rule:** Every production panel capability must have a CLI entry (or an explicit ⚠️ panel-only row).

| Mark | Meaning |
|------|---------|
| ✅ | CLI available (full control-plane & host parity) |
| ⚠️ | Intentional panel-only interactive UX (documented rationale) |
| ❌ | Panel has it, CLI missing — **must implement before release** |

---

## Production parity rows (sealed ✅)

| ID | Panel | CLI surface | Status | Priority |
|----|-------|-------------|--------|----------|
| vpn | VPN ensure / peers / clients / monitor / firewall | `vpn status\|monitor\|ensure\|stop\|peers\|clients\|firewall\|presets` | ✅ C2 | P0 |
| vnc | VNC accounts / clients / share / novnc / firewall | `vnc status\|settings\|accounts\|clients\|share\|novnc\|session\|firewall` | ✅ C2 (browser canvas ⚠️) | P0 |
| apache | Apache sites / settings apply | `apache sites\|settings …` | ✅ C3 | P0 |
| service-exposure | Network interfaces & service exposure sync (`ysk-svc`) | `network ifaces` · `network exposure list\|get\|put\|sync` | ✅ C3 / v1.3 | P0 |
| real-ip | Real-IP provider trust & CIDR refresh | `real-ip status\|set\|refresh` (`network real-ip …`) | ✅ C3 | P1 |
| panel-tls | Panel TLS status / enable / disable / ACME issue | `ssl panel-tls status\|enable\|disable\|issue` (+ `ssl bootstrap`) | ✅ C3 / v1.3 | P1 |
| updates-inventory | Updates hub / package inventory / single & batch apply | `updates hub\|inventory\|refresh\|apply\|apply-batch\|summary\|self` | ✅ C4 | P1 |
| software-install | Feature software install / uninstall / versions | `software list\|get\|install\|uninstall\|upgrades\|versions` (+ `stack`) | ✅ C4 | P1 |
| db-lifecycle | DB console, lifecycle, databases, users, dumps, import, temp-users, remote-hosts | `db status\|console\|apply\|lifecycle\|install\|databases\|users\|dump\|dumps\|import\|temp-users\|remote-hosts` | ✅ C5 / v1.3 | P1 |
| sql-engine-switch | MySQL ↔ MariaDB exclusive switch | `db sql-engine preview\|switch` | ✅ C5 | P1 |
| redis-keys | Redis status, settings & key mutations | `redis status\|install\|start\|settings\|keys\|get\|set\|del` | ✅ C5 | P2 |
| ftp-accounts | FTPS settings & account CRUD | `ftp status\|settings\|accounts\|options\|apply` | ✅ C6 | P2 |
| files-shares-create | Create public file share (`direct\|bt\|both`) | `files shares list\|create\|delete\|bt-stats` | ✅ C6 | P2 |
| files-shares-bt-stats | Share BitTorrent swarm stats | `files shares bt-stats --id` | ✅ C6 | P2 |
| bt-tracker | BT Tracker service & WebTorrent library | `bt-tracker status\|start\|stop\|settings\|torrents\|restore\|jobs\|inspect\|add\|library\|pause\|resume\|remove\|trackers` | ✅ C6 | P2 |
| validators | L1 Validators (Beta) lifecycle & software | `validators list\|chains\|disk\|get\|create\|start\|stop\|restart\|logs\|stats\|upgrade\|policy\|clear\|delete\|…` | ✅ v1.3 | P1 |
| docker | Docker Engine, containers, images, volumes, networks & Compose | `docker status\|ps\|images\|rmi\|pull\|run\|start\|stop\|restart\|rm\|logs\|inspect\|exec\|compose\|volumes\|networks\|df\|daemon\|prune\|engine` | ✅ v1.3 | P1 |
| email-depth | Email domains, mailboxes, aliases, flags, policy, queue, relay, DKIM/DNS, webmail | `email domains\|mailboxes\|aliases\|flags\|policy\|queue\|relay\|send\|dns\|bootstrap\|deliverability` | ✅ C6 / v1.3 | P2 |
| dns-records | DNS zones, records CRUD/validate, DNSSEC, heal, lookup, DDNS | `dns zones\|zone\|delete\|records\|validate\|dnssec\|heal\|health\|lookup\|ddns` | ✅ C6 / v1.3 | P2 |
| runtimes-full | 9 runtimes (`node\|php\|python\|go\|rust\|java\|kotlin\|bun` + `static` projects) | `runtimes list\|install\|switch\|uninstall` | ✅ C7 / v1.3 | P2 |

## Intentional panel-only (⚠️)

| ID | Panel | Rationale |
|----|-------|-----------|
| host-browse | Host Browse Chromium UI | Interactive browser surface; session settings gated by `network.browse` |
| terminal-pty | Browser terminal PTY | Interactive browser shell; not a remote SSH replacement |
| file-preview-editor | In-browser text/media preview editor | Visual UX only; CLI uses `files read\|write\|upload` |
| public-share-landing | Public `/share/:token` landing page | Guest browser download/WebTorrent page; share creation is in CLI (`files shares create`) |
| vnc-browser-canvas | In-panel noVNC/RFB canvas viewer | Interactive desktop canvas; CLI provides `vnc session mint`, `vnc share`, and `vnc connection` |
| support | Support / donate / YSK Limited | Static informational page (`email@ysk.hk`); no CLI or API mutations |

---

## Covered domains (high level ✅)

| Domain | CLI entry points |
|--------|------------------|
| Control plane | `setup` `serve` `readiness` `doctor` `health` `notifications` `store` `system unit-install` `update` |
| Projects | `projects list\|get\|create\|deploy\|restart\|stop\|suspend\|unsuspend\|publish-nginx\|env\|quota\|limits\|backup\|template\|git\|git-deploy\|ftp\|health\|isolation\|delete` |
| Files & FTP | `files list\|stat\|read\|write\|mkdir\|rm\|rename\|copy\|move\|chmod\|upload\|trash\|webdav\|shares` · `ftp status\|settings\|accounts\|options\|apply` |
| BT Tracker | `bt-tracker status\|start\|stop\|settings\|torrents\|restore\|jobs\|inspect\|add\|library\|pause\|resume\|remove\|trackers` |
| Email | `email domains\|mailboxes\|aliases\|flags\|policy\|queue\|relay\|send\|dns\|bootstrap\|deliverability` (+ `hosting webmail-apply`) |
| Nginx / Apache / SSL / DNS | `nginx status\|list\|sites\|settings\|purge-cache\|test\|sync\|delete` · `apache sites\|settings` · `ssl list\|get\|issue\|upload\|delete\|bootstrap\|panel-tls` · `dns zones\|zone\|delete\|records\|validate\|dnssec\|heal\|health\|lookup\|ddns` |
| Defense & Security | `defense` / `protection` (`status\|bans\|suspects\|ban\|unban\|whitelist\|firewall\|ufw\|fail2ban\|timeline\|presets\|stack-apply`) |
| Identity & RBAC | `users list\|create\|update\|passwd\|delete\|totp\|totp-clear\|passkeys` · `packages list\|create\|update\|delete` · `rbac list\|show\|set-policy\|restore\|audit` · `audit` · `security` · `ssh-key` · `ssh-2fa` |
| CDN / Fleet / DB HA | `cdn` · `agents` · `fleet` · `agent` · `db-cluster` |
| Cron / Backup / Migrate | `cron` (`host list\|edit\|…`) · `backup list\|status\|run\|all\|restore\|delete\|schedule\|settings\|restic\|control-plane` · `migrate` (`orphan-homes`) |
| Services / Host / Logs | `services matrix\|start\|stop\|restart\|reload\|enable\|disable` · `host overview\|metrics\|network` · `logs sources\|overview\|units\|journal\|query\|vacuum` |
| Network / Real-IP | `network ifaces\|exposure\|real-ip` · `real-ip status\|set\|refresh` |
| Updates / Software / Stack | `updates hub\|inventory\|refresh\|apply\|apply-batch\|summary\|self` · `software list\|get\|install\|uninstall\|upgrades\|versions` · `stack plans\|bundles\|status\|scan\|expand\|install\|uninstall` |
| DB / Redis / Runtimes | `db status\|console\|apply\|lifecycle\|install\|sql-engine\|databases\|users\|dump\|dumps\|import\|temp-users\|remote-hosts` · `redis status\|install\|start\|settings\|keys\|get\|set\|del` · `runtimes list\|install\|switch\|uninstall` |
| Docker & Validators | `docker status\|ps\|images\|rmi\|pull\|run\|start\|stop\|restart\|rm\|logs\|inspect\|exec\|compose\|volumes\|networks\|df\|daemon\|prune\|engine` · `validators …` |
| AI | `ask` · `tools` (`tools list` / `tools run`) |

---

## Implementation track

| Slice | Deliverable | Target % |
|-------|-------------|----------|
| **C0** | This matrix + `scripts/cli-panel-parity.mjs` | ~10% |
| **C1** | CLI module skeleton | ~20% |
| **C2** | `vpn` + `vnc` | ~40% |
| **C3** | `apache` + `network exposure` + `real-ip` + `ssl panel-tls` | ~55% |
| **C4** | `updates` + `software` | ~70% |
| **C5** | `db` depth + `redis` keys | ~80% |
| **C6** | `files` / `email` / `dns` / `ftp` / `bt-tracker` | ~90% |
| **C7 + v1.3.0** | `runtimes` (9) + `docker` + `validators` + IAM/DB/Nginx/SSL/Logs CRUD + live `StoreSession` sync | 100% |

---

## Regenerate inventory

```bash
node scripts/cli-panel-parity.mjs
node scripts/cli-panel-parity.mjs --json
node scripts/cli-panel-parity.mjs --strict   # fails on any unmarked ❌ or missing reference.md command
```

*Last updated: 2026-12-08 — v1.3.0 parity sealed & inventory gated.*
