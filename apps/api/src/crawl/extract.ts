import { createHash } from 'node:crypto';
import * as cheerio from 'cheerio';

export type PageImage = { src: string; alt: string };
export type ExtractedPage = {
  title: string;
  metaDescription: string;
  canonical: string;
  metaRobots: string;
  h1: string[];
  h2: string[];
  h3: string[];
  language: string;
  outLinks: string[];
  images: PageImage[];
  jsonLd: unknown[];
  jsonLdValid: boolean;
  schemaTypes: string[];
  visibleText: string;
  wordCount: number;
  textHash: string;
  jsShell: boolean;
  indexable: boolean;
};

function absUrl(href: string, base: string): string | null {
  try {
    const u = new URL(href, base);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    u.hash = '';
    return u.href;
  } catch {
    return null;
  }
}

function headings($: ReturnType<typeof cheerio.load>, tag: string): string[] {
  return $(tag)
    .map((_, el) => $(el).text().replace(/\s+/g, ' ').trim())
    .get()
    .filter(Boolean);
}

function collectTypes(node: unknown, out: Set<string>) {
  if (!node || typeof node !== 'object') return;
  const rec = node as Record<string, unknown>;
  const t = rec['@type'];
  if (typeof t === 'string') out.add(t);
  if (Array.isArray(t)) for (const x of t) if (typeof x === 'string') out.add(x);
  if (Array.isArray(rec['@graph'])) for (const g of rec['@graph']) collectTypes(g, out);
  if (Array.isArray(node)) for (const g of node) collectTypes(g, out);
}

export function extractHtml(html: string, pageUrl: string): ExtractedPage {
  const $ = cheerio.load(html);
  $('script, style, noscript').remove();

  const title = $('title').first().text().replace(/\s+/g, ' ').trim();
  const metaDescription = ($('meta[name="description"]').attr('content') ?? '').trim();
  const canonicalRaw = $('link[rel="canonical"]').attr('href') ?? '';
  const canonical = absUrl(canonicalRaw, pageUrl) ?? canonicalRaw.trim();
  const metaRobots = ($('meta[name="robots"]').attr('content') ?? '').trim();
  const language = ($('html').attr('lang') ?? '').trim();

  const h1 = headings($, 'h1');
  const h2 = headings($, 'h2');
  const h3 = headings($, 'h3');

  const outLinks: string[] = [];
  const seen = new Set<string>();
  $('a[href]').each((_, el) => {
    const href = absUrl($(el).attr('href') ?? '', pageUrl);
    if (!href || seen.has(href)) return;
    seen.add(href);
    outLinks.push(href);
  });

  const images: PageImage[] = [];
  $('img').each((_, el) => {
    const src = absUrl($(el).attr('src') ?? '', pageUrl);
    if (!src) return;
    images.push({ src, alt: ($(el).attr('alt') ?? '').trim() });
  });

  const jsonLd: unknown[] = [];
  let jsonLdValid = true;
  const $ld = cheerio.load(html);
  $ld('script[type="application/ld+json"]').each((_, el) => {
    const raw = $ld(el).text().trim();
    if (!raw) return;
    try {
      jsonLd.push(JSON.parse(raw));
    } catch {
      jsonLdValid = false;
    }
  });

  const schemaTypes = new Set<string>();
  for (const node of jsonLd) collectTypes(node, schemaTypes);

  const visibleText = $('body').text().replace(/\s+/g, ' ').trim();
  const wordCount = visibleText ? visibleText.split(/\s+/).length : 0;
  const textHash = createHash('sha256')
    .update(visibleText.toLowerCase())
    .digest('hex');
  const jsShell = wordCount < 50 || html.replace(/\s+/g, '').length < 500;
  const indexable = !/noindex/i.test(metaRobots);

  return {
    title,
    metaDescription,
    canonical,
    metaRobots,
    h1,
    h2,
    h3,
    language,
    outLinks,
    images,
    jsonLd,
    jsonLdValid,
    schemaTypes: [...schemaTypes],
    visibleText: visibleText.slice(0, 20_000),
    wordCount,
    textHash,
    jsShell,
    indexable,
  };
}

export function classifyPageType(pathname: string, wordCount: number, outLinkCount: number, schemaTypes: string[]): 'home' | 'listing' | 'detail' | 'other' {
  if (pathname === '/' || pathname === '') return 'home';
  if (schemaTypes.some((t) => /Article|BlogPosting|NewsArticle|Product/i.test(t))) return 'detail';
  if (outLinkCount > 20 && wordCount < 400) return 'listing';
  if (wordCount > 400) return 'detail';
  return 'other';
}

export function normalizePageUrl(raw: string): string {
  const u = new URL(raw);
  u.hash = '';
  if (u.pathname.length > 1 && u.pathname.endsWith('/')) {
    u.pathname = u.pathname.slice(0, -1);
  }
  u.hostname = u.hostname.toLowerCase();
  return u.href;
}

export function hostAllowed(pageHost: string, siteHost: string, includeSubdomains: boolean): boolean {
  const a = pageHost.toLowerCase();
  const b = siteHost.toLowerCase();
  if (a === b) return true;
  return includeSubdomains && a.endsWith(`.${b}`);
}

export function pathAllowed(pathname: string, includePaths: string[], excludePaths: string[]): boolean {
  if (excludePaths.some((p) => pathname.startsWith(p))) return false;
  if (!includePaths.length) return true;
  return includePaths.some((p) => pathname.startsWith(p));
}
