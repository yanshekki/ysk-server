import { useId } from 'react';

export interface SparklineProps {
  values: number[];
  /** Optional fixed max (defaults to max(100, peak)) */
  max?: number;
  tone?: 'blue' | 'ok' | 'warn' | 'danger';
  height?: number;
  ariaLabel?: string;
}

const TONE_STROKE: Record<NonNullable<SparklineProps['tone']>, string> = {
  blue: 'var(--brand-blue)',
  ok: 'var(--ok)',
  warn: 'var(--warn)',
  danger: 'var(--danger)',
};

export function Sparkline({
  values,
  max = 100,
  tone = 'blue',
  height = 38,
  ariaLabel,
}: SparklineProps) {
  const gradId = useId();
  const pts = values.length >= 2 ? values : values.length === 1 ? [values[0]!, values[0]!] : [0, 0];
  const w = 160;
  const h = height;
  const pad = 2;
  const ceiling = Math.max(max, ...pts, 1);

  const coords = pts.map((v, idx) => {
    const x = (idx / Math.max(1, pts.length - 1)) * w;
    const clamped = Math.max(0, Math.min(ceiling, Number.isFinite(v) ? v : 0));
    const y = h - pad - (clamped / ceiling) * (h - pad * 2);
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`)
    .join(' ');
  const areaPath = `${linePath} L${w},${h} L0,${h} Z`;
  const stroke = TONE_STROKE[tone];

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className="sparkline"
      role={ariaLabel ? 'img' : 'presentation'}
      aria-label={ariaLabel}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={0.26} />
          <stop offset="100%" stopColor={stroke} stopOpacity={0.01} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path d={linePath} fill="none" stroke={stroke} strokeWidth={1.85} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export interface MetricRingProps {
  percent: number;
  size?: number;
  tone?: 'blue' | 'ok' | 'warn' | 'danger';
}

export function MetricRing({ percent, size = 44, tone = 'ok' }: MetricRingProps) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const strokeWidth = 4.5;
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const dashOffset = c - (clamped / 100) * c;
  const color = TONE_STROKE[tone];

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="metric-ring" aria-hidden="true">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--border-color)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={dashOffset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}
