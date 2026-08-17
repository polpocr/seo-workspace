import type { ReactNode } from 'react';
import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, setToken } from '@/api';
import { Field } from '@/components/field';
import { ScoreMark } from '@/components/score-mark';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex h-16 shrink-0 items-center justify-between px-6">
        <Link to="/login" className="flex items-center gap-2 no-underline">
          <span className="size-2.5 rounded-full bg-primary" />
          <span className="font-heading text-base tracking-tight">SEO Workspace</span>
        </Link>
        <ThemeToggle />
      </header>
      <div className="mx-auto grid w-full max-w-[1200px] flex-1 items-center gap-12 px-6 py-12 md:grid-cols-[7fr_5fr] md:py-16">
        <div>
          <h1 className="font-heading max-w-[12ch] text-4xl tracking-[-1px] md:text-6xl md:tracking-[-2px]">
            Auditoría on-page
          </h1>
          <p className="mt-4 max-w-[36ch] text-base text-muted-foreground">
            Scores heurísticos sobre el HTML. Sin ranking ni tráfico.
          </p>
          <div className="mt-10 max-w-sm rounded-xl border border-border bg-background p-6 shadow-(--shadow-card)">
            <ScoreMark
              value={72}
              size="lg"
              label="Score SEO"
              hint="Sello de ejemplo"
              sparkline={[61, 64, 68, 70, 72]}
            />
          </div>
        </div>
        <div className="rounded-lg bg-card p-8">
          <h2 className="font-heading text-[28px] tracking-[-0.5px]">{title}</h2>
          <div className="mt-6">{children}</div>
        </div>
      </div>
      <footer className="bg-surface-dark px-6 py-16 text-on-dark-soft">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <span className="font-heading text-on-dark">SEO Workspace</span>
          <p className="text-sm">Auditoría on-page. HTML, no ranking.</p>
        </div>
      </footer>
    </div>
  );
}

export function Login() {
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      const r = await api<{ token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(r.token);
      nav('/sites');
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Error');
    }
  }
  return (
    <AuthShell title="Entrar">
      <p className="mb-4 text-muted-foreground">El acceso es por invitación. El admin te pasa un enlace.</p>
      <form onSubmit={onSubmit} className="grid gap-4">
        <Field label="Email" htmlFor="email">
          <Input id="email" value={email} onChange={(e) => setEmail(e.target.value)} type="email" required />
        </Field>
        <Field label="Contraseña" htmlFor="password" error={err}>
          <Input
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            required
          />
        </Field>
        <Button type="submit">Entrar</Button>
      </form>
    </AuthShell>
  );
}

export function InviteAccept() {
  const { token } = useParams();
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      const r = await api<{ token: string }>('/auth/accept-invite', {
        method: 'POST',
        body: JSON.stringify({ token, name, password }),
      });
      setToken(r.token);
      nav('/sites');
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Error');
    }
  }
  return (
    <AuthShell title="Aceptar invitación">
      <form onSubmit={onSubmit} className="grid gap-4">
        <Field label="Nombre" htmlFor="name">
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Contraseña" htmlFor="invite-password" error={err}>
          <Input
            id="invite-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            required
          />
        </Field>
        <Button type="submit">Entrar</Button>
      </form>
    </AuthShell>
  );
}
