import { Request } from 'express';
import { Controller, Post, Body, Get, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { langOfRequest } from '../common/i18n/lang';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Throttle } from '@nestjs/throttler';

// Per client IP: slows down password guessing and email flooding.
// AUTH_RATE_LIMIT may raise it on a development machine (for scripts/check-roles.js); keep the default in production.
const STRICT = { default: { ttl: 15 * 60_000, limit: Number(process.env.AUTH_RATE_LIMIT) || 10 } };
import { VerifySuperAdminKeyDto } from './dto/verify-superadmin-key.dto';
import { CreateSuperAdminDto } from './dto/create-superadmin.dto';
import { SetPasswordDto } from './dto/set-password.dto';

import { ForgotPasswordDto } from './dto/forgot-password.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) { }

  @Public()
  @Throttle(STRICT)
  @Post('login')
  @ApiOperation({ summary: 'User login' })
  async login(@Body() loginDto: LoginDto, @Req() req: Request) {
    return this.authService.login(loginDto, { ip: req.ip, userAgent: req.headers['user-agent'] });
  }

  @Public()
  @Throttle(STRICT)
  @Post('forgot-password')
  @ApiOperation({ summary: 'Request password reset email' })
  @ApiResponse({ status: 200, description: 'Reset email sent if user exists.' })
  async forgotPassword(@Body() body: ForgotPasswordDto, @Req() req: Request) {
    return this.authService.forgotPassword(body.email, langOfRequest(req));
  }

  @Public()
  @Throttle(STRICT)
  @Post('verify-superadmin-key')
  @ApiOperation({ summary: 'Verify key required to create a Superadmin user' })
  @ApiResponse({ status: 201, description: 'Key is valid; Superadmin creation authorized.' })
  @ApiResponse({ status: 403, description: 'Invalid or missing super admin creation key.' })
  async verifySuperAdminKey(@Body() body: VerifySuperAdminKeyDto) {
    return this.authService.verifySuperAdminKey(body.superadminCreationKey);
  }

  @Public()
  @Throttle(STRICT)
  @Post('create-superadmin')
  @ApiOperation({ summary: 'Create the first Superadmin (requires SUPERADMIN_CREATION_KEY)' })
  @ApiResponse({ status: 201, description: 'Superadmin created successfully.' })
  @ApiResponse({ status: 403, description: 'Invalid or missing super admin creation key.' })
  @ApiResponse({ status: 409, description: 'A Superadmin already exists.' })
  async createSuperAdmin(@Body() body: CreateSuperAdminDto) {
    return this.authService.createSuperAdmin(body);
  }

  @Public()
  @Throttle(STRICT)
  @Post('set-password')
  @ApiOperation({ summary: 'Set password using invitation/reset token' })
  @ApiResponse({ status: 201, description: 'Password set successfully.' })
  @ApiResponse({ status: 401, description: 'Invalid or expired token.' })
  async setPassword(@Body() body: SetPasswordDto) {
    return this.authService.setPassword(body.token, body.newPassword);
  }

  @Get('profile')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  async getProfile(@CurrentUser() user: any) {
    return user;
  }
}

