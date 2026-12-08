# Testing

> Language: English | [中文](./README-ZH.md)

## Goals

| Goal | Rule |
|------|------|
| Coverage | **Each package** ≥ **90%** lines + functions + statements (`ysk-server-shared` locked; core/server/web floor rises as tests land; 547+ test files & 3,354+ unit/integration tests in v1.3.0) |
| Governance gates | `pnpm gates` enforces 17 automated checks (`honesty:lint`, UI primitives/chrome/about-tab, `css:reuse` 0 disallowed inline styles, 13-locale `12,970`-key + placeholder parity, `cli-panel-parity --strict` 0 gaps, `no-external-assets`) plus `pnpm docs:bilingual` (100 EN/ZH doc pairs) |
| Exports | Every runtime export has a test reference, or an entry in [coverage-exceptions.json](./coverage-exceptions.json) |
| Honesty | Tests must catch fake success (`ok && blocked`, `applied` without host success) |
| Web & multi-viewport | Vitest 5 + React Testing Library + happy-dom (`mock fetch` fixtures only — never mock away honesty), complemented by Playwright multi-viewport responsive (`390×844`, `768×1024`, `1024×768`, `1440×900` = 240 renders, `0px` horizontal overflow) and Dark-mode/CSP (`0` violations) verification |

## Commands

```bash
pnpm test                 # all packages unit tests
pnpm test:coverage        # coverage + package thresholds
pnpm test:coverage:report # aggregate table → coverage/aggregate.json
pnpm test:exports         # export ↔ test scan (report)
pnpm test:exports:strict  # fail on unexplained exports
```

Per package:

```bash
pnpm --filter ysk-server-shared test:coverage
COVERAGE_FLOOR=90 pnpm --filter ysk-server-shared test:coverage
COVERAGE_FLOOR=0  pnpm --filter ysk-server-core test:coverage   # baseline while climbing
```

## Honesty doctrine

1. Prefer real `mkdtemp` + `LocalHostExecutor` over mocks for host paths.  
2. Assert `ok`, `apply_status`, `requiresExecute`, `blocked`, `notes` — not only HTTP 200.  
3. Locale-agnostic assertions (structure / codes), not a single language string.  
4. Fail-closed: no EXECUTE / missing binary must not report `applied`.  
5. No empty tests (`expect(true)`).  

Server harness: `apps/server/src/test/harness.ts`  
Core host helper: `packages/core/src/test/host.ts`  
Web setup: `apps/web/src/test/setup.ts`

## Exceptions

See [coverage-exceptions.json](./coverage-exceptions.json). Allowed reasons: `types-only`, `re-export`, `generated`, `platform-entry`, `cli-thin-delegate`.

## Baseline

See [baseline.md](./baseline.md) for measured numbers at the start of the 90% program.
