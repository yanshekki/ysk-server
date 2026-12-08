/**
 * Persist AI tasks and execute approved steps through the secure tool gate.
 */

import type { YskDatabase } from '../db/database.js';
import type { Allowlist } from '../security/allowlist.js';
import type { ApprovalQueue } from '../security/approval.js';
import type { HostExecutor } from '../host/executor.js';
import type { AuditRepository } from '../repositories/audit-repo.js';
import type { ProtectionState } from './protection.js';
import type { SystemRole } from 'ysk-server-shared';
import { ErrorCodes, YskError, tl} from 'ysk-server-shared';
import {
  approveTaskSteps,
  createAiTask,
  enrichPlanWithLlm,
  type AiTask,
  type TaskStore,
} from '../skills/task-planner.js';
import { executeToolCall } from '../security/tool-executor.js';
import type { LlmGateway } from '../llm/gateway.js';

class DbTaskStore implements TaskStore {
  constructor(private readonly db: YskDatabase) {}
  save(task: AiTask): void {
    const list = this.db.snapshot.ai_tasks as unknown as AiTask[];
    const i = list.findIndex((t) => t.id === task.id);
    if (i >= 0) list[i] = task;
    else list.unshift(task);
    this.db.persist();
  }
  get(id: string): AiTask | undefined {
    return (this.db.snapshot.ai_tasks as unknown as AiTask[]).find((t) => t.id === id);
  }
  list(): AiTask[] {
    return (this.db.snapshot.ai_tasks as unknown as AiTask[]).map((t) => ({
      ...t,
      steps: t.steps.map((s) => ({ ...s })),
    }));
  }
}

export class AiTaskService {
  private readonly store: DbTaskStore;

  constructor(
    db: YskDatabase,
    private readonly allowlist: Allowlist,
    private readonly approvals: ApprovalQueue,
    private readonly host: HostExecutor,
    private readonly audit: AuditRepository,
    private readonly llm: LlmGateway,
    private readonly getProtection: () => ProtectionState,
  ) {
    this.store = new DbTaskStore(db);
  }

  list(): AiTask[] {
    return this.store.list();
  }

  get(id: string): AiTask {
    const t = this.store.get(id);
    if (!t) throw new YskError(ErrorCodes.NOT_FOUND, tl('notes.auto.t0500', { v0: (id) }), { httpStatus: 404 });
    return t;
  }

  async create(prompt: string, actor: string, enrich = true): Promise<AiTask> {
    let task = createAiTask({
      prompt,
      actor,
      allowlist: this.allowlist,
      store: this.store,
    });
    if (enrich) {
      task = await enrichPlanWithLlm(task, this.llm);
      this.store.save(task);
    }
    this.audit.append({
      actor,
      action: 'ai.task.create',
      resource: task.id,
      detail: { prompt, steps: task.steps.map((s) => s.tool) },
      ok: true,
    });
    return task;
  }

  approve(id: string, actor: string): AiTask {
    const task = this.get(id);
    const updated = approveTaskSteps(task, this.store);
    this.audit.append({
      actor,
      action: 'ai.task.approve',
      resource: id,
      detail: {},
      ok: true,
    });
    return updated;
  }

  /** Cancel a planned/running task — mark remaining steps skipped. */
  cancel(id: string, actor: string): AiTask {
    const task = this.get(id);
    if (task.status === 'completed' || task.status === 'cancelled') {
      return task;
    }
    for (const step of task.steps) {
      if (step.status === 'planned' || step.status === 'approved') {
        step.status = 'skipped';
        step.error = 'cancelled by operator';
      }
    }
    task.status = 'cancelled';
    task.updated_at = new Date().toISOString();
    this.store.save(task);
    this.audit.append({
      actor,
      action: 'ai.task.cancel',
      resource: id,
      detail: {},
      ok: true,
    });
    return task;
  }

