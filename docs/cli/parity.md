# Panel ↔ CLI parity

> Language: English | [中文](./parity-ZH.md)

**Status: sealed & gated (`0` open gaps across 56 commands / 59 handlers in v1.3.0).** Every production sidebar domain has a top-level CLI entry, `--data-dir` works in any position, `--help` has zero side-effects, and CLI store mutations sync live with the running daemon via `StoreSession` + `reloadIfStale` (no `ysk-server.service` restart needed). Gate: `node scripts/cli-panel-parity.mjs --strict`. Intentional panel-only: terminal PTY, VNC canvas, Host Browse, file preview, public share landing, Support.

**Hard rule:** Every production panel capability must have a CLI entry (or an explicit, documented intentional gap). Prefer `--json` for automation.

| Mark | Meaning |
|------|---------|
| ✅ | CLI available |
| ⚠️ | Partial / needs flags / intentional panel-only with note |
| ❌ | Panel has it, CLI missing (**must not ship unmarked**) |

Full gap table + track: **[panel-parity-matrix.md](./panel-parity-matrix.md)**  
Machine inventory: **[parity-inventory.json](./parity-inventory.json)** (`node scripts/cli-panel-parity.mjs`)  
Feature handbooks: **[../docs-inventory.md](../docs-inventory.md)** · **[../docs-standard.md](../docs-standard.md)**

---

## Control plane

| Panel / API | CLI | Status |
|-------------|-----|--------|
| Setup / first admin | `ysk-server setup` | ✅ |
| Serve API+UI | `ysk-server serve` | ✅ |
| Readiness / doctor | `readiness` · `doctor` | ✅ |
| Health / notifications | `health [--url]` · `notifications` | ✅ |
| System unit install | `system unit-install` | ✅ |
| Document store | `store status\|export\|import\|migrate` | ✅ |
| Self-update | `update [--check\|--apply]` | ✅ |
| Host package inventory | `updates hub\|inventory\|apply\|apply-batch` | ✅ |
| Software catalog | `software …` · `stack …` | ✅ |

## High-priority surfaces (sealed)

| Panel | CLI | Status |
|-------|-----|--------|
| Users / Packages / RBAC | `users …` · `packages …` · `rbac …` | ✅ v1.3 |
| Projects (9 runtimes, env, quota) | `projects …` | ✅ v1.3 |
| Nginx / SSL / Panel TLS | `nginx …` · `ssl …` · `ssl panel-tls …` | ✅ v1.3 |
| Apache | `apache sites\|settings …` | ✅ C3 |
| Service exposure / Real-IP / Ifaces | `network ifaces\|exposure\|real-ip` · `real-ip …` | ✅ v1.3 |
| DB / dumps / temp-users / SQL switch | `db …` · `db sql-engine …` | ✅ v1.3 |
| Redis keys | `redis …` | ✅ C5 |
| FTP accounts / File shares / BT Tracker | `ftp …` · `files shares …` · `bt-tracker …` | ✅ C6 |
| Email domains / aliases / queue / relay | `email …` | ✅ v1.3 |
| DNS zones / records / dnssec / heal / DDNS | `dns …` | ✅ v1.3 |
| Defense / UFW / Fail2ban / Logs vacuum | `defense …` · `logs …` | ✅ v1.3 |
| Docker Engine & Compose | `docker status\|ps\|images\|run\|compose\|volumes\|networks\|prune\|engine` | ✅ v1.3 |
| Validators (Beta) | `validators …` | ✅ v1.3 |
| VPN / VNC | `vpn …` · `vnc …` (canvas ⚠️) | ✅ C2 |
| Runtimes (9 languages) | `runtimes list\|install\|switch\|uninstall` | ✅ C7 |

See matrix for panel-only ⚠️ rows.

---

## Help discovery

```bash
ysk-server --help
ysk-server --help --json
ysk-server help [--locale zh-HK|zh-CN|en]
node scripts/cli-panel-parity.mjs --strict
```

Machine-readable catalog: [../agent/commands.json](../agent/commands.json).

## Acceptance

- [x] No unmarked production ❌ for Admin panel in-scope features  
- [x] All 56 CLI commands support `--help` with zero side-effects and structured `--json` output  
- [x] Intentional panel-only UX documented  
- [x] Automated parity & bilingual inventory gates pass  
- [x] Live CLI ↔ daemon store synchronization (`StoreSession` + `reloadIfStale`)  

*Last updated: 2026-12-08 — v1.3.0 control-plane inventory sealed & gated.*
