# Vertical E2E: Node / PHP / Email (D2)

> Language: English | [中文](./e2e-vertical-ZH.md)

Real-host verifiable paths (**zero fake success**). Non-root runs must PASS honestly; root + `YSK_EXECUTE=1` unlocks live system paths.

## Quick run

```bash
# Non-root baseline (CI / developer workstation)
pnpm e2e:real-ops
# Equivalent
bash scripts/e2e-real-ops.sh

# Root host paths (skips cleanly with exit 0 when non-root)
sudo YSK_EXECUTE=1 bash scripts/e2e-hosting-root.sh
# Or
pnpm e2e:hosting-root
```

## Coverage matrix

| Vertical | Non-root verification | Root + EXECUTE enhancement |
|----------|-----------------------|----------------------------|
| **Node** | Create → deploy (`releases/<ts>` snapshot) → bind real port → curl → health → nginx conf → stop | systemd unit install & enable; atomic rollback |
| **PHP** | Create (`wordpress-php`) → `deploy-php` `forceBuiltin` → `php -S` listen → curl → stop | PHP-FPM Unix socket pool (`/run/php/php*-fpm.sock`) + OS user isolation |
| **Static** | `deploy-static` + `try_files` conf | `nginx -t` + reload |
| **Email** | Domain + mailbox + bootstrap plan + **deliverability** (`deliveryGuaranteed` never turns true from local probes alone) | Package install + Postfix/Dovecot/OpenDKIM apply |
| **Backup CLI** | `backup run` / `list` / `control-plane` | Cron schedule `--install` |
| **CLI email** | `email deliverability` / `hosting email-deliverability` | — |

## Key API paths

```http
POST /api/v1/projects                          # runtime node|php|static|...
POST /api/v1/projects/:id/deploy               # Node release build & real listen
POST /api/v1/projects/:id/rollback             # Atomic snapshot rollback + health check
POST /api/v1/projects/:id/deploy-php           # Auto PHP-FPM socket or { forceBuiltin?: true }
POST /api/v1/projects/:id/deploy-static
POST /api/v1/projects/:id/stop
POST /api/v1/email/domains
POST /api/v1/email/domains/:id/mailboxes
GET  /api/v1/email/domains/:id/deliverability
GET  /api/v1/email/deliverability/overview
POST /api/v1/email/bootstrap                   # plan by default
```

## CLI

```bash
ysk-server projects create --name demo --domain demo.example.com --runtime node --json
ysk-server projects deploy --id UUID --execute --json
ysk-server backup run --project-id UUID --execute --json
ysk-server backup list --json
ysk-server email deliverability --domain example.com --json
```

## Honesty conditions

| Condition | Expected behavior |
|-----------|-------------------|
| Missing `php` binary | PHP deploy returns `ok: false` + notes; E2E does **not** false-fail unrelated Node/Email checks |
| Non-root or EXECUTE off | `degraded: true`; crontab / `/etc` writes report `blocked` |
| Email deliverability | Local DNSBL/PTR probe **never** sets `deliveryGuaranteed: true` |
| Redis / Postgres provision without execute | Returns `ok: false` or `blocked` — never fake `ok: true` |

## Related

- [real-ops.md](./real-ops.md) — vertical E2E contract  
- [backup.md](./backup.md) — backup & restore verification  
- [../email/deliverability.md](../email/deliverability.md) — mail operations  
- [go-live.md](./go-live.md) — production go-live checklist  
