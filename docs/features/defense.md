# Defense & protection

> Language: English | [中文](./defense-ZH.md)

## Purpose

Host **Defense Center, UFW firewall, and Fail2ban** operations connected by a unified workspace switcher, with Ubuntu 24.04 systemd-journal jail compatibility and honest blocked states when `YSK_EXECUTE=1` is disabled.

**Non-goals:** Guaranteeing zero intrusion without host kernel/firewall tools; applying geo/IP blocks silently when `ufw` or `fail2ban` is absent.

## Panel

| Item | Value |
|------|--------|
| Routes | `/protection`, `/protection/firewall`, `/protection/fail2ban` |
| Nav keys | `protection`, `firewall`, `fail2ban` (unified via `DefenseWorkspaceBar` `WorkspaceSwitcher`) |
| Main actions | Overview status · active bans & suspects · ban / unban / whitelist · UFW rules · Fail2ban jails · presets · timeline · stack-apply |
| Capability | Defense (`defense.read`, `defense.write`, `protection.write`) |
| RBAC | Security operators |

## Capability matrix

| Panel action | CLI | Risk | Notes |
|--------------|-----|------|-------|
| Defense status / overview | `ysk-server defense status --json` | read | `protection` is a CLI alias for `defense` |
| Active bans & suspects | `ysk-server defense bans\|suspects --json` | read | Lists currently banned IPs and scored suspect sources |
| Ban / unban / whitelist IP | `ysk-server defense ban\|unban\|whitelist --ip IP [--execute] --json` | write-host | Refuses self-lockout against host egress, current session IP, or `ignoreip` |
| Firewall inspect & rules | `ysk-server defense firewall [status\|allow\|deny\|delete …] [--port N] [--proto tcp\|udp] [--execute] --json` | read / write-host | Mutations require `YSK_EXECUTE=1` + `--execute` (`exit 3` when disabled) |
| Fail2ban status & policy | `ysk-server defense fail2ban [status\|apply …] [--execute] --json` | read / write-host | Writes `jail.local` with Ubuntu 24.04 `backend = systemd` support |
| Presets & audit timeline | `ysk-server defense presets\|timeline --json` | read | Reads defense posture presets and recent protection events |
| Apply defense stack | `ysk-server defense stack-apply --execute --json` | write-host | Applies combined firewall + Fail2ban baseline to host |

## CLI quick start

```bash
ysk-server defense status --json
ysk-server defense bans --json
ysk-server defense fail2ban --json
export YSK_EXECUTE=1
ysk-server defense firewall allow --port 8443 --proto tcp --execute --json
ysk-server defense ban --ip 198.51.100.42 --execute --json
ysk-server defense stack-apply --execute --json
```

## Workspace navigation & Ubuntu 24.04 compatibility

- **Unified `WorkspaceSwitcher` (`DefenseWorkspaceBar`):** `/protection` (Defense Overview), `/protection/firewall` (UFW Firewall), and `/protection/fail2ban` (Fail2ban Jails) share a touch-scrollable `WorkspaceSwitcher` pill bar for one-click navigation across all three defense surfaces.
- **Ubuntu 24.04 `systemd` journal backend for Fail2ban:** Ubuntu 24.04 no longer installs `rsyslog` `/var/log/auth.log` or `/var/log/mail.log` by default. `writeFail2banJailLocal` (`packages/core/src/hosting/fail2ban-ops.ts`) automatically emits `backend = systemd` on journal-backed jails (`sshd`, `postfix`, and `dovecot`) while keeping `backend = auto` in `[DEFAULT]`, so `fail2ban.service` starts cleanly without missing-logfile errors.

## Honesty

- Live UFW and Fail2ban mutations require **both** `--execute` and `YSK_EXECUTE=1` (returning exit code `3` with `blocked: true` when disabled), plus `root` privileges.
- Fail-closed reporting when `ufw` or `fail2ban-client` is not installed is intentional—never masked as a fake success.
- Self-lockout guardrails: the panel labels and refuses one-click bans against the host's public egress IP, the operator's active login IP, and Fail2ban `ignoreip` entries.
- Authenticated control-plane polling is classified as panel traffic and does not inflate the host threat score.
- Nginx configuration previews do not turn trusted `set_real_ip_from` proxy CIDRs into clickable ban actions.

## Panel-only ⚠️

| Surface | Rationale |
|---------|-----------|
| — | Full CLI parity via `ysk-server defense` |

## Related

- [Security & auth](./security-auth.md) · [System & host](./system-host.md)
- [CLI reference](../cli/reference.md)
