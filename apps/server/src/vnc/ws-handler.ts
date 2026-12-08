/**
 * WebSocket upgrade handler — browser VNC session.
 * Pipes binary RFB between the panel browser and a TCP RFB endpoint
 * (local TigerVNC or remote client target). Same role as websockify,
 * in-process so users never need 127.0.0.1:novnc in their browser.
 */

import type { Server as HttpServer } from 'node:http';
import type { Server as HttpsServer } from 'node:https';
import { connect as netConnect, type Socket as NetSocket } from 'node:net';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import type { VncSessionTicketStore } from 'ysk-server-core';
import type { AppContext } from '../app-context.js';

const MAX_SESSIONS = 16;
const IDLE_MS = 30 * 60 * 1000;
const CONNECT_TIMEOUT_MS = 12_000;
const MAX_WS_PAYLOAD = 16 * 1024 * 1024;

type Live = {
  ws: WebSocket;
  tcp: NetSocket;
  sessionId: string;
  shareToken?: string;
  viewOnly: boolean;
  label: string;
  openedAt: number;
  lastActivity: number;
  idleTimer: ReturnType<typeof setInterval>;
};

const liveBySession = new Map<string, Live>();
/** Maps issued VNC ticket `sessionId` → `shareToken` (+ expiry) for active revoke enforcement. */
const shareTokenBySession = new Map<string, { shareToken: string; expiresAt: number }>();
/** Recently revoked share tokens so unconsumed tickets issued pre-revoke cannot connect post-revoke. */
const revokedShareTokens = new Map<string, number>();

function pruneShareTracking(now = Date.now()): void {
  for (const [sid, rec] of shareTokenBySession) {
    if (rec.expiresAt <= now && !liveBySession.has(sid)) {
      shareTokenBySession.delete(sid);
    }
  }
  for (const [tok, exp] of revokedShareTokens) {
    if (exp <= now) revokedShareTokens.delete(tok);
  }
}

/** Associate an issued VNC sessionId with a public share token so revoking closes live pipes. */
export function registerVncShareSession(
  sessionId: string,
  shareToken: string,
  ttlMs = 60 * 60 * 1000,
): void {
  pruneShareTracking();
  shareTokenBySession.set(sessionId, {
    shareToken,
    expiresAt: Date.now() + Math.max(60_000, ttlMs),
  });
}

/** Immediately close all active WebSockets (and reject pending tickets) for a revoked share token. */
export function closeVncShareSessions(shareToken: string): number {
  pruneShareTracking();
  revokedShareTokens.set(shareToken, Date.now() + 15 * 60_000);
  let closed = 0;
  for (const [sessionId, live] of [...liveBySession.entries()]) {
    const boundToken = live.shareToken ?? shareTokenBySession.get(sessionId)?.shareToken;
    if (boundToken === shareToken) {
      cleanup(sessionId, 4403, 'share_revoked');
      closed += 1;
    }
  }
  for (const [sid, rec] of [...shareTokenBySession.entries()]) {
    if (rec.shareToken === shareToken && !liveBySession.has(sid)) {
      shareTokenBySession.delete(sid);
    }
  }
  return closed;
}

/**
 * Stateful RFC 6143 stream filter for `viewOnly` guest VNC sessions (SEC-15).
 * - Strips opaque TLS-inside-RFB security types when standard None(1)/VncAuth(2) are offered
 *   so post-handshake RFB messages remain inspectable on localhost.
 * - Forces `ClientInit` `shared-flag = 1` so guests cannot evict active owners.
 * - Drops client-to-server input messages after handshake:
 *   `KeyEvent (4)`, `PointerEvent (5)`, `ClientCutText (6)`, `SetDesktopSize (251)`, `QEMU Key (255)`.
 */
