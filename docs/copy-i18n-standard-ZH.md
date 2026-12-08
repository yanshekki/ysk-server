# 文案與語言包標準

> 語言：中文（香港書面語）| [English](./copy-i18n-standard.md)

YSK Server **v1.3.0** 操作員可見文字的統一規則（Web、HTTP API、CLI 與 `OpsResult` 備註）。

## 語言（13 種語系 · 每語 `12,970` 個鍵）

### Tier-1（品質基準，缺一不可）

| Code | 角色 |
|------|------|
| **zh-HK** | 預設 UI。嚴格採用**香港書面語**，禁止粵語口語。 |
| **zh-CN** | 規範簡體中文。 |
| **en** | 簡潔英文，無浮誇行銷用語。多語擴展時鍵值的 SSOT。 |

Tier-1 與 **Tier-2**（`ja`、`ko`、`hi`、`es`、`ar`、`fr`、`bn`、`pt`、`id`、`ur`）共用完全一致的 `12,970` 鍵詞條樹與 `56` 篇「關於」分頁指南。新增英文詞條後可用 `python3 scripts/i18n-fill-still-en.py` 補齊未譯項目（嚴禁對 `zh-HK` 執行機器翻譯）；產品與上游軟件名稱維持英文。`ar` 與 `ur` 為 RTL 右至左排版。

## 唯一真相來源

```
packages/shared/locales/{locale}/{namespace}.json   ← 只修改此處
pnpm i18n:rebuild                                   ← 修改後必須執行
packages/shared/locales/{locale}/translation.json   ← 自動產物，請勿手改
apps/web/src/shared/guides/data/{locale}.json       ← 56 篇說明分頁正文（全部 13 種語言）
```

後端：`tl()`／`t(locale, key)` 配合 `translateNotes()`（內建 `dedupeOpsNotes()` 自動摺疊重複備註）。前端：`t('ns.key')`，禁止夾帶行內預設文案（`pnpm i18n:check-no-uiinline-default`）。嚴禁硬編碼使用者可見字串。

## 主操作區無冗長贅字

| 主操作區可保留 | 只放「關於／說明」分頁 |
|----------------|------------------------|
| 按鈕、標籤、一行欄位提示 | 本頁設計用途 |
| 一行風險／權限提示 | 背景知識、流程與限制邊界 |
| 空狀態／錯誤單行提示 | 「運作原理」長篇教學 |
| KPI 指標名稱 | 佔用版面的長橫幅說明 |

凡屬解釋「功能為何存在」的內容，一律移至**說明／About** 分頁。

## 說明分頁結構（每語 `56` 篇）

- **title** — 頁面名稱  
- **summary** — 一句摘要  
- **canDo** — 最多 5 條可執行事項  
- **notes** — 最多 4 條注意事項  
- **related** — 可選相關連結  

## 精簡與去重

- 按鈕：簡短動詞片語  
- 提示：一句為限（約 ≤40 中文字／≤12 英文詞）；意思明顯則刪除  
- 錯誤：原因 +（可選）下一步建議，各佔一行  
- 去重：嚴禁在 `PageStatusBar`、橫幅與右上角 toast 重複顯示相同狀態訊息  

## 香港書面語規範

宜用：請、會、已、可、須、勿、軟件、網絡、設定、伺服器、預設、登入、重新整理、磁碟、建立  

禁用粵語口語：唔、嚟、咗、哋、吓、啦、係咪、搞掂、冇、嘅、喺、啲、晒  

禁用非港式術語（由 `pnpm i18n:check-glossary` 自動攔截）：軟體→軟件、網路→網絡、默認→預設……

## 修改文案流程

1. 先撰寫 **zh-HK** 命名空間詞條（書面、精簡）。  
2. 同步更新 **zh-CN** 與 **en**，並確保 ASCII `{{placeholder}}` 插值代幣一致。  
3. 執行 `pnpm i18n:rebuild`。  
4. 執行全部 9 項 i18n 閘門（`pnpm i18n:check-keys`、`check-placeholders`、`check-ui`、`check-api`、`check-glossary`、`check-brand`、`check-drift`、`check-guides`、`check-no-uiinline-default`）或直接執行 `pnpm gates`。  

## 相關

[i18n-ZH.md](./i18n-ZH.md) · [frontend-ui-ZH.md](./frontend-ui-ZH.md) · [docs-standard-ZH.md](./docs-standard-ZH.md)
