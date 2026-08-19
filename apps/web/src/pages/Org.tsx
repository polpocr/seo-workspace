import { FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api, currentRole } from '@/api';
import { Field } from '@/components/field';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function Org() {
  const [org, setOrg] = useState<{ name: string; crawlPageCap: number } | null>(null);
  const [users, setUsers] = useState<{
    members: { role: string; user: { email: string; name: string } }[];
    invites: { email: string; role: string; token: string; acceptedAt: string | null }[];
  } | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('editor');
  const [inviteUrl, setInviteUrl] = useState('');
  const [err, setErr] = useState('');
  const isAdmin = currentRole() === 'admin';

  useEffect(() => {
    api<{ name: string; crawlPageCap: number }>('/org')
      .then(setOrg)
      .catch((e) => setErr(e.message));
    if (isAdmin) {
      api<NonNullable<typeof users>>('/org/users')
        .then(setUsers)
        .catch((e) => setErr(e.message));
    }
  }, [isAdmin]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!org) return;
    setErr('');
    try {
      await api('/org', { method: 'PATCH', body: JSON.stringify(org) });
      toast.success('Guardado');
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Error');
    }
  }

  async function invite(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      const r = await api<{ url: string; emailed: boolean }>('/invites', {
        method: 'POST',
        body: JSON.stringify({ email, role }),
      });
      setInviteUrl(r.url);
      toast.success(r.emailed ? 'Invitación enviada' : 'Invitación creada — copia el enlace');
      api<NonNullable<typeof users>>('/org/users').then(setUsers);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Error');
    }
  }

  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader title="Organización" />
      {err ? <p className="text-destructive">{err}</p> : null}
      {!org ? (
        <Skeleton className="h-32" />
      ) : (
        <Card className="max-w-lg">
          <CardContent>
            <form className="grid gap-4" onSubmit={save}>
              <Field label="Nombre" htmlFor="org-name">
                <Input
                  id="org-name"
                  value={org.name}
                  onChange={(e) => setOrg({ ...org, name: e.target.value })}
                  disabled={!isAdmin}
                />
              </Field>
              <Field label="Tope de páginas por crawl" htmlFor="cap">
                <Input
                  id="cap"
                  type="number"
                  value={org.crawlPageCap}
                  disabled={!isAdmin}
                  onChange={(e) => setOrg({ ...org, crawlPageCap: Number(e.target.value) })}
                />
              </Field>
              {isAdmin ? <Button type="submit">Guardar</Button> : null}
            </form>
          </CardContent>
        </Card>
      )}
      {isAdmin ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Invitar</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={invite} className="flex flex-wrap items-end gap-2">
                <div className="min-w-48 flex-1">
                  <Field label="Email" htmlFor="invite-email">
                    <Input
                      id="invite-email"
                      placeholder="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </Field>
                </div>
                <div className="w-36">
                  <Field label="Rol">
                    <Select value={role} onValueChange={setRole}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="admin">admin</SelectItem>
                          <SelectItem value="editor">editor</SelectItem>
                          <SelectItem value="viewer">viewer</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
                <Button type="submit">Enviar invitación</Button>
              </form>
              {inviteUrl ? (
                <p className="mt-4 break-all">
                  Enlace: <code className="font-mono">{inviteUrl}</code>
                </p>
              ) : null}
            </CardContent>
          </Card>
          <Card className="gap-0 py-0">
            <CardHeader className="px-4 pt-4">
              <CardTitle>Miembros</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Rol</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(users?.members ?? []).map((m) => (
                    <TableRow key={m.user.email}>
                      <TableCell>{m.user.name}</TableCell>
                      <TableCell>{m.user.email}</TableCell>
                      <TableCell className="font-mono">{m.role}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <Card className="gap-0 py-0">
            <CardHeader className="px-4 pt-4">
              <CardTitle>Invitaciones pendientes</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Rol</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(users?.invites ?? []).map((i) => (
                    <TableRow key={i.token}>
                      <TableCell>{i.email}</TableCell>
                      <TableCell className="font-mono">{i.role}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
