/**
 * Host Chromium engine via playwright-core + system Chrome.
 * Screencast (CDP) + mouse/keyboard for real browsing feel.
 */

import { ErrorCodes, YskError } from 'ysk-server-shared';
import { probeChrome } from './chrome-probe.js';
import { acceptedChromePathOrEmpty } from './chrome-path.js';
import { assertHostBrowseTarget } from './ssrf.js';
import type { HostBrowseMode, HostBrowsePolicy } from './types.js';
import { HOST_BROWSE_DEFAULT_UA } from './types.js';
import {
  clampViewport,
  detectBotChallenge,
  resolveStreamOptions,
  screencastSize,
  type StreamOptions,
  type StreamPresetId,
} from './stream-presets.js';
import {
  launchChromeAsUser,
  type ChromeAsUserHandle,
} from './chrome-as-user.js';
import type { HostExecutor } from '../host/executor.js';
import { evaluateDownloadSafety } from './danger.js';
import {
  absPathFor,
  fileSize,
  newDownloadId,
  safeFilename,
  toPublicDownload,
  tryUnlink,
  type BrowseDownload,
  type BrowseDownloadPublic,
} from './downloads.js';
import {
  AUDIO_BRIDGE_BOOTSTRAP,
  type AudioBridgeStatus,
  type AudioPcmChunk,
} from './audio-bridge.js';

type PlaywrightModule = typeof import('playwright-core');
type Browser = import('playwright-core').Browser;
type BrowserContext = import('playwright-core').BrowserContext;
type Page = import('playwright-core').Page;
type CDPSession = import('playwright-core').CDPSession;
type Download = import('playwright-core').Download;

export type BrowserSessionHandle = {
  sessionId: string;
  userId: string;
  mode: HostBrowseMode;
  /** Per-session browser when using CDP-as-user; else shared launcher browser */
  browser: Browser;
  ownsBrowser: boolean;
  chromeAsUser?: ChromeAsUserHandle;
  context: BrowserContext;
  page: Page;
  /** Multi-tab pages (real browser) */
  pages: Map<string, Page>;
  activePageId: string;
  cdp: CDPSession | null;
  screencastOn: boolean;
  viewport: { w: number; h: number };
  stream: StreamOptions;
  /** dataDir root for saving downloads (optional) */
  dataDir?: string;
  downloads: BrowseDownload[];
  audioBridgeOn: boolean;
  audioPollTimer?: ReturnType<typeof setInterval>;
  onFrame?: (frame: {
    mime: string;
    data: Buffer;
    width: number;
    height: number;
  }) => void;
  onMeta?: (meta: { url: string; title: string }) => void;
  onDownload?: (d: BrowseDownloadPublic) => void;
  onAudio?: (chunk: AudioPcmChunk) => void;
};

export type BrowserNavResult = {
  ok: boolean;
  status: number;
  finalUrl: string;
  title: string;
  latencyMs: number;
  blocked?: boolean;
  blockReason?: string;
  cookieCount: number;
  warnings: string[];
  errorCode?: string;
};

let playwrightMod: PlaywrightModule | null = null;

async function loadPlaywright(): Promise<PlaywrightModule> {
  if (playwrightMod) return playwrightMod;
  try {
    playwrightMod = await import('playwright-core');
    return playwrightMod;
  } catch {
    throw new YskError(
      ErrorCodes.HOST_BROWSE_NEED_CHROME,
      'playwright-core is not installed',
      { httpStatus: 503, details: { reason: 'missing_playwright' } },
    );
  }
}

export class BrowserEngine {
  private browser: Browser | null = null;
  private handles = new Map<string, BrowserSessionHandle>();
  private launching: Promise<Browser> | null = null;

  constructor(private readonly getPolicy: () => HostBrowsePolicy = () => ({})) {}

  private policy(): HostBrowsePolicy {
    return this.getPolicy();
  }

  get activeCount(): number {
    return this.handles.size;
  }

  /** Close browser so next ensure re-reads chrome path / sandbox flags. */
  async invalidateBrowser(): Promise<void> {
    for (const id of [...this.handles.keys()]) {
      await this.closeSession(id);
    }
    if (this.browser) {
      try {
        await this.browser.close();
      } catch {
        /* */
      }
      this.browser = null;
    }
  }

