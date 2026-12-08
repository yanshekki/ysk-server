# CLI 參考

> 語言：中文（香港書面語）| [English](./reference.md)

**執行檔：** `ysk-server`（v1.3.0）  
**另見：** [overview-ZH.md](./overview-ZH.md) · [parity-ZH.md](./parity-ZH.md) · [../agent/commands.json](../agent/commands.json)

全域旗標與結束碼見 [overview-ZH.md](./overview-ZH.md)。

除另有說明外，可按需加上 `--json` 與 `--data-dir PATH`（置於子命令**之前或之後**均可；以 `root` 執行且 `/var/lib/ysk-server/ysk.json` 存在時，預設為 `/var/lib/ysk-server`）。大型 JSON 列表支援 `--limit N --offset N`。`--help`／`-h` 一律只輸出用法說明且保證零副作用（包括 `ask --help` 與 `serve --help`）。主機變更必須**同時**具備 `YSK_EXECUTE=1` 與 `--execute`（或 `--apply`），未啟用時回傳結束碼 `3`。透過 CLI 寫入的控制平面狀態會經 `StoreSession` 確定性識別碼與 `reloadIfStale` 與執行中的 `ysk-server serve` 即時同步（無須重啟 `ysk-server.service`）。命令列訊息預設為英文（可用 `--locale`／`YSK_LOCALE` 切換）。

---

## setup

初始化 `dataDir`、設定檔、狀態資料庫、首位管理員及 systemd unit 範本。

```bash
ysk-server setup --data-dir /var/lib/ysk-server [--admin-user U] [--admin-password P] [--host 127.0.0.1] [--port 9287] [--locale zh-HK] [--non-interactive] [--dry-run] [--force] [--json]
```

弱密碼／預設密碼會被拒絕，除非本機開發環境設定 `YSK_ALLOW_INSECURE_DEFAULTS=1`。

## serve

啟動 HTTP API 與靜態 Web UI（需已建置 `apps/web`）。

```bash
ysk-server serve [--config PATH] [--data-dir PATH] [--host 127.0.0.1] [--port 9287] [--web-root PATH] [--json]
```

## update

檢查或套用**面板**自身更新（官方 npm 套件 `ysk-server`）。

套用會將 tarball overlay 至**執行中**安裝目錄（systemd `ExecStart` 目錄樹，通常為 `…/apps/server` 或 `…/ysk-server`）。**不依賴** `npm install -g`（該路徑不會更新從源碼安裝的 ExecStart）。Overlay 會複製隨附的 `ysk-server-core`／`ysk-server-shared`，再執行 `npm install --omit=dev`，令 core 的傳遞依賴（`maxmind`、`@simplewebauthn/server` 等）可在相鄰路徑解析。覆寫產品自身檔案**不需要** `YSK_EXECUTE`。成功套用後會排程重啟服務。全新 `install.sh --from-source` **不會** overlay（保留 pnpm 目錄樹）。

若執行中面板版本過舊、無法自行套用：請執行 `install.sh --upgrade`（只覆蓋產品檔案，不會重裝 MariaDB／MySQL）。

主機系統套件升級位於 `/updates` 與 `ysk-server updates hub`。

```bash
ysk-server update --check --json
ysk-server update --apply --json
```

## system

```bash
ysk-server system unit-install [--enable] [--data-dir PATH] [--execute]
```

寫入控制平面 systemd unit；enable／start 需 `root` 與 EXECUTE。

## version | help

```bash
ysk-server version [--json]
ysk-server help [--locale zh-HK|zh-CN|en] [--json]
```

---

## projects

