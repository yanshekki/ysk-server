# CLI reference

> Language: English | [中文](./reference-ZH.md)

**Binary:** `ysk-server` (v1.3.0)  
**See also:** [overview.md](./overview.md) · [parity.md](./parity.md) · [../agent/commands.json](../agent/commands.json)

Global flags and exit codes: [overview.md](./overview.md).

Unless noted, add `--json` and `--data-dir PATH` (accepted **before or after** any subcommand; defaults to `/var/lib/ysk-server` for `root` when `/var/lib/ysk-server/ysk.json` exists). Large JSON lists accept `--limit N --offset N`. `--help` / `-h` always prints usage with zero side-effects (including `ask --help` and `serve --help`). Host mutations require **both** `YSK_EXECUTE=1` and `--execute` (or `--apply`), exiting `3` when disabled. Control-plane store writes made via CLI synchronize live with a running `ysk-server serve` daemon via `StoreSession` deterministic IDs + `reloadIfStale` (no `ysk-server.service` restart needed). CLI messages default to English (`--locale` / `YSK_LOCALE`).

---

## setup

Initialize `dataDir`, config, document store, admin user, systemd unit template.

```bash
ysk-server setup --data-dir /var/lib/ysk-server [--admin-user U] [--admin-password P] [--host 127.0.0.1] [--port 9287] [--locale zh-HK] [--non-interactive] [--dry-run] [--force] [--json]
```

Weak/default passwords rejected unless `YSK_ALLOW_INSECURE_DEFAULTS=1` (dev only).

## serve

Start HTTP API + static Web UI (if `apps/web` built).

```bash
ysk-server serve [--config PATH] [--data-dir PATH] [--host 127.0.0.1] [--port 9287] [--web-root PATH] [--json]
```

## update

Check or apply **panel** self-update from the official npm package `ysk-server`.

Apply overlays the tarball onto the **running** install (`systemd` ExecStart tree, usually `…/apps/server` or `…/ysk-server`). It does **not** depend on `npm install -g` (that path never updates a from-source ExecStart). Overlay copies bundled `ysk-server-core` / `ysk-server-shared` and then `npm install --omit=dev` so core transitives (`maxmind`, `@simplewebauthn/server`, …) resolve next to them. Overlay of the product’s own files does **not** require `YSK_EXECUTE`. A unit restart is scheduled after a successful overlay. Fresh `install.sh --from-source` does **not** overlay (it keeps the pnpm tree).

If the running panel is too old to apply itself: `install.sh --upgrade` (product overlay only — does not reinstall MariaDB/MySQL).

Host package upgrades live on `/updates` and `ysk-server updates hub`.

```bash
ysk-server update --check --json
ysk-server update --apply --json
```

## system

```bash
ysk-server system unit-install [--enable] [--data-dir PATH] [--execute]
```

Writes control-plane systemd unit; enable/start needs root + EXECUTE.

## version | help

```bash
ysk-server version [--json]
ysk-server help [--locale zh-HK|zh-CN|en] [--json]
```

---

## projects

Manage hosted applications across all **9 runtimes** (`node|php|python|go|rust|java|kotlin|bun|static`).

```bash
ysk-server projects list [--json]
ysk-server projects get --id UUID [--json]
ysk-server projects create --name NAME --domain D [--runtime node|php|python|go|rust|java|kotlin|bun|static] [--runtime-version VER] [--git-url URL] [--branch B] [--create-dns] [--create-mail] [--server-ip A.B.C.D] [--server-ipv6 ADDR]
ysk-server projects deploy --id UUID [--entry FILE] [--port N] [--fpm] [--execute]
ysk-server projects restart --id UUID [--entry FILE] [--port N] [--fpm] [--reload] [--execute]
ysk-server projects stop --id UUID [--execute]
ysk-server projects suspend|unsuspend --id UUID [--execute]
ysk-server projects publish-nginx --id UUID [--ssl|--no-ssl] [--force-https] [--hsts] [--reload] [--execute]
ysk-server projects env list|get|set|unset --id UUID [--key K] [--value V] [-e K=V]
ysk-server projects quota --id UUID [--quota-mb N]
ysk-server projects limits --id UUID [--memory-max 512M] [--cpu-quota 100] [--tasks-max N] [--limit-nofile N] [--execute]
ysk-server projects health --id UUID
ysk-server projects backup --id UUID
ysk-server projects delete --id UUID [--confirm-name NAME] [--keep-files] [--execute]
ysk-server projects git-deploy --id UUID [--git-url URL] [--branch|--ref B] [--depth N] [--execute]
ysk-server projects git status|log|diff|refs|fetch|checkout|reset|auth|deploy --id UUID [--ref R] [--unshallow] [--yes]
ysk-server projects git refs --id UUID [--git-url URL]
ysk-server projects git auth --id UUID --token T | --deploy-key | --pin-host | --clear-token | --clear-key | --clear-host
ysk-server projects git hook --id UUID --enable|--rotate|--disable
# After --enable/--rotate, paste hook.path + hookSecret into GitHub/Gitea/GitLab yourself.
# refs: list remote branches/tags (git ls-remote; no EXECUTE); diff: local `git diff --stat` (excludes .env)
# Inbound: POST /api/v1/hooks/git/:id (no session; HMAC or X-YSK-Git-Hook)
ysk-server projects isolation list|provision|provision-all|backfill-owners …
ysk-server projects template --id UUID --template TEMPLATE_ID [--force]
ysk-server projects ftp --id UUID --password P [--user NAME] [--home app|root]
```

