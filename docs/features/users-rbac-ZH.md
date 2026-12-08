# 用戶、方案與 RBAC

> 語言：中文（香港書面語）| [English](./users-rbac.md)

## 用途

控制平面 **用戶**、**方案（packages）** 與 **RBAC** 政策檢視。

**非目標：** 完整多租戶 Reseller 樹（產品以管理員優先）。

## 面板

| 項目 | 值 |
|------|-----|
| 路由 | `/users` |
| 導航鍵 | `users` |
| 主要操作 | 用戶 CRUD · 方案 · 角色矩陣 |
| 能力 | 管理用戶／方案／rbac |
| RBAC | 管理員 |

## 能力對照表

| 面板操作 | CLI | 風險 | 備註 |
|----------|-----|------|------|
| 用戶 CRUD | `ysk-server users list\|create\|delete\|passwd\|role …` | write-panel | `--totp 0\|1`；經 `StoreSession` 與執行中背景服務即時同步 |
| 用戶 2FA 狀態／清除 | `ysk-server users totp\|totp-clear --user NAME` | write-panel | 清除需 `--confirm-username` |
| 方案 CRUD | `ysk-server packages list\|create\|update\|delete` | write-panel | 控制平面資源配額方案 |
| RBAC 角色／檢查／審計 | `ysk-server rbac list\|roles\|capabilities\|check\|show\|audit` | read | 中央路由守衛同時保護 `GET` 與變更路由（`users.impersonate` 優先於 `users.manage`） |

## CLI 速查

```bash
ysk-server users list --json
ysk-server packages list --json
ysk-server rbac list --json
```

## 誠實邊界

- 面板 packages 為控制平面方案，不是 apt 套件（見 `updates`／`software`）。  
- 不能刪除、暫停或降級目前登入帳戶，也不能對最後一個管理員這樣做。降級其他管理員要確認。API `PATCH`／`DELETE` 同樣拒絕。  

## 僅面板 ⚠️

| 介面 | 理由 |
|------|------|
| — | 無 |

## 相關

- [安全認證](./security-auth-ZH.md)  