管理涵蓋全部 **9 種執行環境**（`node|php|python|go|rust|java|kotlin|bun|static`）的託管應用專案。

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
# --enable／--rotate 之後，請自行將 hook.path + hookSecret 貼至 GitHub／Gitea／GitLab。
# refs：列出遠端分支／tag（git ls-remote；不需 EXECUTE）；diff：本機 `git diff --stat`（排除 .env）
# 入站：POST /api/v1/hooks/git/:id（無需登入；HMAC 或 X-YSK-Git-Hook）
ysk-server projects isolation list|provision|provision-all|backfill-owners …
ysk-server projects template --id UUID --template TEMPLATE_ID [--force]
ysk-server projects ftp --id UUID --password P [--user NAME] [--home app|root]
```

主機部署路徑：systemd → PM2 → pidfile（Node 及程序型執行環境 Python／Go／Rust／Java／Kotlin／Bun）；PHP-FPM 或 `php -S`（PHP）；Nginx 靜態根目錄（static）。成功部署時會自動於 `<homeDir>/releases/<releaseId>` 保留最多 5 個時間戳版本快照（可經面板或 `GET /api/v1/projects/:id/releases` 與 `POST /api/v1/projects/:id/rollback` 檢視及原子回滾）。見 [../features/projects-ZH.md](../features/projects-ZH.md)。

## templates

列出應用範本目錄（node-starter、static-site、wordpress-php 等）。

```bash
ysk-server templates [--json]
```

## hosting

底層架站輔助指令（預設 dry-run）：

```bash
ysk-server hosting leftovers   # 唯讀；overlay 不會改寫主機設定檔
ysk-server hosting nginx|nginx-sync [--execute]
ysk-server hosting mysql-provision|postgres-provision|redis-provision [--execute]
ysk-server hosting dns-zone --zone X --ip A.B.C.D …
ysk-server hosting email-bootstrap|email-deliverability|email-apply|webmail-apply …
ysk-server hosting ftps-apply|firewall-apply|runtimes|runtime-install|runtime-switch|runtime-uninstall …
```

建議優先使用頂層 `runtimes`／`ftp`／`apache`／`nginx`／`db`。完整子命令清單請執行 `ysk-server hosting --help`。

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

空白或非法的 Nginx `server_name` **一律拒絕**（fail-closed）。套用時**絕不**退回寫入 `localhost`。面板與 `POST /api/v1` nginx／資源套用均遵循同一規則。

`dns` 涵蓋受管 BIND／PowerDNS 區域、記錄增刪與驗證、DNSSEC 金鑰簽發、PowerDNS 監聽修復、即時 `dig` 查詢及主機 WAN DDNS（DNS 叢集節點推送／重載亦可經 `/api/v1/dns/cluster/*` 呼叫）。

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
# test 使用表單／已儲存出站身分；真實遠端連線探測需 --execute + YSK_EXECUTE=1
ysk-server backup restic list|run|restore [--project-id ID] [--snapshot SNAP_ID] [--target DIR] [--overwrite-home --confirm PHRASE]
```

## store

```bash
ysk-server store status|export|import|migrate --to json|sqlite|postgres …
```

見 [../architecture/state-store-ZH.md](../architecture/state-store-ZH.md)。

## files

沙箱檔案管理器（`public` 或 `project:ID` 根目錄）：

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

撞名處理：面板會詢問（略過／兩者都保留／取代／合併）。API 與 CLI 預設 **`--if-exists fail`**（HTTP 409）。`--if-exists rename` 會另存為 `name (1).ext`；`overwrite` 則覆寫。`files write`（編輯器）仍會直接覆寫。行為與 `POST /api/v1/files/upload` 一致。

`--mode bt|both` 會建立 `.torrent`、以 WebTorrent 程序內做種，並需要運行中的 Tracker（`bt-tracker start`）。公開 `/share/:token` 按模式顯示**直接下載**及／或 **BT**（不會顯示英文 “direct disabled” 橫幅）。瀏覽器 WebTorrent 使用面板**自帶**靜態資源及同源 Tracker 代理（`/api/v1/public/bt-tracker`）。

## bt-tracker

自架 [bittorrent-tracker](https://github.com/webtorrent/bittorrent-tracker)，加上程序內 **WebTorrent** 媒體庫（將 `.torrent`／magnet 匯入至 Files 資料夾）。

```bash
ysk-server bt-tracker status|info
ysk-server bt-tracker settings get|show
ysk-server bt-tracker settings set|patch \
  [--http-port N] [--udp-port N] [--listen-host H] [--public-host H] \
  [--ws|--no-ws] [--autostart|--no-autostart]
ysk-server bt-tracker start [--execute]   # 背景獨立 worker + pid（CLI 結束後持續運行）
ysk-server bt-tracker stop                # 同時清除 ysk-svc:bt-tracker UFW 規則
ysk-server bt-tracker torrents|stats      # 即時 swarm（優先讀取程序內）
ysk-server bt-tracker restore             # 重新做種 BT 分享 + 媒體庫（必要時啟動 Tracker）
ysk-server bt-tracker jobs [--id JOB_ID]  # 大型分享建立 torrent 佇列
ysk-server bt-tracker inspect --file FILE.torrent|--magnet URI
ysk-server bt-tracker add --file FILE|--magnet URI --root public --path downloads/name
ysk-server bt-tracker library [--id ID]
ysk-server bt-tracker pause|resume --id ID
ysk-server bt-tracker remove --id ID [--delete-files]
ysk-server bt-tracker trackers
ysk-server bt-tracker trackers add|remove|enable|disable --url URL
```

| 主題 | 行為 |
|------|------|
| 預設埠 | HTTP／WS **8000**；可選 UDP（如 6969） |
| 公開主機 | `settings set --public-host` → magnet／announce。**留空 ⇒ 不寫入公開 tracker URL**（絕不偽造 `127.0.0.1`） |
| 啟動 | 背景獨立 worker；**`syncServiceExposure` reason=start**（開放 HTTP 及已設定的 UDP） |
| 停止 | 終止進程；**exposure reason=stop** |
| 停止時改設定 | 只更新 JSON 與目標埠清單 |
| 運行中改埠 | 寫入設定，但須**重啟 Tracker** 方會重新綁定監聽埠 |
| 瀏覽器訪客 | 同源 **`wss?://panel/api/v1/public/bt-tracker`** 代理至本機 Tracker（支援 HTTPS） |
| serve 啟動 | autostart 或已有 BT 分享 → `restoreBtSharesOnBoot` + 媒體庫還原 |
| `add` | 寫入媒體庫 JSON 並複製 `.torrent`。**不會**於短暫 CLI 進程內下載 — 請開啟 `serve`／面板 |
| `trackers` | 額外 announce URL（預設空白）。WebTorrent 新增／恢復時自動合併 |

面板 Start 使用 **serve 程序內** Tracker（與做種同一進程）。詳見 [features/bt-tracker-ZH.md](../features/bt-tracker-ZH.md)。

## cron

```bash
ysk-server cron list|create|update|delete|enable|disable|run|install|status …
ysk-server cron update --id JOB_ID --schedule '0 4 * * *' --command '/usr/bin/true' --json
ysk-server cron host list [--user USER] [--jobs-only]
YSK_EXECUTE=1 ysk-server cron host edit --user root --old-schedule '*/15 * * * *' --old-command '/usr/bin/true' --schedule '0 * * * *' --command '/usr/bin/true' --execute --json
YSK_EXECUTE=1 ysk-server cron host disable|enable|delete|adopt --user USER --old-schedule S --old-command C --execute
YSK_EXECUTE=1 ysk-server cron host run --user USER --command C --execute
```

安裝 crontab 與主機 crontab 寫入均需 EXECUTE。`cron host edit` 是對指定系統用戶就地執行 `crontab -u`，不等同 `install`。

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
ysk-server email dns --domain D   # 輸出 SPF、DMARC 與自動產生的 DKIM 公鑰 TXT 記錄
```

