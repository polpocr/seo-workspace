import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IssueStatus, PageType, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma.service';
import { runCrawl } from '../crawl/engine';
import { classifyPageType, extractHtml, hostAllowed, normalizePageUrl } from '../crawl/extract';
import { auditPages, AuditPage, markReachableFromHome } from '../crawl/auditor';
import { blendGeo, projectScore, SCORE_FORMULA_VERSION, scorePage } from '../crawl/scorer';
import { mapPool, scoreGeoWithLlm } from '../crawl/llm-geo';
import { decryptSecret, getEncryptionKey } from '../lib/secrets';
import { DEFAULT_CRAWL } from '../crawl/types';

@Injectable()
export class CrawlWorker {
  private readonly log = new Logger(CrawlWorker.name);
  private running = new Map<string, { cancel: boolean }>();

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  isBusy(siteId: string) {
    return this.running.has(siteId);
  }

  cancel(siteId: string) {
    const s = this.running.get(siteId);
    if (s) s.cancel = true;
  }

  start(runId: string, siteId: string) {
    if (this.running.has(siteId)) return;
    const flag = { cancel: false };
    this.running.set(siteId, flag);
    void this.execute(runId, siteId, flag).finally(() => this.running.delete(siteId));
  }

  private ua() {
    return `SEOWorkspaceBot/1.0 (+${this.config.get('PRODUCT_URL', 'https://example.com')})`;
  }

  private async execute(runId: string, siteId: string, flag: { cancel: boolean }) {
    const run = await this.prisma.crawlRun.findUnique({ where: { id: runId } });
    const site = await this.prisma.site.findUnique({ where: { id: siteId } });
    if (!run || !site) return;

    await this.prisma.crawlRun.update({
      where: { id: runId },
      data: { status: 'running', startedAt: new Date() },
    });

    const cfg = {
      startUrl: site.startUrl,
      maxPages: site.maxPages,
      respectRobots: site.respectRobots,
      includePaths: Array.isArray(site.includePaths) ? (site.includePaths as string[]) : [],
      excludePaths: Array.isArray(site.excludePaths) ? (site.excludePaths as string[]) : [],
      includeSubdomains: site.includeSubdomains,
      userAgent: this.ua(),
      timeoutMs: DEFAULT_CRAWL.timeoutMs,
      concurrency: DEFAULT_CRAWL.concurrency,
      delayMs: DEFAULT_CRAWL.delayMs,
      maxBytes: DEFAULT_CRAWL.maxBytes,
      allowPrivate: process.env.CRAWL_ALLOW_PRIVATE === '1',
    };

    let write: Promise<void> = Promise.resolve();
    const serialize = (fn: () => Promise<void>) => {
      write = write.then(fn, fn);
      return write;
    };

    try {
      const meta = await runCrawl(cfg, {
        isCancelled: () => flag.cancel,
        onProgress: (p) => {
          void this.prisma.crawlRun.update({
            where: { id: runId },
            data: {
              progressDiscovered: p.discovered,
              progressCrawled: p.crawled,
              progressFailed: p.failed,
            },
          });
        },
        persistPage: async (page) => {
          await serialize(async () => {
            const html = page.html ?? '';
            const extracted =
              page.httpStatus >= 200 && page.httpStatus < 400 && html ? extractHtml(html, page.finalUrl) : null;
            let pathname = '/';
            try {
              pathname = new URL(page.finalUrl || page.url).pathname;
            } catch {
              /* */
            }
            const pageType = classifyPageType(
              pathname,
              extracted?.wordCount ?? 0,
              extracted?.outLinks.length ?? 0,
              extracted?.schemaTypes ?? [],
            ) as PageType;
            const outLinks = (extracted?.outLinks ?? []).filter((href) => {
              try {
                return hostAllowed(new URL(href).hostname, site.normalizedHost, site.includeSubdomains);
              } catch {
                return false;
              }
            });
            await this.prisma.crawledPage.create({
              data: {
                organizationId: site.organizationId,
                siteId: site.id,
                crawlRunId: runId,
                url: page.url,
                finalUrl: page.finalUrl,
                httpStatus: page.httpStatus,
                redirectChain: page.redirectChain,
                title: extracted?.title ?? '',
                metaDescription: extracted?.metaDescription ?? '',
                canonical: extracted?.canonical ?? '',
                metaRobots: extracted?.metaRobots ?? '',
                h1: extracted?.h1 ?? [],
                h2: extracted?.h2 ?? [],
                h3: extracted?.h3 ?? [],
                language: extracted?.language ?? '',
                outLinks,
                images: extracted?.images ?? [],
                jsonLd: (extracted?.jsonLd ?? []) as Prisma.InputJsonValue,
                htmlSize: page.htmlSize,
                depth: page.depth,
                discoveredFrom: page.discoveredFrom,
                wordCount: extracted?.wordCount ?? 0,
                textHash: extracted?.textHash ?? '',
                visibleText: extracted?.visibleText ?? '',
                indexable: extracted?.indexable ?? page.httpStatus === 200,
                pageType,
                fetchError: page.fetchError,
                jsShell: extracted?.jsShell ?? false,
                jsonLdValid: extracted?.jsonLdValid ?? true,
                schemaTypes: extracted?.schemaTypes ?? [],
              },
            });
          });
        },
      });

      await write;

      if (flag.cancel || meta.status === 'cancelled') {
        await this.prisma.crawlRun.update({
          where: { id: runId },
          data: { status: 'cancelled', finishedAt: new Date() },
        });
        return;
      }

      await this.finish(runId, site.id, site.organizationId, site.startUrl, meta);
    } catch (err) {
      this.log.error(err);
      await this.prisma.crawlRun.update({
        where: { id: runId },
        data: {
          status: 'failed',
          finishedAt: new Date(),
          errorMessage: err instanceof Error ? err.message : 'crawl_failed',
        },
      });
    }
  }

