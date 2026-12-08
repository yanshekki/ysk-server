# npm 發佈流程

> 語言：中文 | [English](./npm-publish.md)

## 公開套件（npmjs.com）

三個公開套件均以無命名空間（unscoped）形式在 npmjs.com **同步鎖定版本號**（目前為 **`1.3.0`**，無須建立 npm org）：

| 套件 | 版本 | 用途 | Registry 連結 |
|------|------|------|---------------|
| **`ysk-server`** | `1.3.0` | 產品 CLI + HTTP/WS/SSE 伺服器 + 內嵌 React 19 網頁面板（`public/web`） | https://www.npmjs.com/package/ysk-server |
| **`ysk-server-shared`** | `1.3.0` | 共用 DTO、RBAC 路由能力表、`dedupeOpsNotes()`、13 語系（`12,970` 鍵） | https://www.npmjs.com/package/ysk-server-shared |
| **`ysk-server-core`** | `1.3.0` | 領域服務、`node:sqlite`／`JsonStore`、安全與架站核心引擎 | https://www.npmjs.com/package/ysk-server-core |

主機全域安裝命令：

```bash
npm install -g ysk-server@1.3.0
```

> 說明：Registry **不使用** `@ysk-server/core` 等 scoped 名稱；全部公開套件均採用無前綴名稱（`ysk-server-shared`、`ysk-server-core`、`ysk-server`）。

## GitHub Actions OIDC Trusted Publishing（主要發佈管道）

推送符合 `v*.*.*` 格式的版本標籤（例如 `v1.3.0`），或在該標籤上觸發 `workflow_dispatch`，即會執行 [`.github/workflows/release.yml`](../../.github/workflows/release.yml) 與 [`scripts/ci-trusted-publish.sh`](../../scripts/ci-trusted-publish.sh)：

- **零長期權杖：** 採用基於 GitHub Actions OIDC 的 npm **Trusted Publishing**（`permissions: id-token: write` 與 `contents: read`），完全無須設定亦不讀取 `NPM_TOKEN` 或 `NODE_AUTH_TOKEN`。
- **固定工具鏈：** 於 **Node.js 24** 環境安裝 **`npm@11.21.3`**（OIDC provenance 要求 `npm >= 11.5.1`，暫不採用 npm 12）。`actions/setup-node` 刻意不傳入 `registry-url` 以免寫入 `_authToken`，而 `ci-trusted-publish.sh` 亦會主動清除 `NPM_TOKEN`／`NODE_AUTH_TOKEN` 及 `~/.npmrc`、`.npmrc` 內的任何 `_authToken` 行。
- **版本一致性檢查與 Provenance 簽章：** 驗證 `packages/shared`、`packages/core`、`apps/server` 與 Git 標籤 `v1.3.0` 完全一致，將 `apps/web/dist` 嵌入 `apps/server/public/web`，並按嚴格依賴順序附加 `--provenance` 發佈：
  1. `ysk-server-shared`（`npm publish --provenance --access public`）
  2. `ysk-server-core`（發佈期間暫時將 `workspace:*` 替換為實際版本號，以 `--provenance --access public` 發佈後自動還原 `package.json`）
  3. `ysk-server`（於暫存目錄打包 `dist`、`public`、`README.md` 及內嵌 `node_modules/ysk-server-shared` 與 `node_modules/ysk-server-core`，透過 `scripts/lib/product-dependencies.mjs` 展平 `ysk-server-core` 執行期依賴，最後執行 `npm publish --provenance --access public`）
- **冪等重跑保護：** 若某套件的相同版本已存在於 npmjs.com，腳本會自動安全略過。

npmjs.com Trusted Publisher 首次設定（三個套件各設定一次）：提供者選 **GitHub Actions**、擁有者 `yanshekki`、儲存庫 `ysk-server`、工作流程檔名 `release.yml`。

## 手動發佈與本地打包預檢

如需在本地檢視打包結構，或由已登入 npm 的維護者工作站手動發佈，仍可使用 [`scripts/publish-ysk-server-npm.sh`](../../scripts/publish-ysk-server-npm.sh)（產出的產品套件結構與 CI 完全一致）：

```bash
# 本地 dry-run 建置與暫存套件檢查（不會上傳至 registry）
bash scripts/publish-ysk-server-npm.sh

# 已驗證身份的互動式發佈（shared → core → ysk-server）
bash scripts/publish-ysk-server-npm.sh --publish
```

## 發佈前檢查清單

1. 將 `packages/shared/package.json`、`packages/core/package.json` 與 `apps/server/package.json` 的 `version` 同步更新為同一號碼（如 `1.3.0`）。
2. 執行 `pnpm build && pnpm test:runtime-deps && pnpm typecheck && pnpm test && pnpm gates && pnpm docs:bilingual`。
3. 推送版本標籤（`git tag v1.3.0 && git push origin main --tags`），並以 `npm view ysk-server version`、`npm view ysk-server-shared version` 及 `npm view ysk-server-core version` 確認線上版本與 provenance 狀態。