`email domains create` 會自動產生網域 DKIM 金鑰對（私鑰於 `list`／`get` 自動遮罩；公開 DKIM／SPF／DMARC 組合可由 `email dns` 與 `email domains get` 取得）。Webmail 部署可經 `email bootstrap`（未加 `--no-webmail` 時）或 `hosting webmail-apply --domain webmail.example.com` 執行。PTR／Port 25 屬外部網絡條件。見 [../features/email-ZH.md](../features/email-ZH.md)。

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

SSH TOTP ≠ 面板登入 TOTP。

## defense | protection

```bash
ysk-server defense status|bans|suspects|timeline|presets
ysk-server defense firewall [status | allow|deny --port PORT [--proto tcp|udp|both] [--from CIDR] --execute]
ysk-server defense ufw deny --ip 1.2.3.4 --execute
ysk-server defense fail2ban
ysk-server defense ban|unban --ip 1.2.3.4 [--method ufw|fail2ban] [--reason TEXT] [--execute]
ysk-server defense whitelist …
ysk-server defense stack-apply [--execute]
ysk-server protection …   # defense 的別名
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

Fleet：已註冊 ≠ 已連線（須有 heartbeat）。派發指令需 Bearer；公開路徑僅限 poller。

## fleet

`agents fleet` 的頂層別名。`--session` 為 fleet 工作階段 UUID（而非顯示用的 `agent_id`）。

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
ysk-server notifications [list]   # 僅讀取列表——主動告警通道位於 /api/v1/metrics/alerts/*
ysk-server readiness|doctor [--json]
ysk-server services matrix|start|stop|restart|reload|enable|disable [--unit UNIT] [--execute]
ysk-server db-cluster list|get|create|plan|apply|probe|bundle|push|fleet|install-peers|import-sync|delete …
```