  private async finish(
    runId: string,
    siteId: string,
    organizationId: string,
    startUrl: string,
    meta: { sitemapFound: boolean; sitemapError: boolean; robots: { parseError: boolean } | null; robotsFetchError: boolean },
  ) {
    const rows = await this.prisma.crawledPage.findMany({ where: { crawlRunId: runId } });
    const inCount = new Map<string, number>();
    const key = (u: string) => {
      try {
        return normalizePageUrl(u);
      } catch {
        return u;
      }
    };
    const byKey = new Map(rows.map((r) => [key(r.finalUrl || r.url), r]));
    for (const r of rows) {
      const links = Array.isArray(r.outLinks) ? (r.outLinks as string[]) : [];
      for (const href of links) {
        const k = key(href);
        inCount.set(k, (inCount.get(k) ?? 0) + 1);
      }
    }

    const pages: AuditPage[] = rows.map((r) => ({
      url: r.url,
      finalUrl: r.finalUrl,
      httpStatus: r.httpStatus,
      redirectChain: Array.isArray(r.redirectChain) ? (r.redirectChain as string[]) : [],
      title: r.title,
      metaDescription: r.metaDescription,
      canonical: r.canonical,
      metaRobots: r.metaRobots,
      h1: Array.isArray(r.h1) ? (r.h1 as string[]) : [],
      h2: Array.isArray(r.h2) ? (r.h2 as string[]) : [],
      h3: Array.isArray(r.h3) ? (r.h3 as string[]) : [],
      language: r.language,
      outLinks: Array.isArray(r.outLinks) ? (r.outLinks as string[]) : [],
      images: Array.isArray(r.images) ? (r.images as { src: string; alt: string }[]) : [],
      jsonLdValid: r.jsonLdValid,
      schemaTypes: Array.isArray(r.schemaTypes) ? (r.schemaTypes as string[]) : [],
      wordCount: r.wordCount,
      textHash: r.textHash,
      jsShell: r.jsShell,
      indexable: r.indexable,
      pageType: r.pageType,
      depth: r.depth,
      reachableFromHome: false,
      discoveredFrom: r.discoveredFrom,
      fetchError: r.fetchError,
    }));
    markReachableFromHome(pages);
    const reachable = new Map(pages.map((p) => [key(p.finalUrl || p.url), p.reachableFromHome]));

    for (const r of rows) {
      await this.prisma.crawledPage.update({
        where: { id: r.id },
        data: {
          inLinks: inCount.get(key(r.finalUrl || r.url)) ?? 0,
          reachableFromHome: reachable.get(key(r.finalUrl || r.url)) ?? false,
        },
      });
    }

    const issues = auditPages({
      pages: pages.map((p) => ({ ...p, reachableFromHome: reachable.get(key(p.finalUrl || p.url)) ?? false })),
      sitemapFound: meta.sitemapFound,
      sitemapError: meta.sitemapError,
      robotsParseError: !!(meta.robots?.parseError || meta.robotsFetchError),
      homeUrl: startUrl,
    });

    const prev = await this.prisma.crawlRun.findFirst({
      where: { siteId, status: 'completed', id: { not: runId } },
      orderBy: { finishedAt: 'desc' },
      include: { issues: true },
    });
    const prevState = new Map(prev?.issues.map((i) => [`${i.code}|${i.url}`, i.status]) ?? []);
    const suppressions = await this.prisma.issueSuppression.findMany({ where: { siteId } });
    const suppressed = new Set(suppressions.map((s) => `${s.code}|${s.canonicalUrl}`));

    const pageByUrl = new Map(rows.map((r) => [r.url, r]));

    for (const iss of issues) {
      const page = pageByUrl.get(iss.url) ?? rows[0];
      if (!page) continue;
      const k = `${iss.code}|${iss.url}`;
      let status: IssueStatus = prevState.get(k) ?? IssueStatus.open;
      if (suppressed.has(k)) status = IssueStatus.ignored;
      await this.prisma.auditIssue.create({
        data: {
          organizationId,
          siteId,
          crawlRunId: runId,
          crawledPageId: page.id,
          code: iss.code,
          severity: iss.severity,
          field: iss.field,
          value: String(iss.value).slice(0, 2000),
          recommendation: iss.recommendation,
          example: iss.example,
          description: iss.description,
          impact: iss.impact,
          effort: iss.effort,
          status,
          url: iss.url,
        },
      });
    }

    const issuesByUrl = new Map<string, typeof issues>();
    for (const iss of issues) {
      issuesByUrl.set(iss.url, [...(issuesByUrl.get(iss.url) ?? []), iss]);
    }

    const pending = rows.map((r) => {
      const page = pages.find((p) => p.url === r.url)!;
      const issuesForPage = issuesByUrl.get(r.url) ?? [];
      const scored = scorePage(
        { ...page, reachableFromHome: reachable.get(key(r.finalUrl || r.url)) ?? false },
        issuesForPage,
      );
      return { r, page, issuesForPage, scored };
    });

    const site = await this.prisma.site.findUnique({ where: { id: siteId } });
    let apiKey: string | null = null;
    if (site?.aiApiKeyCiphertext) {
      try {
        apiKey = decryptSecret(site.aiApiKeyCiphertext, getEncryptionKey());
      } catch {
        this.log.warn(`No se pudo descifrar la key IA del sitio ${siteId}`);
      }
    }

    let geoLlmUsed = false;
    if (apiKey) {
      const key = apiKey;
      const cap = Math.max(1, Number(process.env.AI_GEO_PAGE_CAP ?? 80));
      const overlay = pending
        .filter((p) => p.r.httpStatus === 200 && p.r.indexable)
        .slice(0, cap);
      await mapPool(overlay, 2, async (item) => {
        const llm = await scoreGeoWithLlm(key, {
          url: item.r.url,
          title: item.r.title,
          h1: item.page.h1,
          h2: item.page.h2,
          h3: item.page.h3,
          excerpt: item.r.visibleText.slice(0, 1500),
          schemaTypes: item.page.schemaTypes,
          issueCodes: item.issuesForPage.map((i) => i.code),
          heuristicGeo: item.scored.geo,
        });
        if (!llm) return;
        item.scored = blendGeo(item.scored, llm.geo, llm.notes);
        geoLlmUsed = true;
      });
    }

    const scoreRows: { pageType: string; depth: number; httpStatus: number; indexable: boolean; aggregate: number }[] =
      [];
    for (const item of pending) {
      await this.prisma.pageScore.create({
        data: {
          organizationId,
          siteId,
          crawlRunId: runId,
          crawledPageId: item.r.id,
          seo: item.scored.seo,
          aiReadiness: item.scored.aiReadiness,
          richResults: item.scored.richResults,
          aggregate: item.scored.aggregate,
          breakdown: item.scored.breakdown,
          formulaVersion: SCORE_FORMULA_VERSION,
        },
      });
      scoreRows.push({
        pageType: item.r.pageType,
        depth: item.r.depth,
        httpStatus: item.r.httpStatus,
        indexable: item.r.indexable,
        aggregate: item.scored.aggregate,
      });
    }

    await this.prisma.crawlRun.update({
      where: { id: runId },
      data: {
        status: 'completed',
        finishedAt: new Date(),
        projectScore: projectScore(scoreRows),
        scoreFormulaVersion: SCORE_FORMULA_VERSION,
        geoLlmUsed,
      },
    });

    await this.prune(siteId);
  }

  private async prune(siteId: string) {
    const cutoff = new Date(Date.now() - 90 * 24 * 3600 * 1000);
    const runs = await this.prisma.crawlRun.findMany({
      where: { siteId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, createdAt: true },
    });
    const drop = runs.filter((r, i) => i >= 20 || r.createdAt < cutoff).map((r) => r.id);
    if (drop.length) await this.prisma.crawlRun.deleteMany({ where: { id: { in: drop } } });
  }
}
