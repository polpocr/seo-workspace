import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, GlobeSimple } from '@phosphor-icons/react';
import { api } from '@/api';
import { EmptyState } from '@/components/empty-state';
import { Field } from '@/components/field';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';

type Site = { id: string; name: string; startUrl: string; normalizedHost: string };

export function Sites() {
  const [sites, setSites] = useState<Site[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api<Site[]>('/sites')
      .then(setSites)
      .catch((e) => setErr(e.message));
  }, []);
  return (
    <div>
      <PageHeader title="Proyectos">
        <Button asChild>
          <Link to="/sites/new">Nuevo proyecto</Link>
        </Button>
      </PageHeader>
      {err ? <p className="mb-4 text-destructive">{err}</p> : null}
      {sites === null ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : sites.length === 0 ? (
        <EmptyState title="Aún no hay proyectos" hint="Crea uno con una URL HTTP o HTTPS pública." icon={GlobeSimple} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {sites.map((s) => (
            <li key={s.id}>
              <Link to={`/sites/${s.id}`} className="group block no-underline">
                <Card className="transition-transform duration-150 ease-out group-hover:-translate-y-px group-hover:shadow-(--shadow-elevated)">
                  <CardContent className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-lg font-semibold tracking-tight">{s.name}</p>
                      <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">{s.startUrl}</p>
                    </div>
                    <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5" />
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SiteNew() {
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [startUrl, setUrl] = useState('https://');
  const [brand, setBrand] = useState('');
  const [language, setLang] = useState('es');
  const [market, setMarket] = useState('');
  const [description, setDesc] = useState('');
  const [maxPages, setMax] = useState(500);
  const [err, setErr] = useState('');
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      const s = await api<{ id: string }>('/sites', {
        method: 'POST',
        body: JSON.stringify({ name, startUrl, brand, language, market, description, maxPages }),
      });
      nav(`/sites/${s.id}`);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Error');
    }
  }
  return (
    <div className="max-w-lg">
      <PageHeader title="Nuevo proyecto" description="URL HTTP o HTTPS pública. El crawl no ejecuta JavaScript." />
      <Card>
        <CardContent>
          <form onSubmit={onSubmit} className="grid gap-4">
            <Field label="Nombre" htmlFor="name">
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
            <Field label="URL principal" htmlFor="startUrl" hint="HTTP o HTTPS pública">
              <Input id="startUrl" value={startUrl} onChange={(e) => setUrl(e.target.value)} required />
            </Field>
            <Field label="Marca" htmlFor="brand">
              <Input id="brand" value={brand} onChange={(e) => setBrand(e.target.value)} />
            </Field>
            <Field label="Idioma" htmlFor="language">
              <Input id="language" value={language} onChange={(e) => setLang(e.target.value)} />
            </Field>
            <Field label="País / mercado" htmlFor="market">
              <Input id="market" value={market} onChange={(e) => setMarket(e.target.value)} />
            </Field>
            <Field label="Descripción del negocio" htmlFor="description">
              <Textarea id="description" value={description} onChange={(e) => setDesc(e.target.value)} rows={3} />
            </Field>
            <Field
              label="Máximo de páginas por crawl"
              htmlFor="maxPages"
              hint="Tope 500 por defecto de org"
              error={err}
            >
              <Input
                id="maxPages"
                type="number"
                value={maxPages}
                onChange={(e) => setMax(Number(e.target.value))}
                min={1}
              />
            </Field>
            <Button type="submit">Crear</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
