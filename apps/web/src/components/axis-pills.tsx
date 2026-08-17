import { cn } from '@/lib/utils';

function tone(n: number) {
  if (n >= 70) return 'bg-success/10 text-success';
  if (n >= 60) return 'bg-warning/10 text-warning';
  return 'bg-destructive/10 text-destructive';
}

function Pill({ label, value }: { label: string; value: number }) {
  return (
    <span
      className={cn(
        'inline-flex items-baseline gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums',
        tone(value),
      )}
    >
      <span className="font-sans text-[10px] font-medium tracking-wide uppercase">{label}</span>
      {value}
    </span>
  );
}

export function AxisPills({ seo, geo, rich }: { seo: number; geo: number; rich: number }) {
  return (
    <div className="flex flex-wrap gap-1">
      <Pill label="SEO" value={seo} />
      <Pill label="GEO" value={geo} />
      <Pill label="RICH" value={rich} />
    </div>
  );
}
