# RBAC 路由審計

> 語言：中文 | [English](./rbac-route-audit.md)

## 用途

`GET` 讀取端點與變更類 `/api/v1/*` 路由均於中央守衛（`route-capabilities.ts` + `rbac-guard.ts`）對應 capability。未匹配之變更路由一律 fail-closed，且 `/api/v1/users/:id/impersonate`（`users.impersonate`）排於 `/api/v1/users`（`users.manage`）之前判定。

## 公開／略過前綴

登入（`/api/v1/auth/login` 與 WebAuthn Passkey 登入）、登出、部分自助認證、公開分享與有限 agent poller 路徑按明確規則略過 capability 檢查，並在各自 handler 內完成驗證。

## CLI

```bash
ysk-server rbac roles --json
ysk-server rbac check --user admin --capability projects.write --json
ysk-server rbac audit --json
```

## 抽樣矩陣

| 方法 | 路徑模式 | 能力（例） |
|------|----------|------------|
| GET | `/api/v1/security/*` · `/api/v1/metrics/alerts/*` | `security.read` · `metrics.read` |
| POST/PATCH/DELETE | `/api/v1/users` | `users.manage` |
| POST | `/api/v1/users/:id/impersonate` | `users.impersonate` |
| DELETE | `/api/v1/projects/:id` | `projects.delete` |
| POST | `/api/v1/tools/execute` | `ai.tools.execute` |

精確規則在 `ysk-server-shared` 的 `route-capabilities` 與 server `rbac-guard`。

## 相關

[../features/users-rbac-ZH.md](../features/users-rbac-ZH.md) · [overview-ZH.md](./overview-ZH.md)
