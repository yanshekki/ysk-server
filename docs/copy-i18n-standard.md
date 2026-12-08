# Copy & i18n standard

> Language: English | [中文](./copy-i18n-standard-ZH.md)

Operator-facing text rules for YSK Server **v1.3.0** (Web + HTTP API + CLI + `OpsResult` notes).

## Languages (13 locales · `12,970` keys each)

### Tier-1 (required quality bar)

| Code | Role |
|------|------|
| **zh-HK** | Default UI. **Hong Kong written Chinese** (`香港書面語`) only — no spoken Cantonese. |
| **zh-CN** | Simplified Chinese (standard Mainland UI terminology). |
| **en** | Concise English. No marketing fluff. Key SSOT for multi-locale expansion. |

Tier-1 and **Tier-2** (`ja`, `ko`, `hi`, `es`, `ar`, `fr`, `bn`, `pt`, `id`, `ur`) share the exact same `12,970`-key tree and `56` About-tab guides. Fill leftover English leaves with `python3 scripts/i18n-fill-still-en.py` (never run machine translation on `zh-HK`); product and upstream software names stay English. `ar` and `ur` render RTL.

## SSOT

```
packages/shared/locales/{locale}/{namespace}.json   ← edit only here
pnpm i18n:rebuild                                   ← required after edits
packages/shared/locales/{locale}/translation.json   ← generated; never hand-edit
apps/web/src/shared/guides/data/{locale}.json       ← 56 About-tab guides (all 13 locales)
```

Backend: `tl()` / `t(locale, key)` + `translateNotes()` (which automatically applies `dedupeOpsNotes()` so repeated notes collapse cleanly). Frontend: `t('ns.key')` without inline prose defaults (`pnpm i18n:check-no-uiinline-default`). Never hardcode user-visible strings.

## No fluff on the main surface

| Allowed on main UI | Only in About tab |
|--------------------|-------------------|
| Button / label / short field hint | What this page is for |
| One-line danger / permission | Background, workflow, limits |
| Empty / error one-liners | “How it works” essays |
| KPI labels | Long blue-banner tutorials |

If it explains **why the feature exists**, move it to **說明 / About**.

## About tab shape (`56` guides per locale)

- **title** — page name  
- **summary** — one sentence  
- **canDo** — up to 5 action bullets  
- **notes** — up to 4 caveats  
- **related** — optional links  

## Concision & deduplication

- Buttons: short verb phrase  
- Hints: one sentence (≈ ≤40 zh chars / ≤12 en words); delete if obvious  
- Errors: reason + optional next step, each one line  
- Deduplication: never repeat identical status copy across `PageStatusBar`, banners, and active toasts  

## zh-HK written Chinese

Use: 請、會、已、可、須、勿、軟件、網絡、設定、伺服器、預設、登入、重新整理、磁碟、建立  

Do not use spoken Cantonese: 唔、嚟、咗、哋、吓、啦、係咪、搞掂、冇、嘅、喺、啲、晒  

Do not use TW/CN false friends (enforced by `pnpm i18n:check-glossary`): 軟體→軟件、網路→網絡、默認→預設、…

## Workflow

1. Write **zh-HK** namespace keys (written, short).  
2. Mirror **zh-CN** and **en** with identical ASCII `{{placeholder}}` tokens.  
3. `pnpm i18n:rebuild`  
4. Run all 9 i18n gates (`pnpm i18n:check-keys`, `check-placeholders`, `check-ui`, `check-api`, `check-glossary`, `check-brand`, `check-drift`, `check-guides`, `check-no-uiinline-default`) or `pnpm gates`.  

## Related

[i18n.md](./i18n.md) · [frontend-ui.md](./frontend-ui.md) · [docs-standard.md](./docs-standard.md)
