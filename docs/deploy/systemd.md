# Control-plane systemd service

> Language: English | [中文](./systemd-ZH.md)

## Default installation & unit management

When `install.sh` runs as `root` on Ubuntu 22.04 / 24.04 / 26.04 or Debian (outside CI), it installs, enables, and starts `ysk-server.service` automatically (`--no-install-systemd` skips unit installation). You can also install or refresh the unit via CLI:

```bash
export YSK_EXECUTE=1
ysk-server system unit-install --data-dir /var/lib/ysk-server --enable --execute --json
systemctl status ysk-server.service
```

`ysk-server setup` always writes a reference unit template under `<dataDir>/systemd/` even in non-root dry-run mode (`written`).

## Production unit behavior (`v1.3.0`)

- **Canonical root `dataDir`:** Root CLI invocations and `ysk-server.service` both default to `/var/lib/ysk-server` (with `<dataDir>/ysk.json` enforced at `0600`), and global `--data-dir` works consistently whether placed before or after the CLI subcommand.
- **Zero-restart CLI ↔ Daemon sync:** Thanks to deterministic `StoreSession` IDs and `JsonStore.reloadIfStale()`, running `ysk-server` CLI mutations (users, projects, SSL, firewall, backups) updates the live `ysk-server.service` daemon on the next request without `systemctl restart ysk-server`.
- **Child environment hygiene:** Control-plane secrets in the daemon's environment are scrubbed before spawning interactive Web Terminal PTYs or tenant PM2 processes.
- **Isolated Node runtime:** `ExecStart` uses the host control-plane Node.js (`>= 22`), while tenant project Node tarballs live separately under `/usr/local/ysk/node/<ver>` so tenant runtime changes never break `ysk-server.service`.

## Hardening checklist

- Pin `--data-dir /var/lib/ysk-server` and `--config /var/lib/ysk-server/config.json` in `ExecStart`.
- Enable `YSK_EXECUTE=1` only inside the trusted unit `Environment=` on real hosts.
- Enroll admin TOTP 2FA or a WebAuthn Passkey (`/security`) and restrict port `9287` via UFW or a TLS reverse proxy before public exposure.

## Related

[install-update.md](./install-update.md) · [root-execute.md](./root-execute.md) · [state-store.md](./state-store.md)
