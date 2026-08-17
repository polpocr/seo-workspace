import { useEffect, useState } from 'react';
import { DownloadSimple, MagnifyingGlass } from '@phosphor-icons/react';
import { Link, useParams } from 'react-router-dom';
import { api, getToken, parseJwt } from '@/api';
import { KpiCards, type DashboardKpis } from '@/components/kpi-cards';
import { PageHeader } from '@/components/page-header';
import { SeverityBadge } from '@/components/severity-badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';

async function downloadCsv(path: string, filename: string) {
  const res = await fetch(`/api${path}`, {
    headers: { authorization: `Bearer ${getToken() ?? ''}` },
  });
  const blob = await res.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

type Dash = DashboardKpis & {
  site: { id: string; name: string; startUrl: string };
  latestRun: {
    id: string;
    finishedAt: string;
    projectScore: number | null;
    progressCrawled: number;
    scoreFormulaVersion: number;
  } | null;
  running: { id: string; status: string; progressCrawled: number; progressDiscovered: number } | null;
  worstPages?: { aggregate: number; page: { url: string; title: string } }[];
  topIssues?: { code: string; severity: string; count: number }[];
};

export default function Dashboard() {
  const { siteId } = useParams();
  const [d, setD] = useState<Dash | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const me = parseJwt();

  function load() {
    return api<Dash>(`/sites/${siteId}/dashboard`).then(setD);
  }

  useEffect(() => {
    load().catch((e) => setErr(e.message));
  }, [siteId]);

  useEffect(() => {
    if (!d?.running) return;
    const t = setInterval(() => {
      load().catch(() => {});
    }, 2000);
    return () => clearInterval(t);
  }, [d?.running, siteId]);

  async function crawl() {
    setBusy(true);
    setErr('');
    try {
      await api(`/sites/${siteId}/crawls`, { method: 'POST' });
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  const canRun = me?.role === 'admin' || me?.role === 'editor';
  const discovered = d?.running?.progressDiscovered ?? 0;
  const crawled = d?.running?.progressCrawled ?? 0;
  const pct = discovered ? Math.min(100, Math.round((crawled / discovered) * 100)) : 0;

  return (
    <div>
      <PageHeader title={d?.site.name ?? 'Proyecto'}>
        {canRun ? (
          <Button disabled={busy || !!d?.running} onClick={crawl}>
            <MagnifyingGlass data-icon="inline-start" />
            {d?.running ? 'Crawl en curso…' : 'Nuevo crawl'}
          </Button>
        ) : null}
        <Button
          variant="outline"
          type="button"
          onClick={() => downloadCsv(`/sites/${siteId}/export/pages.csv`, 'inventario.csv')}
        >
          <DownloadSimple data-icon="inline-start" />
          CSV inventario
        </Button>
        <Button
          variant="outline"
          type="button"
          onClick={() => downloadCsv(`/sites/${siteId}/export/issues.csv`, 'incidencias.csv')}
        >
          <DownloadSimple data-icon="inline-start" />
          CSV incidencias
        </Button>
      </PageHeader>
      {d?.running ? (
        <Card className="mb-6">
          <CardContent className="grid gap-2">
            <p className="text-muted-foreground">
              Rastreadas {crawled} / descubiertas {discovered} ({d.running.status})
            </p>
            <Progress value={pct} />
          </CardContent>
        </Card>
      ) : null}
      {err ? <p className="mb-4 text-destructive">{err}</p> : null}
      {!d ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <KpiCards kpis={d} siteId={siteId!} />
      )}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Peores URLs</CardTitle>
            <CardAction>
              <Button variant="link" size="sm" className="h-auto px-0" asChild>
                <Link to={`/sites/${siteId}/pages`}>Inventario</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {(d?.worstPages ?? []).length === 0 ? (
              <p className="text-muted-foreground">Sin datos todavía.</p>
            ) : (
              <ul className="divide-y divide-border">
                {(d?.worstPages ?? []).map((p) => (
                  <li key={p.page.url} className="flex items-baseline gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className="w-8 shrink-0 font-mono text-sm font-semibold tabular-nums">{p.aggregate}</span>
                    <span className="min-w-0 break-all">{p.page.url}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Problemas más frecuentes</CardTitle>
            <CardAction>
              <Button variant="link" size="sm" className="h-auto px-0" asChild>
                <Link to={`/sites/${siteId}/issues`}>Incidencias</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {(d?.topIssues ?? []).length === 0 ? (
              <p className="text-muted-foreground">Sin incidencias.</p>
            ) : (
              <ul className="divide-y divide-border">
                {(d?.topIssues ?? []).map((i) => (
                  <li key={i.code} className="flex items-center gap-2 py-2.5 first:pt-0 last:pb-0">
                    <SeverityBadge severity={i.severity} />
                    <span className="font-mono text-sm">
                      {i.code} ({i.count})
                    </span>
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
