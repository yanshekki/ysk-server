# 供應鏈覆核 — 2026-12-06

> 語言：中文 | [English](./2026-12-06-supply-chain.md)

YSK Server **1.1.39** 的覆核。鎖檔更新後 `pnpm audit` 只剩 **一** 條公告（`ip`）。今週新發現：三條只影響 Windows 的 `cross-spawn` 公告（覆寫 **7.1.2** 已修），以及 SnappyMail **3.2.1**。Dependabot 第 1 號警報仍是同一條 `ip`。沒有開住的 issue 或 PR。

## 範圍

已發布套件 `ysk-server`、`ysk-server-shared`、`ysk-server-core`，私人面板 `apps/web`，pnpm 9.15.9 鎖檔（`lockfileVersion` 9.0），GitHub Actions，以及 `install.sh` 連同它下載的安裝程式庫（`install/lib/*.sh`：NodeSource、rustup、Bun，以及 Kotlin 編譯器 zip）。

## 方法

`pnpm audit`（416 個依賴：覆寫之後 1 高、0 嚴重、0 中、0 低；1.1.38 當時是 1 嚴重 + 3 高）、`pnpm outdated -r`、對直接依賴同安裝程式釘死版本做 `npm view`、鎖檔檢查、GitHub Actions 標籤對應的 commit、閱讀 `bittorrent-tracker@11.2.3` 的 `lib/server/parse-udp.js`、列出 SnappyMail **3.2.1** 應用程式 tarball，以及 HEAD `roundcubemail-1.7.7-complete.tar.gz`。這棵樹裡的原生附加元件：`node-pty@1.1.0`（預編譯；`install.sh` 會跑 `npm rebuild node-pty`）、`ws` 的可選 peer `bufferutil@4.1.0` 與 `utf-8-validate@6.0.6`（經 `node-gyp-build@4.8.4`），以及 WebTorrent 的 `node-datachannel@0.32.3`（帶已棄用的 `prebuild-install@7.1.3`）。`fetch-blob` 帶已棄用的 `node-domexception@1.0.0`。這兩個棄用都不是 audit 發現。`sql.js` 是 asm／WASM，不是 Node 原生附加元件。儲存層仍載入 `sql.js/dist/sql-asm.js`（1.17.0 仍有）。依賴樹裡沒有冒充直接依賴名稱的已知仿冒套件。

GitHub secret scanning 同 push protection 已啟用。Dependabot security updates 已啟用。Code scanning 沒有分析設定。Discussions 已啟用。

沒有開住的 Dependabot PR。沒有開住的 issue。

## 結果

### 已修復

| 組件 | 嚴重性 | 公告 | 狀態 |
|------|--------|------|------|
| SnappyMail 預設 | 高（上游） | SnappyMail 3.2.0，2026-11-30；3.2.1，2026-12-02 | **3.2.1**。新的 webmail 安裝由 **3.1.4** 改走這版。3.2.0 說明：已認證 IMAP CRLF 指令注入（GHSA-fxmr-mpr7-79vr）、IMAP／Sieve／SMTP 未轉義換行指令注入（GHSA-9cg5-w57w-g5f8）、IMAP 資料夾名儲存型 XSS 加 GnuPG 選項注入同 SSRF 繞過 GHSA-xpr6-5vj6-wq26（GHSA-q76m-wrw4-pc7q）、任意日誌檔（GHSA-9cmw-3ghj-9q55）。今次用 3.2.1（第一個 3.2.x：IMAP 認證誤報、OpenPGP 持久化／PGP/MIME、Nextcloud `array_any` 衝突）。`snappymail-3.2.1.tar.gz` 存在（HTTP 200，6 936 088 bytes）。目錄仍是平坦的 `index.php` + `_include.php` + `snappymail/`（安裝程式第 3 分支）。網域 JSON 仍有 `shortLogin`（預設 `false`）。`integrity.php` 要求 PHP ≥ 8.2（產品預設）。已經喺磁碟上的目錄，要再裝一次 webmail 先會換。 |
| cross-spawn 覆寫 | 嚴重／高（npm 資料庫） | GHSA-ghv9-86vm-4v8m、GHSA-m6qr-m48x-3xhh、GHSA-w3gc-668g-rf8f | **7.1.2**。覆寫把 `>=7 <7.1.2` 抬到 7.1.2。1.1.38 執行路徑係 `webtorrent@3.0.21` → `@silentbot1/nat-api@0.4.9` → `default-gateway@7.2.2` → `execa@7.2.0` → `cross-spawn@7.0.6`。只影響 Windows：批次檔指令注入、引號前反斜線參數注入，以及 7.1.0 喺指令唔係純程式名時嘅偵測繞過。7.1.0 修前兩條，7.1.1 修第三條，7.1.2 還原 PATH 批次檔嘅 `%~dp0`。唔用主版本 `cross-spawn@8.0.0`。產品安裝係 Ubuntu；覆寫仍然清走 `pnpm audit`。 |
| Vite／外掛／i18next／maxmind | — | 維護 | Vite **8.4.1**、`@vitejs/plugin-react` **6.3.1**、i18next **27.2.11**、`maxmind` **5.1.1**、`playwright-core` **1.65.2**、`@testing-library/user-event` **14.6.14**。 |
| setup-node 釘 | — | 維護 | **v7.2.0**（`8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`，2026-12-02）。避開 Node 清單嘅 GitHub API 限速，`latest`／`current`／`node` 別名唔再揀預發布，加咗未用嘅 `allow-alpha`，undici 6.29.0 → 6.29.1。CI 仍然釘 `node-version: 24`。 |
| 先前修補 | — | 仍然有效 | Roundcube **1.7.7**、sql.js **1.17.0**、happy-dom **21.0.4**、nanoid／brace-expansion／esbuild／`source-map-js`／`ip-address` 覆寫、Vite 8／Vitest 5／SimpleWebAuthn 14／TypeScript **7.0.2**。 |

