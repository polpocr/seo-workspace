import { useEffect, useState } from 'react';
import { ArrowLeft, ListBullets, MagnifyingGlass } from '@phosphor-icons/react';
import { Link, useParams } from 'react-router-dom';
import { api } from '@/api';
import { AxisCards } from '@/components/axis-cards';
import { AxisPills } from '@/components/axis-pills';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { ScoreMark } from '@/components/score-mark';
import { SeverityBadge } from '@/components/severity-badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

type PublicScore = {
  seo: number;
  geo: number;
  rich: number;
  aggregate: number;
  breakdown?: { criterion: string; delta: number; source?: string }[];
  formulaVersion?: number;
  geoLlm?: boolean;
};

type PageRow = {
  id: string;
  url: string;
  httpStatus: number;
  title: string;
  indexable: boolean;
  pageType: string;
  depth: number;
  canonical: string;
  jsShell: boolean;
  wordCount: number;
  score: PublicScore | null;
  issues: { severity: string; code: string }[];
};

type DashAxes = {
  avgSeo: number | null;
  avgGeo: number | null;
  avgRich: number | null;
  attentionCount: number;
  pageCount?: number;
  geoLlmUsed?: boolean;
};

const healthPills = [
  { id: '', label: 'Todas' },
  { id: 'attention', label: 'Atención' },
  { id: 'healthy', label: 'Saludables' },
] as const;

