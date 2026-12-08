# Install

> Language: English | [中文](./install-ZH.md)

Install **YSK Server** (control plane CLI `ysk-server`) and **selected host software bundles** (web, databases, mail, DNS, FTP, defense, runtimes).

| Item | Value |
|------|--------|
| Script | [`install.sh`](../../install.sh) |
| Uninstall | [`uninstall.sh`](../../uninstall.sh) · [uninstall.md](./uninstall.md) |
| Stack definitions | [`deploy/stack/bundles.json`](../../deploy/stack/bundles.json), [`components.json`](../../deploy/stack/components.json) |
| Target OS | **Ubuntu 22.04 / 24.04 / 26.04** (Debian best-effort) |
| Node.js | **22+** (installer upgrades to current LTS **24.x** if missing or too old) |
| Default plan | **`recommended`** (not full stack) |

Every PR runs `install.sh` syntax, `--help`, and checksums on Ubuntu **22.04 / 24.04 / 26.04** containers (`.github/workflows/install-matrix.yml`). Weekly (and **Run workflow**) CI then runs `--non-interactive --plan minimal --from-source --no-install-systemd` on that matrix. `recommended` / `full` still belong on a VPS — they apt-install ufw, nginx, and SQL. The 2026-08-24 recommended-plan install remains one live data point.

**Honesty:** packages are installed; **most services are not force-enabled**. Live apply still needs **root** + **`YSK_EXECUTE=1`**. See [../architecture/ops-honesty.md](../architecture/ops-honesty.md).

`install.sh` stubs `npx only-allow` so `ip-set@3` cannot abort `npm install -g`. Do **not** use `--ignore-scripts` as the only install — that can leave an empty `@simplewebauthn/server` and `ysk-server setup` / `--version` crash. The installer moves a leftover global `ysk-server` tree aside before `npm install -g` (dirty tree + `bufferutil` `node-gyp-build` fails). If npm still fails, it retries, then overlays the running tree when a CLI already exists. Fresh `--from-source` keeps the pnpm workspace tree and does **not** overlay the published tarball onto `apps/server` (that would replace `ysk-server-core` with a bundled copy that cannot resolve `maxmind` and other core runtime deps). `--upgrade` and panel self-update still overlay, then `npm install --omit=dev` so those flattened deps land next to the bundled packages.

Product requires **Node.js 22+**. Plugins stay on current majors (WebTorrent **3.x**). If the host is on Node 20, the installer **upgrades Node** to current LTS (24.x) — it does not pin older plugins. Global pnpm is the pinned **9.15.9** (same as `packageManager`), not `pnpm@latest`. An existing pnpm 11.x is left in place. pnpm 12 is not installed. `node-gyp-build` is pinned to **4.8.4** and is not installed with `--force`. Asset checksums in `install/checksums.sha256` are verified when that file is reachable; set `YSK_INSTALL_REQUIRE_CHECKSUMS=1` to refuse a base that does not publish it.

Optional apt packages use `--no-remove` so they cannot evict MariaDB or MySQL. The SQL client follows the chosen engine (`mariadb-client` or `mysql-client`). Ubuntu `mysql-client` Conflicts with MariaDB and must not be installed as “optional” on a MariaDB host.

Verify accepts Ubuntu PostgreSQL’s versioned binary (`/usr/lib/postgresql/*/bin/postgres`). The `postgres` server binary is not on `PATH`; `psql` is. The `postgresql` unit being active is enough for the panel. When the `dns` bundle (PowerDNS) is selected on Ubuntu 24.04+, the installer automatically disables `systemd-resolved`'s port-53 stub listener (`DNSStubListener=no`), ensures the machine's hostname is present in `/etc/hosts`, and starts `pdns-server` cleanly (`fail=0`). PHP repository setup splits automatically between Ubuntu (`ppa:ondrej/php`) and Debian (`packages.sury.org`), and tenant Node runtimes install under `/usr/local/ysk/node/<version>` (SHA-256 verified) without overwriting host `/usr/bin/node` or `/usr/local/bin/node`.

