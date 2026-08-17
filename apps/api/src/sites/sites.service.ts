import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuthUser, assertSiteAccess } from '../auth/auth.guards';
import { CreateSiteDto, UpdateSiteDto } from './sites.dto';
import { assertPublicUrl, SsrfError } from '../crawl/ssrf';
import { fetchUrl } from '../crawl/engine';
import { DEFAULT_CRAWL } from '../crawl/types';
import { ConfigService } from '@nestjs/config';
import { encryptSecret, getEncryptionKey, toPublicSite } from '../lib/secrets';

@Injectable()
export class SitesService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  private ua() {
    const product = this.config.get('PRODUCT_URL', 'https://example.com');
    return `SEOWorkspaceBot/1.0 (+${product})`;
  }

  async create(user: AuthUser, dto: CreateSiteDto) {
    let startUrl: string;
    try {
      const u = await assertPublicUrl(dto.startUrl, { allowPrivate: process.env.CRAWL_ALLOW_PRIVATE === '1' });
      startUrl = u.href;
    } catch (err) {
      if (err instanceof SsrfError) throw new BadRequestException(err.message);
      throw new BadRequestException('URL inválida');
    }

    const org = await this.prisma.organization.findUnique({ where: { id: user.organizationId } });
    if (!org) throw new NotFoundException();
    const maxPages = Math.min(dto.maxPages ?? 500, org.crawlPageCap);

    let normalizedHost = new URL(startUrl).hostname.toLowerCase();
    try {
      const probe = await fetchUrl(startUrl, {
        ...DEFAULT_CRAWL,
        userAgent: this.ua(),
        startUrl,
        maxPages: 1,
        respectRobots: true,
        includePaths: [],
        excludePaths: [],
        includeSubdomains: false,
        allowPrivate: process.env.CRAWL_ALLOW_PRIVATE === '1',
      });
      if (probe.finalUrl) normalizedHost = new URL(probe.finalUrl).hostname.toLowerCase();
    } catch {
      /* keep host from startUrl */
    }

    const site = await this.prisma.site.create({
      data: {
        organizationId: user.organizationId,
        name: dto.name,
        startUrl,
        normalizedHost,
        brand: dto.brand ?? '',
        language: dto.language ?? 'es',
        market: dto.market ?? '',
        description: dto.description ?? '',
        maxPages,
        includePaths: [],
        excludePaths: [],
      },
    });
    return toPublicSite(site);
  }

  async list(user: AuthUser) {
    const ids = user.siteIds ?? [];
    const sites = await this.prisma.site.findMany({
      where: {
        organizationId: user.organizationId,
        ...(ids.length ? { id: { in: ids } } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    return sites.map(toPublicSite);
  }

  async get(user: AuthUser, id: string) {
    assertSiteAccess(user, id);
    const site = await this.prisma.site.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!site) throw new NotFoundException();
    return toPublicSite(site);
  }

  async update(user: AuthUser, id: string, dto: UpdateSiteDto) {
    await this.get(user, id);
    const org = await this.prisma.organization.findUnique({ where: { id: user.organizationId } });
    const maxPages = dto.maxPages != null ? Math.min(dto.maxPages, org?.crawlPageCap ?? 500) : undefined;
    let aiApiKeyCiphertext: string | null | undefined;
    if (dto.aiApiKey !== undefined) {
      const trimmed = dto.aiApiKey.trim();
      if (!trimmed) {
        aiApiKeyCiphertext = null;
      } else {
        try {
          aiApiKeyCiphertext = encryptSecret(trimmed, getEncryptionKey());
        } catch {
          throw new BadRequestException('ENCRYPTION_KEY no está configurada en el servidor');
        }
      }
    }
    const site = await this.prisma.site.update({
      where: { id },
      data: {
        name: dto.name,
        brand: dto.brand,
        language: dto.language,
        market: dto.market,
        description: dto.description,
        maxPages,
        respectRobots: dto.respectRobots,
        includePaths: dto.includePaths,
        excludePaths: dto.excludePaths,
        includeSubdomains: dto.includeSubdomains,
        ...(aiApiKeyCiphertext !== undefined ? { aiApiKeyCiphertext } : {}),
      },
    });
    return toPublicSite(site);
  }

  async remove(user: AuthUser, id: string) {
    await this.get(user, id);
    await this.prisma.site.delete({ where: { id } });
    return { ok: true };
  }
}
