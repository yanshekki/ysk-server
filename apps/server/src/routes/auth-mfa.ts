/**
 * Auth MFA — TOTP, WebAuthn, devices, backup codes.
 * Extracted from auth.ts (Wave L3). Behaviour preserved.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { YskError, tl } from 'ysk-server-shared';
import type { AppContext } from '../app-context.js';
import {
  getBearer,
  readBody,
  sendJson,
  sendOpsResult,
} from '../http/util.js';

function webAuthnReqHeaders(req: IncomingMessage): {
  origin?: string;
  host?: string;
  proto: 'http' | 'https';
} {
  const trustProxy =
    process.env.YSK_TRUST_PROXY === '1' || process.env.YSK_TRUST_PROXY === 'true';
  const xfProto = trustProxy
    ? String(req.headers['x-forwarded-proto'] ?? '')
        .split(',')[0]
        ?.trim()
        .toLowerCase()
    : '';
  const encrypted = Boolean((req.socket as { encrypted?: boolean } | undefined)?.encrypted);
  const proto: 'http' | 'https' = encrypted || xfProto === 'https' ? 'https' : 'http';
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const host = typeof req.headers.host === 'string' ? req.headers.host : undefined;
  return { origin, host, proto };
}

export async function handleAuthMfaRoutes(
  ctx: AppContext,
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
): Promise<boolean> {
      if (method === 'POST' && url.pathname === '/api/v1/auth/totp/step-up') {
        const user = ctx.auth.authenticate(getBearer(req));
        const raw = await readBody(req);
        const data = JSON.parse(raw || '{}') as { code?: string };
        const r = ctx.auth.verifyStepUp(user.id, data.code ?? '');
        sendJson(res, 200, r);
        return true;
      }
      if (method === 'GET' && url.pathname === '/api/v1/auth/totp') {
        const user = ctx.auth.authenticate(getBearer(req));
        sendJson(res, 200, ctx.auth.totpStatus(user.id));
        return true;
      }
      if (method === 'POST' && url.pathname === '/api/v1/auth/totp/begin') {
        const user = ctx.auth.authenticate(getBearer(req));
        const raw = await readBody(req).catch(() => '{}');
        const data = JSON.parse(raw || '{}') as { password?: string; totp?: string };
        try {
          sendJson(
            res,
            200,
            ctx.auth.beginTotp(user.id, {
              password: data.password,
              totp: data.totp,
            }),
          );
          return true;
        } catch (e) {
          if (e instanceof YskError) {
            sendJson(res, e.httpStatus || 403, {
              ok: false,
              code: e.code,
              message: e.message,
              needsReauth: true,
            });
            return true;
          }
          throw e;
        }
      }
      if (method === 'POST' && url.pathname === '/api/v1/auth/totp/confirm') {
        const user = ctx.auth.authenticate(getBearer(req));
        const raw = await readBody(req);
        const data = JSON.parse(raw || '{}') as { code?: string };
        sendJson(res, 200, ctx.auth.confirmTotp(user.id, data.code ?? ''));
        return true;
      }
      if (method === 'POST' && url.pathname === '/api/v1/auth/totp/disable') {
        const user = ctx.auth.authenticate(getBearer(req));
        const raw = await readBody(req);
        const data = JSON.parse(raw || '{}') as { code?: string };
        sendJson(res, 200, ctx.auth.disableTotp(user.id, data.code ?? ''));
        return true;
      }
      // —— WebAuthn passkeys ——
      if (method === 'GET' && url.pathname === '/api/v1/auth/webauthn/credentials') {
        const user = ctx.auth.authenticate(getBearer(req));
        const { listWebAuthnCredentials } = await import('ysk-server-core');
        sendJson(res, 200, {
          ok: true,
          items: listWebAuthnCredentials(ctx.db, user.id),
        });
        return true;
      }
      if (method === 'POST' && url.pathname === '/api/v1/auth/webauthn/register/begin') {
        const user = ctx.auth.authenticate(getBearer(req));
        const { origin, host, proto } = webAuthnReqHeaders(req);
        const { beginWebAuthnRegistration } = await import('ysk-server-core');
        const options = await beginWebAuthnRegistration({
          db: ctx.db,
          userId: user.id,
          username: user.username,
          origin,
          host,
          proto,
        });
        sendJson(res, 200, { ok: true, options });
        return true;
      }
      if (method === 'POST' && url.pathname === '/api/v1/auth/webauthn/register/finish') {
        const user = ctx.auth.authenticate(getBearer(req));
        const { origin, host, proto } = webAuthnReqHeaders(req);
        const raw = await readBody(req);
        const data = JSON.parse(raw || '{}') as {
          response?: unknown;
          name?: string;
        };
        const { finishWebAuthnRegistration } = await import('ysk-server-core');
        const r = await finishWebAuthnRegistration({
          db: ctx.db,
          userId: user.id,
          response: data.response as never,
          origin,
          host,
          proto,
          name: data.name,
        });
        ctx.audit.append({
          actor: user.username,
          action: 'auth.webauthn.register',
          detail: { ok: r.ok },
          ok: r.ok,
        });
        sendOpsResult(res, r);
        return true;
      }
      if (method === 'POST' && url.pathname === '/api/v1/auth/webauthn/login/begin') {
        const { origin, host, proto } = webAuthnReqHeaders(req);
        const raw = await readBody(req).catch(() => '{}');
        let data: { username?: string } = {};
        try {
          data = JSON.parse(raw || '{}') as { username?: string };
        } catch {
          /* ignore */
        }
        const { beginWebAuthnLogin } = await import('ysk-server-core');
        const r = await beginWebAuthnLogin({
          db: ctx.db,
          username: data.username,
          origin,
          host,
          proto,
        });
        sendOpsResult(res, r);
        return true;
      }
      if (method === 'POST' && url.pathname === '/api/v1/auth/webauthn/login/finish') {
        const { origin, host, proto } = webAuthnReqHeaders(req);
        const raw = await readBody(req);
        let data: { challengeId?: string; response?: unknown } = {};
        try {
          data = JSON.parse(raw || '{}') as { challengeId?: string; response?: unknown };
        } catch {
          sendJson(res, 400, { ok: false, message: tl('errors.http.jsonInvalid') });
          return true;
        }
        const { finishWebAuthnLogin } = await import('ysk-server-core');
        const r = await finishWebAuthnLogin({
          db: ctx.db,
          challengeId: String(data.challengeId ?? ''),
          response: data.response as never,
          origin,
          host,
          proto,
        });
        if (!r.ok || !r.userId) {
          sendOpsResult(res, r);
          return true;
        }
        const session = ctx.auth.loginWithPasskey(r.userId, {
          ip: req.socket.remoteAddress || 'local',
          userAgent: String(req.headers['user-agent'] ?? '').slice(0, 200),
        });
        sendJson(res, 200, { ok: true, ...session });
        return true;
      }
      if (method === 'POST' && url.pathname === '/api/v1/auth/webauthn/authenticate/begin') {
        const user = ctx.auth.authenticate(getBearer(req));
        const { origin, host, proto } = webAuthnReqHeaders(req);
        const { beginWebAuthnAuthentication } = await import('ysk-server-core');
        const r = await beginWebAuthnAuthentication({
          db: ctx.db,
          userId: user.id,
          origin,
          host,
          proto,
        });
        sendOpsResult(res, r);
        return true;
      }
      if (method === 'POST' && url.pathname === '/api/v1/auth/webauthn/authenticate/finish') {
        const user = ctx.auth.authenticate(getBearer(req));
        const { origin, host, proto } = webAuthnReqHeaders(req);
        const raw = await readBody(req);
        const data = JSON.parse(raw || '{}') as { response?: unknown };
        const { finishWebAuthnAuthentication, markTotpStepUp } = await import('ysk-server-core');
        const r = await finishWebAuthnAuthentication({
          db: ctx.db,
          userId: user.id,
          response: data.response as never,
          origin,
          host,
          proto,
        });
        if (r.ok) markTotpStepUp(user.id);
        ctx.audit.append({
          actor: user.username,
          action: 'auth.webauthn.authenticate',
          detail: { ok: r.ok },
          ok: r.ok,
        });
        sendOpsResult(res, r);
        return true;
      }
      // —— Remember device ——
      if (method === 'GET' && url.pathname === '/api/v1/auth/devices') {
        const user = ctx.auth.authenticate(getBearer(req));
        const { listRememberDevices } = await import('ysk-server-core');
        sendJson(res, 200, {
          ok: true,
          items: listRememberDevices(ctx.db, user.id),
        });
        return true;
      }
      if (method === 'DELETE' && url.pathname === '/api/v1/auth/devices') {
        const user = ctx.auth.authenticate(getBearer(req));
        const { revokeAllRememberDevices } = await import('ysk-server-core');
        const n = revokeAllRememberDevices(ctx.db, user.id);
        sendJson(res, 200, { ok: true, revoked: n });
        return true;
      }
      // —— 2FA backup + fail2ban snippets ——
      if (method === 'POST' && url.pathname === '/api/v1/auth/totp/backup') {
        const user = ctx.auth.authenticate(getBearer(req));
        const raw = await readBody(req).catch(() => '{}');
        const data = JSON.parse(raw || '{}') as { totp?: string };
        try {
          ctx.auth.requireStepUp(user.id, data.totp);
        } catch (e) {
          if (e instanceof YskError) {
            sendJson(res, e.httpStatus || 403, {
              ok: false,
              code: e.code,
              message: e.message,
              needsStepUp: true,
            });
            return true;
          }
          throw e;
        }
        const row = ctx.db.snapshot.users.find((u) => u.id === user.id);
        if (!row) {
          sendJson(res, 404, { ok: false });
          return true;
        }
        const { exportTotpBackup } = await import('ysk-server-core');
        const r = exportTotpBackup({ dataDir: ctx.dataDir, user: row });
        ctx.audit.append({
          actor: user.username,
          action: 'auth.totp.backup_export',
          detail: { ok: r.ok },
          ok: r.ok,
        });
        sendOpsResult(res, r);
        return true;
      }
      // WebAuthn credential delete (moved from misc)
      if (method === 'DELETE' && url.pathname.match(/^\/api\/v1\/auth\/webauthn\/credentials\/[^/]+$/)) {
        const user = ctx.auth.authenticate(getBearer(req));
        const id = decodeURIComponent(url.pathname.split('/')[6] ?? '');
        const { deleteWebAuthnCredential } = await import('ysk-server-core');
        const ok = deleteWebAuthnCredential(ctx.db, user.id, id);
        ctx.audit.append({
          actor: user.username,
          action: 'auth.webauthn.credential.delete',
          resource: id,
          detail: { ok },
          ok,
        });
        sendJson(res, ok ? 200 : 404, { ok });
        return true;
      }
      // Remember-device revoke (moved from misc)
      if (method === 'DELETE' && url.pathname.match(/^\/api\/v1\/auth\/devices\/[^/]+$/)) {
        const user = ctx.auth.authenticate(getBearer(req));
        const id = url.pathname.split('/')[5] ?? '';
        const { revokeRememberDevice } = await import('ysk-server-core');
        const ok = revokeRememberDevice(ctx.db, user.id, id);
        sendJson(res, ok ? 200 : 404, { ok });
        return true;
      }

  return false;
}