## migrate

```bash
ysk-server migrate inventory|host|post|status|resume|orphan-homes …
# orphan-homes：列出殘留 /home/ysk-server-<uuid>；刪除需 --path + --confirm + --execute
```

## tools | ask

```bash
ysk-server tools [--json]
ysk-server tools run --tool NAME [--arg k=v] [--dry-run] [--data-dir PATH]
ysk-server ask "自然語言指令" [--execute] [--data-dir PATH] [--json]
```

工具執行強制檢查防護模式、白名單、RBAC、綁定工具名稱與正規化參數的單次核准權杖，以及嚴格檔案沙箱（路徑穿越、符號連結逃逸或觸碰受保護控制平面檔案即回傳 `403 YSK_SANDBOX_VIOLATION`／結束碼 `3`）。

---

## docker

Docker Engine 與 Compose 控制面（可經面板軟件目錄安裝 `docker.io` + `docker-compose-v2`）。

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

見 [../features/docker-ZH.md](../features/docker-ZH.md)。

## validators

L1 驗證者就緒節點（Ethereum、Avalanche、NEAR、Cardano、Bitcoin、Cosmos Hub、Sui、Aptos、Polkadot、Solana）。**Beta。** 非託管設計 — CLI 絕不寫入質押私鑰。Solana 標為 **heavy**（主網需 2 TiB 或以上）。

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

未加 `--execute` 的 `create` 只寫入實例規格與 compose 檔（`written`）。`start`／`stop`／`clear` 在具備 `YSK_EXECUTE=1` 與 `--execute` 前維持 **blocked**。真實套用需要 Docker Compose。`checklist` 只讀取公開身分（不含密鑰）。`rewrite-compose` 與 `compose-write` 未加 `--execute` 時為 dry-run（`written`）。`leftover-remove` 與 `pull` 在 execute 前維持 **blocked**。`near-account` 只寫入 `account_id`（確認字串為實例識別碼）。Cosmos 的 `create-validator` 填表只於面板提供複製 `validator.json` 與 gaiad v28 指令 — 無 CLI，亦不會在主機寫入檔案。Hub 舊版文件所示旗標在此節點版本並不適用。

見 [../features/validators-ZH.md](../features/validators-ZH.md)。

## vpn

控制平面主機上的開源 VPN（WireGuard／OpenVPN／Outline 風格 ss-server）。

| 子命令 | 用途 | 需 `--execute`？ |
|--------|------|------------------|
| `status` | 引擎、對等端、客戶端設定檔概覽 | 否 |
| `monitor` | 即時流量傳輸快照 | 否 |
| `presets` | 常用埠預設值 | 否 |
| `ensure` | 建立或確保伺服器設定 | **是** |
| `stop` | 停止 VPN 伺服器服務單元 | **是** |
| `peers list\|add\|delete\|config` | 伺服器對等端管理 | add/delete **是** |
| `clients list\|import\|up\|down\|delete\|autostart` | 本機客戶端設定檔 | up/down/delete **是** |
| `firewall open` | 經服務暴露規則開埠 | **是** |

```bash
ysk-server vpn status --json
ysk-server vpn peers list --engine wireguard --json
ysk-server vpn ensure --engine wireguard --port 51820 --execute --json
ysk-server vpn stop --engine wireguard --execute --json
ysk-server vpn peers add --name laptop --execute --json
ysk-server vpn clients import --name office --file ./wg.conf --json
```

見 [../features/vpn-ZH.md](../features/vpn-ZH.md)。

## vnc

TigerVNC 帳戶、客戶端設定檔、分享連結及 noVNC。**瀏覽器畫布仍為僅限面板。**

| 子命令 | 用途 | 需 `--execute`？ |
|--------|------|------------------|
| `status`／`settings` | 桌面堆疊與預設值 | 設定寫入面板狀態庫 |
| `accounts list\|create\|update\|password\|start\|stop\|delete` | 帳戶生命週期 | create/start/stop/delete **是** |
| `connection`／`firewall`／`novnc` | 連線資訊／UFW／noVNC | firewall/novnc **是** |
| `clients …` | 連出設定檔 | up/down **是** |
| `share create\|info\|revoke` | 分享連結（`/vnc-share/:token`） | 否（面板狀態庫） |
| `session mint` | 供操作員使用的 RFB 元資料 | 啟動桌面時可能需 execute |

