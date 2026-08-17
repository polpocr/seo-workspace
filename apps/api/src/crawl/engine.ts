import { assertPublicUrl, SsrfError } from './ssrf';
import { isAllowedByRobots, parseRobotsTxt, RobotsRules } from './robots';
import { hostAllowed, normalizePageUrl, pathAllowed } from './extract';
import { CrawlConfig, FetchedPage } from './types';

const MAX_REDIRECTS = 10;

async function readCapped(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return await res.text();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error('response_too_large');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function fetchHop(
  url: string,
  cfg: CrawlConfig,
): Promise<{ status: number; location?: string; body: string; headers: Headers }> {
  await assertPublicUrl(url, { allowPrivate: cfg.allowPrivate });
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), cfg.timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: 'manual',
      headers: { 'user-agent': cfg.userAgent, accept: 'text/html,application/xml;q=0.9,*/*;q=0.8' },
      signal: ctrl.signal,
    });
    const location = res.headers.get('location') ?? undefined;
    const ct = res.headers.get('content-type') ?? '';
    const isRedirect = res.status >= 300 && res.status < 400 && location;
    const body = isRedirect ? '' : await readCapped(res, cfg.maxBytes);
    void ct;
    return { status: res.status, location, body, headers: res.headers };
  } finally {
    clearTimeout(t);
  }
}