Host deploy paths: systemd → PM2 → pidfile (Node and process runtimes Python/Go/Rust/Java/Kotlin/Bun); PHP-FPM or `php -S` (PHP); Nginx root (static). Successful deploys automatically snapshot up to 5 timestamped releases under `<homeDir>/releases/<releaseId>` (inspect & atomic rollback via panel or `GET /api/v1/projects/:id/releases` and `POST /api/v1/projects/:id/rollback`). See [../features/projects.md](../features/projects.md).

## templates

List / apply app scaffolds (node-starter, static-site, wordpress-php, …).

```bash
ysk-server templates [--json]
```

## hosting

Low-level hosting helpers (default dry-run):

```bash
ysk-server hosting leftovers   # read-only; overlay does not rewrite host files
ysk-server hosting nginx|nginx-sync [--execute]
ysk-server hosting mysql-provision|postgres-provision|redis-provision [--execute]
ysk-server hosting dns-zone --zone X --ip A.B.C.D …
ysk-server hosting email-bootstrap|email-deliverability|email-apply|webmail-apply …
ysk-server hosting ftps-apply|firewall-apply|runtimes|runtime-install|runtime-switch|runtime-uninstall …
```

Prefer top-level `runtimes` / `ftp` / `apache` / `nginx` / `db` where available. Run `ysk-server hosting --help` for the full subcommand list.

## nginx | ssl | dns

```bash
ysk-server nginx status|list|test|sync [--execute]
ysk-server nginx sites list|create|delete|apply [--server-name|--domain HOST] [--kind proxy|static|php] [--upstream URL] [--root DIR] [--ssl] [--force-https] [--hsts] [--execute]
ysk-server nginx settings get|set|apply [--gzip|--no-gzip] [--http2|--no-http2] [--server-tokens|--no-server-tokens] [--client-max-body 50m] [--keepalive 65] [--access-log on|off|buffered] [--execute]
ysk-server nginx purge-cache --execute
ysk-server nginx delete --id FILE.conf [--execute]

ysk-server ssl list
ysk-server ssl get --domain example.com
ysk-server ssl issue --domain example.com --email you@example.com [--execute]
ysk-server ssl upload --domain example.com --cert-file fullchain.pem --key-file privkey.pem
ysk-server ssl delete --id|--domain example.com
ysk-server ssl bootstrap [--ip IP] [--dns NAME] [--force]
ysk-server ssl panel-tls status|enable|disable|issue [--domain D] [--cert PATH] [--key PATH] [--email E] [--execute]

ysk-server dns zones
ysk-server dns zone --zone example.com --ip A.B.C.D [--ipv6 ADDR] [--mail mail.example.com] [--validate] [--reload]
ysk-server dns delete --zone example.com [--reload --execute]
ysk-server dns records add --zone example.com --name @ --type TXT --data "v=spf1 mx ~all" [--ttl 3600]
ysk-server dns records delete (--id ID | --zone example.com [--name @] --type TXT [--data VALUE])
ysk-server dns records --records '[{"type":"A","name":"@","value":"203.0.113.10"}]'
ysk-server dns dnssec list|generate --zone example.com [--execute]
ysk-server dns heal --execute
ysk-server dns health [--name example.com]
ysk-server dns lookup --name example.com [--type A|AAAA|MX|TXT|CNAME|NS] [--server 1.1.1.1]
ysk-server dns ddns status|probe|update|add|delete|enable|disable|settings [--fqdn FQDN] [--provider cloudflare|rfc2136|local] [--force] [--execute]
```

Empty or invalid Nginx `server_name` is **rejected** (fail-closed). Apply does **not** write `localhost` as a fallback. Same rule on the panel and `POST /api/v1` nginx/resource apply.

`dns` covers managed BIND/PowerDNS zones, record CRUD & validation, DNSSEC key generation, PowerDNS listener heal, live `dig` lookup, and host WAN DDNS (DNS cluster peer push/reload is also available via `/api/v1/dns/cluster/*`).