```bash
ysk-server vnc status --json
ysk-server vnc accounts list --json
ysk-server vnc accounts create --name alice --execute --json
ysk-server vnc share create --id ACCOUNT_ID --json
```

見 [../features/vnc-ZH.md](../features/vnc-ZH.md)。

## apache

Apache 站點與全域設定（面板唯一入口 `/apache`）。

```bash
ysk-server apache sites list|create|update|delete|apply|conf|cleanup-conflicts …
ysk-server apache settings get|set|apply [--execute]
```

見 [../features/apache-ZH.md](../features/apache-ZH.md)。

## network | real-ip

主機網絡介面（`iproute2` 加作業系統後備）、服務網絡暴露（`ysk-svc` UFW 規則）與 CDN Real-IP 信任設定。

```bash
ysk-server network ifaces [--name eth0] [--limit N]
ysk-server network exposure list|status|get|put|sync [--service ID] [--mode private|public|restricted] [--allow-from CIDR,…] [--allow-countries CC,…] [--ports role:port:proto,…] [--execute]
ysk-server network real-ip status|set|refresh [--provider cloudflare|…] [--execute]
ysk-server real-ip status|set|refresh [--provider cloudflare|…] [--execute]
```

見 [../features/system-host-ZH.md](../features/system-host-ZH.md)。

## updates | software | stack

```bash
ysk-server updates hub [--refresh-runtimes]
ysk-server updates inventory|refresh|apply|apply-batch|summary|self …
ysk-server software list|get|install|uninstall|uninstall-preview|upgrades|versions …
# postgresql：postgres 不在 PATH 但 systemd unit 為 active 時視為已安裝
ysk-server stack plans|bundles|status|scan|expand|install|uninstall …
ysk-server update [--check] [--apply]   # 產品 npm 自身更新
```

