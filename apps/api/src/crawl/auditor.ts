export type Severity = 'critical' | 'high' | 'medium' | 'low';
export type Effort = 'S' | 'M' | 'L';

export type IssueDraft = {
  code: string;
  url: string;
  field: string;
  value: string;
  severity: Severity;
  impact: Effort;
  effort: Effort;
  description: string;
  recommendation: string;
  example: string;
};

export type AuditPage = {
  url: string;
  finalUrl: string;
  httpStatus: number;
  redirectChain: string[];
  title: string;
  metaDescription: string;
  canonical: string;
  metaRobots: string;
  h1: string[];
  h2: string[];
  h3: string[];
  language: string;
  outLinks: string[];
  images: { src: string; alt: string }[];
  jsonLdValid: boolean;
  schemaTypes: string[];
  wordCount: number;
  textHash: string;
  jsShell: boolean;
  indexable: boolean;
  pageType: string;
  depth: number;
  reachableFromHome: boolean;
  discoveredFrom: string;
  fetchError?: string | null;
};

export const CATALOG: Record<
  string,
  Omit<IssueDraft, 'url' | 'field' | 'value'>
> = {
  http_4xx: {
    code: 'http_4xx',
    severity: 'critical',
    impact: 'L',
    effort: 'M',
    description: 'La URL responde 4xx y no es rastreable como contenido útil.',
    recommendation: 'Corrige la URL, redirige a un equivalente 200 o elimínala de enlaces y sitemap.',
    example: '301 /old-page → /pagina-actual',
  },
  http_5xx: {
    code: 'http_5xx',
    severity: 'critical',
    impact: 'L',
    effort: 'M',
    description: 'La URL responde 5xx; el rastreo falla por error de servidor.',
    recommendation: 'Revisa logs y estabilidad del origin hasta devolver 200.',
    example: 'Evita 500 en rutas indexables; devuelve 200 o 404 deliberado.',
  },
  redirect_chain: {
    code: 'redirect_chain',
    severity: 'high',
    impact: 'M',
    effort: 'S',
    description: 'Hay más de 2 redirects antes de la URL final.',
    recommendation: 'Apunta el enlace o canonical directo a la URL final.',
    example: 'A → C en un solo 301, no A → B → C.',
  },
  redirect_loop: {
    code: 'redirect_loop',
    severity: 'critical',
    impact: 'L',
    effort: 'M',
    description: 'La cadena de redirects no termina o se cicla.',
    recommendation: 'Rompe el ciclo y deja un único destino 200.',
    example: 'A 301→ B 200, nunca A ⇄ B.',
  },
  title_missing: {
    code: 'title_missing',
    severity: 'high',
    impact: 'L',
    effort: 'S',
    description: 'Falta el title.',
    recommendation: 'Añade un title único de 30–60 caracteres con la keyword editorial.',
    example: '<title>Guía de auditoría SEO para sitios públicos</title>',
  },
  title_duplicate: {
    code: 'title_duplicate',
    severity: 'high',
    impact: 'M',
    effort: 'M',
    description: 'El title se repite en otras URLs del crawl.',
    recommendation: 'Diferencia cada title; no copies la plantilla tal cual.',
    example: 'Incluye el nombre de la página, no solo la marca.',
  },
  title_short: {
    code: 'title_short',
    severity: 'medium',
    impact: 'S',
    effort: 'S',
    description: 'Title menor de 30 caracteres.',
    recommendation: 'Amplía el title hasta 30–60 caracteres.',
    example: 'De "Home" a "Inicio | Marca — producto en mercado".',
  },
  title_long: {
    code: 'title_long',
    severity: 'medium',
    impact: 'S',
    effort: 'S',
    description: 'Title mayor de 60 caracteres.',
    recommendation: 'Acorta el title; lo importante va al inicio.',
    example: 'Máximo ~60 caracteres visibles.',
  },
  meta_description_missing: {
    code: 'meta_description_missing',
    severity: 'medium',
    impact: 'M',
    effort: 'S',
    description: 'Falta meta description.',
    recommendation: 'Escribe 70–160 caracteres que resuman la página.',
    example: '<meta name="description" content="…">',
  },
  meta_description_duplicate: {
    code: 'meta_description_duplicate',
    severity: 'medium',
    impact: 'M',
    effort: 'M',
    description: 'La meta description se repite en otras URLs.',
    recommendation: 'Una description distinta por URL.',
    example: 'Menciona el tema concreto de esa página.',
  },
  meta_description_short: {
    code: 'meta_description_short',
    severity: 'low',
    impact: 'S',
    effort: 'S',
    description: 'Meta description menor de 70 caracteres.',
    recommendation: 'Alarga a 70–160 caracteres.',
    example: 'Añade beneficio + contexto de marca.',
  },
  meta_description_long: {
    code: 'meta_description_long',
    severity: 'low',
    impact: 'S',
    effort: 'S',
    description: 'Meta description mayor de 160 caracteres.',
    recommendation: 'Recorta a 160 o menos.',
    example: 'Frase principal primero.',
  },
  h1_missing: {
    code: 'h1_missing',
    severity: 'high',
    impact: 'M',
    effort: 'S',
    description: 'No hay H1.',
    recommendation: 'Un H1 que describa el tema de la página.',
    example: '<h1>Auditoría SEO de sitios públicos</h1>',
  },
  h1_multiple: {
    code: 'h1_multiple',
    severity: 'medium',
    impact: 'S',
    effort: 'S',
    description: 'Hay más de un H1.',
    recommendation: 'Deja un solo H1; el resto H2/H3.',
    example: 'H1 único, H2 para secciones.',
  },
  canonical_missing: {
    code: 'canonical_missing',
    severity: 'medium',
    impact: 'M',
    effort: 'S',
    description: 'Falta canonical.',
    recommendation: 'Añade rel=canonical a la URL final preferida.',
    example: '<link rel="canonical" href="https://ejemplo.com/pagina">',
  },
  canonical_cross_host: {
    code: 'canonical_cross_host',
    severity: 'high',
    impact: 'L',
    effort: 'S',
    description: 'El canonical apunta a otro host.',
    recommendation: 'Usa canonical del mismo host salvo consolidación deliberada.',
    example: 'https://www.ejemplo.com/p no debe canonicalizar a otro dominio sin querer.',
  },
  canonical_conflict: {
    code: 'canonical_conflict',
    severity: 'high',
    impact: 'M',
    effort: 'S',
    description: 'El canonical no coincide con la URL final.',
    recommendation: 'Alinea canonical y URL canónica real.',
    example: 'Si la página vive en /a, canonical = /a.',
  },
  noindex: {
    code: 'noindex',
    severity: 'critical',
    impact: 'L',
    effort: 'S',
    description: 'La página tiene noindex.',
    recommendation: 'Quita noindex si debe indexarse; déjalo si es deliberado.',
    example: 'meta robots = index,follow en páginas públicas.',
  },
  images_missing_alt: {
    code: 'images_missing_alt',
    severity: 'low',
    impact: 'S',
    effort: 'S',
    description: 'Hay imágenes sin alt.',
    recommendation: 'Describe cada imagen relevante; alt vacío solo si es decorativa.',
    example: '<img src="hero.jpg" alt="Equipo editando metadatos SEO">',
  },
  broken_internal_link: {
    code: 'broken_internal_link',
    severity: 'high',
    impact: 'M',
    effort: 'M',
    description: 'Enlaces internos hacia URLs rastreadas con error.',
    recommendation: 'Actualiza o elimina el href roto.',
    example: 'Sustituye /old por la URL 200 vigente.',
  },
  orphan_page: {
    code: 'orphan_page',
    severity: 'medium',
    impact: 'M',
    effort: 'M',
    description: 'La URL está en sitemap o enlaces pero no se alcanza desde el home.',
    recommendation: 'Enlázala desde navegación o contenidos relacionados.',
    example: 'Un enlace contextual desde la home o un listado.',
  },
  depth_gt_4: {
    code: 'depth_gt_4',
    severity: 'medium',
    impact: 'S',
    effort: 'M',
    description: 'Profundidad mayor que 4 desde el home.',
    recommendation: 'Acorta la ruta de clics o enlaza más arriba.',
    example: 'Home → categoría → página, no 6 niveles.',
  },
  excess_internal_links: {
    code: 'excess_internal_links',
    severity: 'low',
    impact: 'S',
    effort: 'M',
    description: 'Más de 150 enlaces internos en la página.',
    recommendation: 'Reduce el footer/nav masivo; prioriza enlaces útiles.',
    example: 'Nav corto + relacionados, no cientos de href.',
  },
  thin_content: {
    code: 'thin_content',
    severity: 'medium',
    impact: 'M',
    effort: 'L',
    description: 'Menos de 200 palabras de texto visible.',
    recommendation: 'Añade contenido útil; no relleno.',
    example: 'Explica el tema con secciones H2 y respuesta directa.',
  },
  duplicate_content: {
    code: 'duplicate_content',
    severity: 'high',
    impact: 'L',
    effort: 'M',
    description: 'Texto (o title+canonical) duplicado de forma literal o casi literal.',
    recommendation: 'Consolida con canonical o diferencia el contenido.',
    example: 'Una URL canónica; el resto 301 o contenido distinto.',
  },
  json_ld_invalid: {
    code: 'json_ld_invalid',
    severity: 'medium',
    impact: 'M',
    effort: 'S',
    description: 'JSON-LD no es JSON válido.',
    recommendation: 'Corrige el JSON-LD y valida el markup.',
    example: 'script type="application/ld+json" con JSON parseable.',
  },
  schema_recommended_missing: {
    code: 'schema_recommended_missing',
    severity: 'low',
    impact: 'S',
    effort: 'M',
    description: 'Faltan tipos Schema.org recomendados para este tipo de página.',
    recommendation: 'Añade Organization/WebSite en home y Article en detalle.',
    example: '{"@type":"Organization","name":"Marca"}',
  },
  sitemap_missing: {
    code: 'sitemap_missing',
    severity: 'medium',
    impact: 'M',
    effort: 'S',
    description: 'No se encontró sitemap XML.',
    recommendation: 'Publica sitemap.xml y referéncialo en robots.txt.',
    example: 'Sitemap: https://ejemplo.com/sitemap.xml',
  },
  sitemap_error_urls: {
    code: 'sitemap_error_urls',
    severity: 'high',
    impact: 'M',
    effort: 'S',
    description: 'El sitemap incluye URLs que responden error.',
    recommendation: 'Saca del sitemap todo lo que no sea 200 indexable.',
    example: 'Solo URLs 200 en el XML.',
  },
  robots_txt_error: {
    code: 'robots_txt_error',
    severity: 'medium',
    impact: 'S',
    effort: 'S',
    description: 'robots.txt con error de sintaxis o sitemap inaccesible.',
    recommendation: 'Revisa directivas y la URL del sitemap.',
    example: 'User-agent: * / Disallow: /privado/ / Sitemap: URL 200.',
  },
  js_shell_suspected: {
    code: 'js_shell_suspected',
    severity: 'high',
    impact: 'L',
    effort: 'L',
    description: 'El HTML casi no tiene texto; el crawl HTTP no ejecuta JavaScript.',
    recommendation: 'Expón contenido esencial en el HTML de respuesta (SSR). El diagnóstico con navegador no está en este corte.',
    example: 'Title, H1 y texto visible en el HTML, no solo en un bundle JS.',
  },
};

