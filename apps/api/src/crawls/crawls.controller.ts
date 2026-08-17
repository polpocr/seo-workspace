import { Controller, Get, Param, Post, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { CrawlsService } from './crawls.service';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { PrismaService } from '../prisma.service';
import { SitesService } from '../sites/sites.service';

@Controller('sites/:siteId')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CrawlsController {
  constructor(
    private crawls: CrawlsService,
    private prisma: PrismaService,
    private sites: SitesService,
  ) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser, @Param('siteId') siteId: string) {
    return this.crawls.dashboard(user, siteId);
  }

  @Get('crawls')
  list(@CurrentUser() user: AuthUser, @Param('siteId') siteId: string) {
    return this.crawls.list(user, siteId);
  }

  @Post('crawls')
  @Roles('admin', 'editor')
  start(@CurrentUser() user: AuthUser, @Param('siteId') siteId: string) {
    return this.crawls.start(user, siteId);
  }

  @Get('crawls/compare')
  compare(
    @CurrentUser() user: AuthUser,
    @Param('siteId') siteId: string,
    @Query('a') a: string,
    @Query('b') b: string,
  ) {
    return this.crawls.compare(user, siteId, a, b);
  }

  @Get('crawls/:runId')
  get(@CurrentUser() user: AuthUser, @Param('siteId') siteId: string, @Param('runId') runId: string) {
    return this.crawls.get(user, siteId, runId);
  }

  @Post('crawls/:runId/cancel')
  @Roles('admin', 'editor')
  cancel(@CurrentUser() user: AuthUser, @Param('siteId') siteId: string, @Param('runId') runId: string) {
    return this.crawls.cancel(user, siteId, runId);
  }

  @Get('export/pages.csv')
  async exportPages(
    @CurrentUser() user: AuthUser,
    @Param('siteId') siteId: string,
    @Query('runId') runId: string | undefined,
    @Res() res: Response,
  ) {
    await this.sites.get(user, siteId);
    const run =
      runId ??
      (
        await this.prisma.crawlRun.findFirst({
          where: { siteId, status: 'completed' },
          orderBy: { finishedAt: 'desc' },
        })
      )?.id;
    const pages = run
      ? await this.prisma.crawledPage.findMany({
          where: { crawlRunId: run, organizationId: user.organizationId },
          include: { score: true },
        })
      : [];
    const header = 'url,status,title,indexable,depth,seo,geo,rich,score,wordCount\n';
    const body = pages
      .map((p) =>
        [
          csv(p.url),
          p.httpStatus,
          csv(p.title),
          p.indexable,
          p.depth,
          p.score?.seo ?? '',
          p.score?.aiReadiness ?? '',
          p.score?.richResults ?? '',
          p.score?.aggregate ?? '',
          p.wordCount,
        ].join(','),
      )
      .join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename=inventario.csv');
    res.send(header + body);
  }

  @Get('export/issues.csv')
  async exportIssues(
    @CurrentUser() user: AuthUser,
    @Param('siteId') siteId: string,
    @Query('runId') runId: string | undefined,
    @Res() res: Response,
  ) {
    await this.sites.get(user, siteId);
    const run =
      runId ??
      (
        await this.prisma.crawlRun.findFirst({
          where: { siteId, status: 'completed' },
          orderBy: { finishedAt: 'desc' },
        })
      )?.id;
    const issues = run
      ? await this.prisma.auditIssue.findMany({
          where: { crawlRunId: run, organizationId: user.organizationId },
        })
      : [];
    const header = 'code,severity,url,field,value,status,recommendation\n';
    const body = issues
      .map((i) =>
        [csv(i.code), i.severity, csv(i.url), csv(i.field), csv(i.value), i.status, csv(i.recommendation)].join(','),
      )
      .join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename=incidencias.csv');
    res.send(header + body);
  }
}

function csv(v: string) {
  if (v.includes(',') || v.includes('"') || v.includes('\n')) return `"${v.replace(/"/g, '""')}"`;
  return v;
}
