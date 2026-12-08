/**
 * Proactive Outbound Alerting Channels HTTP Routes.
 * Mounted under `/api/v1/metrics/alerts/...` (inherits existing `/api/v1/metrics` RBAC prefix)
 * and also accepts `/api/v1/monitoring/alerts/...`.
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  deleteAlertChannel,
  evaluateAndDispatchAlerts,
  listAlertChannelsPublic,
  sendTestAlert,
  upsertAlertChannel,
  type AlertChannelInput,
} from 'ysk-server-core';
import { ErrorCodes } from 'ysk-server-shared';
import type { AppContext } from '../app-context.js';
import { requireCap } from '../http/rbac-guard.js';
import { getBearer, readBody, sendJson } from '../http/util.js';

const PREFIXES = ['/api/v1/metrics/alerts', '/api/v1/monitoring/alerts'] as const;

function matchAlertsSubpath(pathname: string): string | null {
  for (const p of PREFIXES) {
    if (pathname === p || pathname === `${p}/`) return '/';
    if (pathname.startsWith(`${p}/`)) return pathname.slice(p.length);
  }
  return null;
}

export async function handleMonitoringAlertsRoutes(
  ctx: AppContext,
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
): Promise<boolean> {
  const sub = matchAlertsSubpath(url.pathname);
  if (sub === null) return false;

  let user: ReturnType<AppContext['auth']['authenticate']>;
  try {
    user = ctx.auth.authenticate(getBearer(req));
    if (method === 'GET') {
      requireCap(ctx, user, 'metrics.read');
    } else {
      requireCap(ctx, user, 'settings.system');
    }
  } catch (e) {
    const err = e as { httpStatus?: number; code?: string; message?: string };
    sendJson(res, err.httpStatus ?? 403, {
      ok: false,
      code: err.code ?? ErrorCodes.FORBIDDEN,
      message: err.message ?? 'Forbidden',
    });
    return true;
  }

  try {
    if (method === 'GET' && sub === '/channels') {
      const channels = listAlertChannelsPublic(ctx.db, ctx.dataDir);
      sendJson(res, 200, { ok: true, channels });
      return true;
    }

    if (method === 'POST' && sub === '/channels') {
      const raw = await readBody(req);
      const body = JSON.parse(raw || '{}') as Partial<AlertChannelInput>;
      const channel = upsertAlertChannel({
        db: ctx.db,
        dataDir: ctx.dataDir,
        channel: body as AlertChannelInput,
      });
      ctx.audit.append({
        actor: user.username,
        action: 'monitoring.alert_channel.upsert',
        resource: channel.id,
        detail: { kind: channel.kind, name: channel.name, enabled: channel.enabled },
        ok: true,
      });
      sendJson(res, 200, { ok: true, channel });
      return true;
    }

    const delIdMatch = sub.match(/^\/channels\/([^/]+)$/);
    if (method === 'DELETE' && (sub === '/channels' || delIdMatch)) {
      let id = delIdMatch ? decodeURIComponent(delIdMatch[1]!) : (url.searchParams.get('id') ?? '');
      if (!id) {
        const raw = await readBody(req);
        if (raw) {
          const body = JSON.parse(raw) as { id?: string };
          id = String(body.id ?? '').trim();
        }
      }
      if (!id) {
        sendJson(res, 400, {
          ok: false,
          code: ErrorCodes.VALIDATION,
          message: 'Channel id is required',
        });
        return true;
      }
      const deleted = deleteAlertChannel({ db: ctx.db, id });
      if (!deleted) {
        sendJson(res, 404, {
          ok: false,
          code: ErrorCodes.NOT_FOUND,
          message: `Alert channel not found: ${id}`,
        });
        return true;
      }
      ctx.audit.append({
        actor: user.username,
        action: 'monitoring.alert_channel.delete',
        resource: id,
        detail: {},
        ok: true,
      });
      sendJson(res, 200, { ok: true, deleted: true, id });
      return true;
    }

    if (method === 'POST' && sub === '/test') {
      const raw = await readBody(req);
      const body = JSON.parse(raw || '{}') as { channelId?: string; message?: string };
      const result = await sendTestAlert({
        db: ctx.db,
        dataDir: ctx.dataDir,
        channelId: body.channelId,
        message: body.message,
      });
      ctx.audit.append({
        actor: user.username,
        action: 'monitoring.alert_channel.test',
        resource: body.channelId ?? 'all',
        detail: { sent: result.sent, failed: result.failed },
        ok: result.ok,
      });
      sendJson(res, 200, result);
      return true;
    }

    if (method === 'POST' && sub === '/evaluate') {
      const result = await evaluateAndDispatchAlerts({
        db: ctx.db,
        host: ctx.host,
        dataDir: ctx.dataDir,
      });
      sendJson(res, 200, result);
      return true;
    }

    sendJson(res, 404, { ok: false, code: ErrorCodes.NOT_FOUND, message: 'Not found' });
    return true;
  } catch (e) {
    const err = e as { httpStatus?: number; code?: string; message?: string };
    sendJson(res, err.httpStatus ?? 500, {
      ok: false,
      code: err.code ?? ErrorCodes.INTERNAL,
      message: err.message ?? (e instanceof Error ? e.message : 'Alerting route failed'),
    });
    return true;
  }
}
