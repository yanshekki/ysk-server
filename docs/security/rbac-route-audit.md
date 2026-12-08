# RBAC route audit

> Language: English | [中文](./rbac-route-audit-ZH.md)

## Purpose

Both `GET` read endpoints and mutating `/api/v1/*` routes map to capabilities in central guards (`route-capabilities.ts` + `rbac-guard.ts`). Unmatched mutating routes fail closed, and `/api/v1/users/:id/impersonate` (`users.impersonate`) is evaluated ahead of `/api/v1/users` (`users.manage`).

## Public / skipped prefixes

Login (`/api/v1/auth/login` and WebAuthn login begin/finish), logout, selected self-service auth, public shares, and limited agent poller paths skip capability checks where documented and authenticate directly in their route handlers.

## CLI

```bash
ysk-server rbac roles --json
ysk-server rbac check --user admin --capability projects.write --json
ysk-server rbac audit --json
```

## Sample matrix

| Method | Path pattern | Cap (example) |
|--------|--------------|---------------|
| GET | `/api/v1/security/*` · `/api/v1/metrics/alerts/*` | `security.read` · `metrics.read` |
| POST/PATCH/DELETE | `/api/v1/users` | `users.manage` |
| POST | `/api/v1/users/:id/impersonate` | `users.impersonate` |
| DELETE | `/api/v1/projects/:id` | `projects.delete` |
| POST | `/api/v1/tools/execute` | `ai.tools.execute` |

Exact rules live in `ysk-server-shared` `route-capabilities` and server `rbac-guard`.

## Related

[../features/users-rbac.md](../features/users-rbac.md) · [overview.md](./overview.md)
