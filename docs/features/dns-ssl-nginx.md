# DNS, SSL & Nginx

> Language: English | [中文](./dns-ssl-nginx-ZH.md)

## Purpose

Manage **authoritative DNS zones** (PowerDNS + DNSSEC + DDNS), **TLS certificates** (Let's Encrypt, custom PEM upload, and panel TLS), and **Nginx** as the default public HTTP/HTTPS edge.

**Non-goals:** Taking over external DNS provider accounts as a general zone editor (DDNS uses provider tokens solely to upsert named `A`/`AAAA` records when WAN IP changes); treating written zone or vhost files as live before daemon reload succeeds.

## Panel

| Item | Value |
|------|--------|
| Routes | `/dns`, `/ssl`, `/nginx` (plus 1-click Let's Encrypt + **Save & Publish to Nginx** in Project Network tab) |
| Nav keys | `dns`, `ssl`, `nginx` |
| Main actions | Zones & record CRUD/validate · DNSSEC · PowerDNS heal · DDNS · SSL issue/upload/delete/panel-tls · Nginx sites, settings, cache purge & sync |
| Capability | DNS / SSL / Nginx (`dns.read`, `dns.write`, `ssl.read`, `ssl.write`, `nginx.read`, `nginx.write`) |
| RBAC | Hosting operators |

## Capability matrix

| Panel action | CLI | Risk | Notes |
|--------------|-----|------|-------|
| List / write zones | `ysk-server dns zones\|zone --zone Z [--ip IP] [--execute] --json` | read / write-host | Zone apply reloads PowerDNS when execute is active |
| Record validate / add / delete | `ysk-server dns records [add\|delete] [--zone Z --name N --type T --data D] [--records '[]'] --json` | read / write-panel | Full record CRUD parity alongside JSON record-set validation |
| DNSSEC & PowerDNS heal | `ysk-server dns dnssec list\|generate --zone Z [--execute]` / `dns heal --execute` | write-host | `generate` and `heal` require `YSK_EXECUTE=1` + `--execute` |
| DNS health / lookup / cluster | `ysk-server dns health\|lookup\|cluster … --json` | read / write-host | Probes local resolver and PowerDNS authority |
| DDNS WAN sync | `ysk-server dns ddns status\|probe\|update\|enable\|disable [--force] [--execute] --json` | read / write-host | `probe` is read-only; `update` needs execute; private/empty IPs are never published |
| SSL list / get | `ysk-server ssl list\|get [--domain D] --json` | read | Inspects managed and Let's Encrypt certificate inventory |
| SSL issue / upload / delete | `ysk-server ssl issue --domain D --email E --execute` / `ssl upload --domain D --cert-file F --key-file K` / `ssl delete --domain D` | write-host / write-panel | Validates PEM chain & private key on upload |
| Panel TLS & bootstrap | `ysk-server ssl panel-tls status\|enable\|disable\|issue [--data-dir PATH] [--execute]` / `ssl bootstrap` | read / write-host | `panel-tls status` automatically infers `<dataDir>/config.json` from `--data-dir` / `YSK_DATA_DIR` |
| Nginx status / test / sync | `ysk-server nginx status\|list\|test\|sync [--execute] --json` | read / write-host | `status` runs `nginx -t` when binary is installed |
| Nginx standalone sites, settings & cache | `ysk-server nginx sites list\|create\|apply\|delete …` / `nginx settings get\|set …` / `nginx purge-cache --execute` | write-panel / write-host | `purge-cache` and host `apply`/`sync` require `YSK_EXECUTE=1` + `--execute` |

## CLI quick start

```bash
ysk-server dns zones --json
ysk-server dns records add --zone example.com --name _acme-challenge --type TXT --data token --json
ysk-server ssl panel-tls status --json
ysk-server ssl upload --domain app.example.com --cert-file ./fullchain.pem --key-file ./privkey.pem --json
ysk-server nginx sites list --json
ysk-server nginx settings set --client-max-body 50m --json
export YSK_EXECUTE=1
ysk-server ssl issue --domain app.example.com --email ops@example.com --execute --json
ysk-server nginx sync --execute --json
ysk-server dns ddns update --force --execute --json
```

## Ubuntu 24.04, PHP-FPM socket & 1-click HTTPS highlights

- **PowerDNS port-53 auto-remediation (`install.sh`):** On Ubuntu 24.04, `systemd-resolved` binds `127.0.0.53:53` by default, blocking `pdns-server`. During installation (`resolve_pdns_systemd_resolved_conflict`), YSK writes `/etc/systemd/resolved.conf.d/ysk-pdns.conf` (`DNSStubListener=no`), ensures `127.0.1.1 <hostname>` exists in `/etc/hosts`, repoints `/etc/resolv.conf` to `/run/systemd/resolve/resolv.conf`, and restarts `systemd-resolved` and `pdns`.
- **Nginx → PHP-FPM Unix socket auto-detection:** PHP sites and projects automatically detect the host's active PHP-FPM socket (such as `/run/php/php8.3-fpm.sock` on Ubuntu 24.04 or `/run/php/php8.2-fpm.sock`) and emit `fastcgi_pass unix:/run/php/php8.3-fpm.sock;`, avoiding TCP port collisions.
- **1-click Let's Encrypt + Save & Publish to Nginx:** Project Network settings combine Let's Encrypt certificate issuance with immediate **Save & Publish to Nginx** (`ysk-server projects publish-nginx --id UUID`), while `/ssl` and `/nginx` deduplicate `OpsResult.notes` (`dedupeOpsNotes()`) and hide redundant `<SoftwareVersionBar hideWhenNotInstalled />` cards when `certbot` or `nginx` is not yet installed.

## Honesty

- **written** zone or Nginx `.conf` inside `dataDir` ≠ live public DNS or active Nginx until host apply/reload succeeds.
- `NginxPage` renders `apply_status` badges honestly: `written` (pending host sync) and `failed` (`nginx -t` or reload error) never display a false-green "applied" badge.
- Let's Encrypt HTTP-01/DNS-01 issuance requires outbound network reachability and `YSK_EXECUTE=1` + `--execute`.
- DDNS `probe` only detects WAN addresses; publishing requires `--execute` and refuses empty or RFC1918/private addresses.

## Panel-only ⚠️

| Surface | Rationale |
|---------|-----------|
| — | Full CLI parity across `ysk-server dns`, `ssl`, and `nginx` |

## Related

- [Nginx sites](./nginx-sites.md)
- [Apache](./apache.md)
- [CLI reference](../cli/reference.md)