## backup

```bash
ysk-server backup list [--project-id ID] [--q TEXT]
ysk-server backup status
ysk-server backup run --project-id|--id UUID
ysk-server backup all
ysk-server backup restore --project-id ID --name ARCHIVE [--mode full|web|dry-run] [--target DIR]
ysk-server backup delete --project-id ID --name ARCHIVE
ysk-server backup schedule [--cron '0 3 * * *'] [--install] [--execute]
ysk-server backup control-plane
ysk-server backup control-plane-restore --name ARCHIVE [--mode dry-run|full] [--confirm PHRASE]
ysk-server backup settings get|set|test [--remote-enable|--remote-disable] [--remote-kind sftp|s3|local] [--remote-host H] [--s3-bucket B] [--exclude LIST] [--restic-enable]
# test uses form/settings identity; live remote probe needs --execute + YSK_EXECUTE=1
ysk-server backup restic list|run|restore [--project-id ID] [--snapshot SNAP_ID] [--target DIR] [--overwrite-home --confirm PHRASE]
```

## store

```bash
ysk-server store status|export|import|migrate --to json|sqlite|postgres …
```

See [../architecture/state-store.md](../architecture/state-store.md).

## files

Sandboxed file manager (`public` or `project:ID` root):

```bash
ysk-server files list|stat|read|write|mkdir|rm|rename|copy|move|chmod …
ysk-server files trash list|restore|purge
ysk-server files shares list|create|delete|bt-stats
ysk-server files upload --dir REL --file LOCAL [--if-exists fail|overwrite|rename]
ysk-server files copy|move|rename --from REL --to REL [--if-exists fail|overwrite|rename]
ysk-server files mkdir --path REL [--if-exists fail|merge|rename]
ysk-server files webdav status|token|disable
```

```bash
ysk-server files shares create --path REL [--mode direct|bt|both] [--password …] [--expires ISO] --root public
ysk-server files shares bt-stats --id SHARE_ID
ysk-server files shares delete --id SHARE_ID
```

Name collisions: panel asks (skip / keep both / replace / merge). API and CLI default **`--if-exists fail`** (HTTP 409). Use `--if-exists rename` for `name (1).ext`, or `overwrite`. `files write` (editor) still overwrites. Same as `POST /api/v1/files/upload`.

`--mode bt|both` creates a `.torrent`, seeds in-process (WebTorrent), and needs a running tracker (`bt-tracker start`). Public `/share/:token` shows **direct** and/or **BT** actions by mode (no English “direct disabled” banner). Browser WebTorrent uses a **self-hosted** panel asset and same-origin tracker proxy (`/api/v1/public/bt-tracker`).

## bt-tracker

