import type { ReactNode } from 'react';
import type { Icon } from '@phosphor-icons/react';
import {
  CheckCircle,
  Lightbulb,
  ListBullets,
  MagnifyingGlass,
  Pulse,
  Robot,
  TrendUp,
  Warning,
} from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export type OverallTone = 'empty' | 'critical' | 'warn' | 'ok' | 'good';

export type DashboardKpis = {
  avgSeo: number | null;
  avgGeo: number | null;
  geoLlmUsed?: boolean;
  latestRun: { finishedAt: string } | null;
  pageCount?: number;
  criticalCount: number;
  improvementsCount: number;
  openIssueCount: number;
  overallStatus: { label: string; tone: OverallTone };
  trend: { delta: number | null; scores: number[] };
};

function MiniSpark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const w = 72;
  const h = 24;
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
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className="mt-1 text-primary">
      <polyline fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

function KpiCard({
  label,
  hint,
  value,
  icon: Icon,
  to,
  valueClass,
  extra,
}: {
  label: string;
  hint: string;
  value: string;
  icon: Icon;
  to?: string;
  valueClass?: string;
  extra?: ReactNode;
}) {
  const body = (
    <CardContent className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
        <div className={cn('mt-1 font-semibold', valueClass ?? 'font-mono text-3xl tabular-nums')}>{value}</div>
        {extra}
        <p className="mt-1 text-muted-foreground">{hint}</p>
      </div>
      <Icon className="size-5 shrink-0 text-muted-foreground" />
    </CardContent>
  );
  if (!to) return <Card>{body}</Card>;
  return (
    <Card className="transition-colors hover:bg-muted/80">
      <Link to={to} className="block">
        {body}
      </Link>
    </Card>
  );
}

const toneClass: Record<OverallTone, string> = {
  empty: 'text-3xl text-muted-foreground',
  critical: 'text-3xl text-destructive',
  warn: 'text-3xl text-warning',
  ok: 'text-3xl',
  good: 'text-3xl text-success',
};

function crawlHint(iso?: string) {
  if (!iso) return 'Sin crawl';
  return new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDelta(n: number | null) {
  if (n == null) return '—';
  if (n > 0) return `+${n}`;
  return String(n);
}

export function KpiCards({ kpis, siteId }: { kpis: DashboardKpis; siteId: string }) {
  const pages = kpis.pageCount ?? 0;
  const hasPrev = kpis.trend.delta != null;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label="SEO Score"
        hint={crawlHint(kpis.latestRun?.finishedAt)}
        value={kpis.avgSeo == null ? '—' : String(kpis.avgSeo)}
        icon={MagnifyingGlass}
      />
      <KpiCard
        label="GEO Score"
        hint={kpis.geoLlmUsed ? 'Heurística + OpenAI' : 'Preparación para motores IA'}
        value={kpis.avgGeo == null ? '—' : String(kpis.avgGeo)}
        icon={Robot}
      />
      <KpiCard
        label="Estado general"
        hint={
          kpis.avgSeo == null || kpis.avgGeo == null
            ? 'Sin crawl'
            : `Media SEO+GEO ${Math.round((kpis.avgSeo + kpis.avgGeo) / 2)}`
        }
        value={kpis.overallStatus.label}
        icon={Pulse}
        valueClass={toneClass[kpis.overallStatus.tone]}
      />
      <KpiCard
        label="Tendencia"
        hint={hasPrev ? 'vs crawl anterior' : 'Hace falta otro crawl'}
        value={formatDelta(kpis.trend.delta)}
        icon={TrendUp}
        extra={<MiniSpark values={kpis.trend.scores} />}
      />
      <KpiCard
        label="Páginas auditadas"
        hint={pages ? 'Último crawl completado' : 'Sin crawl'}
        value={String(pages)}
        icon={ListBullets}
        to={`/sites/${siteId}/pages`}
      />
      <KpiCard
        label="Errores críticos"
        hint="Incidencias de severidad crítica"
        value={String(kpis.criticalCount)}
        icon={Warning}
        to={`/sites/${siteId}/issues`}
        valueClass={kpis.criticalCount ? 'font-mono text-3xl tabular-nums text-destructive' : undefined}
      />
      <KpiCard
        label="Mejoras implementadas"
        hint="vs crawl anterior"
        value={String(kpis.improvementsCount)}
        icon={CheckCircle}
      />
      <KpiCard
        label="Recomendaciones IA"
        hint="Incidencias abiertas"
        value={String(kpis.openIssueCount)}
        icon={Lightbulb}
        to={`/sites/${siteId}/issues`}
      />
    </div>
  );
}