export function createRfbViewOnlyFilter(): {
  onServerChunk(chunk: Buffer): Buffer;
  onClientChunk(chunk: Buffer): { forward: Buffer; protocolError?: boolean };
} {
  let serverBuf: Buffer = Buffer.alloc(0);
  let serverStage: 'version' | 'security_types' | 'passthrough' = 'version';
  let serverMinor = 8;
  let secType33: number | null = null;

  let clientBuf: Buffer = Buffer.alloc(0);
  let clientStage:
    | 'version'
    | 'rfb33_wait_sectype'
    | 'security_choice'
    | 'vnc_auth'
    | 'client_init'
    | 'normal' = 'version';
  let clientMinor = 8;
  let authBytesRemaining = 0;

  function parseMinor(verAscii: string): number {
    if (/003\.003/.test(verAscii)) return 3;
    if (/003\.007/.test(verAscii)) return 7;
    return 8;
  }

  return {
    onServerChunk(chunk: Buffer): Buffer {
      if (serverStage === 'passthrough') return chunk;
      serverBuf = serverBuf.length ? Buffer.concat([serverBuf, chunk]) : chunk;
      const out: Buffer[] = [];

      if (serverStage === 'version') {
        if (serverBuf.length < 12) return Buffer.alloc(0);
        const ver = serverBuf.subarray(0, 12);
        serverMinor = parseMinor(ver.toString('ascii'));
        out.push(ver);
        serverBuf = serverBuf.subarray(12);
        serverStage = 'security_types';
      }

      if (serverStage === 'security_types') {
        if (serverMinor === 3) {
          if (serverBuf.length < 4) return Buffer.concat(out);
          secType33 = serverBuf.readUInt32BE(0);
          out.push(serverBuf);
          serverBuf = Buffer.alloc(0);
          serverStage = 'passthrough';
          return Buffer.concat(out);
        }
        if (serverBuf.length < 1) return Buffer.concat(out);
        const count = serverBuf[0]!;
        if (count === 0) {
          out.push(serverBuf);
          serverBuf = Buffer.alloc(0);
          serverStage = 'passthrough';
          return Buffer.concat(out);
        }
        if (serverBuf.length < 1 + count) return Buffer.concat(out);
        const offered = [...serverBuf.subarray(1, 1 + count)];
        const standard = offered.filter((t) => t === 1 || t === 2);
        if (standard.length > 0 && standard.length < offered.length) {
          out.push(Buffer.from([standard.length, ...standard]));
        } else {
          out.push(serverBuf.subarray(0, 1 + count));
        }
        const rest = serverBuf.subarray(1 + count);
        if (rest.length) out.push(rest);
        serverBuf = Buffer.alloc(0);
        serverStage = 'passthrough';
      }

      return Buffer.concat(out);
    },

    onClientChunk(chunk: Buffer): { forward: Buffer; protocolError?: boolean } {
      clientBuf = clientBuf.length ? Buffer.concat([clientBuf, chunk]) : chunk;
      const out: Buffer[] = [];

      while (clientBuf.length > 0) {
        if (clientStage === 'version') {
          if (clientBuf.length < 12) break;
          const ver = clientBuf.subarray(0, 12);
          clientMinor = parseMinor(ver.toString('ascii'));
          out.push(ver);
          clientBuf = clientBuf.subarray(12);
          clientStage = clientMinor === 3 ? 'rfb33_wait_sectype' : 'security_choice';
          continue;
        }

        if (clientStage === 'rfb33_wait_sectype') {
          if (secType33 == null) break;
          if (secType33 === 1) {
            clientStage = 'client_init';
            continue;
          }
          if (secType33 === 2) {
            authBytesRemaining = 16;
            clientStage = 'vnc_auth';
            continue;
          }
          return { forward: Buffer.concat(out), protocolError: true };
        }

        if (clientStage === 'security_choice') {
          const chosen = clientBuf[0]!;
          out.push(clientBuf.subarray(0, 1));
          clientBuf = clientBuf.subarray(1);
          if (chosen === 1) {
            clientStage = 'client_init';
            continue;
          }
          if (chosen === 2) {
            authBytesRemaining = 16;
            clientStage = 'vnc_auth';
            continue;
          }
          return { forward: Buffer.concat(out), protocolError: true };
        }

        if (clientStage === 'vnc_auth') {
          const take = Math.min(authBytesRemaining, clientBuf.length);
          out.push(clientBuf.subarray(0, take));
          clientBuf = clientBuf.subarray(take);
          authBytesRemaining -= take;
          if (authBytesRemaining === 0) {
            clientStage = 'client_init';
          }
          continue;
        }

        if (clientStage === 'client_init') {
          // Force shared-flag = 1 so view-only guest cannot disconnect existing desktop user
          clientBuf = clientBuf.subarray(1);
          out.push(Buffer.from([1]));
          clientStage = 'normal';
          continue;
        }

        // Normal post-handshake RFC 6143 §7.5 client-to-server messages
        const msgType = clientBuf[0]!;
        if (msgType === 0) {
          // SetPixelFormat (20 bytes)
          if (clientBuf.length < 20) break;
          out.push(clientBuf.subarray(0, 20));
          clientBuf = clientBuf.subarray(20);
        } else if (msgType === 2) {
          // SetEncodings (4 + 4 * numEncodings)
          if (clientBuf.length < 4) break;
          const n = clientBuf.readUInt16BE(2);
          const total = 4 + 4 * n;
          if (clientBuf.length < total) break;
          out.push(clientBuf.subarray(0, total));
          clientBuf = clientBuf.subarray(total);
        } else if (msgType === 3) {
          // FramebufferUpdateRequest (10 bytes)
          if (clientBuf.length < 10) break;
          out.push(clientBuf.subarray(0, 10));
          clientBuf = clientBuf.subarray(10);
        } else if (msgType === 4) {
          // KeyEvent (8 bytes) — DROP in viewOnly
          if (clientBuf.length < 8) break;
          clientBuf = clientBuf.subarray(8);
        } else if (msgType === 5) {
          // PointerEvent (6 bytes) — DROP in viewOnly
          if (clientBuf.length < 6) break;
          clientBuf = clientBuf.subarray(6);
        } else if (msgType === 6) {
          // ClientCutText (8 + length bytes) — DROP in viewOnly
          if (clientBuf.length < 8) break;
          const rawLen = clientBuf.readInt32BE(4);
          const textLen = rawLen < 0 ? -rawLen : rawLen;
          if (textLen > MAX_WS_PAYLOAD) {
            return { forward: Buffer.concat(out), protocolError: true };
          }
          const total = 8 + textLen;
          if (clientBuf.length < total) break;
          clientBuf = clientBuf.subarray(total);
        } else if (msgType === 150) {
          // EnableContinuousUpdates (10 bytes)
          if (clientBuf.length < 10) break;
          out.push(clientBuf.subarray(0, 10));
          clientBuf = clientBuf.subarray(10);
        } else if (msgType === 248) {
          // ClientFence (8 + length)
          if (clientBuf.length < 8) break;
          const total = 8 + clientBuf[7]!;
          if (clientBuf.length < total) break;
          out.push(clientBuf.subarray(0, total));
          clientBuf = clientBuf.subarray(total);
        } else if (msgType === 251) {
          // SetDesktopSize (8 + 16 * screens) — DROP in viewOnly
          if (clientBuf.length < 8) break;
          const total = 8 + 16 * clientBuf[6]!;
          if (clientBuf.length < total) break;
          clientBuf = clientBuf.subarray(total);
        } else if (msgType === 255) {
          // QEMU extended key event (submessage 0 = 12 bytes) — DROP in viewOnly
          if (clientBuf.length < 2) break;
          if (clientBuf[1] === 0) {
            if (clientBuf.length < 12) break;
            clientBuf = clientBuf.subarray(12);
          } else {
            return { forward: Buffer.concat(out), protocolError: true };
          }
        } else {
          return { forward: Buffer.concat(out), protocolError: true };
        }
      }

      return { forward: Buffer.length !== undefined && out.length ? Buffer.concat(out) : Buffer.alloc(0) };
    },
  };
}

