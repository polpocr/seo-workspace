import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { PagesService } from './pages.service';
import { AuthUser, CurrentUser, JwtAuthGuard, RolesGuard } from '../auth/auth.guards';

@Controller('sites/:siteId/pages')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PagesController {
  constructor(private pages: PagesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('siteId') siteId: string, @Query() q: Record<string, string>) {
    return this.pages.list(user, siteId, q);
  }

  @Get(':pageId')
  get(@CurrentUser() user: AuthUser, @Param('siteId') siteId: string, @Param('pageId') pageId: string) {
    return this.pages.get(user, siteId, pageId);
  }
}
