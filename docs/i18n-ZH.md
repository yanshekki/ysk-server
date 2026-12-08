# 國際化（i18n）

> 語言：中文（香港書面語）| [English](./i18n.md)

## 支援語言（`13` 種語系 · 每語 `12,970` 鍵 · 每語 `56` 篇指南）

### Tier-1（品質基準 — 完整母語目錄）

| Code | 說明 |
|------|------|
| **zh-HK** | 預設 UI — 香港書面語 |
| **zh-CN** | 簡體中文 |
| **en** | English（多語擴展時鍵值的 SSOT） |

### Tier-2（全球語言 — 完整鍵值目錄）

| Code | 說明 | 方向 |
|------|------|------|
| **ja** | 日語 | LTR |
| **ko** | 韓語 | LTR |
| **hi** | 印地語 | LTR |
| **es** | 西班牙語 | LTR |
| **ar** | 阿拉伯語 | **RTL** |
| **fr** | 法語 | LTR |
| **bn** | 孟加拉語 | LTR |
| **pt** | 葡萄牙語 | LTR |
| **id** | 印尼語 | LTR |
| **ur** | 烏爾都語 | **RTL** |

全部 13 種語言共用完全一致的 `12,970` 鍵詞條樹（SSOT = `en`）。大幅增補英文詞條後，可用 `python3 scripts/i18n-fill-still-en.py` 為 Tier-2 填補尚未翻譯的葉節點（不會覆蓋既有譯文）。產品與上游軟件名稱維持英文。**請勿**對 `zh-HK` 執行機器翻譯（機器翻譯映射至 `zh-TW` 會寫入台灣用詞）。

`zh-TW`／裸 `zh` 自動正規化為 `zh-HK`。舊代碼 `in`（印尼語）→ `id`。  
登錄位置：`packages/shared/locales/locales.json` 與 `packages/shared/src/i18n/normalize-locale.ts`。

## 唯一真相來源

```
packages/shared/locales/{locale}/{namespace}.json
packages/shared/locales/locales.json          ← 語言清單 + RTL + 顯示名稱
apps/web/src/shared/guides/data/{locale}.json ← 每語 56 篇「關於」分頁指南
```

Web：`t()`（`react-i18next`，`apps/web/src/shared/lib/i18n.ts`）。  
後端：`tl()`／`t(locale, key)` + `translateNotes()`（內建 `dedupeOpsNotes()` 自動去重）。CLI：`--locale`／`YSK_LOCALE`。  
RTL：`isRtlLocale()` 為 `ar`、`ur` 設定 `<html dir="rtl" lang="…">`。

說明分頁指南：每種語言均具備 `apps/web/src/shared/guides/data/{locale}.json`（13 份檔案 × 56 篇指南）。`pnpm i18n:check-guides` 核對全部 ID 與結構一致。CLI 命令提示（`ysk-server …`）保持英文。

## 開發流程

1. **Tier-1 品質基準：** 同步修改 `zh-HK`／`zh-CN`／`en` 命名空間檔案。  
2. 優先採用語義化鍵名；先寫 `zh-HK`，再補 `zh-CN` 與 `en`。  
3. 大幅修改英文後，以 `python3 scripts/i18n-fill-still-en.py` 補齊 Tier-2 仍為英文的詞條（不覆蓋已有譯文）。**嚴禁**對 `zh-HK` 執行機器翻譯。  
4. 確保 `{{placeholder}}` 插值代幣維持純 ASCII（`pnpm i18n:check-placeholders`），且品牌名稱保持英文（`pnpm i18n:check-brand`）。  
5. 執行 `pnpm i18n:rebuild`。  
6. 執行 `pnpm gates`（已包含下方全部 9 項 i18n 閘門）。

## 閘門（納入 17 項 `pnpm gates` 的 9 項 i18n 檢查）

| 腳本 | 作用 |
|------|------|
| `i18n:check-keys` | 驗證全部 13 個語言目錄的 `12,970` 個鍵集合完全一致（SSOT = `en`） |
| `i18n:check-placeholders` | 確保 13 種語言所有 `{{tokens}}` 插值代幣均為合法 ASCII 識別碼 |
| `i18n:check-ui` | 禁止 Web 前端源碼出現硬編碼未譯文字或中文字串 |
| `i18n:check-api` | 禁止 `core`／`server` 出現硬編碼操作員中文或缺失鍵值 |
| `i18n:check-glossary` | 攔截 `zh-HK` 禁用詞（台灣／內地非港式用詞及粵語口語） |
| `i18n:check-brand` | 確保所有語言中的產品、公司及上游軟件名稱維持英文 |
| `i18n:check-drift` | 確保每個語言產出的 `translation.json` 與命名空間源檔零漂移 |
| `i18n:check-guides` | 驗證 13 種語言全部 56 篇「關於」分頁指南 ID 與結構對齊 |
| `i18n:check-no-uiinline-default` | 禁止在 `t(...)` 呼叫中內嵌繞過語言包的預設文案 |

文案原則見 [copy-i18n-standard-ZH.md](./copy-i18n-standard-ZH.md)。

## 請求語言優先序

| 來源 | 優先級 |
|------|--------|
| HTTP `Accept-Language` | API 訊息主要語言來源 |
| `?locale=` | URL 明確覆寫參數 |
| 使用者個人設定 `locale` | 登入後面板工作階段 |
| CLI `--locale`／`YSK_LOCALE` | CLI 命令執行工作階段 |

## 相關

[architecture/overview-ZH.md](./architecture/overview-ZH.md) · [frontend-ui-ZH.md](./frontend-ui-ZH.md) · [copy-i18n-standard-ZH.md](./copy-i18n-standard-ZH.md)
