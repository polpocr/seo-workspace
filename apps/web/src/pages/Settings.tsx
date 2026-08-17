import { FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useParams } from 'react-router-dom';
import { api } from '@/api';
import { Field } from '@/components/field';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';

type Site = {
  name: string;
  startUrl: string;
  brand: string;
  language: string;
  market: string;
  description: string;
  maxPages: number;
  respectRobots: boolean;
  includeSubdomains: boolean;
  includePaths: string[];
  excludePaths: string[];
  aiKeyConfigured: boolean;
};

export default function Settings() {
  const { siteId } = useParams();
  const [s, setS] = useState<Site | null>(null);
  const [aiApiKey, setAiApiKey] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    api<Site>(`/sites/${siteId}`)
      .then(setS)
      .catch((e) => setErr(e.message));
  }, [siteId]);

  async function save(body: Record<string, unknown>, ok = 'Guardado') {
    setErr('');
    try {
      const next = await api<Site>(`/sites/${siteId}`, { method: 'PATCH', body: JSON.stringify(body) });
      setS(next);
      setAiApiKey('');
      toast.success(ok);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Error');
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!s) return;
    await save({
      name: s.name,
      brand: s.brand,
      language: s.language,
      market: s.market,
      description: s.description,
      maxPages: s.maxPages,
      respectRobots: s.respectRobots,
      includeSubdomains: s.includeSubdomains,
      includePaths: s.includePaths,
      excludePaths: s.excludePaths,
      ...(aiApiKey.trim() ? { aiApiKey: aiApiKey.trim() } : {}),
    });
  }

  if (err && !s) return <p className="text-destructive">{err}</p>;
  if (!s) {
    return (
      <div className="grid max-w-lg gap-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  return (
    <div className="max-w-lg">
      <PageHeader title="Configuración del proyecto" description={s.startUrl} />
      <Card>
        <CardContent>
          <form onSubmit={onSubmit} className="grid gap-4">
            <Field label="Nombre" htmlFor="name">
              <Input id="name" value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} />
            </Field>
            <Field label="Marca" htmlFor="brand">
              <Input id="brand" value={s.brand} onChange={(e) => setS({ ...s, brand: e.target.value })} />
            </Field>
            <Field label="Idioma" htmlFor="language">
              <Input id="language" value={s.language} onChange={(e) => setS({ ...s, language: e.target.value })} />
            </Field>
            <Field label="Mercado" htmlFor="market">
              <Input id="market" value={s.market} onChange={(e) => setS({ ...s, market: e.target.value })} />
            </Field>
            <Field label="Descripción" htmlFor="description">
              <Textarea
                id="description"
                value={s.description}
                onChange={(e) => setS({ ...s, description: e.target.value })}
                rows={3}
              />
            </Field>
            <Field label="Máximo de páginas" htmlFor="maxPages">
              <Input
                id="maxPages"
                type="number"
                value={s.maxPages}
                onChange={(e) => setS({ ...s, maxPages: Number(e.target.value) })}
              />
            </Field>
            <div className="flex items-center gap-2">
              <Checkbox
                id="robots"
                checked={s.respectRobots}
                onCheckedChange={(v) => setS({ ...s, respectRobots: v === true })}
              />
              <Label htmlFor="robots">Respetar robots.txt</Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="subs"
                checked={s.includeSubdomains}
                onCheckedChange={(v) => setS({ ...s, includeSubdomains: v === true })}
              />
              <Label htmlFor="subs">Incluir subdominios</Label>
            </div>
            <Field label="Include paths" htmlFor="include" hint="Una por línea, prefijo">
              <Textarea
                id="include"
                value={(s.includePaths ?? []).join('\n')}
                onChange={(e) => setS({ ...s, includePaths: e.target.value.split('\n').filter(Boolean) })}
                rows={3}
              />
            </Field>
            <Field label="Exclude paths" htmlFor="exclude" error={err}>
              <Textarea
                id="exclude"
                value={(s.excludePaths ?? []).join('\n')}
                onChange={(e) => setS({ ...s, excludePaths: e.target.value.split('\n').filter(Boolean) })}
                rows={3}
              />
            </Field>
            <Field
              label="API key OpenAI"
              htmlFor="aiKey"
              hint="Se cifra en el servidor. El crawl la usa para ajustar GEO. Nunca se muestra de nuevo."
            >
              <div className="flex flex-wrap items-center gap-2">
                {s.aiKeyConfigured ? (
                  <Badge variant="secondary">Configurada</Badge>
                ) : (
                  <span className="text-muted-foreground">Sin key: GEO queda heurístico</span>
                )}
              </div>
              <Input
                id="aiKey"
                type="password"
                autoComplete="off"
                placeholder={s.aiKeyConfigured ? 'Pegar para reemplazar' : 'sk-…'}
                value={aiApiKey}
                onChange={(e) => setAiApiKey(e.target.value)}
              />
              {s.aiKeyConfigured ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => save({ aiApiKey: '' }, 'Key eliminada')}
                >
                  Quitar key
                </Button>
              ) : null}
            </Field>
            <Button type="submit">Guardar</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