  async ensureBrowser(): Promise<Browser> {
    if (this.browser?.isConnected()) return this.browser;
    if (this.launching) return this.launching;

    this.launching = (async () => {
      if (typeof process.getuid === 'function' && process.getuid() === 0) {
        throw new YskError(
          ErrorCodes.FORBIDDEN,
          'Refusing to launch Chromium directly as root (uid 0); an isolated non-root user wrapper is required',
          { httpStatus: 403, details: { reason: 'chromium_as_root_forbidden' } },
        );
      }
      const pw = await loadPlaywright();
      const pol = this.policy();
      const probe = probeChrome(true);
      const path = acceptedChromePathOrEmpty(pol.chromePath) || probe.path;
      if (!path) {
        throw new YskError(
          ErrorCodes.HOST_BROWSE_NEED_CHROME,
          probe.reason || 'Chrome not available',
          { httpStatus: 503, details: { reason: 'no_chrome' } },
        );
      }
      const noSandbox =
        pol.noSandbox === true ||
        process.env.YSK_HOST_BROWSE_NO_SANDBOX === '1' ||
        process.env.YSK_HOST_BROWSE_NO_SANDBOX === 'true';
      const muteAudio = pol.audioBridge !== true;
      const browser = await pw.chromium.launch({
        executablePath: path,
        headless: true,
        args: [
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--no-first-run',
          '--disable-background-networking',
          '--disable-default-apps',
          '--disable-extensions',
          '--disable-sync',
          '--metrics-recording-only',
          '--autoplay-policy=no-user-gesture-required',
          ...(muteAudio ? ['--mute-audio'] : []),
          ...(noSandbox ? ['--no-sandbox', '--disable-setuid-sandbox'] : []),
        ],
      });
      this.browser = browser;
      browser.on('disconnected', () => {
        this.browser = null;
        this.handles.clear();
      });
      return browser;
    })();

    try {
      return await this.launching;
    } finally {
      this.launching = null;
    }
  }

  async openSession(input: {
    sessionId: string;
    userId: string;
    mode: HostBrowseMode;
    /** Prefer isolated Chrome process as this Linux user */
    ephemeral?: { username: string; homeDir: string };
    host?: HostExecutor;
    /** Panel data dir for isolated downloads */
    dataDir?: string;
  }): Promise<void> {
    const max = this.policy().maxBrowserSessions ?? 4;
    if (this.handles.size >= max && !this.handles.has(input.sessionId)) {
      throw new YskError(ErrorCodes.RATE_LIMITED, 'Too many browser sessions', {
        httpStatus: 429,
      });
    }
    if (this.handles.has(input.sessionId)) return;

    const pol = this.policy();
    const vp = { w: 1280, h: 800 };
    let browser: Browser;
    let ownsBrowser = false;
    let chromeAsUser: ChromeAsUserHandle | undefined;

    if (input.ephemeral && input.host) {
      if (input.ephemeral.username.trim().toLowerCase() === 'root') {
        throw new YskError(
          ErrorCodes.FORBIDDEN,
          'Refusing to launch Chromium user wrapper as root',
          { httpStatus: 403, details: { reason: 'chromium_as_root_forbidden' } },
        );
      }
      const launched = await launchChromeAsUser({
        host: input.host,
        username: input.ephemeral.username,
        homeDir: input.ephemeral.homeDir,
        chromePath: pol.chromePath,
        noSandbox: pol.noSandbox,
        userAgent: pol.userAgent ?? HOST_BROWSE_DEFAULT_UA,
        muteAudio: pol.audioBridge !== true,
      });
      if (launched.ok) {
        const pw = await loadPlaywright();
        browser = await pw.chromium.connectOverCDP(launched.handle.cdpUrl);
        ownsBrowser = true;
        chromeAsUser = launched.handle;
      } else {
        // Fallback: shared process Chrome (honest degradation)
        browser = await this.ensureBrowser();
      }
    } else {
      browser = await this.ensureBrowser();
    }

    let context: BrowserContext;
    let page: Page;
    if (ownsBrowser && chromeAsUser) {
      // CDP default context / page
      context = browser.contexts()[0] ?? (await browser.newContext({
        userAgent: pol.userAgent ?? HOST_BROWSE_DEFAULT_UA,
        locale: 'en-US',
        viewport: { width: vp.w, height: vp.h },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: input.mode === 'intranet',
        acceptDownloads: true,
      }));
      page = context.pages()[0] ?? (await context.newPage());
      await page.setViewportSize({ width: vp.w, height: vp.h }).catch(() => undefined);
    } else {
      context = await browser.newContext({
        userAgent: pol.userAgent ?? HOST_BROWSE_DEFAULT_UA,
        locale: 'en-US',
        viewport: { width: vp.w, height: vp.h },
        deviceScaleFactor: 1,
        ignoreHTTPSErrors: input.mode === 'intranet',
        javaScriptEnabled: true,
        permissions: [],
        acceptDownloads: true,
      });
      await context.setExtraHTTPHeaders({
        'Accept-Language': pol.acceptLanguage ?? 'en-US,en;q=0.9',
      });
      page = await context.newPage();
    }

    // SEC-14: Pre-request SSRF + scheme validation on every main/subresource/redirect request
    await context.route('**/*', async (route) => {
      const reqUrl = route.request().url();
      let parsed: URL;
      try {
        parsed = new URL(reqUrl);
      } catch {
        await route.abort('blockedbyclient').catch(() => undefined);
        return;
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        await route.abort('blockedbyclient').catch(() => undefined);
        return;
      }
      const currentHandle = this.handles.get(input.sessionId);
      const currentMode = currentHandle?.mode ?? input.mode;
      const currentPol = this.policy();
      try {
        await assertHostBrowseTarget(reqUrl, {
          mode: currentMode,
          allowLoopback: currentPol.allowLoopback,
          extraPorts: currentPol.extraPorts,
        });
        await route.continue();
      } catch {
        await route.abort('blockedbyclient').catch(() => undefined);
      }
    });

    const pageId = 'main';
    const pages = new Map<string, Page>([[pageId, page]]);

    this.handles.set(input.sessionId, {
      sessionId: input.sessionId,
      userId: input.userId,
      mode: input.mode,
      browser,
      ownsBrowser,
      chromeAsUser,
      context,
      page,
      pages,
      activePageId: pageId,
      cdp: null,
      screencastOn: false,
      viewport: vp,
      stream: resolveStreamOptions({ preset: 'balanced' }),
      dataDir: input.dataDir,
      downloads: [],
      audioBridgeOn: false,
    });

    this.wirePage(input.sessionId, page);
  }