**Logs:** `/var/log/ysk-server/install-*.log` (`0600` permissions as root; `--admin-password` arguments are automatically masked) or `~/.ysk/logs/`.  
**State & Manifest:** `$dataDir/ysk.json` (`0600` enforced) and `$dataDir/stack-manifest.json` (what was installed — used by uninstall).

### HTTPS bootstrap (first login by IP)

By default, install:

1. Runs `ysk-server setup` with **`listenHost=0.0.0.0`**
2. Runs **`ysk-server ssl bootstrap`** — self-signed cert under `$dataDir/ssl/panel/` (SAN includes `127.0.0.1`, detected host IP, `localhost`)
3. Sets **`tlsEnabled` + `tlsHttpsOnly`** — panel is **HTTPS-only** on port **9287**

Open: `https://<server-ip>:9287` and **accept the browser warning** (self-signed).  
Later replace with Let's Encrypt when you have a domain (panel SSL settings).

| Flag | Meaning |
|------|---------|
| `--bootstrap-tls` | Default: generate bootstrap cert |
| `--no-bootstrap-tls` | Lab only — skip TLS (insecure HTTP) |
| `--tls-san 1.2.3.4,5.6.7.8` | Extra IPs on the bootstrap cert |
| `--listen-host 0.0.0.0` | Override bind address |

CLI (re-run anytime):

```bash
ysk-server ssl bootstrap --data-dir /var/lib/ysk-server --force
# Root install enables systemd by default:
systemctl status ysk-server
# Manual serve (if --no-install-systemd):
ysk-server serve --data-dir /var/lib/ysk-server --port 9287
```

After install, open the panel URL printed on the console, log in with credentials in `$dataDir/BOOTSTRAP-CREDENTIALS.txt`, then change password and enable 2FA. Support: **email@ysk.hk** · panel `/support`.

Re-running install when `$dataDir/config.json` already exists does **not** rotate the admin password or print a new one (unless you pass `--admin-password`). Use the existing account.

---

## Interactive wizard (recommended on a VPS)

```bash
git clone https://github.com/yanshekki/ysk-server.git
cd ysk-server
sudo ./install.sh
```

Steps:

1. **Plan** — recommended / full / minimal / **custom multi-select bundles**
2. **SQL** (if database) — MariaDB (default) **or** MySQL (exclusive)
3. **ClamAV** (if email) — optional large package
4. **Product source** — npm global or `--from-source`
5. **Data directory** — default `/var/lib/ysk-server` (root) or `~/.ysk`
6. **systemd** — **recommended default ON as root** (enable + start panel)
7. **Confirm summary** → install → verify → save manifest → print login credentials

---

## One-liner / non-interactive

```bash
# Default non-interactive plan = recommended
curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh | bash -s -- --non-interactive

# Full stack (all bundles)
curl -fsSL …/install.sh | bash -s -- --non-interactive --plan full

# Custom bundles
./install.sh --non-interactive --bundles control-plane,web,defense
```

When stdin is not a TTY (typical `curl|bash`), the installer runs **non-interactive** with plan **`recommended`** unless you pass `--plan` / `--bundles`.

### Upgrade the panel only (do not reinstall SQL)

`--upgrade` overlays the official npm tarball onto the **running** `ExecStart` tree and restarts `ysk-server`. It does **not** apt-install MariaDB/MySQL. Use this when the panel “套用面板更新” button cannot self-heal.

```bash
curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh | bash -s -- --upgrade
```

If the host already has **MySQL 8** data in `/var/lib/mysql`, never run `--upgrade-stack` / `--plan recommended` expecting MariaDB — that dpkg preinst tries to rename the data dir and fails.

---

## Plans

| Plan | Bundles |
|------|---------|
| `minimal` | `control-plane` only |
| `recommended` (default) | `control-plane` + `web` + `database` + `defense` |
| `full` | all: web, database, email, dns, ftp, defense, runtimes |
| `custom` | whatever you pass via `--bundles` or wizard multi-select |

### Bundle catalogue