Self-hosted [bittorrent-tracker](https://github.com/webtorrent/bittorrent-tracker) plus in-process **WebTorrent** library (import `.torrent` / magnet into a Files folder).

```bash
ysk-server bt-tracker status|info
ysk-server bt-tracker settings get|show
ysk-server bt-tracker settings set|patch \
  [--http-port N] [--udp-port N] [--listen-host H] [--public-host H] \
  [--ws|--no-ws] [--autostart|--no-autostart]
ysk-server bt-tracker start [--execute]   # detached worker + pid (survives CLI exit)
ysk-server bt-tracker stop                # also clears ysk-svc:bt-tracker UFW rules
ysk-server bt-tracker torrents|stats      # live swarm (in-process preferred)
ysk-server bt-tracker restore             # re-seed BT shares + library (+ start tracker if needed)
ysk-server bt-tracker jobs [--id JOB_ID]  # large-share create-torrent queue
ysk-server bt-tracker inspect --file FILE.torrent|--magnet URI
ysk-server bt-tracker add --file FILE|--magnet URI --root public --path downloads/name
ysk-server bt-tracker library [--id ID]
ysk-server bt-tracker pause|resume --id ID
ysk-server bt-tracker remove --id ID [--delete-files]
ysk-server bt-tracker trackers
ysk-server bt-tracker trackers add|remove|enable|disable --url URL
```

| Topic | Behaviour |
|-------|-----------|
| Default port | HTTP/WS **8000**; optional UDP (e.g. 6969) |
| Public host | `settings set --public-host` → magnets/announce. **Empty ⇒ no public tracker URLs** (not `127.0.0.1`) |
| Start | Detached worker; **`syncServiceExposure` reason=start** (desired ports HTTP + UDP if set) |
| Stop | Kill worker/in-process; **exposure reason=stop** |
| Settings while stopped | Updates JSON + desired port list only |
| Settings while running | Same, but **restart tracker** to re-bind listen ports |
| Browser guests | Same-origin **`wss?://panel/api/v1/public/bt-tracker`** proxies to local tracker (HTTPS-safe) |
| Serve boot | Autostart and/or existing BT shares → `restoreBtSharesOnBoot` + library restore |
| `add` | Writes library JSON + copies `.torrent`. Does **not** download in the CLI process — open `serve` / panel |
| `trackers` | Extra announce URLs (empty default). Merged when WebTorrent adds/resumes |

Panel Start keeps the tracker **in the serve process** (same seeder). See [features/bt-tracker.md](../features/bt-tracker.md).

## cron

```bash
ysk-server cron list|create|update|delete|enable|disable|run|install|status …
ysk-server cron update --id JOB_ID --schedule '0 4 * * *' --command '/usr/bin/true' --json
ysk-server cron host list [--user USER] [--jobs-only]
YSK_EXECUTE=1 ysk-server cron host edit --user root --old-schedule '*/15 * * * *' --old-command '/usr/bin/true' --schedule '0 * * * *' --command '/usr/bin/true' --execute --json
YSK_EXECUTE=1 ysk-server cron host disable|enable|delete|adopt --user USER --old-schedule S --old-command C --execute
YSK_EXECUTE=1 ysk-server cron host run --user USER --command C --execute
```

Install crontab and host writes need EXECUTE. Host edit is in-place `crontab -u` for that user — not `install`.

## email

```bash
ysk-server email domains list|create|get|delete [--domain example.com] [--ip A.B.C.D] [--ipv6 ADDR] [--mail-host mail.example.com]
ysk-server email mailboxes list|create|delete --domain example.com [--local info] [--password P] [--system]
ysk-server email aliases list|create|delete --domain example.com [--type alias|forward|catchall] [--local sales] [--to dest@example.com]
ysk-server email flags --domain example.com [--autoreply|--no-autoreply] [--subject S] [--body B] [--catchall addr|--no-catchall] [--antispam|--no-antispam] [--execute]
ysk-server email policy --domain example.com [--antispam|--no-antispam] [--rate N] [--execute]
ysk-server email queue list|flush [--all|--id ID] [--execute]
ysk-server email relay get|apply --host smtp.example.com [--port 587] [--user U] [--password P] [--security starttls|tls|none] [--execute]
ysk-server email send --from you@example.com --to dest@example.com [--subject TEXT] [--execute]
ysk-server email deliverability --domain example.com [--overview]
ysk-server email bootstrap --domain D --ip A.B.C.D [--install] [--no-webmail] [--execute]
ysk-server email dns --domain D   # outputs SPF, DMARC, and generated DKIM public TXT records
```

`email domains create` generates the domain DKIM keypair (private key redacted in `list`/`get`; public DKIM/SPF/DMARC bundle returned by `email dns` and `email domains get`). Webmail provisioning runs via `email bootstrap` (unless `--no-webmail`) or `hosting webmail-apply --domain webmail.example.com`. PTR / Port 25 remain external. See [../features/email.md](../features/email.md).

## users | packages | rbac | audit | security

```bash
ysk-server users list [--q TEXT] [--role admin|operator|viewer|agent] [--totp 0|1]
ysk-server users create --username U --password P [--role operator] [--package-id PKG] [--locale zh-HK]
ysk-server users update --id|--user U [--role admin|operator|viewer|agent] [--package-id PKG|none] [--suspend|--unsuspend] [--locale L]
ysk-server users passwd --id|--user U --password P
ysk-server users delete --id|--user U
ysk-server users totp --user NAME
ysk-server users totp-clear --user NAME --confirm-username NAME
ysk-server users passkeys list|delete --user NAME [--id CRED_ID]

ysk-server packages list [--q TEXT]
ysk-server packages create --name PLAN [--max-projects N] [--max-domains N] [--max-dbs N] [--max-mailboxes N] [--quota-mb N] [--bandwidth-mb N]
ysk-server packages update --id PKG_ID [--name PLAN] [--max-projects N] [--max-domains N] [--max-dbs N] [--max-mailboxes N] [--quota-mb N]
ysk-server packages delete --id PKG_ID

ysk-server rbac list
ysk-server rbac show --role operator|viewer|agent|admin
ysk-server rbac set-policy --role operator|viewer|agent --capabilities cap1,cap2 [--max-level read|write-low|write-high|destructive|privilege]
ysk-server rbac restore (--role operator|viewer|agent | --all)
ysk-server rbac audit [--limit N]

ysk-server audit [list] [--q TEXT] [--limit N]
ysk-server security status
ysk-server security sessions list|revoke|revoke-others [--user U] [--id PREFIX]
ysk-server security api-keys list|create|delete [--name ci] [--scope read|write|admin] [--user U]
```

## ssh-key | ssh-2fa

```bash
ysk-server ssh-key list|get|create|import|public|export|install|test|rotate|authorize|uninstall|delete …
ysk-server ssh-2fa list|enroll|confirm|install|uninstall|pam|reveal|retire …
```

SSH TOTP ≠ panel TOTP.

## defense | protection

```bash
ysk-server defense status|bans|suspects|timeline|presets
ysk-server defense firewall [status | allow|deny --port PORT [--proto tcp|udp|both] [--from CIDR] --execute]
ysk-server defense ufw deny --ip 1.2.3.4 --execute
ysk-server defense fail2ban
ysk-server defense ban|unban --ip 1.2.3.4 [--method ufw|fail2ban] [--reason TEXT] [--execute]
ysk-server defense whitelist …
ysk-server defense stack-apply [--execute]
ysk-server protection …   # alias of defense
```

## cdn

```bash
ysk-server cdn nodes list|upsert|delete|probe|drain …
ysk-server cdn sites list|get|upsert|delete …
ysk-server cdn render|apply|purge|dns-sync|from-project|dashboard|health-loop …
```

## agents | agent

```bash
ysk-server agents runtimes|probe|fleet list|fleet register|fleet commands|register|commands …
ysk-server agent run --control-plane URL --id AGENT_ID [--group g]
```

Fleet: registered ≠ connected until heartbeat. Enqueue needs Bearer; public poller paths limited.

## fleet

Top-level alias of `agents fleet`. `--session` is the fleet session UUID (not the display `agent_id`).

```bash
ysk-server fleet list
ysk-server fleet register --agent-id NAME
ysk-server fleet commands --session UUID
ysk-server fleet remove --session UUID
```

## logs | host | health | notifications | readiness | doctor | services | db-cluster

```bash
ysk-server logs sources|overview|units
ysk-server logs query --source journal:|file:…|project:… [--lines 200] [--since 1h] [--priority err] [--grep TEXT]
ysk-server logs journal [--unit nginx.service] [--lines 100] [--since 1h] [--grep TEXT]
YSK_EXECUTE=1 ysk-server logs vacuum [--max-size 100M | --days 7 | --time 7d] --execute
ysk-server host overview|metrics|network [--path /] [--limit N]
ysk-server health [--url http://127.0.0.1:9287]
ysk-server notifications [list]   # list only — proactive alert channels live under /api/v1/metrics/alerts/*
ysk-server readiness|doctor [--json]
ysk-server services matrix|start|stop|restart|reload|enable|disable [--unit UNIT] [--execute]
ysk-server db-cluster list|get|create|plan|apply|probe|bundle|push|fleet|install-peers|import-sync|delete …
```

## migrate

```bash
ysk-server migrate inventory|host|post|status|resume|orphan-homes …
# orphan-homes: list leftover /home/ysk-server-<uuid>; --path + --confirm + --execute to delete
```

## tools | ask

```bash
ysk-server tools [--json]
ysk-server tools run --tool NAME [--arg k=v] [--dry-run] [--data-dir PATH]
ysk-server ask "natural language" [--execute] [--data-dir PATH] [--json]
```

Tools enforce protection mode, allowlist, RBAC, single-use payload-bound approval tokens, and strict filesystem sandboxing (`403 YSK_SANDBOX_VIOLATION` / exit `3` on path traversal, symlink escape, or protected control-plane files).

---

## docker

Docker Engine & Compose control plane (install via panel software catalog: `docker.io` + `docker-compose-v2`).

```bash
ysk-server docker status --json
ysk-server docker ps [--running] --json
ysk-server docker images [ls|rm --id IMAGE] [--execute] --json
YSK_EXECUTE=1 ysk-server docker pull --image alpine:3.20 --execute --json
YSK_EXECUTE=1 ysk-server docker rmi alpine:3.20 --execute --json
YSK_EXECUTE=1 ysk-server docker run --image nginx:alpine --name web -p 127.0.0.1:8080:80 -e ENV=prod -v webdata:/usr/share/nginx/html --restart unless-stopped --execute --json
YSK_EXECUTE=1 ysk-server docker start|stop|restart|rm --id web --execute --json
ysk-server docker logs --id web [--tail 200] --json
ysk-server docker inspect --id web --json
YSK_EXECUTE=1 ysk-server docker exec --id web --preset version|hostname|help --execute --json
ysk-server docker compose ls --json
YSK_EXECUTE=1 ysk-server docker compose up|down|restart|rm --project stack1 --execute --json
ysk-server docker compose logs --project stack1 --json
ysk-server docker volumes ls|create|rm [--name webdata] [--execute] --json
ysk-server docker networks ls|create|rm [--name appnet] [--execute] --json
ysk-server docker df --json
ysk-server docker daemon --json
YSK_EXECUTE=1 ysk-server docker prune [--images|--volumes|--system] [--confirm PRUNE] --execute --json
YSK_EXECUTE=1 ysk-server docker engine start|stop|restart --execute --json
```

See [../features/docker.md](../features/docker.md).

## validators

L1 validator-ready nodes (Ethereum, Avalanche, NEAR, Cardano, Bitcoin, Cosmos Hub, Sui, Aptos, Polkadot, Solana). **Beta.** Non-custodial — the CLI never writes staking keys. Solana is marked **heavy** (2 TiB+ mainnet).

```bash
ysk-server validators list --json
ysk-server validators chains --json
ysk-server validators disk --json
ysk-server validators get --id eth-hoodi-1 --json
ysk-server validators checklist --id near-testnet-1 --json
ysk-server validators rewrite-compose --id near-testnet-1 --json
YSK_EXECUTE=1 ysk-server validators rewrite-compose --id near-testnet-1 --execute --json
ysk-server validators create --chain eth --network hoodi --profile minimal --json
YSK_EXECUTE=1 ysk-server validators create --chain eth --network hoodi --profile minimal --execute --json
YSK_EXECUTE=1 ysk-server validators start --id eth-hoodi-1 --execute --json
YSK_EXECUTE=1 ysk-server validators stop --id eth-hoodi-1 --execute --json
YSK_EXECUTE=1 ysk-server validators clear --id eth-hoodi-1 --confirm --execute --json
YSK_EXECUTE=1 ysk-server validators delete --id eth-hoodi-1 --confirm --execute --json
ysk-server validators logs --id eth-hoodi-1 --json
ysk-server validators stats --id eth-hoodi-1 --json
ysk-server validators software --json
YSK_EXECUTE=1 ysk-server validators pull --image nearprotocol/nearcore --tag 2.15.0 --execute --json
YSK_EXECUTE=1 ysk-server validators leftover-remove --path /var/lib/ysk-server/validators/orphan --confirm orphan --execute --json
ysk-server validators policy --id eth-hoodi-1 --upgrade notify --json
YSK_EXECUTE=1 ysk-server validators upgrade --id eth-hoodi-1 --execute --json
YSK_EXECUTE=1 ysk-server validators mithril --id ada-preview-1 --confirm MITHRIL --execute --json
ysk-server validators create --chain eth --network hoodi --profile rpc --el reth --cl lighthouse --json
ysk-server validators compose-write --id near-testnet-1 --file ./compose.yml --json
YSK_EXECUTE=1 ysk-server validators near-account --id near-testnet-1 --pool-slug demo --confirm near-testnet-1 --execute --json
ysk-server validators rpc-gateway --id eth-hoodi-1 --json
YSK_EXECUTE=1 ysk-server validators rpc-publish --id eth-hoodi-1 --domain rpc-eth.example.com --rps 80 --execute --json
YSK_EXECUTE=1 ysk-server validators rpc-unpublish --id eth-hoodi-1 --execute --json
```

Create without `--execute` writes the instance spec and compose file (`written`). Start / stop / clear stay **blocked** until `YSK_EXECUTE=1` and `--execute`. Docker Compose is required to apply. `checklist` is read-only public identity (no secrets). `rewrite-compose` and `compose-write` without `--execute` are dry-run (`written`). `leftover-remove` and `pull` stay **blocked** until execute. `near-account` writes only `account_id` (confirm = instance id). Cosmos `create-validator` fill is panel-only copy of `validator.json` plus the gaiad v28 command — no CLI, nothing is written on the host. Hub docs still show flags; those fail on this node.

See [../features/validators.md](../features/validators.md).

## vpn

Open-source VPN on the control-plane host (WireGuard / OpenVPN / Outline-style ss-server).

| Sub | Purpose | `--execute`? |
|-----|---------|--------------|
| `status` | Engines, peers, client profiles | no |
| `monitor` | Live transfer snapshot | no |
| `presets` | Port presets | no |
| `ensure` | Ensure server config | **yes** |
| `stop` | Stop VPN server unit | **yes** |
| `peers list\|add\|delete\|config` | Server peers | add/delete **yes** |
| `clients list\|import\|up\|down\|delete\|autostart` | Local client profiles | up/down/delete **yes** |
| `firewall open` | Open port via service exposure | **yes** |

```bash
ysk-server vpn status --json
ysk-server vpn peers list --engine wireguard --json
ysk-server vpn ensure --engine wireguard --port 51820 --execute --json
ysk-server vpn stop --engine wireguard --execute --json
ysk-server vpn peers add --name laptop --execute --json
ysk-server vpn clients import --name office --file ./wg.conf --json
```

See [../features/vpn.md](../features/vpn.md).

## vnc

TigerVNC accounts, client profiles, share links, noVNC. **Browser canvas remains panel-only.**

| Sub | Purpose | `--execute`? |
|-----|---------|--------------|
| `status` / `settings` | Stacks + defaults | set settings = panel data |
| `accounts list\|create\|update\|password\|start\|stop\|delete` | Account lifecycle | create/start/stop/delete **yes** |
| `connection` / `firewall` / `novnc` | Connect info / UFW / noVNC | firewall/novnc **yes** |
| `clients …` | Outbound profiles | up/down **yes** |
| `share create\|info\|revoke` | Share links (`/vnc-share/:token`) | no (panel store) |
| `session mint` | RFB metadata for operators | may need execute to start desktop |

```bash
ysk-server vnc status --json
ysk-server vnc accounts list --json
ysk-server vnc accounts create --name alice --execute --json
ysk-server vnc share create --id ACCOUNT_ID --json
```

See [../features/vnc.md](../features/vnc.md).

## apache

Apache sites + global settings (unique panel entry `/apache`).

```bash
ysk-server apache sites list|create|update|delete|apply|conf|cleanup-conflicts …
ysk-server apache settings get|set|apply [--execute]
```

See [../features/apache.md](../features/apache.md).

## network | real-ip

Host network interfaces (`iproute2` with OS fallback), service network exposure (`ysk-svc` UFW rules), and CDN real-IP trust.

```bash
ysk-server network ifaces [--name eth0] [--limit N]
ysk-server network exposure list|status|get|put|sync [--service ID] [--mode private|public|restricted] [--allow-from CIDR,…] [--allow-countries CC,…] [--ports role:port:proto,…] [--execute]
ysk-server network real-ip status|set|refresh [--provider cloudflare|…] [--execute]
ysk-server real-ip status|set|refresh [--provider cloudflare|…] [--execute]
```

See [../features/system-host.md](../features/system-host.md).

## updates | software | stack

```bash
ysk-server updates hub [--refresh-runtimes]
ysk-server updates inventory|refresh|apply|apply-batch|summary|self …
ysk-server software list|get|install|uninstall|uninstall-preview|upgrades|versions …
# postgresql: active unit counts as installed when postgres is not on PATH
ysk-server stack plans|bundles|status|scan|expand|install|uninstall …
ysk-server update [--check] [--apply]   # product npm self-update
```

`update` = product binary (`ysk-server` on npm). `updates hub` = same `entries` as panel `/updates` (panel + catalog services + runtimes + remaining apt). `updates inventory` = apt inventory only. See [../features/system-host.md](../features/system-host.md).

## db | redis | db-cluster

```bash
ysk-server db status|console|apply|lifecycle|start|stop|restart|install --engine mariadb|mysql|postgres|redis [--execute]
ysk-server db sql-engine preview|switch --target mysql|mariadb [--execute]
ysk-server db databases --engine mariadb|mysql|postgres [--limit N]
ysk-server db users --engine mariadb|mysql|postgres [--limit N]
ysk-server db dumps [--engine mariadb|mysql|postgres] [--limit N]
YSK_EXECUTE=1 ysk-server db dump --engine mariadb|mysql|postgres --db APP_DB [--out dump.sql] --execute
YSK_EXECUTE=1 ysk-server db import --engine mariadb|mysql|postgres --db APP_DB --file dump.sql --execute
ysk-server db temp-users list|create|revoke [--db APP_DB] [--engine mariadb|mysql|postgres] [--ttl-hours 4] [--id ID] [--execute]
ysk-server db remote-hosts list|add|delete [--host db.internal] [--engine mariadb|mysql|postgres] [--port 3306] [--label prod] [--id ID]
ysk-server redis status|settings|keys|get|set|del|install|start [--execute]
ysk-server db-cluster list|get|create|plan|apply|probe|bundle|push|fleet|delete …
# create --kind postgres-replica infers --engine postgres; probe runs as postgres
```

See [../features/databases.md](../features/databases.md).

## ftp

```bash
ysk-server ftp status|settings|accounts|options|apply …
ysk-server ftp accounts list|create|update|delete|apply …
ysk-server ftp accounts create --project ID --password P [--username NAME] [--home app|root]
```

See [../features/files-ftp.md](../features/files-ftp.md).

## runtimes

```bash
ysk-server runtimes list|install|switch|uninstall --kind node|php|python|go|rust|java|kotlin|bun [--version VER] [--execute]
ysk-server hosting runtime-install|runtime-switch|runtime-uninstall …
```

Kinds cover **node**, **php**, **python**, **go**, **rust**, **java**, **kotlin**, **bun** (plus `static` on projects). See [../features/runtimes.md](../features/runtimes.md).

---

## Feature docs

| Command area | Feature page |
|--------------|--------------|
| projects, templates, hosting | [../features/projects.md](../features/projects.md) |
| email | [../features/email.md](../features/email.md) |
| files, ftp | [../features/files-ftp.md](../features/files-ftp.md) |
| backup, cron | [../features/backups-cron.md](../features/backups-cron.md) |
| security, users, packages, rbac | [../features/security-auth.md](../features/security-auth.md) · [../features/users-rbac.md](../features/users-rbac.md) |
| defense | [../features/defense.md](../features/defense.md) |
| cdn, agents, fleet | [../features/cdn-agents.md](../features/cdn-agents.md) |
| logs, host | [../features/logs-metrics.md](../features/logs-metrics.md) |
| vpn | [../features/vpn.md](../features/vpn.md) |
| docker | [../features/docker.md](../features/docker.md) |
| validators | [../features/validators.md](../features/validators.md) |
| vnc | [../features/vnc.md](../features/vnc.md) |
| apache, nginx, ssl, dns | [../features/apache.md](../features/apache.md) · [../features/nginx-sites.md](../features/nginx-sites.md) · [../features/dns-ssl-nginx.md](../features/dns-ssl-nginx.md) |
| db, redis, runtimes | [../features/databases.md](../features/databases.md) · [../features/runtimes.md](../features/runtimes.md) |
| network, updates, software | [../features/system-host.md](../features/system-host.md) |
| store, readiness | [../architecture/state-store.md](../architecture/state-store.md) · [../getting-started/readiness.md](../getting-started/readiness.md) |

---

## High-frequency flags (detail)

### setup

| Flag | Meaning |
|------|---------|
| `--data-dir PATH` | Control-plane directory (created if missing) |
| `--admin-user` / `--admin-password` | Initial admin credentials |
| `--host` / `--port` | Default bind address and port for `serve` |
| `--locale zh-HK\|zh-CN\|en` | Admin + default UI locale |
| `--non-interactive` | Skip interactive prompts |
| `--dry-run` | Print setup plan JSON without writing |
| `--force` | Allow re-run paths where safe |
| `--json` | Structured JSON output |

### projects deploy

| Flag | Meaning |
|------|---------|
| `--id UUID` | Project ID |
| `--entry FILE` | Entrypoint file (e.g. `server.js`, `app.py`) |
| `--port N` | Upstream listen port |
| `--fpm` | Prefer PHP-FPM pool over built-in server |
| `--execute` | Real host deploy (requires `YSK_EXECUTE=1`; systemd units require `root`) |

Without `--execute`: plan / write managed unit files only. Real deploys snapshot a timestamped release for atomic rollback.

### backup

| Sub | Notes |
|-----|--------|
| `list` / `status` | Read-only archive inventory and schedule status |
| `run --project-id UUID` | Single-project tar archive (+ SQL sidecar when bound) |
| `all` | Full backup pass across all projects (+ remote & restic sidecars) |
| `restore` / `control-plane-restore` | Path-constrained archive restore (`--mode full\|web\|dry-run`) |
| `schedule --install` | Install managed backup schedule to host crontab (EXECUTE) |
| `control-plane` | Snapshot `ysk.json` + `config.json` |
| `restic list\|run\|restore` | Encrypted deduplicated Restic snapshots |
| `settings get\|set\|test` | Remote SFTP/S3/local destination, exclusions, Restic; live probe needs EXECUTE |

### email deliverability

| Flag | Meaning |
|------|---------|
| `--domain` or `--id` | Target mail domain |
| `--overview` | Aggregate score across up to 20 managed mail domains |
| `--json` | Items + honesty notes (`deliveryGuaranteed: false`) |

Never claims global inbox success.

### security

| Sub | Meaning |
|-----|---------|
| `status` | 2FA flags, admin counts, policy summary |
| `sessions list\|revoke\|revoke-others` | Session administration by `--user` |
| `api-keys list\|create\|delete` | Operator API keys; plaintext token returned once on create |

### defense

| Sub | Meaning |
|-----|---------|
| `status` | Defense stack snapshot |
| `firewall` / `ufw` | UFW status or `allow\|deny --port PORT [--proto tcp\|udp\|both] --execute` |
| `fail2ban` | Fail2ban jails and ban counts |
| `ban` / `unban` / `whitelist` | IP enforcement actions (EXECUTE for live host) |
| `stack-apply` / `presets` / `timeline` | Defense Center presets and event timeline |

### store

| Sub | Meaning |
|-----|---------|
| `status` | Backend kind + collection counts |
| `export` / `import` | Document snapshot JSON |
| `migrate --to json\|sqlite\|postgres` | Backend switch |

### readiness / doctor

Read-only production gate. Exit non-zero when not production-ready (JSON still useful).

```bash
ysk-server readiness --json
ysk-server doctor --json
```