  private wirePage(sessionId: string, page: Page): void {
    const h = this.handles.get(sessionId);
    if (!h) return;
    page.on('framenavigated', (frame) => {
      if (frame !== page.mainFrame()) return;
      void assertHostBrowseTarget(frame.url(), {
        mode: h.mode,
        allowLoopback: this.policy().allowLoopback,
        extraPorts: this.policy().extraPorts,
      }).catch(() => {
        /* mid-flight */
      });
      const handle = this.handles.get(sessionId);
      if (handle?.audioBridgeOn) {
        void this.injectAudioBootstrap(page);
      }
    });
    page.on('download', (download) => {
      void this.handleDownload(sessionId, download);
    });
  }

  private async injectAudioBootstrap(page: Page): Promise<void> {
    try {
      await page.evaluate(AUDIO_BRIDGE_BOOTSTRAP);
    } catch {
      /* cross-origin or detached */
    }
  }

  /**
   * Poll page for PCM chunks from HTML media captureStream.
   * Requires audioBridge policy (Chrome not muted).
   */
  async startAudioBridge(
    sessionId: string,
    onAudio: (chunk: AudioPcmChunk) => void,
  ): Promise<AudioBridgeStatus> {
    const h = this.require(sessionId);
    if (this.policy().audioBridge !== true) {
      return {
        enabled: false,
        active: false,
        reason: 'audioBridge disabled in panel settings',
      };
    }
    h.onAudio = onAudio;
    if (h.audioPollTimer) {
      clearInterval(h.audioPollTimer);
      h.audioPollTimer = undefined;
    }
    await this.injectAudioBootstrap(h.page);
    h.audioBridgeOn = true;
    h.audioPollTimer = setInterval(() => {
      void this.pollAudioQueue(sessionId);
    }, 80);
    return { enabled: true, active: true };
  }

  async stopAudioBridge(sessionId: string): Promise<void> {
    const h = this.handles.get(sessionId);
    if (!h) return;
    h.audioBridgeOn = false;
    h.onAudio = undefined;
    if (h.audioPollTimer) {
      clearInterval(h.audioPollTimer);
      h.audioPollTimer = undefined;
    }
  }

