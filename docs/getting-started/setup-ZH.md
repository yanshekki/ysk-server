# 首次初始化

> 語言：中文 | [English](./setup.md)

```bash
ysk-server setup --data-dir /var/lib/ysk-server --admin-user admin --admin-password 'StrongPass!' --locale zh-HK --json
ysk-server serve --data-dir /var/lib/ysk-server
```

會建立 `config.json`、`0600` 權限保護的 `ysk.json`／`node:sqlite`（WAL）狀態庫、管理員帳戶及 `dataDir` 內的 systemd unit 範本。日後透過 CLI 寫入狀態庫的變更會經 `StoreSession` 自動重新載入機制與執行中的 `ysk-server serve` 即時同步，無須重啟服務。

請使用強密碼。僅本機開發才可設 `YSK_ALLOW_INSECURE_DEFAULTS=1`。

## 下一步

[readiness-ZH.md](./readiness-ZH.md) · [../deploy/systemd-ZH.md](../deploy/systemd-ZH.md)
