import { cn } from '@/lib/utils';

const levels = [
  { key: 'critical', label: 'crítica', bar: 'bg-severity-critical' },
  { key: 'high', label: 'alta', bar: 'bg-severity-high' },
  { key: 'medium', label: 'media', bar: 'bg-severity-medium' },
  { key: 'low', label: 'baja', bar: 'bg-severity-low' },
] as const;

export function SeverityStack({
  counts,
  className,
}: {
  counts?: Record<string, number>;
  className?: string;
}) {
  const nums = levels.map((l) => counts?.[l.key] ?? 0);
  const total = nums.reduce((a, b) => a + b, 0);

  return (
    <div className={cn('grid gap-3', className)}>
      <div className="flex h-2 overflow-hidden rounded-full bg-primary/10">
        {total === 0 ? (
          <div className="h-full w-full bg-primary/10" />
        ) : (
          levels.map((l, i) =>
            nums[i] ? (
              <div
                key={l.key}
                className={cn('h-full min-w-0', l.bar)}
                style={{ width: `${(nums[i] / total) * 100}%` }}
              />
            ) : null,
          )
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
        {levels.map((l, i) => (
          <div key={l.key} className="flex items-baseline justify-between gap-2">
            <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">{l.label}</dt>
            <dd className="font-mono font-semibold tabular-nums">{nums[i]}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
