import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { Resend } from 'resend';
import { PrismaService } from '../prisma.service';
import { AuthUser } from './auth.guards';
import { AcceptInviteDto, InviteDto, LoginDto } from './auth.dto';
import { inviteEmail } from './invite-email';

@Injectable()
export class AuthService {
  private readonly log = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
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
    const url = `${productUrl}/invite/${token}`;
    const org = await this.prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { name: true },
    });
    const emailed = await this.sendInviteEmail({
      to: dto.email.toLowerCase(),
      orgName: org?.name ?? 'SEO Workspace',
      role: dto.role,
      url,
    });
    return { token, url, emailed };
  }

  private async sendInviteEmail(opts: {
    to: string;
    orgName: string;
    role: InviteDto['role'];
    url: string;
  }): Promise<boolean> {
    const apiKey = this.config.get<string>('RESEND_API_KEY')?.trim();
    const from = this.config.get<string>('RESEND_FROM_EMAIL')?.trim();
    if (!apiKey || !from) {
      if (process.env.NODE_ENV === 'production') {
        throw new InternalServerErrorException(
          'RESEND_API_KEY o RESEND_FROM_EMAIL no están configurados',
        );
      }
      this.log.warn('Resend no configurado: se devuelve el enlace de invitación');
      return false;
    }
    const content = inviteEmail({ orgName: opts.orgName, role: opts.role, url: opts.url });
    const { error } = await new Resend(apiKey).emails.send({
      from,
      to: [opts.to],
      subject: content.subject,
      html: content.html,
      text: content.text,
    });
    if (error) {
      this.log.error(`Resend rechazó el correo para ${opts.to}: ${error.message}`);
      throw new BadGatewayException('No se pudo enviar el correo de invitación');
    }
    return true;
  }
}
