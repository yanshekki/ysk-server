import { describe, expect, it } from 'vitest';
import { ApprovalQueue } from './approval.js';
import { ErrorCodes, YskError } from 'ysk-server-shared';

describe('ApprovalQueue', () => {
  it('requires approval before high-risk execute', () => {
    const q = new ApprovalQueue();
    expect(() => q.assertApproved(undefined, 'service.restart')).toThrow(YskError);
    try {
      q.assertApproved(undefined, 'service.restart');
    } catch (e) {
      expect((e as YskError).code).toBe(ErrorCodes.APPROVAL_REQUIRED);
    }
  });

  it('blocks pending and rejected; allows approved', () => {
    const q = new ApprovalQueue();
    const pending = q.request({
      action: 'fs.delete',
      risk: 'critical',
      requestedBy: 'admin',
      payload: { path: '/tmp/x' },
    });
    expect(pending.status).toBe('pending');
    expect(() => q.assertApproved(pending.id, 'fs.delete')).toThrow(/pending|等待/i);

    const approved = q.approve(pending.id, 'admin');
    expect(approved.status).toBe('approved');
    expect(() => q.assertApproved(pending.id, 'fs.delete')).not.toThrow();

    const other = q.request({
      action: 'pkg.remove',
      risk: 'critical',
      requestedBy: 'admin',
    });
    q.reject(other.id, 'admin');
    expect(() => q.assertApproved(other.id, 'pkg.remove')).toThrow(YskError);
  });

  it('marks executed after approve and blocks replay or arg tampering (SEC-02)', () => {
    const q = new ApprovalQueue();
    const r = q.request({
      action: 'fs.write',
      risk: 'medium',
      requestedBy: 'op',
      payload: { path: '/tmp/a.txt', content: 'ok' },
    });
    q.approve(r.id, 'admin');
    expect(() =>
      q.assertApproved(r.id, 'fs.write', { path: '/tmp/evil.txt', content: 'pwn' }),
    ).toThrow(YskError);
    const executed = q.consumeApproved(r.id, 'fs.write', {
      content: 'ok',
      path: '/tmp/a.txt',
    });
    expect(executed.status).toBe('executed');
    expect(() =>
      q.assertApproved(r.id, 'fs.write', { path: '/tmp/a.txt', content: 'ok' }),
    ).toThrow(YskError);
    expect(() =>
      q.consumeApproved(r.id, 'fs.write', { path: '/tmp/a.txt', content: 'ok' }),
    ).toThrow(YskError);
  });
});