export function attachVncWebSocket(
  server: HttpServer | HttpsServer,
  ctx: AppContext,
  tickets: VncSessionTicketStore,
): void {
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_WS_PAYLOAD });

  server.on('upgrade', (req, socket, head) => {
    try {
      const host = req.headers.host || '127.0.0.1';
      const url = new URL(req.url || '/', `http://${host}`);
      if (url.pathname !== '/api/v1/vnc/ws') {
        return;
      }
      wss.handleUpgrade(req, socket as Duplex, head, (ws) => {
        void acceptVncClient(ctx, tickets, ws, url);
      });
    } catch {
      try {
        socket.destroy();
      } catch {
        /* */
      }
    }
  });
}

async function acceptVncClient(
  _ctx: AppContext,
  tickets: VncSessionTicketStore,
  ws: WebSocket,
  url: URL,
): Promise<void> {
  const ticket = url.searchParams.get('ticket') || '';
  const rec = tickets.consume(ticket);
  if (!rec) {
    ws.close(4401, 'unauthorized');
    return;
  }

  pruneShareTracking();
  const shareMeta = shareTokenBySession.get(rec.sessionId);
  if (shareMeta && revokedShareTokens.has(shareMeta.shareToken)) {
    shareTokenBySession.delete(rec.sessionId);
    ws.close(4403, 'share_revoked');
    return;
  }

  if (liveBySession.size >= MAX_SESSIONS) {
    ws.close(4429, 'busy');
    return;
  }

  let tcp: NetSocket;
  try {
    tcp = await openTcp(rec.rfbHost, rec.rfbPort);
  } catch (e) {
    const code = classifyTcpError(e, rec.rfbHost, rec.rfbPort);
    try {
      // reason is visible to browser CloseEvent.reason (≤123 UTF-8 bytes)
      ws.close(4502, code);
    } catch {
      /* */
    }
    return;
  }

  const viewOnly = rec.viewOnly === true;
  const rfbFilter = viewOnly ? createRfbViewOnlyFilter() : null;

  const live: Live = {
    ws,
    tcp,
    sessionId: rec.sessionId,
    shareToken: shareMeta?.shareToken,
    viewOnly,
    label: rec.label,
    openedAt: Date.now(),
    lastActivity: Date.now(),
    idleTimer: setInterval(() => {
      const cur = liveBySession.get(rec.sessionId);
      if (!cur) return;
      if (Date.now() - cur.lastActivity > IDLE_MS) {
        cleanup(rec.sessionId, 4408, 'idle');
      }
    }, 30_000),
  };
  liveBySession.set(rec.sessionId, live);

  tcp.on('data', (data) => {
    live.lastActivity = Date.now();
    if (ws.readyState === ws.OPEN) {
      try {
        const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
        const out = rfbFilter ? rfbFilter.onServerChunk(buf) : buf;
        if (out.length > 0) {
          ws.send(out, { binary: true });
        }
      } catch {
        cleanup(rec.sessionId, 1011, 'send failed');
      }
    }
  });
  tcp.on('error', () => cleanup(rec.sessionId, 1011, 'tcp_error'));
  tcp.on('close', () => cleanup(rec.sessionId, 1000, 'tcp_closed'));

  ws.on('message', (data, isBinary) => {
    live.lastActivity = Date.now();
    try {
      const buf = Buffer.isBuffer(data)
        ? data
        : Array.isArray(data)
          ? Buffer.concat(data)
          : Buffer.from(data as ArrayBuffer);
      if (!isBinary && typeof data === 'string') {
        // ignore text control frames
        return;
      }
      if (rfbFilter) {
        const filtered = rfbFilter.onClientChunk(buf);
        if (filtered.forward.length > 0 && !tcp.destroyed) {
          tcp.write(filtered.forward);
        }
        if (filtered.protocolError) {
          cleanup(rec.sessionId, 4403, 'view_only_violation');
        }
        return;
      }
      if (!tcp.destroyed) tcp.write(buf);
    } catch {
      cleanup(rec.sessionId, 1011, 'write_failed');
    }
  });
  ws.on('close', () => cleanup(rec.sessionId, 1000, 'ws_closed'));
  ws.on('error', () => cleanup(rec.sessionId, 1011, 'ws_error'));
}

