# Feature: Docker

> Language: English | [中文](./docker-ZH.md)

## Purpose

First-class **Docker Engine** and **managed Docker Compose** control plane on this host — install packages, start/stop `docker.service`, manage containers, images, volumes, networks, Compose YAML + `.env` stacks, disk usage/prune, and a safe `daemon.json` subset. Same product rank as Nginx and Apache.

Validator nodes (`/validators`) run as Compose projects named `yskval-*` and deep-link here when Docker is not yet installed.

**Non-goals:** Kubernetes, Docker Swarm, `docker build`, interactive arbitrary shell `docker exec`, privileged containers, or Docker Hub registry credentials.

## Panel

| Item | Value |
|------|--------|
| Route | `/docker` |
| Nav key | `docker` (section `containers`) |
| Tabs | Overview · Containers · Images · Compose (managed YAML + `.env` editor & logs) · Volumes · Networks · Prune · Settings · About |
| Capability | `docker.read` · `docker.manage` · `docker.wipe` |
| Install | Ubuntu `docker.io` + `docker-compose-v2` via software catalog (never `curl get.docker.com`) |

## Capability matrix

| Panel action | CLI | Risk | Notes |
|--------------|-----|------|-------|
| Engine status / disk / daemon | `ysk-server docker status\|df\|daemon --json` | read | Reports daemon state, `docker system df`, and `daemon.json` |
| List / inspect / logs | `ysk-server docker ps [--running]` / `docker inspect --id ID` / `docker logs --id ID [--tail 200]` | read | Container inventory, raw inspect, and log tail |
| Run container | `ysk-server docker run --image IMG [--name N] [-p 127.0.0.1:8080:80] [-e K=V] [-v vol:/data] [--restart …] [--network …] --execute` | write-host | Enforces bind & mount guardrails |
| Container lifecycle & preset exec | `ysk-server docker start\|stop\|restart\|rm --id ID --execute` / `docker exec --id ID --preset version\|hostname\|help --execute` | write-host | `exec` allows strictly enumerated diagnostic presets only |
| Images pull / list / remove | `ysk-server docker pull --image IMG --execute` / `docker images [ls\|rm --id IMG]` / `docker rmi IMG --execute` | read / write-host | `pull` and `images rm` / `rmi` require execute |
| Volumes & networks CRUD | `ysk-server docker volumes ls\|create\|rm [--name N] [--execute]` / `docker networks ls\|create\|rm [--name N] [--execute]` | read / write-host | Safe volume and bridge network management |
| Managed Compose stacks | `ysk-server docker compose ls\|up\|down\|logs\|rm --project STACK [--execute] --json` | read / write-host | Stacks stored under `<dataDir>/compose/<stack>/` (`0600`) |
| Prune & daemon control | `ysk-server docker prune [--images\|--volumes\|--system] [--confirm PRUNE] --execute` / `docker engine start\|stop\|restart --execute` | write-host | Volume/system prune requires `--confirm PRUNE` + `docker.wipe` |

## CLI

```bash
ysk-server docker status --json
ysk-server docker ps --json
ysk-server docker images --json
ysk-server docker compose ls --json
YSK_EXECUTE=1 ysk-server docker pull --image nginx:1.27-alpine --execute --json
YSK_EXECUTE=1 ysk-server docker run --image alpine:3.20 --name demo --execute --json
YSK_EXECUTE=1 ysk-server docker restart --id demo --execute --json
YSK_EXECUTE=1 ysk-server docker rm --id demo --execute --json
YSK_EXECUTE=1 ysk-server docker rmi alpine:3.20 --execute --json
YSK_EXECUTE=1 ysk-server docker compose up --project my-app --execute --json
ysk-server docker compose logs --project my-app --json
YSK_EXECUTE=1 ysk-server docker compose down --project my-app --execute --json
YSK_EXECUTE=1 ysk-server docker compose rm --project yskval-eth-hoodi-1 --execute --json
YSK_EXECUTE=1 ysk-server docker engine start --execute --json
```

Mutations default to dry-run (`exit 3` when blocked). Real host execution requires both `YSK_EXECUTE=1` and `--execute`. Managed Compose stacks live under `/var/lib/ysk-server/compose/<stack>/` (`docker-compose.yml` and `.env` written with `0600` permissions via `POST /api/v1/docker/compose/save|up|down` and `GET /api/v1/docker/compose/logs`).

## Safety

- Published container ports bind to `127.0.0.1` by default unless explicitly exposed.
- Both single-container `docker run` and managed Compose YAML enforce strict static validation: no `--privileged` / `privileged: true`, no `network_mode: host` or `pid: host`, no dangerous capabilities (`CAP_SYS_ADMIN`, etc.), and no host bind-mounts of `/`, `/etc`, `/root`, `/proc`, `/sys`, or `/var/run/docker.sock`.
- Managed stack names are strictly slug-validated so Compose directories cannot traverse outside `/var/lib/ysk-server/compose/<stack>/`.
- Volume and full system prunes require `confirm=PRUNE` and the `docker.wipe` capability.
- Stopping `docker.service` stops every running container on the host, including `yskval-*` validator stacks.

## Related

- [Blockchain validators](./validators.md)
- [System & host](./system-host.md)
- [CLI reference](../cli/reference.md)