### 未修復

| 組件 | 嚴重性 | 公告 | 狀態 |
|------|--------|------|------|
| ip 2.0.1 | 高 | GHSA-2p57-rm9w-gvfp | **上游未修。** 最新仍是 2.0.1（2024-02-19 發布）。沒有 `2.0.2`。Dependabot 警報 #1。經 `bittorrent-tracker@11.2.3`（最新；仍是 `ip@^2.0.1`）由 core 同面板 WebTorrent **3.0.21** 引入。 |
| NodeSource 安裝腳本 | — | `curl \| bash` 執行 `setup_24.x` | **接受。** `install/lib/stack-ops.sh` 把 `https://deb.nodesource.com/setup_24.x` pipe 去 shell。腳本沒有釘死。換掉它會改變 Ubuntu 上安裝 Node 24 的方式。 |
| rustup／Bun | — | `curl \| bash` | **接受。** 只在可選堆疊元件：`https://sh.rustup.rs` 同 `https://bun.sh/install`。不是預設安裝路徑。 |
| 資源校驗 | — | 除非 `YSK_INSTALL_REQUIRE_CHECKSUMS=1`，否則可選 | **已減輕，但不是強制。** 下載到 `install/checksums.sha256` 就會核對。檔案不存在時仍警告並繼續。 |
| pnpm 10／11／12 | — | 套件管理員主版本 | **延後。** 9.x 最新是 **9.15.9**。pnpm 12.26.0 會重寫鎖檔同 `packageManager` 釘。 |
| npm CLI 12 | — | 主版本 | **延後。** 發布工作流程維持 **npm@11.21.3**（11.x 最新）。不用 npm 12.2.3。發布仍走 Trusted Publisher OIDC。不用 npm token。 |
| pm2 7 | — | 主版本 | **延後。** 安裝程式釘 **6.0.14**（6.x 最新）。整體最新是 7.1.4。 |

`ip` 的實際暴露，今次對 `bittorrent-tracker@11.2.3` 再讀過：`lib/server/parse-udp.js` 只呼叫一次 `ip.toString()`，把 UDP announce 裡可選的 32 位元地址轉成點分字串。它沒有呼叫 `isPublic`、`isPrivate` 或 `isLoopback`。GHSA-2p57-rm9w-gvfp 講的是這些分類函數判錯。這裡的 peer 地址是 tracker swarm 資料，不是對外請求前的檢查。面板 DDNS 用 `packages/core` 自己的 `isPublicIpv4`／`isPublicIpv6`（不是 `ip` 套件）。沒有加 override：沒有修補版 `ip@2.0.2`，換上未經覆核的 fork 會變成新的供應鏈依賴。等 `bittorrent-tracker` 去掉 `ip` 再處理。