/** Test/ops helper — how many live browser VNC pipes are open. */
export function vncLiveSessionCount(): number {
  return liveBySession.size;
}

function openTcp(host: string, port: number): Promise<NetSocket> {
  return new Promise((resolve, reject) => {
    const sock = netConnect({ host, port }, () => {
      sock.setNoDelay(true);
      resolve(sock);
    });
    sock.setTimeout(CONNECT_TIMEOUT_MS, () => {
      sock.destroy();
      reject(Object.assign(new Error(`timeout ${host}:${port}`), { code: 'ETIMEDOUT' }));
    });
    sock.on('error', (err) => reject(err));
  });
}

/** Stable short codes for browser i18n mapping (ws close reason). */
function classifyTcpError(e: unknown, host: string, port: number): string {
  const err = e as NodeJS.ErrnoException;
  const code = String(err?.code || '');
  if (code === 'ECONNREFUSED' || /refused/i.test(err?.message || '')) {
    return `rfb_refused:${host}:${port}`.slice(0, 120);
  }
  if (code === 'ETIMEDOUT' || code === 'EHOSTUNREACH' || /timeout/i.test(err?.message || '')) {
    return `rfb_timeout:${host}:${port}`.slice(0, 120);
  }
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
    return `rfb_dns:${host}`.slice(0, 120);
  }
  if (code === 'ENETUNREACH') {
    return `rfb_net:${host}:${port}`.slice(0, 120);
  }
  return `rfb_error:${(err?.message || 'unknown').slice(0, 80)}`;
}

function cleanup(sessionId: string, code: number, reason: string): void {
  shareTokenBySession.delete(sessionId);
  const live = liveBySession.get(sessionId);
  if (!live) return;
  liveBySession.delete(sessionId);
  try {
    clearInterval(live.idleTimer);
  } catch {
    /* */
  }
  try {
    if (!live.tcp.destroyed) live.tcp.destroy();
  } catch {
    /* */
  }
  try {
    if (
      live.ws.readyState === live.ws.OPEN ||
      live.ws.readyState === live.ws.CONNECTING
    ) {
      live.ws.close(code, reason.slice(0, 120));
    }
  } catch {
    /* */
  }
}