| Bundle | Contents (summary) |
|--------|-------------------|
| `control-plane` | base tools, git, Node 22+, `ysk-server` product (**always included**) |
| `web` | nginx (:80/:443 edge), apache2 (PHP backend `127.0.0.1:8080`), certbot, PHP |

**MySQL ↔ MariaDB:** exclusive on one host. Panel one-click install opens a confirm dialog (`SWITCH`) that dumps user DBs, uninstalls the other engine, installs the target, then imports. Bare apt install of the other server is refused (`needs_exclusive_switch`).
| `database` | MariaDB **or** MySQL, PostgreSQL, Redis, clients, sqlite |
| `email` | postfix, dovecot, opendkim; optional rspamd / ClamAV |
| `dns` | PowerDNS |
| `ftp` | vsftpd, db-util |
| `defense` | ufw, fail2ban |
| `runtimes` | PHP, Python, Go, Rust |

---

## Flags

| Flag | Meaning |
|------|---------|
| `--plan NAME` | `minimal` / `recommended` / `full` |
| `--bundles LIST` | Comma-separated bundle ids |
| `--non-interactive` | No prompts |
| `--with-mysql-server` | SQL = MySQL instead of MariaDB |
| `--with-clamav` | Add ClamAV when email is selected |
| `--from-source` | `pnpm install && pnpm build` in git checkout (no npm tarball overlay) |
| `--install-systemd` | Write unit after setup (**default ON as root**) |
| `--no-install-systemd` | Skip unit (manual serve later) |
| `--admin-password PASS` | Initial admin password (default: random strong) |
| `--admin-user NAME` | Initial admin username (default: `admin`) |
| `--data-dir PATH` | Panel data + manifest location |
| `--skip-setup` | Packages + product only |
| `--upgrade` | Overlay latest `ysk-server` onto the **running** install (does **not** reinstall MariaDB/MySQL) |
| `--upgrade-stack` | Also refresh apt stack packages (do not use when MySQL 8 data already lives in `/var/lib/mysql`) |
| `--full` / `--minimal` | Aliases for `--plan full` / `--plan minimal` |
| `--skip-runtimes` | Drop `runtimes` from the selection |

---

## Verify + logs

After install, only **selected** component binaries are verified (hard-fail if missing). Optional packages (rspamd, multi-PHP minors, …) may warn-and-continue.

On failure: log path, phase name, and last 40 log lines are printed.

---

## Uninstall

```bash
# Stack + product CLI/unit; keep data
sudo ./uninstall.sh --all --keep-data --yes
# DANGEROUS: also purge whitelisted data
sudo ./uninstall.sh --all --purge-data --yes
```

`--all` removes the product (CLI + unit) unless `--keep-product`. See [uninstall.md](./uninstall.md).

### CLI (after product is installed)

```bash
ysk-server stack plans --json
ysk-server stack status --data-dir /var/lib/ysk-server --json
ysk-server stack expand --plan recommended --json
# Dry-run (default without YSK_EXECUTE):
ysk-server stack install --plan recommended --data-dir /var/lib/ysk-server --json
# Live:
YSK_EXECUTE=1 sudo ysk-server stack install --yes --plan recommended --data-dir /var/lib/ysk-server
YSK_EXECUTE=1 sudo ysk-server stack uninstall --yes --bundles email --data-dir /var/lib/ysk-server
```

### Web panel

**Services → Stack / 套餐** tab: plan/bundle wizard, dry-run, install, uninstall with keep/purge.

---

## Monorepo development (without full host stack)

```bash
git clone https://github.com/yanshekki/ysk-server.git
cd ysk-server
# Node 22+ and pnpm
pnpm install && pnpm build
./install.sh --from-source --plan minimal --non-interactive
```

---

## Next steps after install

1. Open the printed panel URL **`https://<IP>:9287`** (accept self-signed warning)
2. Login with credentials in **`BOOTSTRAP-CREDENTIALS.txt`** (or printed at install end) → change password → enable 2FA
3. Optional: `$CLI readiness --json`
4. Host mutations: `export YSK_EXECUTE=1` (usually as root)
5. Help / donate: panel **`/support`** · **email@ysk.hk**