## 延後的升級

| 套件 | 所見最新版 | 為何留住 |
|------|------------|----------|
| pnpm | 12.26.0 | 破壞性主版本。9.x 最新是 **9.15.9**。`next-12` 是 12.27.0。 |
| npm CLI | 12.2.3 | 主版本。發布工作流程維持 **11.21.3**。 |
| pm2 | 7.1.4 | 安裝程式釘 **6.0.14**，新主機不會拿到未驗證的主版本。 |
| cross-spawn | 8.0.0 | 主版本。樹裡經覆寫解析到 **7.1.2**。 |
| nanoid | 6.0.2 | 主版本。樹裡解析到 **3.3.20**。覆寫仍把有漏洞的 3.x／4.x／5.x 範圍抬到 3.3.20／5.1.16。5.1.16 是 5.x 最新。 |
| sql.js 載入器 | wasm-inline | 1.17.0 仍附帶 `sql-asm.js`，仍棄用 asm.js。原生 SQLite 數學函數已開；舊函數預設仍然啟用。儲存層繼續用 `sql-asm.js`。換載入器是執行時改動，不是今次修補。 |
| Kotlin 編譯器 zip | 2.5.0 | 可選堆疊安裝釘 **2.1.0**，後備 **2.0.21**。穩定最新是 2.5.0。不是預設 `install.sh` 下載。今次沒有經覆核的安全修補要求換編譯器線。 |

已核對而且已經是最新的直接依賴：happy-dom **21.0.4**、WebTorrent **3.0.21**、`bittorrent-tracker` **11.2.3**、`node-pty` **1.1.0**、`node-gyp-build@4.8.4`、React **19.3.1**、tsx **4.23.15**、TypeScript **7.0.2**、`@simplewebauthn/server` **14.1.0**、`@simplewebauthn/browser` **14.0.0**、`react-router-dom` **7.18.7**、`ws` **8.23.1**、`@types/node` **26.6.11**、`@types/react` **19.3.3**、sql.js **1.17.0**、react-i18next **18.0.3**、`@testing-library/jest-dom` **8.0.0**、Vitest **5.1.2**。解析到的 esbuild 是 **0.28.2**。覆寫仍把 `esbuild@<=0.24.2` 抬到 **0.25.12**（0.25.x 最新）。有 `bufferutil@4.2.0`；樹裡維持可選 peer **4.1.0**（沒有公告）。有 `utf-8-validate@6.1.0`；樹裡維持可選 peer **6.0.6**（沒有公告）。

## 安裝程式與 Actions

`install.sh` 仍以 HTTPS 從 `raw.githubusercontent.com` 下載安裝程式庫（預設分支 `main`；`YSK_INSTALL_RAW` 可以釘一個 commit），`install/checksums.sha256` 存在時會核對。套件下載後備是 `https://registry.npmjs.org/ysk-server/-/ysk-server-<version>.tgz`。全域釘：`pnpm@9.15.9`、`node-gyp-build@4.8.4`、`pm2@6.0.14`，修復用 `@simplewebauthn/server@14.1.0`。

下載落嚟的 `install/lib/stack-ops.sh` 仍會 pipe NodeSource `setup_24.x`、rustup 同 Bun，以及下載 Kotlin 編譯器 zip。這些 pipe 是安裝程式剩下的信任邊界。校驗蓋的是程式庫檔案本身，不是那些程式庫再 curl 的第三方腳本。

Actions 仍然用 SHA 釘在當前發布 commit，不是會移動的標籤。

| Action | 釘 | 發布 |
|--------|-----|------|
| actions/checkout | `3d3c42e5aac5ba805825da76410c181273ba90b1` | v7.0.1（2026-07-17） |
| actions/setup-node | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` | v7.2.0（2026-12-02） |
| pnpm/action-setup | `73e46992e05b19abd31f2f3c20e0e7370d762115` | v6.1.1（2026-11-03） |

發布工作流程的 npm CLI 是 **11.21.3**。npm 11 警告 `bin[ysk-server] ... invalid and removed` 是誤報，忽略。

## 重查

```bash
pnpm audit
```

預期：一條高風險公告，`ip` ≤2.0.1，GHSA-2p57-rm9w-gvfp。沒有嚴重。沒有中等。
