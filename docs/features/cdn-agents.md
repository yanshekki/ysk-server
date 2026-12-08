# CDN & agents

> Language: English | [中文](./cdn-agents-ZH.md)

## Purpose

**CDN edge site/node** orchestration (`/cdn`) and **fleet agents** management (`/agents`), distinguishing control-plane registration from live heartbeat connectivity and edge convergence.

**Non-goals:** Claiming guaranteed remote edge convergence without HTTP/TLS probe verification or fleet command acknowledgment.

## Panel

| Item | Value |
|------|--------|
| Routes | `/cdn`, `/agents` |
| Nav keys | `cdn`, `agents` |
| Main actions | Edge nodes · CDN sites · apply / purge / DNS sync / health-loop / logs · fleet list / commands / remove |
| Capability | CDN / agents (`cdn.read`, `cdn.write`, `agents.read`, `agents.write`) |
| RBAC | Edge & fleet operators |

## Capability matrix

| Panel action | CLI | Risk | Notes |
|--------------|-----|------|-------|
| CDN nodes & sites CRUD | `ysk-server cdn nodes\|sites … --json` | write-panel | Manages edge inventory, SSH identities, and origin mappings |
| Apply / purge / DNS sync | `ysk-server cdn apply\|purge\|dns-sync [--site-id ID] --execute --json` | write-host | Requires `YSK_EXECUTE=1` + `--execute` (`exit 3` when disabled) |
| Edge health & logs | `ysk-server cdn health-loop\|logs [--site-id ID] --json` | read | Classifies timeout, DNS, connection-refused, and TLS probe results |
| Agent runtimes & fleet | `ysk-server agents runtimes\|probe\|fleet … --json` | read / write-panel | Inspects local agent runtimes and registered fleet sessions |
| Fleet sessions & removal | `ysk-server fleet list\|commands\|remove [--session ID] [--group G] --json` | write-panel | `remove` returns non-zero (`1` or `4`) when session ID does not exist |
| Run edge/fleet worker | `ysk-server agent run --control-plane URL --id ID …` | write-host | Connects an agent node back to the control plane |

## CLI quick start

```bash
ysk-server cdn nodes list --json
ysk-server cdn sites list --json
export YSK_EXECUTE=1
ysk-server cdn apply --site-id SITE_ID --execute --json
ysk-server agents fleet list --json
ysk-server fleet commands --session SESSION_ID --json
```

## Deduplication & UX safeguards

- **Deduplicated SSL & fleet `OpsResult.notes`:** CDN edge apply, SSL certificate sync, and fleet command results pass through `dedupeOpsNotes()` inside `translateNotes()`, eliminating repeated status banners, redundant `PageStatusBar` pills, and duplicate toast notifications when multi-node operations report identical notes.
- **Honest CLI exit codes:** Removing a nonexistent fleet session (`ysk-server agents fleet remove --session …` or `ysk-server fleet remove --session …`) exits non-zero (`1` or `4`) rather than silently returning `0`.

## Honesty

- **Registered ≠ connected:** A fleet agent row stays registered-only until active heartbeats arrive.
- **Enqueued ≠ applied on edge:** Queuing a fleet command does not mark the CDN edge converged until the remote node acknowledges execution or passes health probes.
- `/agents` is the dedicated fleet workspace; unknown SPA routes render a real 404 screen instead of silently redirecting to the dashboard.
- Node probes classify timeout, DNS failure, connection refused, and TLS errors explicitly (never collapsing everything into a generic `fetch failed`).
- Remote apply never invents `root@publicIpv4`: SSH transport runs only when the node defines an explicit SSH identity, username, or `sshHost`, and loopback origins (`127.0.0.1` / `localhost`) are rewritten or refused before pushing to a remote edge. Non-SSH edges dispatch via their `/agents` fleet session ID.

## Panel-only ⚠️

| Surface | Rationale |
|---------|-----------|
| Interactive fleet topology & live status pills | All node, site, purge, and fleet session operations have full CLI parity |

## Related

- [Deploy CDN fleet](../deploy/cdn-fleet.md)
- [DNS, SSL & Nginx](./dns-ssl-nginx.md)
- [CLI reference](../cli/reference.md)
