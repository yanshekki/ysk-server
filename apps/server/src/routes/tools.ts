/**
 * HTTP routes — extracted from http-server (Wave2 R2). Behaviour preserved.
 */
import { mkdirSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import {
  type ResourceScope,
  type SystemRole,
} from 'ysk-server-shared';
import {
  checkRbac,
  executeToolCall,
} from 'ysk-server-core';
import type { AppContext } from '../app-context.js';
import {
  getBearer,
  readBody,
  sendJson,
} from '../http/util.js';

export async function handleToolsRoutes(
  ctx: AppContext,
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
): Promise<boolean> {
      if (method === 'POST' && url.pathname === '/api/v1/tools/execute') {
        const user = ctx.auth.authenticate(getBearer(req));
        const raw = await readBody(req);
        const data = JSON.parse(raw || '{}') as {
          tool?: string;
          args?: Record<string, unknown>;
          dryRun?: boolean;
          approvalId?: string;
          scope?: ResourceScope;
        };
        const workspaceDir = join(ctx.dataDir, 'workspace');
        mkdirSync(workspaceDir, { recursive: true });
        const { effectiveCaps } = await import('../http/rbac-guard.js');
        const caps = new Set(effectiveCaps(ctx, user));
        const canAllProjects = user.roles.includes('admin') || caps.has('projects.write');
        const projectHomes: string[] = [];
        for (const p of ctx.db.snapshot.projects ?? []) {
          const home = String((p as { home_dir?: string }).home_dir ?? '').trim();
          if (!home) continue;
          const owner = String((p as { owner_user_id?: string }).owner_user_id ?? '');
          if (canAllProjects || owner === user.id) projectHomes.push(home);
        }
        const result = await executeToolCall(
          {
            tool: data.tool ?? '',
            args: data.args ?? {},
            dryRun: data.dryRun,
            scope: data.scope,
          },
          {
            allowlist: ctx.allowlist,
            approvals: ctx.approvals,
            actor: user.username,
            roles: user.roles as SystemRole[],
            scope: data.scope,
            protection: ctx.protection,
            host: ctx.host,
            audit: ctx.audit,
            dataDir: workspaceDir,
            fsRoots: [workspaceDir, '/tmp', ...projectHomes],
          },
          data.approvalId,
        );
        sendJson(res, 200, result);
        return true;
      }
      if (method === 'GET' && url.pathname === '/api/v1/tools') {
        ctx.auth.authenticate(getBearer(req));
        sendJson(res, 200, { items: ctx.allowlist.list() });
        return true;
      }
      if (method === 'POST' && url.pathname === '/api/v1/rbac/check') {
        const raw = await readBody(req);
        const data = JSON.parse(raw || '{}') as {
          role?: string;
          scope?: { kind: string; id?: string };
          level?: string;
        };
        const decision = checkRbac(
          data.role as 'admin',
          (data.scope as { kind: 'global' }) ?? { kind: 'global' },
          (data.level as 'read') ?? 'read',
        );
        sendJson(res, 200, decision);
        return true;
      }
      if (method === 'GET' && url.pathname === '/api/v1/approvals') {
        ctx.auth.authenticate(getBearer(req));
        const status = url.searchParams.get('status') as 'pending' | null;
        sendJson(res, 200, {
          items: status ? ctx.approvals.list(status) : ctx.approvals.list(),
        });
        return true;
      }
      if (
        method === 'POST' &&
        url.pathname.startsWith('/api/v1/approvals/') &&
        url.pathname.endsWith('/approve')
      ) {
        const user = ctx.auth.authenticate(getBearer(req));
        const id = url.pathname.split('/')[4];
        const record = ctx.approvals.approve(id, user.username);
        ctx.audit.append({
          actor: user.username,
          action: 'approval.approve',
          resource: id,
          detail: record,
          ok: true,
        });
        sendJson(res, 200, record);
        return true;
      }
      if (
        method === 'POST' &&
        url.pathname.startsWith('/api/v1/approvals/') &&
        url.pathname.endsWith('/reject')
      ) {
        const user = ctx.auth.authenticate(getBearer(req));
        const id = url.pathname.split('/')[4];
        const record = ctx.approvals.reject(id, user.username);
        sendJson(res, 200, record);
        return true;
      }
  return false;
}
