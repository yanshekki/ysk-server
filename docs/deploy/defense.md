# Defense Center — 100% scope

> Language: English | [中文](./defense-ZH.md)

Routes: `/protection`, `/protection/firewall`, `/protection/fail2ban` (connected via `WorkspaceSwitcher`) · API: `/api/v1/defense/*`

Legacy `/firewall` and `/fail2ban` routes **redirect** cleanly to `/protection/firewall` and `/protection/fail2ban` (preserving query strings).

## Capability completeness

| Capability | Status |
|------------|--------|
| Threat gauge + 4 defense presets | ✅ |
| Nginx rate-limit snippet injection into vhosts | ✅ |
| Suspect IPs / batch ban / allowlist (IPv4 + IPv6 / CIDR) | ✅ |
| Automated preset escalation + hold + cooldown | ✅ |
| Auto-ban thresholds / custom rules / circuit breaker | ✅ |
| Dynamic scheduler interval synced from panel settings | ✅ |
| Tunable threat signal weights | ✅ |
| Top IP intelligence + auth failure correlation | ✅ |
| Vhost rate-limit marker overview | ✅ |
| Cloudflare Under Attack mode API | ✅ (requires `CF_API_TOKEN`) |
| Emergency preset never triggers automatically | ✅ |
| Honest `written` ≠ `applied` state reporting | ✅ |

## One-click defense presets

| Preset | Nginx rate | Fail2ban | Confirmation |
|--------|------------|----------|--------------|
| Normal | ~20 r/s | Standard jails | — |
| Elevated | ~8 r/s | Expanded jails | — |
| Under Attack | ~3 r/s | Includes `limit-req` | Confirm; optional Cloudflare UA |
| Emergency | ~1 r/s | Minimal lockdown | Type `EMERGENCY` |

## Automation

- `GET/PUT /api/v1/defense/automation`
- `POST /api/v1/defense/auto-ban/tick` — execute one full evaluation cycle
- `GET /api/v1/defense/intel` — Top IPs + vhost rate-limit markers
- `POST /api/v1/defense/cloudflare/under-attack` — `{ enable, zones }`
- Scheduler job `defense-auto-ban`: `everyDynamic`, interval = `autoBan.intervalSeconds` (`30–600s`)

### Mechanism

Probe signals (tunable weights) → compute threat score → optionally escalate preset → optionally ban offending IPs → optionally toggle Cloudflare Under Attack.  
**Emergency preset is never auto-triggered**; without `YSK_EXECUTE=1`, actions record `written` / panel state only.

## Sealed integration milestones

| Item | Status |
|------|--------|
| Threat gauge thresholds match auto-escalation rules | ✅ `threatThresholdsFromAutoPreset` |
| Under-attack UFW Cloudflare-only allowlist (IPv4 + IPv6) | ✅ `cloudflare.ufwAllowOnlyCf` → `firewall/ufw-cf-only.sh` |
| Automation tick integration test suite | ✅ `automation.test.ts` |

## Boundaries & extensions

| Item | Notes |
|------|-------|
| Per-jail custom Fail2ban overrides | Global preset jails included; per-jail tuning is optional |
| `YSK_EXECUTE` off | Records `written` / panel state by design |
| Volumetric L3/L4 / multi-CDN / multi-host fleet | Out of single-host scope |

## C2 deep capabilities

| Capability | API / CLI |
|------------|-----------|
| Bans list + `?q=` + `source=` facets | `GET /api/v1/defense/bans` · `ysk-server defense bans --q` |
| Suspects / timeline list query | `GET …/suspects?q=` · `GET …/timeline?q=` |
| **One-shot stack apply** | `POST /api/v1/defense/stack/apply` · `ysk-server defense stack-apply [--execute]` |
| Firewall rules filter | `GET /api/v1/system/firewall/status?q=` |
| Protection UI | Unified `WorkspaceSwitcher` + `ServerListFilters` + source chips + stack apply button |

Stack apply = UFW plan + Fail2ban jails (active preset, Ubuntu 24.04 `systemd` backend compatible) + defense preset re-apply. Honest `blocked` when EXECUTE is off.

## Honesty boundaries

- Volumetric L3/L4 bandwidth floods require upstream ISP or CDN scrubbing (the panel can toggle Cloudflare UA, not replace upstream scrubbing)  
- Multi-CDN vendor orchestration and multi-host fleet defense remain outside single-host scope  

## Environment variables

```bash
YSK_EXECUTE=1          # Enable live host firewall/fail2ban/nginx mutations
CF_API_TOKEN=...       # Optional Cloudflare API token
YSK_AUTO_BAN_INTERVAL_MS=120000  # Fallback only; panel interval setting takes precedence
```

## IP admission (Country / Continent / ASN)

- **Database:** Local MMDB (`maxmind`), auto-refreshed daily (`defense-geoip-update`)
- **Default source:** [sapics/ip-location-db](https://github.com/sapics/ip-location-db) `user-country` + `origin-asn` (PDDL, no API key required)
- **Optional:** `IPINFO_TOKEN` → IPinfo Lite (Country + Continent + ASN in one MMDB, CC BY-SA)
- **Region granularity:** Continent level (not province/city)
- **Provider granularity:** Autonomous System Number (e.g. `AS13335`)
- **Enforcement:** Policy evaluation + Nginx `geoip2` snippet; **never** dumps national CIDR lists into UFW
- **API:** `GET/POST /api/v1/defense/geoip/*`
- **Panel:** **Protection → IP Admission** tab
