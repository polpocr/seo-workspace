const TOKEN = 'seo_ws_token';

export function getToken() {
  return localStorage.getItem(TOKEN);
}

export function setToken(t: string | null) {
  if (t) localStorage.setItem(TOKEN, t);
  else localStorage.removeItem(TOKEN);
}

export function parseJwt(): { role?: string; email?: string; name?: string } | null {
  const t = getToken();
  if (!t) return null;
  try {
    return JSON.parse(atob(t.split('.')[1])) as { role?: string; email?: string; name?: string };
  } catch {
    return null;
  }
}

export function currentRole() {
  return parseJwt()?.role ?? '';
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('content-type') && init.body) headers.set('content-type', 'application/json');
  const tok = getToken();
  if (tok) headers.set('authorization', `Bearer ${tok}`);
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...init, headers });
  } catch {
    throw new Error('No hay conexión con el API. ¿Está corriendo `pnpm dev` (api en el puerto 3000)?');
  }
  if (res.status === 401) {
    setToken(null);
    if (!path.startsWith('/auth/login')) window.location.href = '/login';
  }
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = j.message ?? JSON.stringify(j);
      if (Array.isArray(msg)) msg = msg.join(', ');
    } catch {
      /* */
    }
    throw new Error(typeof msg === 'string' ? msg : 'Error');
  }
  if (res.headers.get('content-type')?.includes('text/csv')) return (await res.text()) as T;
  if (res.status === 204) return undefined as T;
  return res.json();
}
