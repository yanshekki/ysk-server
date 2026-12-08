# System Log Center & proactive alerting

> Language: English | [中文](./logs-ZH.md)

Route: `/logs` · Sidebar: **System → Log Center** (connected via `WorkspaceSwitcher` with Metrics & Alerts)

## Capabilities (SOC UX)

| Tab | Capabilities |
|-----|--------------|
| **Explore** | Source rail (`journal` / system files / projects) + terminal-grade viewer, quick chips, saved bookmarks, KPI summary |
| **Maintain** | `journalctl` vacuum (`ysk-server logs vacuum`), `logrotate` inspection, and operational handoff to Defense Center |
| **Settings** | Line/byte caps, live SSE follow interval, secret masking, auto-vacuum window, disk warning threshold, custom `/var/log` allowlist |

Deep-link compatibility: `?tab=journal|files|projects` maps to Explore; `?tab=maintain` maps to Maintain; `?unit=`, `?project=`, and `?source=` open the target stream directly.

### Viewer & live incremental SSE tailing (`v1.3.0`)

- **Real incremental streaming:** `GET /api/v1/logs/stream` spawns real incremental `journalctl -f` and `tail -F` followers over Server-Sent Events (authenticated, auto-bounded session lifetime, zero full-buffer re-polling).
- **Actionable telemetry:** Line numbers, `error`/`warn` highlighting, clickable public IPs linking straight to `/protection?tab=bans&ip=…`, and authenticated `.log` / `.jsonl` exports.
- **Responsive shell:** Touch-friendly source selector and single-row `WorkspaceSwitcher` across `390px` mobile, `768px`/`1024px` tablet, and `1440px+` desktop viewports.

## HTTP API & CLI parity

| Method | Path / CLI |
|--------|------------|
| `GET` | `/api/v1/logs/overview` (`settings`, `journalDiskMb`, `logrotate`) |
| `GET` | `/api/v1/logs/sources` · `/api/v1/logs/journal/units` · `/api/v1/logs/projects` |
| `GET` | `/api/v1/logs/journal/query?unit=&since=&priority=&grep=&lines=` |
| `GET` | `/api/v1/logs/query?source=journal:nginx.service` |
| `GET` | `/api/v1/logs/stream?source=&interval=` (live incremental `journalctl -f` / `tail -F` SSE) |
| `POST` / `GET` | `/api/v1/logs/export` (`text` or `jsonl`) · `/api/v1/logs/export/:id` |
| `POST` | `/api/v1/logs/journal/vacuum` (`{ mode, value }`) · CLI: `YSK_EXECUTE=1 ysk-server logs vacuum --days 7 --execute` |
| `GET` / `PUT` | `/api/v1/logs/settings` |
| `GET` / `POST` / `DELETE` | `/api/v1/logs/bookmarks` · `/api/v1/logs/bookmarks/:id` |
| `GET` | `/api/v1/logs/logrotate` |
| `GET` / `POST` | `/api/v1/metrics/alerts/channels` · `/test` · `/history` (proactive encrypted alerting center) |

`source` identifiers:

| Source pattern | Meaning |
|----------------|---------|
| `journal:<unit>` | `journalctl` unit (including `ysk-project-<linux_user>.service` and `ssh`/`sshd` fallback) |
| `file:auth` / `file:nginx-access` … | Built-in allowlisted host logs under `/var/log` or `/run/log` |
| `file:managed:<name>` | Managed Nginx log under `dataDir` |
| `project:<id>:<rel>` | Project log file under `<homeDir>/logs/**`, `<homeDir>/log/**`, or `log_extra_dirs` |
| `project-managed:<id>:access.log` | Project managed Nginx access/error log |
| `project-fpm:<id>` | Project PHP-FPM pool error log |

## Settings (`log_center`) & proactive encrypted alerts (`v1.3.0`)

| Field / feature | Behavior |
|-----------------|----------|
| `maxLines` / `maxBytes` | Per-query line and byte ceiling |
| `followIntervalSec` | Live SSE / follow flush cadence (`1–30` seconds) |
| `maskSecrets` | Redacts password, bearer, and key patterns in rendered lines |
| `vacuumDefaultDays` | Default retention days for manual and scheduled journal vacuum |
| `autoVacuumEnabled` / `autoVacuumTime` | Daily scheduled `journalctl` vacuum window (requires `root` + `YSK_EXECUTE=1`) |
| `journalWarnMb` | Emits disk usage warning to Dashboard notifications (`log_center_disk_hint`) |
| `customAllowPaths` | Extra allowlisted log paths restricted strictly to `/var/log` and `/run/log` |
| **Encrypted alert channels (`v1.3.0` / `v1.4.0`)** | Threshold, host health, and validator alerts (CPU/RAM/Disk, SSL ≤14d, systemd failures, validator `OOMKilled` / `0` peers / 15m height stall / Cardano KES ≤7d) deliver to **Telegram**, **Slack**, **Discord**, and **HMAC-SHA256 Webhooks** (`/api/v1/metrics/alerts/*`) with tokens/secrets encrypted at rest via `yskenc:v1:` AES-256-GCM |

## Background scheduler

- `log-auto-vacuum` checks the configured daily window every 15 minutes, runs at most once per day (`log_center_last_auto_vacuum`), and updates `log_center_disk_hint`.
- Metrics sampler (`GET /api/v1/metrics/history`, 30s ring buffer up to 120 samples) evaluates alert thresholds and dispatches notifications to configured encrypted channels.

## Security guardrails

- **Strict path allowlist:** Only `/var/log`, `/run/log`, managed Nginx logs, and canonicalized tenant project log directories are readable; `/etc`, `.ssh`, `ysk.json` (`0600`), and `0600` masked installer logs are protected.
- **Fixed `argv` execution:** `journalctl` and `tail -F` run with sanitized arguments and no shell interpolation.
- **RBAC enforced:** `GET /api/v1/logs/*` requires `logs.read` or `logs.purge`; vacuum/purge mutations require `logs.purge` plus `root` + `YSK_EXECUTE=1` (honestly `blocked` otherwise).

## Division of responsibility & scope boundaries

- **Log Center (`/logs`)** = live log exploration, SSE tailing, export, and journal retention.
- **Metrics & Alerts (`/metrics`)** = time-series telemetry + encrypted Telegram/Slack/Discord/HMAC Webhook delivery.
- **Defense Center (`/protection`)** = active IP banning, UFW, Fail2ban, and Cloudflare Under Attack response.
- **Out of scope:** Unrestricted arbitrary filesystem reads, multi-host ELK/Loki cluster ingestion, or multi-tenant reseller log billing.
