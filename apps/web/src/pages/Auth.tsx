import type { ReactNode } from 'react';
import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, setToken } from '@/api';
import { BrandMark } from '@/components/brand-mark';
import { Field } from '@/components/field';
import { NodeNetwork } from '@/components/node-network';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-background">
      <NodeNetwork className="fixed" />
      <header className="relative z-10 flex h-16 shrink-0 items-center justify-between px-6">
        <Link to="/login" className="no-underline">
          <BrandMark />
        </Link>
        <ThemeToggle />
      </header>
      <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 items-center px-6 py-12 md:py-16">
        <div className="w-full rounded-lg border border-border bg-card/80 p-8 shadow-(--shadow-elevated) backdrop-blur-sm">
          <BrandMark size="md" />
          <h2 className="font-heading mt-6 text-[28px] tracking-[-0.5px]">{title}</h2>
          <div className="mt-6">{children}</div>
        </div>
      </div>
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
      <p className="mb-4 text-muted-foreground">El acceso es por invitación. Revisa tu correo para el enlace.</p>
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
