# Go-live one-page checklist

> Language: English | [中文](./go-live-ZH.md)

YSK Server is a **single-host control plane**. Production readiness = **root + `YSK_EXECUTE=1` + strong password + panel 2FA / Passkey + safe listener bind**.

Full operational checklist: [admin-ops-checklist.md](./admin-ops-checklist.md). This page is the **shortest production path**.

---

## 0. One-minute decision

| Host privilege | Mode |
|----------------|------|
| Non-root or `YSK_EXECUTE` off | **degraded** — writes `dataDir`; host system mutations return `blocked` (expected) |
| root + `YSK_EXECUTE=1` + nginx + node | Eligible for **production_capable** |

```bash
export YSK_EXECUTE=1
ysk-server readiness --data-dir /var/lib/ysk-server --json
# Treat host apply as ready only when productionReady == true
```

---

## 1. Initialize control plane

```bash
# Strong password (admin/admin is rejected unless local dev)
export YSK_ADMIN_PASSWORD='use-a-long-random-secret'
ysk-server setup --data-dir /var/lib/ysk-server --host 127.0.0.1 --port 9287

# Local dev only (never on public networks):
# ysk-server setup --allow-insecure-defaults --data-dir .ysk
```

| Check | Requirement |
|-------|-------------|
| Password | At least 8 chars, not `admin` or common weak strings; otherwise `setup` **refuses** |
| Listen | Default **127.0.0.1**; public `0.0.0.0` requires UFW / HTTPS reverse proxy |
| `dataDir` | `chmod 750` (or `700`), `ysk.json` enforced `0600`; never world-writable |

---

## 2. Start service

```bash
# Development
ysk-server serve --config /var/lib/ysk-server/config.json

# Production systemd unit
ysk-server system unit-install --enable --data-dir /var/lib/ysk-server --execute
systemctl status ysk-server
```

- First sign-in: **change password immediately** if `mustChangePassword` is flagged on `/login`
- **Security → 2FA & Passkeys**: enroll TOTP and/or register a **WebAuthn Passkey** (optional `security.require_admin_totp`)
- Strict mode: `security.require_admin_totp_strict=1` blocks admin sessions until 2FA is enrolled

---

## 3. Minimum security baseline (before public traffic)

- [ ] Default password changed; readiness **admin-password** = `ready`  
- [ ] Admin **panel 2FA** or **WebAuthn Passkey** enrolled  
- [ ] Listener is **not** exposed over plain HTTP (or sits behind UFW + TLS)  
- [ ] `dataDir` permissions verified (readiness **datadir-perms**, `ysk.json` `0600`)  
- [ ] `YSK_EXECUTE=1` enabled **only** on trusted hosts / systemd `Environment`  
- [ ] Firewall allows `80/443`; **panel port 9287** restricted or firewalled  

---

## 4. First site (golden path)

1. Create Project → OS user isolation (`ysks_*` + home directory)  
2. Deploy (Node `releases/<ts>` snapshot / PHP-FPM Unix socket / static) — inspect `notes`  
3. Publish Nginx + Let's Encrypt SSL  
4. Verify `curl -I https://your.domain`  

CLI parity (preferred for automation and AI agents):

```bash
ysk-server projects list --json
ysk-server readiness --json
ysk-server nginx status --json   # see docs/cli/reference.md
```

---

## 5. Mail / DNS (optional)

- Writing a DNS zone in the panel ≠ registrar NS delegation; **PTR and Port 25** belong to your VPS provider  
- See [admin-ops-checklist.md](./admin-ops-checklist.md) §3–4  

---

## 6. Backups & proactive alerting

```bash
YSK_EXECUTE=1 ysk-server backup run --project-id control-plane --execute --json
# Install daily cron schedule + optional Telegram/Slack/Discord/Webhook alerts on /metrics
```

---

## 7. Honesty boundaries (not bugs)

| Observation | Meaning |
|-------------|---------|
| `ok: false` / `blocked` (`exit 3`) | `YSK_EXECUTE` off or non-root — **fail-closed by design** |
| Config `written` but service inactive | Needs `--execute` apply / reload / unit install |
| `productionReady: false` | Host has not yet met root + EXECUTE + nginx + node prerequisites |

---

## 8. Related documents

| Document | Role |
|----------|------|
| [admin-ops-checklist.md](./admin-ops-checklist.md) | Full administrator checklist |
| [spec-readiness.md](./spec-readiness.md) | Readiness probe specification |
| [production-mvp.md](./production-mvp.md) | Single-host production boundaries |
| [../cli/reference.md](../cli/reference.md) | Complete CLI reference |
| [../agent/README.md](../agent/README.md) | AI agent operating rules |

---

## 9. Quick CLI reference

```text
ysk-server setup [--admin-password] [--allow-insecure-defaults] [--host] [--port]
ysk-server serve [--host 127.0.0.1] [--port 9287]
ysk-server readiness --json
ysk-server doctor --json
ysk-server projects list --json
```

**Every production panel capability has a CLI counterpart** (`0` open gaps in `cli-panel-parity.mjs --strict`), and CLI store writes auto-sync live with the running `ysk-server serve` daemon.
