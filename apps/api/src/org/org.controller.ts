import { Controller, Get, Patch, Body, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

class PatchOrgDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5000)
  crawlPageCap?: number;
}

@Controller('org')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrgController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async get(@CurrentUser() user: AuthUser) {
    return this.prisma.organization.findUnique({ where: { id: user.organizationId } });
  }

  @Patch()
  @Roles('admin')
  async patch(@CurrentUser() user: AuthUser, @Body() dto: PatchOrgDto) {
    return this.prisma.organization.update({
      where: { id: user.organizationId },
      data: { name: dto.name, crawlPageCap: dto.crawlPageCap },
    });
  }

  @Get('users')
  @Roles('admin')
  async users(@CurrentUser() user: AuthUser) {
    const members = await this.prisma.membership.findMany({
      where: { organizationId: user.organizationId },
      include: { user: { select: { id: true, email: true, name: true } } },
    });
    const invites = await this.prisma.invite.findMany({
      where: { organizationId: user.organizationId, acceptedAt: null },
    });
    return { members, invites };
  }
}
