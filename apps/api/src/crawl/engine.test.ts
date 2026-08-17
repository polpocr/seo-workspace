import assert from 'node:assert/strict';
import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { after, before, test } from 'node:test';
import { assertPublicUrl, SsrfError } from './ssrf';
import { runCrawl } from './engine';
import { classifyPageType, extractHtml } from './extract';
import { auditPages, AuditPage, markReachableFromHome } from './auditor';
import { DEFAULT_CRAWL } from './types';

test('SSRF rechaza loopback', async () => {
  await assert.rejects(() => assertPublicUrl('http://127.0.0.1/'), SsrfError);
  await assert.rejects(() => assertPublicUrl('http://localhost/'), SsrfError);
  await assert.rejects(() => assertPublicUrl('file:///etc/passwd'), SsrfError);
});

const lorem =
  'El crawl HTTP extrae título descripción encabezados y texto visible para auditar sitios públicos sin analítica. '.repeat(
    8,
  );

function html(opts: { title?: string; h1?: string; desc?: string; body: string; links?: string[] }) {
  const links = (opts.links ?? []).map((h) => `<a href="${h}">${h}</a>`).join(' ');
  return `<!doctype html><html lang="es"><head>
    ${opts.title != null ? `<title>${opts.title}</title>` : ''}
    ${opts.desc != null ? `<meta name="description" content="${opts.desc}">` : ''}
    <link rel="canonical" href="CANON">
    </head><body>${opts.h1 ? `<h1>${opts.h1}</h1>` : ''}<p>${opts.body}</p>${links}</body></html>`;
}

let base = '';
let server: ReturnType<typeof createServer>;

before(async () => {
  server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const url = req.url ?? '/';
    const send = (status: number, body: string, type = 'text/html') => {
      res.writeHead(status, { 'content-type': type });
      res.end(body);
    };
    if (url === '/robots.txt') {
      return send(200, 'User-agent: *\nAllow: /\nSitemap: ' + base + '/sitemap.xml', 'text/plain');
    }
    if (url === '/sitemap.xml') {
      const xml = `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
        <url><loc>${base}/</loc></url>
        <url><loc>${base}/about</loc></url>
        <url><loc>${base}/missing</loc></url>
      </urlset>`;
      return send(200, xml, 'application/xml');
    }
    if (url === '/' || url === '') {
      return send(
        200,
        html({
          title: 'Inicio del sitio de prueba SEO Workspace',
          h1: 'Inicio',
          desc: 'Página de inicio de prueba con descripción suficientemente larga para no marcar aviso de cortedad.',
          body: lorem,
          links: ['/about', '/missing'],
        }).replace('CANON', base + '/'),
      );
    }
    if (url === '/about') {
      return send(
        200,
        html({
          h1: 'About',
          desc: 'Descripción about con más de setenta caracteres para el umbral de meta description en la auditoría.',
          body: lorem,
          links: ['/'],
        }).replace('CANON', base + '/about'),
      );
    }
    if (url === '/missing') return send(404, 'nope');
    send(404, 'nope');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('no port');
  base = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

test('crawl descubre sitemap+enlaces, persiste 404 y emite title_missing', async () => {
  const fetched: Parameters<Parameters<typeof runCrawl>[1]['persistPage']>[0][] = [];
  const meta = await runCrawl(
    {
      ...DEFAULT_CRAWL,
      startUrl: base + '/',
      maxPages: 10,
      respectRobots: true,
      includePaths: [],
      excludePaths: [],
      includeSubdomains: false,
      allowPrivate: true,
      delayMs: 20,
    },
    {
      persistPage: async (p) => {
        fetched.push(p);
      },
      onProgress: () => {},
      isCancelled: () => false,
    },
  );

  assert.equal(meta.status, 'completed');
  assert.equal(meta.sitemapFound, true);
  const urls = new Set(fetched.map((p) => new URL(p.finalUrl || p.url).pathname));
  assert.ok(urls.has('/'));
  assert.ok(urls.has('/about'));
  assert.ok(urls.has('/missing'));
  const missing = fetched.find((p) => new URL(p.finalUrl || p.url).pathname === '/missing');
  assert.equal(missing?.httpStatus, 404);

  const pages: AuditPage[] = fetched.map((p) => {
    const ex = p.httpStatus === 200 ? extractHtml(p.html, p.finalUrl) : null;
    const pathname = new URL(p.finalUrl || p.url).pathname;
    return {
      url: p.url,
      finalUrl: p.finalUrl,
      httpStatus: p.httpStatus,
      redirectChain: p.redirectChain,
      title: ex?.title ?? '',
      metaDescription: ex?.metaDescription ?? '',
      canonical: ex?.canonical ?? '',
      metaRobots: ex?.metaRobots ?? '',
      h1: ex?.h1 ?? [],
      h2: ex?.h2 ?? [],
      h3: ex?.h3 ?? [],
      language: ex?.language ?? '',
      outLinks: ex?.outLinks ?? [],
      images: ex?.images ?? [],
      jsonLdValid: ex?.jsonLdValid ?? true,
      schemaTypes: ex?.schemaTypes ?? [],
      wordCount: ex?.wordCount ?? 0,
      textHash: ex?.textHash ?? '',
      jsShell: ex?.jsShell ?? false,
      indexable: ex?.indexable ?? false,
      pageType: classifyPageType(pathname, ex?.wordCount ?? 0, ex?.outLinks.length ?? 0, ex?.schemaTypes ?? []),
      depth: p.depth,
      reachableFromHome: false,
      discoveredFrom: p.discoveredFrom,
      fetchError: p.fetchError,
    };
  });
  markReachableFromHome(pages);
  const issues = auditPages({
    pages,
    sitemapFound: meta.sitemapFound,
    sitemapError: meta.sitemapError,
    robotsParseError: !!meta.robots?.parseError,
    homeUrl: base + '/',
  });
  assert.ok(
    issues.some((i) => i.code === 'title_missing' && i.url.includes('/about')),
    'title_missing en /about',
  );
  assert.ok(issues.some((i) => i.code === 'http_4xx'));
  assert.equal(
    issues.some((i) => i.code === 'title_missing' && new URL(i.url).pathname === '/'),
    false,
  );
});
