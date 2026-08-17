import { useEffect, useState, type ReactNode } from 'react';
import {
  Buildings,
  Folders,
  GearSix,
  GitDiff,
  ListBullets,
  SignOut,
  SquaresFour,
  Warning,
} from '@phosphor-icons/react';
import { NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, setToken } from '@/api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
} from '@/components/ui/sidebar';

function Item({
  to,
  icon,
  label,
  active,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  active: boolean;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active}>
        <NavLink to={to}>
          {icon}
          <span>{label}</span>
        </NavLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

const titles: { test: (path: string, siteId?: string) => boolean; label: string }[] = [
  { test: (p) => p === '/sites' || p === '/sites/new', label: 'Proyectos' },
  { test: (p, id) => !!id && p === `/sites/${id}`, label: 'Dashboard' },
  { test: (p, id) => !!id && p.startsWith(`/sites/${id}/pages`), label: 'Inventario' },
  { test: (p, id) => !!id && p.startsWith(`/sites/${id}/issues`), label: 'Incidencias' },
  { test: (p, id) => !!id && p.startsWith(`/sites/${id}/compare`), label: 'Comparar' },
  { test: (p, id) => !!id && p.startsWith(`/sites/${id}/settings`), label: 'Proyecto' },
  { test: (p) => p.startsWith('/org'), label: 'Organización' },
];

export default function Layout() {
  const { siteId } = useParams();
  const loc = useLocation();
  const nav = useNavigate();
  const path = loc.pathname;
  const [siteName, setSiteName] = useState<string | null>(null);
  const section = titles.find((t) => t.test(path, siteId))?.label;

  useEffect(() => {
    if (!siteId) {
      setSiteName(null);
      return;
    }
    api<{ name: string }>(`/sites/${siteId}`)
      .then((s) => setSiteName(s.name))
      .catch(() => setSiteName(null));
  }, [siteId]);

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader className="h-16 justify-center px-4">
          <NavLink to="/sites" className="flex items-center gap-2 no-underline">
            <span className="size-2.5 shrink-0 rounded-full bg-primary" />
            <span className="font-heading text-base tracking-tight">SEO Workspace</span>
          </NavLink>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Espacio</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <Item
                  to="/sites"
                  label="Proyectos"
                  icon={<Folders weight={path.startsWith('/sites') && !siteId ? 'fill' : 'regular'} />}
                  active={path === '/sites' || path === '/sites/new'}
                />
                <Item
                  to="/org"
                  label="Organización"
                  icon={<Buildings weight={path.startsWith('/org') ? 'fill' : 'regular'} />}
                  active={path.startsWith('/org')}
                />
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {siteId ? (
            <SidebarGroup>
              <SidebarGroupLabel>{siteName ?? 'Auditoría'}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <Item
                    to={`/sites/${siteId}`}
                    label="Dashboard"
                    icon={<SquaresFour weight={path === `/sites/${siteId}` ? 'fill' : 'regular'} />}
                    active={path === `/sites/${siteId}`}
                  />
                  <Item
                    to={`/sites/${siteId}/pages`}
                    label="Inventario"
                    icon={<ListBullets weight={path.startsWith(`/sites/${siteId}/pages`) ? 'fill' : 'regular'} />}
                    active={path.startsWith(`/sites/${siteId}/pages`)}
                  />
                  <Item
                    to={`/sites/${siteId}/issues`}
                    label="Incidencias"
                    icon={<Warning weight={path.startsWith(`/sites/${siteId}/issues`) ? 'fill' : 'regular'} />}
                    active={path.startsWith(`/sites/${siteId}/issues`)}
                  />
                  <Item
                    to={`/sites/${siteId}/compare`}
                    label="Comparar"
                    icon={<GitDiff weight={path.startsWith(`/sites/${siteId}/compare`) ? 'fill' : 'regular'} />}
                    active={path.startsWith(`/sites/${siteId}/compare`)}
                  />
                  <Item
                    to={`/sites/${siteId}/settings`}
                    label="Proyecto"
                    icon={<GearSix weight={path.startsWith(`/sites/${siteId}/settings`) ? 'fill' : 'regular'} />}
                    active={path.startsWith(`/sites/${siteId}/settings`)}
                  />
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ) : null}
        </SidebarContent>
        <SidebarFooter className="gap-2 p-3">
          <SidebarSeparator />
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => {
              setToken(null);
              nav('/login');
            }}
          >
            <SignOut weight="regular" />
            Salir
          </Button>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-3 border-b px-4">
          <SidebarTrigger />
          {section ? (
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{section}</p>
              {siteName ? <p className="truncate text-[13px] text-muted-foreground">{siteName}</p> : null}
            </div>
          ) : null}
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>
        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
