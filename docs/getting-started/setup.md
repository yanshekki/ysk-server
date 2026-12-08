# First-time setup

> Language: English | [中文](./setup-ZH.md)

```bash
ysk-server setup --data-dir /var/lib/ysk-server --admin-user admin --admin-password 'StrongPass!' --locale zh-HK --json
ysk-server serve --data-dir /var/lib/ysk-server
```

Creates `config.json`, `0600`-protected `ysk.json` / `node:sqlite` (WAL) document store, admin user, and systemd unit template under `dataDir`. CLI store mutations sync live with a running `ysk-server serve` daemon (`StoreSession` mtime reload) without restarting the service.

Use strong passwords. Insecure defaults only with `YSK_ALLOW_INSECURE_DEFAULTS=1` (local dev).

## Next

[readiness.md](./readiness.md) · [../deploy/systemd.md](../deploy/systemd.md)
