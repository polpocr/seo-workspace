import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AcceptInviteDto, InviteDto, LoginDto } from './auth.dto';
import { AuthUser, CurrentUser, JwtAuthGuard, Roles, RolesGuard } from './auth.guards';
import { ConfigService } from '@nestjs/config';

@Controller()
export class AuthController {
  constructor(
    private auth: AuthService,
    private config: ConfigService,
  ) {}

  @Post('auth/login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Post('auth/accept-invite')
  accept(@Body() dto: AcceptInviteDto) {
    return this.auth.acceptInvite(dto);
  }

  @Get('auth/me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Post('invites')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  invite(@CurrentUser() user: AuthUser, @Body() dto: InviteDto) {
    const product = this.config.get('PRODUCT_URL', 'http://localhost:5173');
    return this.auth.invite(user, dto, product);
  }
}