  private async pollAudioQueue(sessionId: string): Promise<void> {
    const h = this.handles.get(sessionId);
    if (!h?.audioBridgeOn || !h.onAudio) return;
    try {
      const chunks = await h.page.evaluate(`(() => {
        const w = window;
        const q = w.__yskAudioQ || [];
        w.__yskAudioQ = [];
        return q;
      })()`) as Array<{ sr?: number; pcm?: string; ch?: number }>;
      for (const c of chunks) {
        if (!c?.pcm) continue;
        h.onAudio({
          sampleRate: Number(c.sr) || 48000,
          pcmB64: String(c.pcm),
          channels: 1,
        });
      }
    } catch {
      /* page navigated */
    }
  }

  private async handleDownload(
    sessionId: string,
    download: Download,
  ): Promise<void> {
    const h = this.handles.get(sessionId);
    if (!h) {
      try {
        await download.cancel();
      } catch {
        /* */
      }
      return;
    }
    const filename = safeFilename(download.suggestedFilename() || 'download');
    const sourceUrl = download.url();
    const id = newDownloadId();
    const allowDangerous = this.policy().allowDangerousDownloads === true;
    const safety = evaluateDownloadSafety({
      filename,
      allowDangerous,
    });

    if (safety.action === 'block') {
      try {
        await download.cancel();
      } catch {
        /* */
      }
      const rec: BrowseDownload = {
        id,
        sessionId,
        userId: h.userId,
        filename,
        sourceUrl,
        mime: null,
        size: 0,
        absPath: null,
        status: 'blocked',
        reason: safety.reason,
        createdAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
      };
      h.downloads.unshift(rec);
      h.downloads = h.downloads.slice(0, 50);
      h.onDownload?.(toPublicDownload(rec));
      return;
    }

    const pending: BrowseDownload = {
      id,
      sessionId,
      userId: h.userId,
      filename,
      sourceUrl,
      mime: null,
      size: 0,
      absPath: null,
      status: 'pending',
      reason: safety.action === 'warn' ? safety.reason : undefined,
      createdAt: new Date().toISOString(),
    };
    h.downloads.unshift(pending);
    h.downloads = h.downloads.slice(0, 50);
    h.onDownload?.(toPublicDownload(pending));

    if (!h.dataDir) {
      pending.status = 'failed';
      pending.reason = 'No data directory configured for downloads';
      pending.finishedAt = new Date().toISOString();
      try {
        await download.cancel();
      } catch {
        /* */
      }
      h.onDownload?.(toPublicDownload(pending));
      return;
    }

    const abs = absPathFor(h.dataDir, h.userId, sessionId, id, filename);
    try {
      await download.saveAs(abs);
      pending.absPath = abs;
      pending.size = fileSize(abs);
      pending.status = 'completed';
      pending.finishedAt = new Date().toISOString();
    } catch (e) {
      pending.status = 'failed';
      pending.reason =
        e instanceof Error ? e.message.slice(0, 200) : 'download failed';
      pending.finishedAt = new Date().toISOString();
      tryUnlink(abs);
    }
    h.onDownload?.(toPublicDownload(pending));
  }

  listDownloads(sessionId: string): BrowseDownloadPublic[] {
    const h = this.handles.get(sessionId);
    if (!h) return [];
    return h.downloads.map(toPublicDownload);
  }

  getDownload(
    sessionId: string,
    downloadId: string,
  ): BrowseDownload | null {
    const h = this.handles.get(sessionId);
    if (!h) return null;
    return h.downloads.find((d) => d.id === downloadId) ?? null;
  }

  /** Open a new tab (Playwright page) in this session. Max 6. */
  async openTab(sessionId: string, url?: string): Promise<{ pageId: string }> {
    const h = this.require(sessionId);
    if (h.pages.size >= 6) {
      throw new YskError(ErrorCodes.VALIDATION, 'Max 6 tabs', { httpStatus: 400 });
    }
    const page = await h.context.newPage();
    const pageId = `p-${Date.now().toString(36)}`;
    h.pages.set(pageId, page);
    h.activePageId = pageId;
    h.page = page;
    this.wirePage(sessionId, page);
    await page.setViewportSize({ width: h.viewport.w, height: h.viewport.h });
    if (url) {
      await this.navigate(sessionId, url);
    }
    if (h.onFrame) await this.startScreencast(sessionId, h.onFrame);
    return { pageId };
  }

