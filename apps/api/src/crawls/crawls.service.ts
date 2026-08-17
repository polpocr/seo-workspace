import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { IssueStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma.service';
import { AuthUser } from '../auth/auth.guards';
import { SitesService } from '../sites/sites.service';
import { CrawlWorker } from './crawl.worker';
import {
  improvementsCount,
  overallStatus,
  sparklineScores,
  trendDelta,
} from '../crawl/dashboard-kpis';
import { ATTENTION_THRESHOLD, SCORE_FORMULA_VERSION, weightedMean } from '../crawl/scorer';

@Injectable()
export class CrawlsService {
  constructor(
    private prisma: PrismaService,
    private sites: SitesService,
    private worker: CrawlWorker,
  ) {}

  async start(user: AuthUser, siteId: string) {
    const site = await this.sites.get(user, siteId);
    if (this.worker.isBusy(siteId)) throw new ConflictException('Ya hay un crawl en este proyecto');
    const run = await this.prisma.crawlRun.create({
      data: {
        organizationId: user.organizationId,
        siteId,
        status: 'pending',
        scoreFormulaVersion: SCORE_FORMULA_VERSION,
        configJson: {
          startUrl: site.startUrl,
          maxPages: site.maxPages,
          respectRobots: site.respectRobots,
          includePaths: site.includePaths,
          excludePaths: site.excludePaths,
          includeSubdomains: site.includeSubdomains,
        },
      },
    });
    await this.prisma.auditLog.create({
      data: {
        organizationId: user.organizationId,
        userId: user.userId,
        action: 'crawl.start',
        meta: { siteId, runId: run.id },
      },
    });
    this.worker.start(run.id, siteId);
    return run;
  }

  async list(user: AuthUser, siteId: string) {
    await this.sites.get(user, siteId);
    return this.prisma.crawlRun.findMany({
      where: { siteId, organizationId: user.organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async get(user: AuthUser, siteId: string, runId: string) {
    await this.sites.get(user, siteId);
    const run = await this.prisma.crawlRun.findFirst({
      where: { id: runId, siteId, organizationId: user.organizationId },
    });
    if (!run) throw new NotFoundException();
    return run;
  }

  async cancel(user: AuthUser, siteId: string, runId: string) {
    const run = await this.get(user, siteId, runId);
    this.worker.cancel(siteId);
    if (run.status === 'pending' || run.status === 'running') {
      await this.prisma.crawlRun.update({
        where: { id: runId },
        data: { status: 'cancelled', finishedAt: new Date() },
      });
    }
    return { ok: true };
  }

  async dashboard(user: AuthUser, siteId: string) {
    const site = await this.sites.get(user, siteId);
    const latest = await this.prisma.crawlRun.findFirst({
      where: { siteId, organizationId: user.organizationId, status: 'completed' },
      orderBy: { finishedAt: 'desc' },
    });
    const running = await this.prisma.crawlRun.findFirst({
      where: { siteId, status: { in: ['pending', 'running'] } },
      orderBy: { createdAt: 'desc' },
    });
    const sparkline = await this.prisma.crawlRun.findMany({
      where: { siteId, status: 'completed', projectScore: { not: null } },
      orderBy: { finishedAt: 'asc' },
      take: 10,
      select: { id: true, finishedAt: true, projectScore: true, scoreFormulaVersion: true },
    });
    const emptyKpis = {
      openIssueCount: 0,
      criticalCount: 0,
      improvementsCount: 0,
      overallStatus: overallStatus(null, null, 0),
      trend: { delta: null as number | null, scores: sparklineScores(sparkline) },
    };
    if (!latest) {
      return {
        site,
        latestRun: null,
        running,
        sparkline,
        formulaVersion: SCORE_FORMULA_VERSION,
        avgSeo: null,
        avgGeo: null,
        avgRich: null,
        attentionCount: 0,
        geoLlmUsed: false,
        ...emptyKpis,
      };
    }
    const prev = await this.prisma.crawlRun.findFirst({
      where: {
        siteId,
        organizationId: user.organizationId,
        status: 'completed',
        id: { not: latest.id },
      },
      orderBy: { finishedAt: 'desc' },
      select: { id: true },
    });
    const [severityCounts, worstPages, topRaw, pageCount, axisPages, openIssueCount, latestIssueKeys, prevIssueKeys] =
      await Promise.all([
        this.prisma.auditIssue.groupBy({
          by: ['severity'],
          where: { crawlRunId: latest.id, status: { not: 'ignored' } },
          _count: true,
        }),
        this.prisma.pageScore.findMany({
          where: { crawlRunId: latest.id },
          orderBy: { aggregate: 'asc' },
          take: 8,
          include: { page: { select: { url: true, title: true, httpStatus: true } } },
        }),
        this.prisma.auditIssue.groupBy({
          by: ['code', 'severity'],
          where: { crawlRunId: latest.id, status: { not: 'ignored' } },
          _count: true,
        }),
        this.prisma.crawledPage.count({ where: { crawlRunId: latest.id } }),
        this.prisma.pageScore.findMany({
          where: { crawlRunId: latest.id },
          select: {
            seo: true,
            aiReadiness: true,
            richResults: true,
            page: { select: { pageType: true, depth: true, httpStatus: true, indexable: true } },
          },
        }),
        this.prisma.auditIssue.count({
          where: { crawlRunId: latest.id, status: { in: [IssueStatus.open, IssueStatus.in_progress] } },
        }),
        this.prisma.auditIssue.findMany({
          where: { crawlRunId: latest.id },
          select: { code: true, url: true },
        }),
        prev
          ? this.prisma.auditIssue.findMany({
              where: { crawlRunId: prev.id, status: { not: IssueStatus.ignored } },
              select: { code: true, url: true },
            })
          : Promise.resolve([]),
      ]);
    const eligible = axisPages.filter((s) => s.page.httpStatus === 200 && s.page.indexable);
    const axisBase = eligible.map((s) => ({
      pageType: s.page.pageType,
      depth: s.page.depth,
      httpStatus: s.page.httpStatus,
      indexable: s.page.indexable,
    }));
    const avgSeo = weightedMean(axisBase.map((p, i) => ({ ...p, value: eligible[i]!.seo })));
    const avgGeo = weightedMean(axisBase.map((p, i) => ({ ...p, value: eligible[i]!.aiReadiness })));
    const sevMap = Object.fromEntries(severityCounts.map((s) => [s.severity, s._count]));
    const criticalCount = sevMap.critical ?? 0;
    const scores = sparklineScores(sparkline);
    return {
      site,
      latestRun: latest,
      running,
      pageCount,
      avgSeo,
      avgGeo,
      avgRich: weightedMean(axisBase.map((p, i) => ({ ...p, value: eligible[i]!.richResults }))),
      attentionCount: eligible.filter((s) =>
        s.seo < ATTENTION_THRESHOLD || s.aiReadiness < ATTENTION_THRESHOLD || s.richResults < ATTENTION_THRESHOLD,
      ).length,
      geoLlmUsed: latest.geoLlmUsed,
      severityCounts: sevMap,
      worstPages,
      topIssues: topRaw
        .sort((x, y) => y._count - x._count)
        .slice(0, 8)
        .map((t) => ({ code: t.code, severity: t.severity, count: t._count })),
      sparkline,
      formulaVersion: latest.scoreFormulaVersion,
      openIssueCount,
      criticalCount,
      improvementsCount: improvementsCount(prevIssueKeys, latestIssueKeys),
      overallStatus: overallStatus(avgSeo, avgGeo, criticalCount),
      trend: { delta: trendDelta(scores), scores },
    };
  }

  async compare(user: AuthUser, siteId: string, a: string, b: string) {
    await this.sites.get(user, siteId);
    const [runA, runB] = await Promise.all([this.get(user, siteId, a), this.get(user, siteId, b)]);
    const [pagesA, pagesB, issuesA, issuesB] = await Promise.all([
      this.prisma.crawledPage.findMany({ where: { crawlRunId: a }, select: { url: true } }),
      this.prisma.crawledPage.findMany({ where: { crawlRunId: b }, select: { url: true } }),
      this.prisma.auditIssue.count({ where: { crawlRunId: a, status: { not: 'ignored' } } }),
      this.prisma.auditIssue.count({ where: { crawlRunId: b, status: { not: 'ignored' } } }),
    ]);
    const setA = new Set(pagesA.map((p) => p.url));
    const setB = new Set(pagesB.map((p) => p.url));
    return {
      a: runA,
      b: runB,
      addedUrls: [...setB].filter((u) => !setA.has(u)),
      removedUrls: [...setA].filter((u) => !setB.has(u)),
      issueCountA: issuesA,
      issueCountB: issuesB,
      scoreA: runA.projectScore,
      scoreB: runB.projectScore,
    };
  }
}
