# 雙重認證（2FA）

> 語言：中文 | [English](./2fa.md)

**面板 2FA 與 WebAuthn Passkey** — 於 `/security` 登記 TOTP 及／或綁定硬體／平台 Passkey（Passkey 支援於 `/login` 一鍵無密碼登入並嚴格驗證 Origin；可選 `require_admin_totp` 政策旗標）。  
**SSH TOTP** — 經 `ssh-2fa`（PAM）按個別 Linux 用戶設定；與面板 2FA 密鑰完全獨立。

緊急破門：見 [2fa-break-glass-ZH.md](./2fa-break-glass-ZH.md)，或在具備實體／主控台存取權時審慎停用嚴格旗標。
