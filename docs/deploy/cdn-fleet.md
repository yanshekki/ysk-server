# CDN + Fleet honest loop (D3)

> Language: English | [中文](./cdn-fleet-ZH.md)

Single control plane → multi-edge **config fan-out** and **fleet agent command queue**.  
Hard rule: **`queued` / `written` ≠ Nginx `applied`**; real edge apply requires either an edge agent `ack` or local/SSH reload with root + `YSK_EXECUTE=1`.

## Capability matrix

| Capability | Panel / API | CLI | Honesty condition |
|------------|-------------|-----|-------------------|
| Node registry | `/api/v1/cdn/nodes` | `cdn nodes list\|upsert\|delete\|probe\|drain` | Fleet nodes may bind `fleetAgentId` only |
| Site + origin | `/api/v1/cdn/sites` | `cdn sites list\|get\|upsert\|delete` | `origin` = `project` or `url` |
| Edge conf render | `…/sites/:id/render` | `cdn render --site-id` | Writes `dataDir/cdn/sites/<id>/edge.conf` |
| Fan-out apply | `…/sites/:id/apply` | `cdn apply --site-id` | Local `written` / fleet `queued` / SSH `applied` |
| Purge | `…/sites/:id/purge` | `cdn purge` | Same status model as apply |
| DNS sync | `…/sites/:id/dns-sync` | `cdn dns-sync` | Healthy edges → DNS RRset |
| Health loop | `POST /cdn/health-loop` | `cdn health-loop` | Periodic edge liveness probe |
| Dashboard | `GET /cdn/dashboard` | `cdn dashboard` | Read-only aggregation |
| From project | `POST /cdn/from-project` | `cdn from-project` | One-step bind to a project origin |
| Fleet agents | `/api/v1/fleet/agents` | `agents fleet list\|register\|commands` | `registered` ≠ `connected` |
| Edge poller | — | `agent run --control-plane URL --id EDGE` | Executes `cdn.edge.apply/purge` then sends `ack` |

## `apply_status` meanings

| Value | Meaning |
|-------|---------|
| `applied` | `nginx -t` + reload succeeded on every targeted edge (local or SSH) |
| `written` | Config written under `dataDir` / fleet command **queued**; does **not** claim edge reloaded |
| `partial` | Some edges applied, others pending or failed |
| `blocked` | Path requiring `YSK_EXECUTE=1` was blocked (e.g. SSH apply with EXECUTE off) |
| `failed` | Hard execution or validation failure |

## CLI quick path

```bash
# 1) Register fleet session (registered only, not yet live)
ysk-server agents fleet register --id edge-tokyo --json
# → agent.id = SESSION

# 2) Bind CDN node
ysk-server cdn nodes upsert --name tokyo --fleet-agent-id SESSION --json

# 3) Create CDN site
ysk-server cdn sites upsert --name app \
  --domains app.example.com --edge-id NODE_ID \
  --origin-url https://origin.example.com --json

# 4) Fan-out (works without YSK_EXECUTE: written + queued)
ysk-server cdn apply --site-id SITE --json
# apply_status=written · edges[].method=fleet

# 5) Inspect queue (still queued)
ysk-server agents fleet commands --session SESSION --json

# 6) Run poller on edge host (writes conf + reloads nginx)
YSK_EXECUTE=1 ysk-server agent run \
  --control-plane http://cp:9287 --id edge-tokyo --data-dir /var/lib/ysk
```

## Local edge (no SSH)

```bash
ysk-server cdn nodes upsert --name local --ipv4 127.0.0.1
ysk-server cdn apply --site-id SITE
# Without EXECUTE → conf written to dataDir/nginx/conf.d (written)
# With EXECUTE + nginx → applied
```

## E2E

```bash
pnpm e2e:real-ops
# Includes: fleet register → node/site → apply written + commands queued
#           local node apply written
```

## Explicitly out of scope

- Multi-vendor commercial CDN orchestration (Akamai, etc.)  
- BGP Anycast routing management  
- Marking edges `applied` when no agent has acknowledged  
- Inventing `root@publicIpv4` SSH credentials or forwarding remote edges to a `127.0.0.1` loopback origin  

See [dns-cdn-design.md](../product/dns-cdn-design.md) · [panel-parity-matrix.md](../cli/panel-parity-matrix.md).

## E2E (queue → ack)

```bash
pnpm e2e:real-ops
# Runs scripts/e2e-cdn-fleet-ack.mjs: register → apply queue → agentCycle → conf write → status=done
```

Fleet **heartbeat / ack** endpoints authenticate via agent session secrets; **enqueue command** requires an operator Bearer token.
