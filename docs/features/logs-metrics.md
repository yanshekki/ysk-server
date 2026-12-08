# Logs & metrics

> Language: English | [中文](./logs-metrics-ZH.md)

## Purpose

**Log center** queries (sources, journal) and **host metrics** overview.

**Non-goals:** Full SIEM replacement; infinite log shipping.

## Panel

| Item | Value |
|------|--------|
| Routes | `/logs`, `/metrics` |
| Nav keys | `logs`, `metrics` |
| Main actions | Sources · query · journal · metrics charts |
| Capability | Logs / host metrics |
| RBAC | Operators |

## Capability matrix

| Panel action | CLI | Risk | Notes |
|--------------|-----|------|-------|
| Log sources / query / journal | `ysk-server logs sources\|query\|journal\|overview\|vacuum` | read / write-host | Live incremental `journalctl -f` / `tail -F` SSE stream via `GET /api/v1/logs/stream`; `vacuum` requires execute |
| Host metrics / overview | `ysk-server host metrics\|overview` | read | Includes 30s ring-buffer telemetry history (`GET /api/v1/metrics/history`, up to 120 samples) |
| Proactive alerting channels | `/api/v1/metrics/alerts/channels` · `/test` · `/history` | write-panel | Telegram, Slack, Discord, and HMAC-SHA256 Webhooks (`yskenc:v1:` AES-256-GCM secrets) covering CPU/RAM/Disk, SSL ≤14d, failed systemd units, and validator OOMKilled / 0-peer / 15m height stall / Cardano KES ≤7d |

## CLI quick start

```bash
ysk-server logs sources --json
ysk-server logs query --json
ysk-server host metrics --json
```

## Honesty

- Read-only probes; no silent “we fixed the outage”.  
- A query that returns 0 lines says so. It does not look like “not queried yet”.  
- The live process table drops the sampling `ps` row (it is not 100% CPU).  
- Proactive external alerts deliver to configured Telegram, Slack, Discord, or HMAC Webhook channels with cooldown deduplication; secrets stay `yskenc:v1:` encrypted in `ysk.json`.  

## Panel-only ⚠️

| Surface | Rationale |
|---------|-----------|
| Live charts / stream UX | CLI returns snapshots |

## Related

- [System host](./system-host.md)  
