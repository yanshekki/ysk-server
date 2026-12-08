/**
 * Compact one-line page status strip (used by FeaturePageLayout).
 * Pages should not import this directly — pass `status` to FeaturePageLayout.
 */
import type { ReactNode } from 'react';
import { Badge, type BadgeTone } from './Badge';

export type PageStatusChip = {
  label: string;
  value: ReactNode;
  tone?: BadgeTone;
  hint?: string;
};

export type PageStatusBarProps = {
  pill?: { label: string; tone?: 'ok' | 'warn' | 'danger' | 'neutral' };
  chips?: PageStatusChip[];
  note?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

function pillToBadge(tone?: string): BadgeTone {
  if (tone === 'ok') return 'ok';
  if (tone === 'warn') return 'warn';
  if (tone === 'danger') return 'danger';
  return 'neutral';
}

export function PageStatusBar({
  pill,
  chips,
  note,
  actions,
  className }: PageStatusBarProps) {
  const pillNorm = pill?.label ? pill.label.trim().toLowerCase() : '';
  const seenChips = new Set<string>();
  const rawChips = chips ?? [];
  const list = rawChips
    .filter((c, index) => {
      const labNorm = c.label.trim().toLowerCase();
      const valStr =
        typeof c.value === 'string' || typeof c.value === 'number'
          ? String(c.value).trim()
          : null;
      const valNorm = valStr?.toLowerCase() ?? null;
      if (pillNorm && pillNorm !== '…') {
        if (valNorm && valNorm === pillNorm) return false;
        if (labNorm === pillNorm && (valNorm === '…' || valNorm === '' || valNorm === pillNorm)) {
          return false;
        }
        // Drop leading total-count chip when lead pill already states that exact single count (e.g. "2 位用戶" + "用戶 2")
        if (
          index === 0 &&
          rawChips.length > 1 &&
          typeof c.value === 'number' &&
          !pillNorm.includes('/') &&
          new RegExp(`(^|\\D)${c.value}(\\D|$)`).test(pillNorm)
        ) {
          return false;
        }
      }
      if (valNorm !== null) {
        const pairKey = `${labNorm}::${valNorm}`;
        if (seenChips.has(pairKey)) return false;
        seenChips.add(pairKey);
      }
      return true;
    })
    .slice(0, 8);
  return (
    <div
      className={['page-status', className].filter(Boolean).join(' ')}
      role="status"
    >
      {pill ? (
        <Badge tone={pillToBadge(pill.tone)} className="page-status__pill">
          {pill.label}
        </Badge>
      ) : null}
      {list.length > 0 ? (
        <ul className="page-status__chips">
          {list.map((c) => (
            <li key={c.label} className="page-status__chip" title={c.hint}>
              <span className="page-status__chip-lab">{c.label}</span>
              {c.tone ? (
                <Badge tone={c.tone}>{c.value}</Badge>
              ) : (
                <strong className="page-status__chip-val">{c.value}</strong>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {note ? <div className="page-status__note">{note}</div> : null}
      <div className="page-status__grow" />
      {actions ? <div className="page-status__actions">{actions}</div> : null}
    </div>
  );
}
