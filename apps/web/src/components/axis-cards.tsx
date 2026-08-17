import { MagnifyingGlass, Robot, Stack, Warning } from '@phosphor-icons/react';
import { Card, CardContent } from '@/components/ui/card';

export type AxisSummary = {
  avgSeo: number | null;
  avgGeo: number | null;
  avgRich: number | null;
  attentionCount: number;
  pageCount?: number;
  geoLlmUsed?: boolean;
};

function AxisCard({
  label,
  hint,
  value,
  icon: Icon,
}: {
  label: string;
  hint: string;
  value: string;
  icon: typeof MagnifyingGlass;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
          <div className="mt-1 font-mono text-3xl font-semibold tabular-nums">{value}</div>
          <p className="mt-1 text-muted-foreground">{hint}</p>
        </div>
        <Icon className="size-5 shrink-0 text-muted-foreground" />
      </CardContent>
    </Card>
  );
}

export function AxisCards({ axes }: { axes: AxisSummary }) {
  const pages = axes.pageCount ?? 0;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <AxisCard
        label="SEO promedio"
        hint={pages ? `${pages} páginas rastreadas` : 'Sin crawl'}
        value={axes.avgSeo == null ? '—' : String(axes.avgSeo)}
        icon={MagnifyingGlass}
      />
      <AxisCard
        label="GEO"
        hint={axes.geoLlmUsed ? 'Heurística + OpenAI' : 'Preparación para motores IA'}
        value={axes.avgGeo == null ? '—' : String(axes.avgGeo)}
        icon={Robot}
      />
      <AxisCard
        label="Rich Results"
        hint="Elegibilidad de resultados enriquecidos"
        value={axes.avgRich == null ? '—' : String(axes.avgRich)}
        icon={Stack}
      />
      <AxisCard
        label="Requieren atención"
        hint="Score bajo en alguna dimensión"
        value={String(axes.attentionCount)}
        icon={Warning}
      />
    </div>
  );
}
