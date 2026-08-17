import { cn } from '@/lib/utils';

const sizeMap = {
  sm: { box: 40, r: 18, stroke: 3, text: 'text-xs' },
  md: { box: 64, r: 28, stroke: 4, text: 'text-lg' },
  lg: { box: 96, r: 42, stroke: 6, text: 'text-2xl' },
} as const;

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const w = 128;
  const h = 40;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / span) * (h - 6) - 3;
      return `${x},${y}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className="text-primary">
      <polyline fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

export function ScoreMark({
  value,
  label,
  hint,
  size = 'lg',
  sparkline,
  className,
}: {
  value: number | null | undefined;
  label?: string;
  hint?: string;
  size?: keyof typeof sizeMap;
  sparkline?: number[];
  className?: string;
}) {
  const s = sizeMap[size];
  const n = value == null || Number.isNaN(value) ? null : Math.max(0, Math.min(100, value));
  const c = 2 * Math.PI * (s.r - s.stroke);
  const offset = n == null ? c : c * (1 - n / 100);
  const cx = s.box / 2;

  return (
    <div className={cn('flex items-center gap-4', className)}>
      <div
        className="relative shrink-0"
        style={{ width: s.box, height: s.box }}
        aria-label={n == null ? 'Sin score' : `Score ${n}`}
      >
        <svg width={s.box} height={s.box} className="-rotate-90" aria-hidden>
          <circle
            cx={cx}
            cy={cx}
            r={s.r - s.stroke}
            fill="none"
            className="text-primary/15"
            stroke="currentColor"
            strokeWidth={s.stroke}
          />
          <circle
            cx={cx}
            cy={cx}
            r={s.r - s.stroke}
            fill="none"
            className="text-primary"
            stroke="currentColor"
            strokeWidth={s.stroke}
            strokeDasharray={c}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span
          className={cn(
            'absolute inset-0 flex items-center justify-center font-mono font-semibold tabular-nums',
            s.text,
          )}
        >
          {n ?? '-'}
        </span>
      </div>
      {(label || hint || sparkline) && (
        <div className="min-w-0">
          {label ? (
            <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
          ) : null}
          {hint ? <div className="mt-0.5 text-muted-foreground">{hint}</div> : null}
          {sparkline && sparkline.length > 1 ? (
            <div className="mt-1">
              <Sparkline values={sparkline} />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
