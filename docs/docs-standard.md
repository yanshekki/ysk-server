# Documentation standard (Panel + CLI)

> Language: English | [中文](./docs-standard-ZH.md)

**Scope:** formal product docs under `docs/`, `CONTRIBUTING*`, and root `README*` (**100** gated EN/ZH pairs in v1.4.0).  
**Not in scope:** UI locale JSON (`packages/shared/locales`), archived notes (`docs/_archive/`).

---

## 1. Goals

1. Every **production panel capability** is described in a feature handbook.  
2. Every **CLI entry** (all 56 top-level commands / 59 handlers) is listed in the CLI reference with honest risk notes.  
3. **English** and **Hong Kong written Chinese** (`*-ZH.md`) stay structurally parallel (`pnpm docs:bilingual`).  
4. Operators and AI agents can go from task → panel path → CLI command without guessing.

---

## 2. Reader layers (write only what each layer needs)

| Layer | Audience | Primary files | Content |
|-------|----------|---------------|---------|
| **L0 Navigation** | Everyone | `INDEX.md`, `README.md` | Map + latest 3 releases + one-line honesty |
| **L1 Operator path** | Operators | `user-manual/manual.md` | Day-0…N flows, links to L2 |
| **L2 Feature handbook** | Operators / support | `features/<domain>.md` | Panel + CLI capability tables |
| **L3 CLI encyclopedia** | Operators / AI | `cli/overview.md`, `cli/reference.md` | Flags, exit codes, every top-level command |
| **L4 Machine catalog** | AI / CI | `agent/commands.json`, `cli/parity-inventory.json` | Machine-readable inventory |
| **L5 Architecture / deploy** | Dev / SRE | `architecture/`, `deploy/`, `security/` | Persistence, isolation, RBAC & security depth |

Do **not** paste full argv encyclopedias into L2. L2 links to L3 for full flag lists.

---

## 3. Source of truth

```
Code (CLI_COMMANDS + routes + FEATURE_SECTIONS)
        │
        ▼
cli-panel-parity.mjs --strict   (enforced in pnpm gates)
        →  control-plane-inventory.json + parity-inventory.json
        │
        ├─► features/*        (panel flows + CLI mapping)
        ├─► cli/reference*    (56-command encyclopedia)
        ├─► api/overview*     (panel × CLI × API prefix)
        └─► agent/commands.json
```

| Concern | Authoritative source |
|---------|----------------------|
| Command exists? | `apps/server/src/cli.ts` `CLI_COMMANDS` (56) + 59 handlers / `cli/cmd-*.ts` |
| Panel nav item? | `apps/web/src/shared/nav/features.ts` (50 nav items; Core & Installed default view) |
| HTTP surface? | `apps/server/src/routes/*` + `packages/shared/src/route-capabilities.ts` |
| Gap status | `node scripts/cli-panel-parity.mjs --strict` (**sealed** at `0` open gaps in `pnpm gates`) |

---

## 4. Language

| Locale | Rules |
|--------|-------|
| **en** | Professional, concise, no marketing fluff. Keep command names, paths, flags, and upstream brands in English. |
| **zh-HK written (`*-ZH.md`)** | **Hong Kong Traditional Chinese written style** (`香港書面語`). No spoken Cantonese (`嘅/喺/唔/咗/啲/嚟/晒`). Software/brand names remain English (WireGuard, PowerDNS, Passkey, RFB) with concise Chinese context. |
| **Structure** | Exact same heading counts (`#`, `##`, `###`, `####`), exact same fenced code block counts (` ``` `), parallel table rows, and `zh/en` line ratio within bounds. Run `pnpm docs:bilingual`. |

Header on every formal pair:

```markdown
> Language: English | [中文](./foo-ZH.md)
```

```markdown
> 語言：中文（香港書面語）| [English](./foo.md)
```

### Shared honesty vocabulary

| EN | ZH |
|----|----|
| dry-run | 預演／試跑模式（不變更主機） |
| blocked | 已阻擋（例如欠缺 `YSK_EXECUTE=1` 或 `root`，CLI 結束碼 `3`） |
| written | 已寫入（控制平面資料目錄） |
| applied | 已套用（主機服務實際生效） |
| EXECUTE / `YSK_EXECUTE=1` | 系統變更權限（環境變數閘門） |
| `--execute` | 要求嘗試真實主機變更 |
| panel-only | 僅面板（互動式瀏覽器介面，共 5 項） |

---

## 5. Feature handbook template (L2)

Every `docs/features/<domain>.md` + `-ZH.md` **must** include:

1. **Purpose** — one-sentence product definition + non-goals  
2. **Panel** — route(s), main tabs/`WorkspaceSwitcher` peers, capability key, RBAC note  
3. **Capability matrix** — columns: Panel action | CLI | Risk (`read` / `write-panel` / `write-host`) | Notes  
4. **CLI quick start** — copy-paste examples with `--json`; host mutations mark `--execute`  
5. **Honesty** — dry-run, `YSK_EXECUTE=1`, `root`, `written` ≠ `applied`  
6. **Panel-only ⚠️** — if any (e.g. VNC canvas, Web Terminal, Host Browser)  
7. **Related** — matrix, reference, deploy links  

Skeleton: [`features/_TEMPLATE.md`](./features/_TEMPLATE.md) · [`features/_TEMPLATE-ZH.md`](./features/_TEMPLATE-ZH.md).

Risk column meanings:

| Risk | Meaning |
|------|---------|
| `read` | No mutation (`GET` routes still enforce `GET_ROUTE_CAP_RULES` RBAC) |
| `write-panel` | Control-plane store (`StoreSession`) mutation; auto-reloads in running daemon |
| `write-host` | Needs `--execute` + `YSK_EXECUTE=1` and usually `root` |

---

## 6. CLI reference rules (L3)

For each **top-level** command in `CLI_COMMANDS`:

- One H2 section  
- Purpose (one line)  
- Subcommand table (sub | purpose | needs `--execute`?)  
- 1–3 examples  
- Link to the owning feature handbook when relevant  

Global flags (`--json`, `--execute`, `--data-dir`, `--locale`, `--limit`) and exit codes (`0`–`5`) live in `cli/overview.md` (reference points there).

---

## 7. Maintenance rules

1. Change CLI surface → update `cli/reference{,-ZH}.md` + `agent/commands.json` in the **same** change set.  
2. Change panel production capability → update the feature handbook capability matrix and `product-feature-matrix{,-ZH}.md`.  
3. EN and ZH in the **same** PR/commit slice — never let pairs drift.  
4. Prefer tables over long prose.  
5. Examples must be valid dry-run paths unless documenting execute-only behaviour.  
6. Do not invent commands; verify against code or `ysk-server <cmd> --help`.

### Checks

```bash
pnpm gates                             # all 17 governance checks (incl. strict CLI parity)
pnpm docs:bilingual                    # 100 formal EN/ZH structural pairs
pnpm docs:check                        # bilingual + CLI parity check
```

---

## 8. Inventory of documentation work

See [docs-inventory.md](./docs-inventory.md) for domain × file × parity tracking across all 23 feature domains and 56 CLI commands.

---

## 9. Explicit non-goals (this programme)

- Translating archived historical drain notes under `docs/_archive/`  
- Editing generated UI locale JSON files directly (`packages/shared/locales` — managed via `pnpm i18n:rebuild` and [i18n.md](./i18n.md))  
- Inventing fake CLI wrappers for the 5 intentional interactive browser surfaces

*Last updated: 2026-12-08 — YSK Server v1.4.0.*
