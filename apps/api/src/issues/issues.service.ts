import { Injectable, NotFoundException } from '@nestjs/common';
import { IssueStatus, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma.service';
import { AuthUser } from '../auth/auth.guards';
import { SitesService } from '../sites/sites.service';

@Injectable()
export class IssuesService {
  constructor(
    private prisma: PrismaService,
    private sites: SitesService,
  ) {}

  async list(user: AuthUser, siteId: string, q: { runId?: string; code?: string; status?: string; severity?: string }) {
    await this.sites.get(user, siteId);
    const runId =
      q.runId ??
      (
        await this.prisma.crawlRun.findFirst({
          where: { siteId, organizationId: user.organizationId, status: 'completed' },
          orderBy: { finishedAt: 'desc' },
        })
      )?.id;
    if (!runId) return { items: [], grouped: [], runId: null };
    const where: Prisma.AuditIssueWhereInput = { crawlRunId: runId, organizationId: user.organizationId };
    if (q.code) where.code = q.code;
    if (q.status) where.status = q.status as IssueStatus;
    if (q.severity) where.severity = q.severity as Prisma.AuditIssueWhereInput['severity'];
    const items = await this.prisma.auditIssue.findMany({ where, orderBy: [{ severity: 'asc' }, { code: 'asc' }] });
    const groupedMap = new Map<string, { code: string; severity: string; count: number; description: string }>();
    for (const i of items) {
      const g = groupedMap.get(i.code) ?? { code: i.code, severity: i.severity, count: 0, description: i.description };
      g.count++;
      groupedMap.set(i.code, g);
    }
    return { items, grouped: [...groupedMap.values()], runId };
  }

  async patch(user: AuthUser, id: string, status: IssueStatus) {
    const issue = await this.prisma.auditIssue.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!issue) throw new NotFoundException();
    await this.sites.get(user, issue.siteId);
    const updated = await this.prisma.auditIssue.update({ where: { id }, data: { status } });
    if (status === IssueStatus.ignored) {
      await this.prisma.issueSuppression.upsert({
        where: {
          siteId_code_canonicalUrl: { siteId: issue.siteId, code: issue.code, canonicalUrl: issue.url },
        },
        create: {
          organizationId: user.organizationId,
          siteId: issue.siteId,
          code: issue.code,
          canonicalUrl: issue.url,
        },
        update: {},
      });
    }
    await this.prisma.auditLog.create({
      data: {
        organizationId: user.organizationId,
        userId: user.userId,
        action: 'issue.status',
        meta: { id, status, code: issue.code },
      },
    });
    return updated;
  }
}
