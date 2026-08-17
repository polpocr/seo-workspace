import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { IssueStatus } from '../generated/prisma/client';
import { IssuesService } from './issues.service';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { IsIn } from 'class-validator';

class PatchIssueDto {
  @IsIn(['open', 'in_progress', 'resolved', 'ignored'])
  status!: IssueStatus;
}

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class IssuesController {
  constructor(private issues: IssuesService) {}

  @Get('sites/:siteId/issues')
  list(
    @CurrentUser() user: AuthUser,
    @Param('siteId') siteId: string,
    @Query() q: { runId?: string; code?: string; status?: string; severity?: string },
  ) {
    return this.issues.list(user, siteId, q);
  }

  @Patch('issues/:id')
  @Roles('admin', 'editor')
  patch(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: PatchIssueDto) {
    return this.issues.patch(user, id, dto.status);
  }
}
