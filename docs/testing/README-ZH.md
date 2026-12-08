# 測試

> 語言：中文 | [English](./README.md)

## 目標

| 目標 | 規則 |
|------|------|
| 覆蓋率 | **每個 package** lines + functions + statements **≥ 90%**（`ysk-server-shared` 已鎖定；core／server／web 隨測試補上提高門檻；v1.3.0 全倉共 547+ 測試檔、3,354+ 測試案例） |
| 治理閘門 | `pnpm gates` 強制執行 17 道自動檢查（`honesty:lint`、UI 元件／頁框／說明分頁、`css:reuse` 零違規行內樣式、13 語系 `12,970` 鍵與插值變數對齊、`cli-panel-parity --strict` 零缺口、`no-external-assets`）以及 `pnpm docs:bilingual`（100 對中英雙語文件對齊） |
| Export | 每個 runtime export 須有測試引用，或登記於 [coverage-exceptions.json](./coverage-exceptions.json) |
| 誠實 | 測試必須能抓假成功（`ok && blocked`、`applied` 但無主機成功） |
| Web 與多視窗驗收 | Vitest 5 + React Testing Library + happy-dom（只 mock `fetch` fixture — **不可** mock 掉誠實層），並配合 Playwright 四視窗響應式（`390×844`、`768×1024`、`1024×768`、`1440×900` 共 240 頁次 `0px` 橫向溢出）及深色模式零 CSP 錯誤驗證 |

## 指令

```bash
pnpm test
pnpm test:coverage
pnpm test:coverage:report
pnpm test:exports
pnpm test:exports:strict
```

單 package：

```bash
pnpm --filter ysk-server-shared test:coverage
COVERAGE_FLOOR=90 pnpm --filter ysk-server-shared test:coverage
COVERAGE_FLOOR=0  pnpm --filter ysk-server-core test:coverage
```

## 誠實教條

1. 主機路徑優先真 `mkdtemp` + `LocalHostExecutor`。  
2. 斷言 `ok`、`apply_status`、`requiresExecute`、`blocked`、`notes`，不要只驗 HTTP 200。  
3. 斷言結構／錯誤碼，不綁死單一語言字串。  
4. 無 EXECUTE／缺 binary 不可以報 `applied`。  
5. 禁止空測試。  

Server harness：`apps/server/src/test/harness.ts`  
Core host：`packages/core/src/test/host.ts`  
Web setup：`apps/web/src/test/setup.ts`

## 例外

見 [coverage-exceptions.json](./coverage-exceptions.json)。

## 基線

見 [baseline.md](./baseline.md)。