  async switchTab(sessionId: string, pageId: string): Promise<void> {
    const h = this.require(sessionId);
    const page = h.pages.get(pageId);
    if (!page) {
      throw new YskError(ErrorCodes.NOT_FOUND, 'Tab not found', { httpStatus: 404 });
    }
    h.activePageId = pageId;
    h.page = page;
    if (h.audioBridgeOn) await this.injectAudioBootstrap(page);
    if (h.onFrame) await this.startScreencast(sessionId, h.onFrame);
  }

  async closeTab(sessionId: string, pageId: string): Promise<{ activePageId: string | null }> {
    const h = this.require(sessionId);
    const page = h.pages.get(pageId);
    if (!page) return { activePageId: h.activePageId };
    if (h.pages.size <= 1) {
      // keep at least one blank tab
      await page.goto('about:blank').catch(() => undefined);
      return { activePageId: h.activePageId };
    }
    h.pages.delete(pageId);
    try {
      await page.close();
    } catch {
      /* */
    }
    if (h.activePageId === pageId) {
      const next = h.pages.keys().next().value as string;
      h.activePageId = next;
      h.page = h.pages.get(next)!;
      if (h.onFrame) await this.startScreencast(sessionId, h.onFrame);
    }
    return { activePageId: h.activePageId };
  }

  listTabs(sessionId: string): Array<{ pageId: string; url: string; title: string; active: boolean }> {
    const h = this.handles.get(sessionId);
    if (!h) return [];
    const out: Array<{ pageId: string; url: string; title: string; active: boolean }> = [];
    for (const [pageId, page] of h.pages) {
      let url = '';
      try {
        url = page.url();
      } catch {
        url = '';
      }
      out.push({
        pageId,
        url,
        title: url === 'about:blank' ? '' : url,
        active: pageId === h.activePageId,
      });
    }
    return out;
  }

  /** Async list with document titles (for API / UI). */
  async listTabsDetailed(
    sessionId: string,
  ): Promise<Array<{ pageId: string; url: string; title: string; active: boolean }>> {
    const h = this.handles.get(sessionId);
    if (!h) return [];
    const out: Array<{ pageId: string; url: string; title: string; active: boolean }> = [];
    for (const [pageId, page] of h.pages) {
      let url = '';
      let title = '';
      try {
        url = page.url();
      } catch {
        /* */
      }
      try {
        title = (await page.title()) || '';
      } catch {
        /* */
      }
      out.push({
        pageId,
        url,
        title: title || url || '',
        active: pageId === h.activePageId,
      });
    }
    return out;
  }

  getHandle(sessionId: string): BrowserSessionHandle | null {
    return this.handles.get(sessionId) ?? null;
  }

