# Two-factor authentication

> Language: English | [中文](./2fa-ZH.md)

**Panel 2FA & WebAuthn Passkeys** — enroll TOTP and/or register hardware/platform Passkeys under `/security` (Passkeys enable one-tap sign-in on `/login` with strict Origin verification; optional `require_admin_totp` policy flags).  
**SSH TOTP** — per Linux user via `ssh-2fa` (PAM); not the same secret as panel 2FA.

Break-glass: see [2fa-break-glass.md](./2fa-break-glass.md) or disable strict flags carefully with physical/console access.
