# 供應鏈覆核 — 2026-12-20

> 語言：中文 | [English](./2026-12-20-supply-chain.md)

YSK Server **1.4.2** 的覆核。鎖檔更新後 `pnpm audit` 只剩 **一** 條公告（`ip`）。今週新發現：`ws` 高風險 DoS 修到 **8.23.4**、SnappyMail **3.3.3**（3.3.1 XSS／SSRF），以及 `semver` 中等 ReDoS（覆寫 **7.8.6** 已修）。Dependabot 第 1 號警報仍是同一條 `ip`。開住的 PR：Dependabot [#42](https://github.com/yanshekki/ysk-server/pull/42)（Install matrix smoke 因 `@simplewebauthn/server@14.1.0` 修復釘而紅）；今次發佈取代它。

## 範圍

已發布套件 `ysk-server`、`ysk-server-shared`、`ysk-server-core`，私人面板 `apps/web`，pnpm 9.15.9 鎖檔（`lockfileVersion` 9.0），GitHub Actions，以及 `install.sh` 連同它下載的安裝程式庫（`install/lib/*.sh`：NodeSource、rustup、Bun，以及 Kotlin 編譯器 zip）。

## 方法

`pnpm audit`（415 個依賴：覆寫之後 1 高、0 嚴重、0 中、0 低）、`pnpm outdated -r`、對直接依賴同安裝程式釘死版本做 `npm view`、鎖檔檢查、GitHub Actions 標籤對應的 commit、閱讀 `bittorrent-tracker@11.2.3` 的 `lib/server/parse-udp.js`、列出 SnappyMail **3.3.3** 應用程式 tarball，以及 HEAD `roundcubemail-1.7.7-complete.tar.gz`。這棵樹裡的原生附加元件：`node-pty@1.1.0`（預編譯；`install.sh` 會跑 `npm rebuild node-pty`）、`ws` 的可選 peer `bufferutil@4.1.0` 與 `utf-8-validate@6.0.6`（經 `node-gyp-build@4.8.4`），以及 WebTorrent 的 `node-datachannel@0.32.3`（帶已棄用的 `prebuild-install@7.1.3`）。`fetch-blob` 帶已棄用的 `node-domexception@1.0.0`。這兩個棄用都不是 audit 發現。`sql.js` 是 asm／WASM，不是 Node 原生附加元件。儲存層仍載入 `sql.js/dist/sql-asm.js`（1.17.0 仍有）。依賴樹裡沒有冒充直接依賴名稱的已知仿冒套件。

GitHub secret scanning 同 push protection 已啟用。Dependabot security updates 已啟用。Code scanning 沒有分析設定。Discussions 已啟用。

開住的 Dependabot PR：[#42](https://github.com/yanshekki/ysk-server/pull/42)（2026-12-14 留給今次每週維護；smoke 紅）。沒有開住的 issue。

## 結果

### 已修復

| 組件 | 嚴重性 | 公告 | 狀態 |
|------|--------|------|------|
| ws | 高 | GHSA-rx28-c24h-x234、GHSA-w7p6-25gg-jppr（8.23.2）；GHSA-8862-65x6-997w、GHSA-25qv-j4h4-x525（8.23.4） | **8.23.4**。直接依賴 `^8.23.4`。覆寫 `ws@<8.23.4` → 8.23.4。8.23.2：無上限 pong 記憶體耗盡，以及未捕捉例外 DoS。8.23.4：permessage-deflate 超過 payload 上限仍繼續 inflate，以及大量細緩衝塊二次方處理（TLS 更容易觸發）。樹裡統一 8.23.4（happy-dom／bittorrent-tracker／webtorrent）。 |
| SnappyMail 預設 | 高（上游） | 3.3.1，2026-12-09：GHSA-63mh-fhjg-6288、GHSA-pj4h-72xq-c8wq、GHSA-c7cr-pr8h-mpp5、GHSA-m3v9-gh63-3jc8 | **3.3.3**。新的 webmail 安裝由 **3.2.1** 改走這版。3.3.1 說明：郵件地址 XSS、純文字轉 HTML SSRF、ProxyExternal SSRF 只查 A 紀錄、IMAP 帳號設定共用。3.3.2 預設打開 `block_private_ips` 同 `verify_peer`。3.3.3 是現時 3.3.x（未定義 `$sCID`、純文字連結、CSP `worker-src`）。`snappymail-3.3.3.tar.gz` 存在（HTTP 200，7 126 157 bytes）。目錄仍是平坦的 `index.php` + `_include.php` + `snappymail/`（安裝程式第 3 分支）。網域 JSON 仍有 `shortLogin`（預設 `false`）。`integrity.php` 要求 PHP ≥ 8.2（產品預設）。已經喺磁碟上的目錄，要再裝一次 webmail 先會換。 |
| semver 覆寫 | 中 | GHSA-rfgr-cjwv-66j6（CVE-2026-137201） | **7.8.6**。覆寫把 `>=7 <7.8.6` 抬到 7.8.6。執行路徑係 WebTorrent／bittorrent-tracker → `@thaunknown/simple-peer` → `webrtc-polyfill` → `node-datachannel@0.32.3` → 已棄用 `prebuild-install@7.1.3` → `node-abi` → `semver@7.8.5`。範圍解析 ReDoS（連續 `v`／`=`）。產品唔會解析不信任的 semver 範圍；覆寫仍然清走 `pnpm audit`。7.x 最新是 7.8.6。 |
| SimpleWebAuthn／playwright／yaml | — | 維護 + 安裝釘 | `@simplewebauthn/server` **14.2.1**（14.2.0：預設 ES384、註冊加 `expectedTopOrigin`、更嚴 attestation；14.2.1：P-521 attestation 憑證）、`@simplewebauthn/browser` **14.2.0**。`install.sh` 修復釘 **14.2.1**（原本 14.1.0；#42 因呢個不一致令 Install matrix smoke 失敗）。`playwright-core` **1.66.1**、`yaml` **2.9.1**。 |
| Vite／i18next／tsx | — | 維護 | Vite **8.4.4**（開發伺服器 RCE GHSA-p4f5-76q4-ffq7 已喺 8.3.7 修；8.4.x 不受影響）、i18next **27.2.15**、`react-i18next` **18.0.4**、`react-router-dom` **7.18.8**、`@types/react` **19.3.4**、tsx **4.23.16**。 |
| 先前修補 | — | 仍然有效 | Roundcube **1.7.7**、sql.js **1.17.0**、happy-dom **21.0.4**、nanoid／brace-expansion／esbuild／`source-map-js`／`ip-address`／`cross-spawn` 覆寫、Vite 8／Vitest 5／SimpleWebAuthn 14／TypeScript **7.0.2**。 |

### 未修復

| 組件 | 嚴重性 | 公告 | 狀態 |
|------|--------|------|------|
| ip 2.0.1 | 高 | GHSA-2p57-rm9w-gvfp | **上游未修。** 最新仍是 2.0.1（2024-02-19 發布）。沒有 `2.0.2`。Dependabot 警報 #1。經 `bittorrent-tracker@11.2.3`（最新；仍是 `ip@^2.0.1`）由 core 同面板 WebTorrent **3.0.21** 引入。 |
| NodeSource 安裝腳本 | — | `curl \| bash` 執行 `setup_24.x` | **接受。** `install/lib/stack-ops.sh` 把 `https://deb.nodesource.com/setup_24.x` pipe 去 shell。腳本沒有釘死。換掉它會改變 Ubuntu 上安裝 Node 24 的方式。 |
| rustup／Bun | — | `curl \| bash` | **接受。** 只在可選堆疊元件：`https://sh.rustup.rs` 同 `https://bun.sh/install`。不是預設安裝路徑。 |
| 資源校驗 | — | 除非 `YSK_INSTALL_REQUIRE_CHECKSUMS=1`，否則可選 | **已減輕，但不是強制。** 下載到 `install/checksums.sha256` 就會核對。檔案不存在時仍警告並繼續。 |
| pnpm 10／11／12 | — | 套件管理員主版本 | **延後。** 9.x 最新是 **9.15.9**。pnpm 12.30.1 會重寫鎖檔同 `packageManager` 釘。需要使用者同意。 |
| npm CLI 12 | — | 主版本 | **延後。** 發布工作流程維持 **npm@11.21.3**（11.x 最新）。不用 npm 12.2.3。發布仍走 Trusted Publisher OIDC。不用 npm token。需要使用者同意。 |
| pm2 7 | — | 主版本 | **延後。** 安裝程式釘 **6.0.14**（6.x 最新）。整體最新是 7.1.4。需要使用者同意。 |

`ip` 的實際暴露，今次對 `bittorrent-tracker@11.2.3` 再讀過：`lib/server/parse-udp.js` 仍然只呼叫一次 `ip.toString()`，把 UDP announce 裡可選的 32 位元地址轉成點分字串。它沒有呼叫 `isPublic`、`isPrivate` 或 `isLoopback`。GHSA-2p57-rm9w-gvfp 講的是這些分類函數判錯。這裡的 peer 地址是 tracker swarm 資料，不是對外請求前的檢查。面板 DDNS 用 `packages/core` 自己的 `isPublicIpv4`／`isPublicIpv6`（不是 `ip` 套件）。沒有加 override：沒有修補版 `ip@2.0.2`，換上未經覆核的 fork 會變成新的供應鏈依賴。等 `bittorrent-tracker` 去掉 `ip` 再處理。

## 延後的升級

| 套件 | 所見最新版 | 為何留住 |
|------|------------|----------|
| pnpm | 12.30.1 | 破壞性主版本。9.x 最新是 **9.15.9**。需要使用者同意。 |
| npm CLI | 12.2.3 | 主版本。發布工作流程維持 **11.21.3**。需要使用者同意。 |
| pm2 | 7.1.4 | 安裝程式釘 **6.0.14**，新主機不會拿到未驗證的主版本。需要使用者同意。 |
| TypeScript | 7.1.2 | TS 7 線上的次版本。樹裡維持 **7.0.2**。TS 次版本可能收緊型別檢查；不是今次修補。 |
| cross-spawn | 8.0.0 | 主版本。樹裡經覆寫解析到 **7.1.2**。 |
| nanoid | 6.0.2 | 主版本。樹裡解析到 **3.3.20**。覆寫仍把有漏洞的 3.x／4.x／5.x 範圍抬到 3.3.20／5.1.16。5.1.16 是 5.x 最新。 |
| sql.js 載入器 | wasm-inline | 1.17.0 仍附帶 `sql-asm.js`，仍棄用 asm.js。原生 SQLite 數學函數已開；舊函數預設仍然啟用。儲存層繼續用 `sql-asm.js`。換載入器是執行時改動，不是今次修補。 |
| Kotlin 編譯器 zip | 2.5.0 | 可選堆疊安裝釘 **2.1.0**，後備 **2.0.21**。穩定最新是 2.5.0。不是預設 `install.sh` 下載。今次沒有經覆核的安全修補要求換編譯器線。 |

已核對而且今次更新後已經是最新的直接依賴：happy-dom **21.0.4**、WebTorrent **3.0.21**、`bittorrent-tracker` **11.2.3**、`node-pty` **1.1.0**、`node-gyp-build@4.8.4`、React **19.3.1**、tsx **4.23.16**、TypeScript **7.0.2**、`@simplewebauthn/server` **14.2.1**、`@simplewebauthn/browser` **14.2.0**、`react-router-dom` **7.18.8**、`ws` **8.23.4**、`@types/node` **26.6.12**、`@types/react` **19.3.4**、sql.js **1.17.0**、react-i18next **18.0.4**、`@testing-library/jest-dom` **8.0.0**、Vitest **5.1.2**、Vite **8.4.4**、`playwright-core` **1.66.1**、`yaml` **2.9.1**、`maxmind` **5.1.1**。解析到的 esbuild 是 **0.28.2**。覆寫仍把 `esbuild@<=0.24.2` 抬到 **0.25.12**（0.25.x 安全下限）。有 `bufferutil@4.2.0`；樹裡維持可選 peer **4.1.0**（沒有公告）。有 `utf-8-validate@6.1.0`；樹裡維持可選 peer **6.0.6**（沒有公告）。鎖檔更新後 `pnpm outdated -r` 只列出 TypeScript **7.1.2**。

## 安裝程式與 Actions

`install.sh` 仍以 HTTPS 從 `raw.githubusercontent.com` 下載安裝程式庫（預設分支 `main`；`YSK_INSTALL_RAW` 可以釘一個 commit），`install/checksums.sha256` 存在時會核對。套件下載後備是 `https://registry.npmjs.org/ysk-server/-/ysk-server-<version>.tgz`。全域釘：`pnpm@9.15.9`、`node-gyp-build@4.8.4`、`pm2@6.0.14`，修復用 `@simplewebauthn/server@14.2.1`。

下載落嚟的 `install/lib/stack-ops.sh` 仍會 pipe NodeSource `setup_24.x`、rustup 同 Bun，以及下載 Kotlin 編譯器 zip。這些 pipe 是安裝程式剩下的信任邊界。校驗蓋的是程式庫檔案本身，不是那些程式庫再 curl 的第三方腳本。

Actions 仍然用 SHA 釘在當前發布 commit，不是會移動的標籤。今週這三個都沒有更新的發布。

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
