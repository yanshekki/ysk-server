# 上線清單

> 語言：中文 | [English](./go-live.md)

1. 強管理員密碼 + **面板 2FA** 或 **WebAuthn Passkey**（`/security`）  
2. 監聽 loopback 或對外加防火牆  
3. 僅在可信主機開啟 `YSK_EXECUTE=1`（確認 `ysk.json` 為 `0600` 權限）  
4. systemd：root 執行 `install.sh` 預設已 enable／start — 確認 `systemctl is-active ysk-server`  
5. `ysk-server readiness --json` → productionReady  

6. 已安裝備份排程（建議配加密遠端／Restic 目標，並於 `/metrics` 設定 Telegram／Slack／Discord／Webhook 主動告警）  
7. 郵件：理解外部 PTR／DNS／Port25  

詳見：[../deploy/root-execute-ZH.md](../deploy/root-execute-ZH.md) · [readiness-ZH.md](./readiness-ZH.md)
