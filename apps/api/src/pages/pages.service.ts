import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma.service';
import { AuthUser } from '../auth/auth.guards';
import { SitesService } from '../sites/sites.service';
import { ATTENTION_THRESHOLD, toPublicScore } from '../crawl/scorer';

@Injectable()
export class PagesService {
  constructor(
    private prisma: PrismaService,
    private sites: SitesService,
  ) {}

  async list(
    user: AuthUser,
    siteId: string,
    q: {
      runId?: string;
      search?: string;
      status?: string;
      indexable?: string;
      pageType?: string;
      severity?: string;
      canonical?: string;
      schema?: string;
      depth?: string;
      skip?: string;
      take?: string;
      health?: string;
    },
  ) {
    await this.sites.get(user, siteId);
    const runId =
      q.runId ??
      (
        await this.prisma.crawlRun.findFirst({
          where: { siteId, organizationId: user.organizationId, status: 'completed' },
          orderBy: { finishedAt: 'desc' },
        })
      )?.id;
    if (!runId) return { items: [], total: 0, runId: null };
    const where: Prisma.CrawledPageWhereInput = {
      crawlRunId: runId,
      organizationId: user.organizationId,
    };
    if (q.search) {
      where.OR = [
        { url: { contains: q.search } },
        { title: { contains: q.search } },
      ];
    }
    if (q.status) where.httpStatus = Number(q.status);
    if (q.indexable === 'true') where.indexable = true;
    if (q.indexable === 'false') where.indexable = false;
    if (q.pageType) where.pageType = q.pageType as Prisma.CrawledPageWhereInput['pageType'];
    if (q.depth) where.depth = Number(q.depth);
    if (q.canonical === 'yes') where.NOT = { canonical: '' };
    if (q.canonical === 'no') where.canonical = '';
    if (q.schema === 'yes') where.NOT = [{ schemaTypes: { equals: [] } }];
    if (q.health === 'attention' || q.health === 'healthy') {
      where.httpStatus = 200;
      where.indexable = true;
      where.score =
        q.health === 'attention'
          ? {
              is: {
                OR: [
                  { seo: { lt: ATTENTION_THRESHOLD } },
                  { aiReadiness: { lt: ATTENTION_THRESHOLD } },
                  { richResults: { lt: ATTENTION_THRESHOLD } },
                ],
              },
            }
          : {
              is: {
                AND: [
                  { seo: { gte: ATTENTION_THRESHOLD } },
                  { aiReadiness: { gte: ATTENTION_THRESHOLD } },
                  { richResults: { gte: ATTENTION_THRESHOLD } },
                ],
              },
            };
    }
    const skip = Number(q.skip ?? 0);
    const take = Math.min(100, Number(q.take ?? 50));
    const [items, total] = await Promise.all([
      this.prisma.crawledPage.findMany({
        where,
        skip,
        take,
        include: { score: true, issues: { select: { severity: true, code: true } } },
        orderBy: { depth: 'asc' },
      }),
      this.prisma.crawledPage.count({ where }),
    ]);
    return {
      items: items.map((p) => ({
        ...p,
        score: p.score ? toPublicScore(p.score) : null,
      })),
      total,
      runId,
      skip,
      take,
    };
  }

  async get(user: AuthUser, siteId: string, pageId: string) {
    await this.sites.get(user, siteId);
    const page = await this.prisma.crawledPage.findFirst({
      where: { id: pageId, siteId, organizationId: user.organizationId },
      include: { score: true, issues: true },
    });
    if (!page) throw new NotFoundException();
    return { ...page, score: page.score ? toPublicScore(page.score) : null };
  }
}