function issue(code: keyof typeof CATALOG, url: string, field: string, value: string): IssueDraft {
  return { ...CATALOG[code], url, field, value };
}

function normUrl(raw: string): string {
  try {
    const u = new URL(raw);
    u.hash = '';
    if (u.pathname.length > 1 && u.pathname.endsWith('/')) u.pathname = u.pathname.slice(0, -1);
    return `${u.origin}${u.pathname}`;
  } catch {
    return raw;
  }
}

export type AuditInput = {
  pages: AuditPage[];
  sitemapFound: boolean;
  sitemapError: boolean;
  robotsParseError: boolean;
  homeUrl: string;
};

export function auditPages(input: AuditInput): IssueDraft[] {
  const { pages } = input;
  const out: IssueDraft[] = [];
  const byFinal = new Map(pages.map((p) => [normUrl(p.finalUrl || p.url), p]));

  const titles = new Map<string, string[]>();
  const descs = new Map<string, string[]>();
  const hashes = new Map<string, string[]>();
  const titleCanon = new Map<string, string[]>();
  for (const p of pages) {
    if (p.httpStatus !== 200) continue;
    if (p.title) {
      const k = p.title.toLowerCase();
      titles.set(k, [...(titles.get(k) ?? []), p.url]);
    }
    if (p.metaDescription) {
      const k = p.metaDescription.toLowerCase();
      descs.set(k, [...(descs.get(k) ?? []), p.url]);
    }
    if (p.textHash && p.wordCount >= 50) {
      hashes.set(p.textHash, [...(hashes.get(p.textHash) ?? []), p.url]);
    }
    const tc = `${p.title.toLowerCase()}|${normUrl(p.canonical || p.finalUrl)}`;
    titleCanon.set(tc, [...(titleCanon.get(tc) ?? []), p.url]);
  }

  const home = pages.find((p) => p.pageType === 'home') ?? pages[0];

  for (const p of pages) {
    if (p.httpStatus >= 400 && p.httpStatus < 500) {
      out.push(issue('http_4xx', p.url, 'httpStatus', String(p.httpStatus)));
    }
    if (p.httpStatus >= 500) {
      out.push(issue('http_5xx', p.url, 'httpStatus', String(p.httpStatus)));
    }
    if (p.fetchError === 'redirect_loop' || (p.redirectChain.length >= 10 && p.httpStatus === 0)) {
      out.push(issue('redirect_loop', p.url, 'redirectChain', p.redirectChain.join(' → ')));
    } else if (p.redirectChain.length > 2) {
      out.push(issue('redirect_chain', p.url, 'redirectChain', `${p.redirectChain.length} hops`));
    }

    if (p.httpStatus !== 200) continue;

    if (!p.title) out.push(issue('title_missing', p.url, 'title', ''));
    else if (p.title.length < 30) out.push(issue('title_short', p.url, 'title', p.title));
    else if (p.title.length > 60) out.push(issue('title_long', p.url, 'title', p.title));
    if (p.title && (titles.get(p.title.toLowerCase())?.length ?? 0) > 1) {
      out.push(issue('title_duplicate', p.url, 'title', p.title));
    }

    if (!p.metaDescription) out.push(issue('meta_description_missing', p.url, 'metaDescription', ''));
    else if (p.metaDescription.length < 70) out.push(issue('meta_description_short', p.url, 'metaDescription', p.metaDescription));
    else if (p.metaDescription.length > 160) out.push(issue('meta_description_long', p.url, 'metaDescription', p.metaDescription));
    if (p.metaDescription && (descs.get(p.metaDescription.toLowerCase())?.length ?? 0) > 1) {
      out.push(issue('meta_description_duplicate', p.url, 'metaDescription', p.metaDescription));
    }

    if (!p.h1.length) out.push(issue('h1_missing', p.url, 'h1', ''));
    else if (p.h1.length > 1) out.push(issue('h1_multiple', p.url, 'h1', p.h1.join(' | ')));

    if (!p.canonical) out.push(issue('canonical_missing', p.url, 'canonical', ''));
    else {
      try {
        const c = new URL(p.canonical, p.finalUrl);
        const f = new URL(p.finalUrl);
        if (c.hostname !== f.hostname) {
          out.push(issue('canonical_cross_host', p.url, 'canonical', p.canonical));
        } else if (normUrl(c.href) !== normUrl(f.href)) {
          out.push(issue('canonical_conflict', p.url, 'canonical', p.canonical));
        }
      } catch {
        out.push(issue('canonical_conflict', p.url, 'canonical', p.canonical));
      }
    }

    if (/noindex/i.test(p.metaRobots)) out.push(issue('noindex', p.url, 'metaRobots', p.metaRobots));

    const missingAlt = p.images.filter((i) => !i.alt).length;
    if (missingAlt) out.push(issue('images_missing_alt', p.url, 'images.alt', `${missingAlt} sin alt`));

    const broken = p.outLinks.filter((href) => {
      const t = byFinal.get(normUrl(href));
      return t && t.httpStatus >= 400;
    });
    if (broken.length) {
      out.push(issue('broken_internal_link', p.url, 'outLinks', broken.slice(0, 5).join(', ')));
    }

    if (!p.reachableFromHome && p.pageType !== 'home') {
      out.push(issue('orphan_page', p.url, 'reachableFromHome', 'false'));
    }
    if (p.depth > 4) out.push(issue('depth_gt_4', p.url, 'depth', String(p.depth)));
    if (p.outLinks.length > 150) {
      out.push(issue('excess_internal_links', p.url, 'outLinks.length', String(p.outLinks.length)));
    }
    if (p.wordCount < 200) out.push(issue('thin_content', p.url, 'wordCount', String(p.wordCount)));
    if (p.jsShell) out.push(issue('js_shell_suspected', p.url, 'visibleText', `${p.wordCount} palabras`));

    if (p.textHash && (hashes.get(p.textHash)?.length ?? 0) > 1) {
      out.push(issue('duplicate_content', p.url, 'textHash', p.textHash.slice(0, 12)));
    } else {
      const tc = `${p.title.toLowerCase()}|${normUrl(p.canonical || p.finalUrl)}`;
      if (p.title && (titleCanon.get(tc)?.length ?? 0) > 1) {
        out.push(issue('duplicate_content', p.url, 'title+canonical', tc));
      }
    }

    if (!p.jsonLdValid) out.push(issue('json_ld_invalid', p.url, 'jsonLd', 'parse error'));
    const needed =
      p.pageType === 'home'
        ? ['Organization', 'WebSite']
        : p.pageType === 'detail'
          ? ['Article']
          : [];
    if (needed.length && needed.some((t) => !p.schemaTypes.some((s) => s.toLowerCase() === t.toLowerCase()))) {
      out.push(issue('schema_recommended_missing', p.url, 'jsonLd.@type', p.schemaTypes.join(',') || '(vacío)'));
    }
  }

  if (home) {
    if (!input.sitemapFound) out.push(issue('sitemap_missing', home.url, 'sitemap', 'not found'));
    if (input.sitemapError) out.push(issue('sitemap_error_urls', home.url, 'sitemap', 'error urls'));
    if (input.robotsParseError) out.push(issue('robots_txt_error', home.url, 'robots.txt', 'syntax/sitemap'));
    const sitemapErrorPages = pages.filter((p) => p.discoveredFrom === 'sitemap' && p.httpStatus >= 400);
    if (sitemapErrorPages.length) {
      out.push(
        issue(
          'sitemap_error_urls',
          home.url,
          'sitemap',
          sitemapErrorPages
            .slice(0, 5)
            .map((p) => p.url)
            .join(', '),
        ),
      );
    }
  }

  return out;
}

export function markReachableFromHome(pages: AuditPage[]): void {
  const byNorm = new Map<string, AuditPage>();
  for (const p of pages) byNorm.set(normUrl(p.finalUrl || p.url), p);
  const home = pages.find((p) => p.pageType === 'home') ?? pages.find((p) => p.depth === 0);
  if (!home) return;
  const q = [home];
  home.reachableFromHome = true;
  const seen = new Set([normUrl(home.finalUrl || home.url)]);
  while (q.length) {
    const cur = q.shift()!;
    for (const href of cur.outLinks) {
      const n = normUrl(href);
      if (seen.has(n)) continue;
      const next = byNorm.get(n);
      if (!next) continue;
      seen.add(n);
      next.reachableFromHome = true;
      q.push(next);
    }
  }
}
