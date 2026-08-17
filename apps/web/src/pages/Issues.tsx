import { useEffect, useState } from 'react';
import { Warning } from '@phosphor-icons/react';
import { Link, useParams } from 'react-router-dom';
import { api, currentRole } from '@/api';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { SeverityBadge } from '@/components/severity-badge';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

type Issue = {
  id: string;
  code: string;
  severity: string;
  url: string;
  field: string;
  value: string;
  description: string;
  recommendation: string;
  status: string;
};

export default function Issues() {
  const { siteId } = useParams();
  const [data, setData] = useState<{
    items: Issue[];
    grouped: { code: string; count: number; severity: string }[];
  } | null>(null);
  const [err, setErr] = useState('');
  const canEdit = ['admin', 'editor'].includes(currentRole());

  function load() {
    return api<{ items: Issue[]; grouped: { code: string; count: number; severity: string }[] }>(
      `/sites/${siteId}/issues`,
    )
      .then(setData)
      .catch((e) => setErr(e.message));
  }
  useEffect(() => {
    load();
  }, [siteId]);

  async function setStatus(id: string, status: string) {
    await api(`/issues/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    await load();
  }

  return (
    <div>
      <PageHeader
        title="Incidencias"
        description="Snapshot del último crawl. Ignorar se guarda a nivel de sitio para el siguiente run."
      />
      {err ? <p className="mb-4 text-destructive">{err}</p> : null}
      {!data ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <>
          {(data.grouped ?? []).length > 0 ? (
            <div className="mb-4 flex flex-wrap gap-2">
              {(data.grouped ?? []).map((g) => (
                <span key={g.code} className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1">
                  <SeverityBadge severity={g.severity} />
                  <span className="font-mono text-xs tabular-nums">
                    {g.code} {g.count}
                  </span>
                </span>
              ))}
            </div>
          ) : null}
          {data.items.length === 0 ? (
            <EmptyState title="Sin incidencias" hint="Cuando haya un crawl completado, aparecen aquí." icon={Warning} />
          ) : (
            <Card className="gap-0 py-0">
              <CardContent className="px-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Código</TableHead>
                      <TableHead>URL</TableHead>
                      <TableHead>Evidencia</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.items.map((i) => (
                      <TableRow key={i.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <SeverityBadge severity={i.severity} />
                            <span className="font-mono">{i.code}</span>
                          </div>
                        </TableCell>
                        <TableCell className="max-w-xs whitespace-normal">
                          <Link to={`/sites/${siteId}/pages`} className="break-all">
                            {i.url}
                          </Link>
                        </TableCell>
                        <TableCell className="max-w-sm whitespace-normal">
                          {i.field} = {i.value || '(vacío)'}
                          <div className="text-muted-foreground">{i.recommendation}</div>
                        </TableCell>
                        <TableCell>
                          {canEdit ? (
                            <Select value={i.status} onValueChange={(v) => setStatus(i.id, v)}>
                              <SelectTrigger className="w-36">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectGroup>
                                  <SelectItem value="open">open</SelectItem>
                                  <SelectItem value="in_progress">in_progress</SelectItem>
                                  <SelectItem value="resolved">resolved</SelectItem>
                                  <SelectItem value="ignored">ignored</SelectItem>
                                </SelectGroup>
                              </SelectContent>
                            </Select>
                          ) : (
                            i.status
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
