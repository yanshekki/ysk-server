# Feature single entry

> Language: English | [中文](./feature-single-entry-ZH.md)

## Principle

Each product capability has **one** primary sidebar/route entry so operators never get lost across duplicate security, runtime, or system menus. In **v1.3.0**, the **Installed-First** sidebar (~16 core entries by default, with a one-click toggle to reveal all extensions) pairs with **`WorkspaceSwitcher`** strips across 19 related workspaces and the modal Command Palette (`⌘K` / `Ctrl+K`).

## Canonical primary entries

| Domain | Primary entry | Related navigation (`WorkspaceSwitcher` / tabs) |
|--------|---------------|-------------------------------------------------|
| Host defense | `/protection` | Defense overview, UFW firewall, Fail2ban, GeoIP & IP ban automation |
| Account & panel security | `/security` | Password, TOTP 2FA, WebAuthn Passkeys, SSH identities/2FA, API keys, active sessions |
| Sites & releases | `/projects` | 9 runtimes, `<homeDir>/releases/<ts>` snapshots & 1-click rollback, Nginx + SSL publish |
| Containers | `/docker` | Containers, images, volumes, and managed Docker Compose stack editor |
| Databases | `/databases/*` | SQL engine databases/users + inline gear shortcut to service consoles & clusters |
| Observability & alerts | `/logs` / `/metrics` | Live SSE `journalctl -f` / `tail -F` stream, metrics ring buffer, encrypted alert channels |

## Responsive shell guarantees

- Mobile (`390px`), Tablet (`768px` & `1024px` slide-over drawer breakpoint), and Desktop (`1440px+`) share the same single-entry URLs with touch-scrollable `WorkspaceSwitcher` and tab bars (`0px` horizontal overflow).
- `pnpm chrome:check`, `pnpm primitives:check`, `pnpm about-tab:check`, and `pnpm css:reuse` (`0` inline styles) keep every primary workspace visually consistent across Light and Dark themes.

## Related

[overview.md](./overview.md) · [monorepo.md](./monorepo.md)
