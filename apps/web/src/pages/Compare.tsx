import { useEffect, useState } from 'react';
import { GitDiff } from '@phosphor-icons/react';
import { useParams } from 'react-router-dom';
import { api } from '@/api';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { ScoreMark } from '@/components/score-mark';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

type Run = { id: string; finishedAt: string | null; projectScore: number | null; status: string; createdAt: string };

export default function Compare() {
  const { siteId } = useParams();
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [err, setErr] = useState('');
  const [diff, setDiff] = useState<{
    scoreA: number | null;
    scoreB: number | null;
    issueCountA: number;
    issueCountB: number;
    addedUrls: string[];
    removedUrls: string[];
  } | null>(null);

  useEffect(() => {
    api<Run[]>(`/sites/${siteId}/crawls`)
      .then((list) => {
        const done = list.filter((r) => r.status === 'completed');
        setRuns(done);
        if (done.length >= 2) {
          setA(done[1].id);
          setB(done[0].id);
        }
      })
      .catch((e) => setErr(e.message));
  }, [siteId]);

  async function go() {
    setErr('');
    try {
      const r = await api<NonNullable<typeof diff>>(`/sites/${siteId}/crawls/compare?a=${a}&b=${b}`);
      setDiff(r);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error');
    }
  }

  const scoreDelta =
    diff && diff.scoreA != null && diff.scoreB != null ? diff.scoreB - diff.scoreA : null;
  const issueDelta = diff ? diff.issueCountB - diff.issueCountA : null;

  return (
    <div>
      <PageHeader title="Comparar crawls" description="Elige dos runs completados para ver score, incidencias y URLs." />
      {err ? <p className="mb-4 text-destructive">{err}</p> : null}
      {runs === null ? (
        <Skeleton className="h-10 w-full max-w-lg" />
      ) : runs.length < 2 ? (
        <EmptyState title="Hacen falta dos crawls completados" hint="Lanza otro crawl para poder comparar." icon={GitDiff} />
      ) : (
        <Card className="max-w-3xl">
          <CardContent className="flex flex-wrap items-end gap-2">
            <div className="min-w-56 flex-1">
              <p className="mb-1.5 text-[11px] tracking-wide text-muted-foreground uppercase">Anterior</p>
              <Select value={a} onValueChange={setA}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {runs.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {new Date(r.finishedAt ?? r.createdAt).toLocaleString()} ({r.projectScore ?? '-'})
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-56 flex-1">
              <p className="mb-1.5 text-[11px] tracking-wide text-muted-foreground uppercase">Reciente</p>
              <Select value={b} onValueChange={setB}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {runs.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {new Date(r.finishedAt ?? r.createdAt).toLocaleString()} ({r.projectScore ?? '-'})
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <Button disabled={!a || !b} onClick={go}>
              Comparar
            </Button>
          </CardContent>
        </Card>
      )}
      {diff ? (
        <div className="mt-6 grid gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardContent className="flex items-center justify-between gap-4">
                <ScoreMark value={diff.scoreB} size="lg" label="Score" hint={`${diff.scoreA ?? '-'} → ${diff.scoreB ?? '-'}`} />
                {scoreDelta != null ? (
                  <span className="font-mono text-2xl font-semibold tabular-nums">
                    {scoreDelta > 0 ? '+' : ''}
                    {scoreDelta}
                  </span>
                ) : null}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Incidencias</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-3xl font-semibold tabular-nums">
                  {diff.issueCountA} → {diff.issueCountB}
                </p>
                {issueDelta != null ? (
                  <p className="mt-1 text-muted-foreground">
                    {issueDelta > 0 ? '+' : ''}
                    {issueDelta} vs el run anterior
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>URLs nuevas ({diff.addedUrls.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {diff.addedUrls.length === 0 ? (
                  <p className="text-muted-foreground">Ninguna.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {diff.addedUrls.slice(0, 50).map((u) => (
                      <li key={u} className="break-all py-1.5 first:pt-0 last:pb-0">
                        {u}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>URLs desaparecidas ({diff.removedUrls.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {diff.removedUrls.length === 0 ? (
                  <p className="text-muted-foreground">Ninguna.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {diff.removedUrls.slice(0, 50).map((u) => (
                      <li key={u} className="break-all py-1.5 first:pt-0 last:pb-0">
                        {u}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}
