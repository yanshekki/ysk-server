# System-level apply (root + YSK_EXECUTE)

> Language: English | [中文](./root-apply-ZH.md)

YSK Server is **fail-closed by default**: without execution enabled, mutations write staged configs under `dataDir` (`written`) or return `blocked` (`exit 3` on CLI). Real system apply requires:

```bash
export YSK_EXECUTE=1
# Run serve as root, or via systemd User=root
ysk-server serve --config /var/lib/ysk-server/config.json
```

## One-step demo (safe default: writes `dataDir` only)

```bash
# Start the control plane
ysk-server serve --config .ysk/config.json

# In another terminal
chmod +x scripts/demo-system-apply.sh
./scripts/demo-system-apply.sh
```

## Live system apply (requires root)

```bash
# In the server process environment
export YSK_EXECUTE=1
# Request live package/config apply from the demo script
APPLY_SYSTEM=1 ./scripts/demo-system-apply.sh
```

## API behavior comparison

See [API overview](../api/overview.md) for endpoint prefixes and RBAC rules.

| Action | Without root / EXECUTE | With root + `YSK_EXECUTE=1` |
|--------|------------------------|-----------------------------|
| `email apply` | Writes Postfix/Dovecot staged templates | Installs packages and applies `/etc` configs |
| `ssl apply` | Returns planned Certbot commands | Runs Certbot issuance and reloads Nginx |
| `firewall apply` | Lists planned UFW commands | Applies UFW rules and Fail2ban jails |
| `systemd install` | Writes unit template under `dataDir` | Installs and runs `systemctl enable --now ysk-server` |

## Recommended production workflow

1. Preview or stage configuration in dry-run (`written` / plan JSON) first  
2. Review generated artifacts under `dataDir` (`email`, `nginx`, `systemd`)  
3. Enable `YSK_EXECUTE=1` during an approved maintenance window (or on the trusted root `ysk-server.service` unit)  
4. Verify live health with `ysk-server readiness --json`
