# 控制平面 systemd 服務

> 語言：中文 | [English](./systemd.md)

## 預設安裝與單元管理

在 Ubuntu 22.04／24.04／26.04 或 Debian 上以 `root` 執行 `install.sh`（非 CI 環境）時，安裝器預設會自動安裝、啟用並啟動 `ysk-server.service`（如需略過可加 `--no-install-systemd`）。操作員亦可透過 CLI 安裝或重寫服務單元：

```bash
export YSK_EXECUTE=1
ysk-server system unit-install --data-dir /var/lib/ysk-server --enable --execute --json
systemctl status ysk-server.service
```

即使在非 root 的降級模式下，`ysk-server setup` 仍會將單元範本寫入 `<dataDir>/systemd/`（狀態為 `written`）。

## 生產環境運作特性（`v1.3.0`）

- **統一 root `dataDir` 預設值：** `root` 身份執行的 CLI 與 `ysk-server.service` 均預設指向 `/var/lib/ysk-server`（其中 `<dataDir>/ysk.json` 強制 `0600` 權限），且全域 `--data-dir` 不論置於子命令前後均可正確解析。
- **CLI ↔ Daemon 零重啟同步：** 憑藉 `StoreSession` 決定性 ID 與 `JsonStore.reloadIfStale()`，在主機執行 `ysk-server` CLI 變更（新增用戶、專案、SSL、防火牆或備份）後，運行中的 `ysk-server.service` 會即時載入並合併最新狀態，無須執行 `systemctl restart ysk-server`。
- **子進程環境變數淨化：** 常駐服務在啟動 Web Terminal PTY 或租戶 PM2 子進程前，會自動剔除控制平面敏感環境變數。
- **執行環境隔離：** `ExecStart` 使用主機控制平面 Node.js（`>= 22`），而租戶專案的 Node.js 則獨立安裝於 `/usr/local/ysk/node/<ver>`，確保租戶切換版本絕不影響 `ysk-server.service`。

## 安全加固要點

- 於 `ExecStart` 明確固定 `--data-dir /var/lib/ysk-server` 與 `--config /var/lib/ysk-server/config.json`。
- 僅在受信任主機的 systemd `Environment=` 內啟用 `YSK_EXECUTE=1`。
- 對外開放前，請先於 `/security` 啟用管理員 TOTP 2FA 或 WebAuthn Passkey，並以 UFW 或 TLS 反向代理保護 `9287` 管理埠。

## 相關

[install-update-ZH.md](./install-update-ZH.md) · [root-execute-ZH.md](./root-execute-ZH.md) · [state-store-ZH.md](./state-store-ZH.md)
