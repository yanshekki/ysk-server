# Install, update, and uninstall

> Language: English | [中文](./install-update-ZH.md)

## Supported platforms & bootstrap (`v1.3.0`)

`install.sh` supports **Ubuntu 22.04 LTS, Ubuntu 24.04 LTS, and Ubuntu 26.04** (continuously verified in `.github/workflows/install-matrix.yml` and full-stack Ubuntu 24.04 VM validation) as well as Debian hosts, with **Node.js >= 22**.

```bash
# Recommended non-interactive production stack (control-plane + web + database + defense)
sudo ./install.sh --non-interactive --plan recommended

# Full stack or source checkout build
sudo ./install.sh --non-interactive --plan full
sudo ./install.sh --non-interactive --plan minimal --from-source
```

Key `v1.3.0` installer safeguards:

- **PowerDNS & port 53 auto-remediation:** Automatically sets `DNSStubListener=no` on `systemd-resolved` and reconciles `/etc/hosts` hostname entries so PowerDNS starts cleanly on port 53.
- **Distro-aware PHP & SQL setup:** Uses `ppa:ondrej/php` on Ubuntu and `packages.sury.org` on Debian; runs PostgreSQL bootstrap and `pg_dump` via `runuser -u postgres`; removes deprecated `tcp_wrappers=YES` from `vsftpd`.
- **`0600` masked logs & state:** Installer logs under `/var/log/ysk-server/install-*.log` mask `--admin-password` and enforce **`0600`** permissions; `<dataDir>/ysk.json` (default `/var/lib/ysk-server/ysk.json` for root) also enforces **`0600`**.
- **Isolated SHA-256 verified tenant runtimes:** Tenant Node.js runtimes verify official SHA-256 tarballs against `install/checksums.sha256` and install under **`/usr/local/ysk/node/<ver>`**, keeping `/usr/local/bin` and the control plane's Node.js runtime completely isolated from tenant runtime installs.

See [../getting-started/install.md](../getting-started/install.md).

## Panel self-update & CLI upgrade

`ysk-server update --apply` and **Updates → Apply Panel Update** overlay the official `ysk-server` npm tarball (`1.3.0`) onto the running `ExecStart` directory, install flattened production dependencies (`npm install --omit=dev`), and restart `ysk-server.service`.

If the panel cannot reach itself, run the product-only upgrade escape hatch:

```bash
curl -fsSL https://raw.githubusercontent.com/yanshekki/ysk-server/main/install.sh | sudo bash -s -- --upgrade
```

`--upgrade` updates **only the YSK Server product** (it does not re-run `apt` or touch live MySQL/MariaDB data under `/var/lib/mysql`).

## Panel Updates hub (`/updates`)

- **Updates** (`/updates`, CLI `ysk-server updates hub --json`) unifies panel npm self-updates, catalog service upgrades, managed runtimes, and pending `apt` packages (`/software` redirects to `/updates`).
- Background job `updates.scan` refreshes inventory every 24 hours by default without performing unattended `apt upgrade`.
- Feature pages install or uninstall optional stack components over live SSE (`POST /api/v1/system/software/install` and `…/uninstall`) with a single clean `<SoftwareInstallBanner>` (suppressing duplicate `<SoftwareVersionBar>` cards beneath it) and `OpsStreamDock` progress tracking.

## Zero-residue uninstall (`uninstall.sh`)

`uninstall.sh` removes selected bundles/components or wipes the entire stack based on `$dataDir/stack-manifest.json`:

```bash
# Remove all managed services + CLI/systemd unit, keeping databases & site data
sudo ./uninstall.sh --all --remove-product --keep-data --yes

# Complete zero-residue wipe (purges packages, CLI binary, systemd unit, and /var/lib/ysk-server)
sudo ./uninstall.sh --all --remove-product --purge-data --yes
```

In `v1.3.0`, teardown ordering stops services and removes product binaries before purging allowlisted data paths so zero binary or `/var/lib/ysk-server` residue remains. See [../getting-started/uninstall.md](../getting-started/uninstall.md).