  async navigate(
    sessionId: string,
    rawUrl: string,
  ): Promise<BrowserNavResult> {
    const h = this.handles.get(sessionId);
    if (!h) {
      throw new YskError(ErrorCodes.HOST_BROWSE_SESSION, 'Browser session missing', {
        httpStatus: 404,
      });
    }
    const started = Date.now();
    let url: URL;
    try {
      url = await assertHostBrowseTarget(rawUrl, {
        mode: h.mode,
        allowLoopback: this.policy().allowLoopback,
        extraPorts: this.policy().extraPorts,
      });
    } catch (e) {
      if (e instanceof YskError && e.code === ErrorCodes.HOST_BROWSE_SSRF) {
        return {
          ok: false,
          status: 0,
          finalUrl: rawUrl,
          title: '',
          latencyMs: Date.now() - started,
          blocked: true,
          blockReason: String(
            (e.details as { reason?: string } | undefined)?.reason ?? 'ssrf',
          ),
          cookieCount: 0,
          warnings: [],
          errorCode: 'SSRF_BLOCKED',
        };
      }
      throw e;
    }

    try {
      const resp = await h.page.goto(url.href, {
        waitUntil: 'domcontentloaded',
        timeout: this.policy().timeoutMs ?? 30_000,
      });
      await delay(500);
      return await this.snapshotNav(h, started, resp?.status() ?? 200);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/ERR_BLOCKED_BY_CLIENT|blockedbyclient/i.test(msg)) {
        return {
          ok: false,
          status: 0,
          finalUrl: rawUrl,
          title: '',
          latencyMs: Date.now() - started,
          blocked: true,
          blockReason: 'ssrf_redirect',
          cookieCount: 0,
          warnings: [],
          errorCode: 'SSRF_BLOCKED',
        };
      }
      const code = /timeout/i.test(msg)
        ? 'TIMEOUT'
        : /SSL|certificate|TLS/i.test(msg)
          ? 'TLS_FAIL'
          : /net::|DNS|ENOTFOUND|getaddrinfo/i.test(msg)
            ? 'DNS_FAIL'
            : 'NAV_FAIL';
      throw new YskError(ErrorCodes.HOST_BROWSE_UPSTREAM, msg, {
        httpStatus: 502,
        details: { errorCode: code },
      });
    }
  }

  async goBack(sessionId: string): Promise<BrowserNavResult> {
    const h = this.require(sessionId);
    const started = Date.now();
    await h.page.goBack({ waitUntil: 'domcontentloaded', timeout: 30_000 }).catch(() => null);
    await delay(300);
    return this.snapshotNav(h, started, 200);
  }

  async goForward(sessionId: string): Promise<BrowserNavResult> {
    const h = this.require(sessionId);
    const started = Date.now();
    await h.page.goForward({ waitUntil: 'domcontentloaded', timeout: 30_000 }).catch(() => null);
    await delay(300);
    return this.snapshotNav(h, started, 200);
  }

  async reload(sessionId: string): Promise<BrowserNavResult> {
    const h = this.require(sessionId);
    const started = Date.now();
    await h.page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
    await delay(300);
    return this.snapshotNav(h, started, 200);
  }

  private async snapshotNav(
    h: BrowserSessionHandle,
    started: number,
    status: number,
  ): Promise<BrowserNavResult> {
    const cookies = await h.context.cookies();
    const title = await h.page.title();
    const finalUrl = h.page.url();
    const warnings: string[] = [];
    if (detectBotChallenge(title, finalUrl)) {
      warnings.push('possible_bot_challenge');
    }
    try {
      const html = await h.page.content();
      if (html.replace(/<[^>]+>/g, '').trim().length < 40) {
        warnings.push('empty_document');
      }
    } catch {
      /* */
    }
    h.onMeta?.({ url: finalUrl, title });
    return {
      ok: status >= 200 && status < 400,
      status,
      finalUrl,
      title,
      latencyMs: Date.now() - started,
      cookieCount: cookies.length,
      warnings,
      errorCode:
        status >= 400 ? `NAV_HTTP_${status}` : warnings.includes('possible_bot_challenge')
          ? 'BOT_CHALLENGE'
          : undefined,
    };
  }

  async cookieCount(sessionId: string): Promise<number> {
    const h = this.handles.get(sessionId);
    if (!h) return 0;
    return (await h.context.cookies()).length;
  }

  async clearCookies(sessionId: string): Promise<void> {
    const h = this.require(sessionId);
    await h.context.clearCookies();
  }

  /**
   * Start or restart screencast. Always tears down previous CDP session first
   * so re-navigate / quality change never sticks on screencastOn=true.
   */
  async startScreencast(
    sessionId: string,
    onFrame: BrowserSessionHandle['onFrame'],
    streamPartial?: Partial<StreamOptions> & { preset?: StreamPresetId },
  ): Promise<StreamOptions> {
    const h = this.require(sessionId);
    if (streamPartial) {
      h.stream = resolveStreamOptions({ ...h.stream, ...streamPartial });
    }
    h.onFrame = onFrame;
    await this.stopScreencast(sessionId, false);

    const cdp = await h.page.context().newCDPSession(h.page);
    h.cdp = cdp;
    const vp = h.viewport;
    cdp.on('Page.screencastFrame', (frame: {
      data: string;
      sessionId: number;
      metadata?: { deviceWidth?: number; deviceHeight?: number };
    }) => {
      const buf = Buffer.from(frame.data, 'base64');
      h.onFrame?.({
        mime: 'image/jpeg',
        data: buf,
        width: frame.metadata?.deviceWidth ?? vp.w,
        height: frame.metadata?.deviceHeight ?? vp.h,
      });
      void cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId });
    });
    const cast = screencastSize(vp, h.stream);
    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: h.stream.quality,
      maxWidth: cast.maxWidth,
      maxHeight: cast.maxHeight,
      everyNthFrame: h.stream.everyNthFrame,
    });
    h.screencastOn = true;
    return { ...h.stream };
  }

  async stopScreencast(sessionId: string, clearHandler = true): Promise<void> {
    const h = this.handles.get(sessionId);
    if (!h) return;
    if (h.cdp) {
      try {
        if (h.screencastOn) await h.cdp.send('Page.stopScreencast');
      } catch {
        /* */
      }
      try {
        await h.cdp.detach();
      } catch {
        /* */
      }
    }
    h.cdp = null;
    h.screencastOn = false;
    if (clearHandler) h.onFrame = undefined;
  }

  async setStreamOptions(
    sessionId: string,
    partial: Partial<StreamOptions> & { preset?: StreamPresetId },
  ): Promise<StreamOptions> {
    const h = this.require(sessionId);
    h.stream = resolveStreamOptions({ ...h.stream, ...partial });
    if (h.onFrame) {
      await this.startScreencast(sessionId, h.onFrame);
    }
    return { ...h.stream };
  }

  getStreamOptions(sessionId: string): StreamOptions | null {
    const h = this.handles.get(sessionId);
    return h ? { ...h.stream } : null;
  }

  async mouse(
    sessionId: string,
    ev: {
      type: 'move' | 'down' | 'up' | 'click' | 'wheel';
      x: number;
      y: number;
      button?: 'left' | 'right' | 'middle';
      deltaX?: number;
      deltaY?: number;
    },
  ): Promise<void> {
    const h = this.require(sessionId);
    const btn = ev.button ?? 'left';
    if (ev.type === 'move') await h.page.mouse.move(ev.x, ev.y);
    else if (ev.type === 'down') await h.page.mouse.down({ button: btn });
    else if (ev.type === 'up') await h.page.mouse.up({ button: btn });
    else if (ev.type === 'click') await h.page.mouse.click(ev.x, ev.y, { button: btn });
    else if (ev.type === 'wheel') {
      // Ensure hover target under cursor before wheel (scrollable regions)
      await h.page.mouse.move(ev.x, ev.y);
      await h.page.mouse.wheel(ev.deltaX ?? 0, ev.deltaY ?? 0);
    }
  }

  async keyboard(
    sessionId: string,
    ev: { type: 'down' | 'up' | 'press' | 'type'; key?: string; text?: string },
  ): Promise<void> {
    const h = this.require(sessionId);
    if (ev.type === 'type' && ev.text) await h.page.keyboard.type(ev.text, { delay: 10 });
    else if (ev.type === 'press' && ev.key) await h.page.keyboard.press(ev.key);
    else if (ev.type === 'down' && ev.key) await h.page.keyboard.down(ev.key);
    else if (ev.type === 'up' && ev.key) await h.page.keyboard.up(ev.key);
  }

  async resize(
    sessionId: string,
    width: number,
    height: number,
    opts?: { restartCast?: boolean },
  ): Promise<{ w: number; h: number; stream: StreamOptions }> {
    const h = this.require(sessionId);
    const { w, h: ht } = clampViewport(width, height);
    h.viewport = { w, h: ht };
    await h.page.setViewportSize({ width: w, height: ht });
    if (opts?.restartCast !== false && h.onFrame) {
      await this.startScreencast(sessionId, h.onFrame);
    }
    return { w, h: ht, stream: { ...h.stream } };
  }

  async closeSession(sessionId: string): Promise<void> {
    const h = this.handles.get(sessionId);
    if (!h) return;
    await this.stopAudioBridge(sessionId);
    await this.stopScreencast(sessionId);
    try {
      if (h.ownsBrowser) {
        await h.browser.close();
      } else {
        await h.context.close();
      }
    } catch {
      /* */
    }
    this.handles.delete(sessionId);
  }

  async dispose(): Promise<void> {
    for (const id of [...this.handles.keys()]) {
      await this.closeSession(id);
    }
    if (this.browser) {
      try {
        await this.browser.close();
      } catch {
        /* */
      }
      this.browser = null;
    }
  }

  private require(sessionId: string): BrowserSessionHandle {
    const h = this.handles.get(sessionId);
    if (!h) {
      throw new YskError(ErrorCodes.HOST_BROWSE_SESSION, 'Browser session missing', {
        httpStatus: 404,
      });
    }
    return h;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