  /** Reject a single step (supervised). */
  rejectStep(id: string, stepId: string, actor: string): AiTask {
    const task = this.get(id);
    const step = task.steps.find((s) => s.id === stepId);
    if (!step) {
      throw new YskError(ErrorCodes.NOT_FOUND, tl('notes.auto.n0864'), { httpStatus: 404 });
    }
    step.status = 'rejected';
    step.error = `rejected by ${actor}`;
    task.updated_at = new Date().toISOString();
    this.store.save(task);
    this.audit.append({
      actor,
      action: 'ai.task.reject_step',
      resource: id,
      detail: { stepId },
      ok: true,
    });
    return task;
  }

  /**
   * Execute approved (or non-approval) steps via real tool executor.
   * High / critical risk steps are never auto-self-approved unless explicitly authorized
   * via `opts.authorizeHighRisk` or a pre-approved `ApprovalQueue` ID in `opts.approvalIds`.
   */
  async execute(
    id: string,
    actor: string,
    roles: SystemRole[],
    opts?: {
      authorizeHighRisk?: boolean;
      approvalIds?: Record<string, string>;
    },
  ): Promise<AiTask> {
    const task = this.get(id);
    task.status = 'running';
    this.store.save(task);

    for (const step of task.steps) {
      if (step.status === 'rejected' || step.status === 'skipped') continue;
      const isHighOrCritical = step.risk === 'high' || step.risk === 'critical';
      // auto-approve low risk planned steps for execution path (never high/critical)
      if (step.status === 'planned' && !step.requiresApproval && !isHighOrCritical) {
        step.status = 'approved';
      }
      if (step.status !== 'approved' && step.status !== 'planned') continue;
      if ((step.requiresApproval || isHighOrCritical) && step.status !== 'approved') {
        step.status = 'skipped';
        step.error = 'requires human approval — call approve first';
        continue;
      }

      try {
        let approvalId: string | undefined =
          opts?.approvalIds?.[step.id] ?? (step as { approvalId?: string }).approvalId;
        if (!approvalId && step.requiresApproval) {
          if (isHighOrCritical && opts?.authorizeHighRisk !== true) {
            // Do NOT auto-self-approve high/critical steps unless explicitly authorized
            const pending = this.approvals.request({
              action: step.tool,
              risk: step.risk,
              requestedBy: actor,
              payload: step.args,
            });
            (step as { approvalId?: string }).approvalId = pending.id;
            step.status = 'failed';
            step.error = `high/critical step requires explicit approval (approvalId=${pending.id})`;
            step.result = { status: 'pending_approval', approvalId: pending.id };
            continue;
          }
          // Medium/low task-approved step (or explicitly authorized high-risk)
          const pending = this.approvals.request({
            action: step.tool,
            risk: step.risk,
            requestedBy: actor,
            payload: step.args,
          });
          this.approvals.approve(pending.id, actor);
          approvalId = pending.id;
        }
        const result = await executeToolCall(
          { tool: step.tool, args: step.args },
          {
            allowlist: this.allowlist,
            approvals: this.approvals,
            actor,
            roles,
            host: this.host,
            audit: this.audit,
            protection: this.getProtection(),
          },
          approvalId,
        );
        if (!result.allowed) {
          step.status = 'failed';
          step.error = result.denialReason;
        } else if (
          result.requiresApproval &&
          (!result.result || (result.result as { status?: string }).status === 'pending_approval')
        ) {
          step.status = 'failed';
          step.error = 'approval still required';
          step.result = result.result;
        } else {
          step.status = 'executed';
          step.result = result.result;
        }
      } catch (e) {
        step.status = 'failed';
        step.error = e instanceof Error ? e.message : String(e);
      }
    }

    const failed = task.steps.some((s) => s.status === 'failed');
    task.status = failed ? 'failed' : 'completed';
    task.updated_at = new Date().toISOString();
    this.store.save(task);
    this.audit.append({
      actor,
      action: 'ai.task.execute',
      resource: id,
      detail: { status: task.status },
      ok: !failed,
    });
    return task;
  }
}