async function withRetries<T>(fn: () => Promise<T>): Promise<T> {
  let last: unknown;
  for (let i = 0; i < 3; i++) {
    try {
      return await fn();
    } catch (err) {
      last = err;
      const msg = err instanceof Error ? err.message : '';
      const retryable = msg.includes('abort') || msg.includes('timeout') || msg.includes('fetch');
      if (!retryable || i === 2) throw err;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw last;
}

export async function fetchUrl(url: string, cfg: CrawlConfig): Promise<FetchedPage> {
  const chain: string[] = [];
  let current = url;
  let lastError: string | undefined;
  for (let hop = 0; hop < MAX_REDIRECTS; hop++) {
    try {
      const res = await withRetries(async () => {
        try {
          return await fetchHop(current, cfg);
        } catch (err) {
          if (err instanceof SsrfError) throw err;
          const statusLike = err instanceof Error && err.name === 'AbortError' ? 'timeout' : 'fetch';
          const wrapped = new Error(statusLike);
          throw wrapped;
        }
      });
      if (res.status === 429 || res.status >= 500) {
        if (hop === 0) {
          await new Promise((r) => setTimeout(r, 500));
        }
      }
      if (res.status >= 300 && res.status < 400 && res.location) {
        chain.push(current);
        current = new URL(res.location, current).href;
        continue;
      }
      return {
        url,
        finalUrl: current,
        httpStatus: res.status,
        redirectChain: chain,
        html: res.body,
        htmlSize: Buffer.byteLength(res.body),
        depth: 0,
        discoveredFrom: '',
      };
    } catch (err) {
      if (err instanceof SsrfError) {
        return {
          url,
          finalUrl: current,
          httpStatus: 0,
          redirectChain: chain,
          html: '',
          htmlSize: 0,
          depth: 0,
          discoveredFrom: '',
          fetchError: err.message,
        };
      }
      lastError = err instanceof Error ? err.message : 'fetch_failed';
      if (lastError === 'timeout' || lastError === 'fetch') {
        continue;
      }
      break;
    }
  }
  return {
    url,
    finalUrl: current,
    httpStatus: 0,
    redirectChain: chain,
    html: '',
    htmlSize: 0,
    depth: 0,
    discoveredFrom: '',
    fetchError: lastError ?? 'redirect_loop',
  };
}

async function fetchText(url: string, cfg: CrawlConfig): Promise<{ ok: boolean; status: number; body: string }> {
  try {
    const page = await fetchUrl(url, cfg);
    return { ok: page.httpStatus >= 200 && page.httpStatus < 400, status: page.httpStatus, body: page.html };
  } catch {
    return { ok: false, status: 0, body: '' };
  }
}

function parseSitemapLocs(xml: string): { locs: string[]; isIndex: boolean } {
  const locs = [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map((m) => m[1].trim());
  const isIndex = /<sitemapindex/i.test(xml);
  return { locs, isIndex };
}

export async function discoverSitemaps(origin: string, robots: RobotsRules | null, cfg: CrawlConfig): Promise<{ urls: string[]; sitemapFound: boolean; sitemapError: boolean }> {
  const candidates = new Set<string>([`${origin}/sitemap.xml`, ...(robots?.sitemaps ?? [])]);
  const pageUrls: string[] = [];
  let sitemapFound = false;
  let sitemapError = false;
  let indexes = 0;
  for (const sm of candidates) {
    const res = await fetchText(sm, cfg);
    if (!res.ok) {
      if (robots?.sitemaps.includes(sm)) sitemapError = true;
      continue;
    }
    sitemapFound = true;
    const parsed = parseSitemapLocs(res.body);
    if (parsed.isIndex && indexes < 20) {
      indexes++;
      for (const child of parsed.locs.slice(0, 20)) {
        const childRes = await fetchText(child, cfg);
        if (!childRes.ok) {
          sitemapError = true;
          continue;
        }
        pageUrls.push(...parseSitemapLocs(childRes.body).locs);
      }
    } else {
      pageUrls.push(...parsed.locs);
    }
  }
  return { urls: pageUrls, sitemapFound, sitemapError };
}

export type CrawlHooks = {
  persistPage: (page: FetchedPage) => Promise<void>;
  onProgress: (p: { discovered: number; crawled: number; failed: number }) => void;
  isCancelled: () => boolean;
};

export type CrawlMeta = {
  robots: RobotsRules | null;
  robotsFetchError: boolean;
  sitemapFound: boolean;
  sitemapError: boolean;
  status: 'completed' | 'cancelled';
};

export async function runCrawl(cfg: CrawlConfig, hooks: CrawlHooks): Promise<CrawlMeta> {
  const start = new URL(cfg.startUrl);
  const siteHost = start.hostname;
  const origin = start.origin;
  const seen = new Set<string>();
  const queue: { url: string; depth: number; from: string }[] = [];

  const enqueue = (raw: string, depth: number, from: string) => {
    let url: string;
    try {
      url = normalizePageUrl(raw);
    } catch {
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return;
    }
    if (!hostAllowed(parsed.hostname, siteHost, cfg.includeSubdomains)) return;
    if (!pathAllowed(parsed.pathname, cfg.includePaths, cfg.excludePaths)) return;
    if (seen.has(url)) return;
    if (seen.size >= cfg.maxPages * 3) return;
    seen.add(url);
    queue.push({ url, depth, from });
  };

  enqueue(cfg.startUrl, 0, '');

  let robots: RobotsRules | null = null;
  let robotsFetchError = false;
  try {
    const robotsRes = await fetchText(`${origin}/robots.txt`, cfg);
    if (robotsRes.ok) robots = parseRobotsTxt(robotsRes.body);
    else robotsFetchError = robotsRes.status >= 500;
  } catch {
    robotsFetchError = true;
  }

  const sitemap = await discoverSitemaps(origin, robots, cfg);
  for (const loc of sitemap.urls) enqueue(loc, 1, 'sitemap');

  let crawled = 0;
  let failed = 0;
  let active = 0;

  const allowed = (url: string) => {
    if (!cfg.respectRobots || !robots) return true;
    try {
      return isAllowedByRobots(robots, cfg.userAgent, new URL(url).pathname);
    } catch {
      return true;
    }
  };

  const work = async (job: { url: string; depth: number; from: string }) => {
    if (!allowed(job.url)) return;
    await new Promise((r) => setTimeout(r, cfg.delayMs));
    const page = await fetchUrl(job.url, cfg);
    page.depth = job.depth;
    page.discoveredFrom = job.from;
    if (page.fetchError || page.httpStatus === 0) failed++;
    crawled++;
    await hooks.persistPage(page);
    hooks.onProgress({ discovered: seen.size, crawled, failed });

    if (page.httpStatus >= 200 && page.httpStatus < 400 && page.html) {
      const hrefs = [...page.html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
      for (const href of hrefs) {
        try {
          const abs = new URL(href, page.finalUrl).href;
          enqueue(abs, job.depth + 1, page.finalUrl);
        } catch {
          /* skip */
        }
      }
    }
  };

  while ((queue.length > 0 || active > 0) && crawled < cfg.maxPages) {
    if (hooks.isCancelled()) return { robots, robotsFetchError, ...sitemap, status: 'cancelled' };
    while (active < cfg.concurrency && queue.length && crawled + active < cfg.maxPages) {
      const job = queue.shift();
      if (!job) break;
      if (!allowed(job.url)) continue;
      active++;
      void work(job).finally(() => {
        active--;
      });
    }
    await new Promise((r) => setTimeout(r, 40));
  }
  while (active > 0) await new Promise((r) => setTimeout(r, 40));

  return { robots, robotsFetchError, sitemapFound: sitemap.sitemapFound, sitemapError: sitemap.sitemapError, status: 'completed' };
}