export default function Inventory() {
  const { siteId } = useParams();
  const [search, setSearch] = useState('');
  const [health, setHealth] = useState('');
  const [data, setData] = useState<{ items: PageRow[]; total: number; runId: string | null } | null>(null);
  const [axes, setAxes] = useState<DashAxes | null>(null);
  const [err, setErr] = useState('');

  function load(q = search, h = health) {
    const qs = new URLSearchParams();
    if (q) qs.set('search', q);
    if (h) qs.set('health', h);
    return Promise.all([
      api<{ items: PageRow[]; total: number; runId: string | null }>(`/sites/${siteId}/pages?${qs}`),
      api<DashAxes>(`/sites/${siteId}/dashboard`),
    ])
      .then(([pages, dash]) => {
        setData(pages);
        setAxes(dash);
      })
      .catch((e) => setErr(e.message));
  }

  useEffect(() => {
    load();
  }, [siteId, health]);

  return (
    <div>
      <PageHeader
        title="Inventario"
        description="Del último crawl completado. Ejes SEO, GEO y RICH."
      />
      {axes ? (
        <div className="mb-6">
          <AxisCards axes={axes} />
        </div>
      ) : (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <form
          className="flex min-w-[16rem] flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <Input placeholder="Buscar URL o title" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button type="submit">
            <MagnifyingGlass data-icon="inline-start" />
            Filtrar
          </Button>
        </form>
        <div className="flex rounded-full bg-muted p-1.5">
          {healthPills.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`rounded-md px-3.5 py-2 text-sm font-medium ${
                health === p.id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
              }`}
              onClick={() => setHealth(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {err ? <p className="mb-4 text-destructive">{err}</p> : null}
      {!data ? (
        <Skeleton className="h-48 w-full" />
      ) : data.items.length === 0 ? (
        <EmptyState title="Sin páginas" hint="Lanza un crawl desde el dashboard." icon={ListBullets} />
      ) : (
        <Card className="gap-0 py-0">
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Página</TableHead>
                  <TableHead>Salud</TableHead>
                  <TableHead>HTTP</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="max-w-md whitespace-normal">
                      <Link to={`/sites/${siteId}/pages/${p.id}`} className="break-all">
                        {p.title || p.url}
                      </Link>
                      {p.jsShell ? (
                        <div className="text-muted-foreground">HTML casi vacío (el crawl no ejecuta JS)</div>
                      ) : null}
                      <div className="font-mono text-[11px] text-muted-foreground">{p.url}</div>
                    </TableCell>
                    <TableCell>
                      {p.score ? (
                        <AxisPills seo={p.score.seo} geo={p.score.geo} rich={p.score.rich} />
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="font-mono tabular-nums">{p.httpStatus}</TableCell>
                    <TableCell>{p.pageType}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon-sm" asChild>
                        <Link to={`/sites/${siteId}/pages/${p.id}`} aria-label="Auditoría">
                          <MagnifyingGlass />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
          <CardFooter className="text-muted-foreground">{data.total} URLs</CardFooter>
        </Card>
      )}
    </div>
  );
}

type Detail = {
  url: string;
  finalUrl: string;
  httpStatus: number;
  title: string;
  metaDescription: string;
  canonical: string;
  h1: string[];
  wordCount: number;
  jsShell: boolean;
  visibleText: string;
  redirectChain: string[];
  score: PublicScore | null;
  issues: {
    id: string;
    code: string;
    severity: string;
    field: string;
    value: string;
    description: string;
    recommendation: string;
    example: string;
    status: string;
  }[];
};

export function PageDetail() {
  const { siteId, pageId } = useParams();
  const [p, setP] = useState<Detail | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api<Detail>(`/sites/${siteId}/pages/${pageId}`)
      .then(setP)
      .catch((e) => setErr(e.message));
  }, [siteId, pageId]);
  if (err) return <p className="text-destructive">{err}</p>;
  if (!p) {
    return (
      <div className="grid gap-3">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  return (
    <div>
      <Button variant="ghost" size="sm" className="mb-3 -ml-2" asChild>
        <Link to={`/sites/${siteId}/pages`}>
          <ArrowLeft data-icon="inline-start" />
          Inventario
        </Link>
      </Button>
      <h1 className="break-all text-2xl md:text-3xl">{p.url}</h1>
      {p.jsShell ? (
        <Alert variant="destructive" className="mt-4">
          <AlertDescription>
            El HTML de respuesta tiene poco texto visible. El crawl HTTP no ejecuta JavaScript; un SPA puede
            parecer vacío. El diagnóstico con navegador no está en este corte.
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card>
          <CardContent className="flex flex-wrap items-end gap-8">
            <ScoreMark value={p.score?.aggregate} size="lg" label="Agregado" />
            <ScoreMark value={p.score?.seo} size="md" label="SEO" />
            <ScoreMark
              value={p.score?.geo}
              size="md"
              label="GEO"
              hint={p.score?.geoLlm ? 'Heurística + IA' : 'Heurística'}
            />
            <ScoreMark value={p.score?.rich} size="md" label="Rich Results" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Señal HTTP</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">HTTP</dt>
                <dd className="font-mono tabular-nums">{p.httpStatus}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Palabras</dt>
                <dd className="font-mono tabular-nums">{p.wordCount}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Canonical</dt>
                <dd className="mt-0.5 break-all font-mono text-[11px]">{p.canonical || '-'}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Snippet</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div>
            <div className="text-[11px] tracking-wide text-muted-foreground uppercase">title</div>
            <p className="mt-0.5">{p.title || '(vacío)'}</p>
          </div>
          <div>
            <div className="text-[11px] tracking-wide text-muted-foreground uppercase">description</div>
            <p className="mt-0.5 text-pretty">{p.metaDescription || '(vacío)'}</p>
          </div>
          <div>
            <div className="text-[11px] tracking-wide text-muted-foreground uppercase">H1</div>
            <p className="mt-0.5">{p.h1.join(' | ') || '(vacío)'}</p>
          </div>
          {p.redirectChain?.length ? (
            <div>
              <div className="text-[11px] tracking-wide text-muted-foreground uppercase">redirects</div>
              <p className="mt-0.5 break-all font-mono text-[11px]">{p.redirectChain.join(' → ')}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Puntos descontados (fórmula v{p.score?.formulaVersion ?? 1})</CardTitle>
          </CardHeader>
          <CardContent>
            {(p.score?.breakdown ?? []).length === 0 ? (
              <p className="text-muted-foreground">Sin descuentos.</p>
            ) : (
              <ul className="divide-y divide-border">
                {(p.score?.breakdown ?? []).map((b, i) => (
                  <li key={i} className="flex justify-between gap-4 py-2 first:pt-0 last:pb-0">
                    <span>
                      {b.criterion}
                      {b.source ? (
                        <span className="ml-2 font-mono text-[11px] text-muted-foreground">{b.source}</span>
                      ) : null}
                    </span>
                    <span className="font-mono tabular-nums">{b.delta}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Incidencias</CardTitle>
          </CardHeader>
          <CardContent>
            {p.issues.length === 0 ? (
              <p className="text-muted-foreground">Sin incidencias en esta URL.</p>
            ) : (
              <ul className="grid gap-4">
                {p.issues.map((i) => (
                  <li key={i.id} className="border-t border-border pt-4 first:border-t-0 first:pt-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={i.severity} />
                      <strong className="font-mono">{i.code}</strong>
                      <span className="text-muted-foreground">({i.status})</span>
                    </div>
                    <p>
                      Evidencia: {i.field} = {i.value || '(vacío)'} (fuente http)
                    </p>
                    <p>{i.description}</p>
                    <p>
                      <strong>Recomendación:</strong> {i.recommendation}
                    </p>
                    <p className="text-muted-foreground">{i.example}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