`update` = 產品自身執行檔（npm 上的 `ysk-server`）。`updates hub` = 與面板 `/updates` 相同的 `entries`（面板 + 目錄服務 + runtime + 其餘 apt 套件）。`updates inventory` = 僅 apt 清冊。見 [../features/system-host-ZH.md](../features/system-host-ZH.md)。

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
# create --kind postgres-replica 會自動推斷 --engine postgres；探測以 postgres 系統用戶執行
```

見 [../features/databases-ZH.md](../features/databases-ZH.md)。

## ftp

```bash
ysk-server ftp status|settings|accounts|options|apply …
ysk-server ftp accounts list|create|update|delete|apply …
ysk-server ftp accounts create --project ID --password P [--username NAME] [--home app|root]
```

見 [../features/files-ftp-ZH.md](../features/files-ftp-ZH.md)。

## runtimes

```bash
ysk-server runtimes list|install|switch|uninstall --kind node|php|python|go|rust|java|kotlin|bun [--version VER] [--execute]
ysk-server hosting runtime-install|runtime-switch|runtime-uninstall …
```

語言環境涵蓋 **node**、**php**、**python**、**go**、**rust**、**java**、**kotlin**、**bun**（連同專案的 `static` 共 9 種）。見 [../features/runtimes-ZH.md](../features/runtimes-ZH.md)。

---

## 功能文件對照

| 指令範圍 | 功能手冊 |
|----------|----------|
| projects, templates, hosting | [../features/projects-ZH.md](../features/projects-ZH.md) |
| email | [../features/email-ZH.md](../features/email-ZH.md) |
| files, ftp | [../features/files-ftp-ZH.md](../features/files-ftp-ZH.md) |
| backup, cron | [../features/backups-cron-ZH.md](../features/backups-cron-ZH.md) |
| security, users, packages, rbac | [../features/security-auth-ZH.md](../features/security-auth-ZH.md) · [../features/users-rbac-ZH.md](../features/users-rbac-ZH.md) |
| defense | [../features/defense-ZH.md](../features/defense-ZH.md) |
| cdn, agents, fleet | [../features/cdn-agents-ZH.md](../features/cdn-agents-ZH.md) |
| logs, host | [../features/logs-metrics-ZH.md](../features/logs-metrics-ZH.md) |
| vpn | [../features/vpn-ZH.md](../features/vpn-ZH.md) |
| docker | [../features/docker-ZH.md](../features/docker-ZH.md) |
| validators | [../features/validators-ZH.md](../features/validators-ZH.md) |
| vnc | [../features/vnc-ZH.md](../features/vnc-ZH.md) |
| apache, nginx, ssl, dns | [../features/apache-ZH.md](../features/apache-ZH.md) · [../features/nginx-sites-ZH.md](../features/nginx-sites-ZH.md) · [../features/dns-ssl-nginx-ZH.md](../features/dns-ssl-nginx-ZH.md) |
| db, redis, runtimes | [../features/databases-ZH.md](../features/databases-ZH.md) · [../features/runtimes-ZH.md](../features/runtimes-ZH.md) |
| network, updates, software | [../features/system-host-ZH.md](../features/system-host-ZH.md) |
| store, readiness | [../architecture/state-store-ZH.md](../architecture/state-store-ZH.md) · [../getting-started/readiness-ZH.md](../getting-started/readiness-ZH.md) |

---

## 高頻旗標（細節）

### setup

| 旗標 | 含義 |
|------|------|
| `--data-dir PATH` | 控制平面資料目錄（不存在時自動建立） |
| `--admin-user`／`--admin-password` | 首位管理員帳號與密碼 |
| `--host`／`--port` | `serve` 預設綁定地址與連接埠 |
| `--locale zh-HK\|zh-CN\|en` | 管理員與預設介面語言 |
| `--non-interactive` | 略過互動式提問 |
| `--dry-run` | 只輸出初始化計劃 JSON 而不寫入 |
| `--force` | 在安全範圍內允許重新執行 |
| `--json` | 結構化 JSON 輸出 |

### projects deploy

| 旗標 | 含義 |
|------|------|
| `--id UUID` | 專案識別碼 |
| `--entry FILE` | 程式入口檔（如 `server.js`、`app.py`） |
| `--port N` | 上游監聽埠 |
| `--fpm` | 優先使用 PHP-FPM 程序池而非內建伺服器 |
| `--execute` | 執行真實主機部署（需 `YSK_EXECUTE=1`；systemd 服務常需 `root`） |

未加 `--execute`：只輸出計劃或於 `dataDir` 寫入受管單元檔。真實部署會自動建立時間戳版本快照以供原子回滾。

### backup

| 子命令 | 說明 |
|--------|------|
| `list`／`status` | 唯讀封存清冊與排程狀態 |
| `run --project-id UUID` | 單一專案 tar 備份（綁定資料庫時包含 SQL 附檔） |
| `all` | 全部專案完整備份（連同遠端推送與 Restic 快照） |
| `restore`／`control-plane-restore` | 受路徑約束的封存還原（`--mode full\|web\|dry-run`） |
| `schedule --install` | 將受管備份排程寫入主機 crontab（需 EXECUTE） |
| `control-plane` | 封存 `ysk.json` 與 `config.json` 快照 |
| `restic list\|run\|restore` | 加密去重 Restic 快照管理 |
| `settings get\|set\|test` | 遠端 SFTP／S3／本機目的地、排除清單、Restic；實際探測需 EXECUTE |

### email deliverability

| 旗標 | 含義 |
|------|------|
| `--domain` 或 `--id` | 目標郵件網域 |
| `--overview` | 彙整最多 20 個受管郵件網域的送達評分 |
| `--json` | 檢查細項與誠實說明（`deliveryGuaranteed: false`） |

絕不宣稱全球收件匣保證送達。

### security

| 子命令 | 含義 |
|--------|------|
| `status` | 2FA 狀態旗標、管理員人數與安全策略摘要 |
| `sessions list\|revoke\|revoke-others` | 按 `--user` 管理登入工作階段 |
| `api-keys list\|create\|delete` | 操作員 API 金鑰；建立時明文權杖只顯示一次 |

### defense

| 子命令 | 含義 |
|--------|------|
| `status` | 防護堆疊整體快照 |
| `firewall`／`ufw` | UFW 狀態查詢或 `allow\|deny --port PORT [--proto tcp\|udp\|both] --execute` |
| `fail2ban` | Fail2ban jail 狀態與封鎖統計 |
| `ban`／`unban`／`whitelist` | IP 封鎖／解封／白名單（主機生效需 EXECUTE） |
| `stack-apply`／`presets`／`timeline` | 防護中心預設策略與事件時間軸 |

### store

| 子命令 | 含義 |
|--------|------|
| `status` | 儲存後端類型與集合筆數 |
| `export`／`import` | 匯出或匯入狀態快照 JSON |
| `migrate --to json\|sqlite\|postgres` | 切換狀態資料庫後端 |

### readiness／doctor

唯讀生產環境就緒門檻。未達標時回傳非 0 結束碼（JSON 仍完整輸出診斷）。

```bash
ysk-server readiness --json
ysk-server doctor --json
```
