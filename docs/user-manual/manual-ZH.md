# 操作員手冊

> 語言：中文（香港書面語）| [English](./manual.md)

單機生產主機的 Day-1…N 路徑。完整地圖：[../INDEX-ZH.md](../INDEX-ZH.md)。  
文件標準：[../docs-standard-ZH.md](../docs-standard-ZH.md)。

## 1. 安裝與初始化

```bash
pnpm install && pnpm build
ysk-server setup --data-dir /var/lib/ysk-server --admin-user admin --admin-password 'StrongPass!' --locale zh-HK --json
ysk-server serve --data-dir /var/lib/ysk-server
```

見 [../getting-started/install-ZH.md](../getting-started/install-ZH.md) · [setup-ZH.md](../getting-started/setup-ZH.md)。

## 2. 加固面板

1. 登入 → 若 bootstrap 密碼偏弱請立即更改（`mustChangePassword` 會在 `/login` 顯示改密表單）。  
2. 開啟**面板 2FA** 或綁定 **WebAuthn Passkey**（帳號安全），即可於 `/login` 無密碼一鍵登入；可依儀表板「主機安全上線清單」逐項完成設定，並隨時按 `⌘K`／`Ctrl+K` 喚出全域命令面板。  
3. 建議監聽 `127.0.0.1` + 反向代理／SSH tunnel。  
4. 可選：`security.require_admin_totp`。  

CLI：`ysk-server security status --json`。  
手冊：[../features/security-auth-ZH.md](../features/security-auth-ZH.md)。

## 3. 第一個站點

```bash
export YSK_EXECUTE=1   # systemd／nginx 通常需 root
ysk-server projects create --name demo --domain demo.example.com --runtime node --create-dns --create-mail --json
ysk-server projects deploy --id <UUID> --execute --json
ysk-server nginx sync --execute --json
# 版本快照與一鍵原子回滾：GET /api/v1/projects/:id/releases、POST .../rollback
# PHP 專案自動偵測主機 PHP-FPM Unix Socket（fastcgi_pass unix:...）
# Git 控制：projects git status|fetch|checkout|reset；入站 hook 為 POST /api/v1/hooks/git/:id（不是 Slack）
```

詳見：[../features/projects-ZH.md](../features/projects-ZH.md)。

## 4. DNS／SSL／Nginx

```bash
ysk-server dns zones --json
ysk-server ssl list --json
ysk-server nginx status --json
```

於 DNS 供應商發布 A／AAAA。  
空白或非法的 Nginx `server_name` 會被拒絕（不會退回 `localhost`）。  
[../features/dns-ssl-nginx-ZH.md](../features/dns-ssl-nginx-ZH.md)

## 5. 可選郵件

```bash
ysk-server email bootstrap --domain example.com --ip YOUR_IP --json
ysk-server email deliverability --domain example.com --json
ysk-server email aliases list --domain example.com --json
```

**PTR** 與 **Port 25**（或中繼）必須由你在外部完成。  
[../features/email-ZH.md](../features/email-ZH.md)

## 6. 資料庫與 Redis

```bash
ysk-server db status --json
ysk-server redis status --json
ysk-server db sql-engine preview --target mariadb --json
```

[../features/databases-ZH.md](../features/databases-ZH.md)

## 7. VPN／VNC（可選）

```bash
ysk-server vpn status --json
ysk-server vnc status --json
# 主機變更需 YSK_EXECUTE=1 + --execute
```

[../features/vpn-ZH.md](../features/vpn-ZH.md) · [../features/vnc-ZH.md](../features/vnc-ZH.md)

## 8. 網絡暴露、Real-IP、面板 TLS

```bash
ysk-server network exposure list --json
ysk-server real-ip status --json
ysk-server ssl panel-tls status --json
```

[../features/system-host-ZH.md](../features/system-host-ZH.md)

## 9. 更新與軟件

```bash
ysk-server updates inventory --json
ysk-server software list --json
ysk-server update --check --json
```

## 10. 防護與備份

```bash
ysk-server defense status --json
ysk-server backup schedule --install --execute
ysk-server backup settings test --json
ysk-server migrate inventory --json
ysk-server readiness --json
```

## 11. 日常運維

| 任務 | 命令／介面 |
|------|------------|
| 就緒 | `readiness --json`／系統 → 就緒 |
| 日誌與即時串流 | `logs query …` · `logs vacuum`／日誌中心（SSE 即時串流） |
| 主機指標與告警 | `host metrics --json`／主機指標（30 秒趨勢圖 + Telegram／Slack／Discord／Webhook 告警） |
| Docker 與 Compose | `docker status` · `docker compose ls\|up\|down\|logs`／Docker |
| 主機套件 | `updates inventory` |
| 產品本體更新 | `update --apply` 或 `install.sh --upgrade` |
| 工作階段／金鑰／Passkey | `security sessions` · `security api-keys`／帳號安全 |
| FTP | `ftp accounts list` |
| 執行環境 | `runtimes list` |

## 安全提醒

- 主機變更預設試跑（真實套用須同時具備 `YSK_EXECUTE=1` 與 `--execute`，未啟用時回傳 `exit 3`）。  
- 已寫入 ≠ 已套用；CLI 寫入狀態庫會經 `StoreSession` 自動重新載入機制與執行中的 `ysk-server serve` 即時同步，無須重啟服務。  
- 無 EXECUTE／root 時 fail-closed 屬正常；面板內建 AI `ToolExecutor` 檔案操作嚴格限制於 `<dataDir>/workspace` 沙箱。  
- 僅面板介面：終端 PTY、VNC 畫布、Host Browse、檔案預覽（全面支援手機 `390px`、平板 `768px`／`1024px` 與電腦 `1440px+` 響應式瀏覽）。  

完整 CLI：[../cli/reference-ZH.md](../cli/reference-ZH.md)。  
對等：[../cli/panel-parity-matrix-ZH.md](../cli/panel-parity-matrix-ZH.md)。
