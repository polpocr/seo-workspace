import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma.service';
import { AuthUser } from './auth.guards';
import { AcceptInviteDto, InviteDto, LoginDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  token(user: AuthUser): string {
    return this.jwt.sign(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
      include: { memberships: true },
    });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    const m =
      (dto.organizationId
        ? user.memberships.find((x) => x.organizationId === dto.organizationId)
        : user.memberships[0]) ?? null;
    if (!m) throw new UnauthorizedException('Sin organización');
    const payload: AuthUser = {
      userId: user.id,
      email: user.email,
      organizationId: m.organizationId,
      role: m.role,
      siteIds: Array.isArray(m.siteIds) ? (m.siteIds as string[]) : [],
    };
    return { token: this.token(payload), user: payload };
  }

  async acceptInvite(dto: AcceptInviteDto) {
    const invite = await this.prisma.invite.findUnique({ where: { token: dto.token } });
    if (!invite || invite.acceptedAt) throw new BadRequestException('Invitación inválida');
    const email = invite.email.toLowerCase();
    let user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email,
          name: dto.name,
          passwordHash: await bcrypt.hash(dto.password, 10),
        },
      });
    }
    await this.prisma.membership.upsert({
      where: { organizationId_userId: { organizationId: invite.organizationId, userId: user.id } },
      create: {
        organizationId: invite.organizationId,
        userId: user.id,
        role: invite.role,
        siteIds: invite.siteIds ?? [],
      },
      update: { role: invite.role, siteIds: invite.siteIds ?? [] },
    });
    await this.prisma.invite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } });
    const payload: AuthUser = {
      userId: user.id,
      email: user.email,
      organizationId: invite.organizationId,
      role: invite.role,
      siteIds: Array.isArray(invite.siteIds) ? (invite.siteIds as string[]) : [],
    };
    return { token: this.token(payload), user: payload };
  }

  async invite(user: AuthUser, dto: InviteDto, productUrl: string) {
    const token = randomBytes(24).toString('hex');
    await this.prisma.invite.create({
      data: {
        organizationId: user.organizationId,
        email: dto.email.toLowerCase(),
        role: dto.role,
        siteIds: dto.siteIds ?? [],
        token,
        invitedById: user.userId,
      },
    });
    await this.prisma.auditLog.create({
      data: {
        organizationId: user.organizationId,
        userId: user.userId,
        action: 'invite.create',
        meta: { email: dto.email, role: dto.role },
      },
    });
    return { token, url: `${productUrl}/invite/${token}` };
  }
}
