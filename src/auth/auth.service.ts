import { AuditService } from '../audit/audit.service';
import { Lang } from '../common/i18n/lang';
import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { EmailService } from '../email/email.service';
import { CreateSuperAdminDto } from './dto/create-superadmin.dto';

// Compared against when the email is unknown, so both cases take the same time.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 12);

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private emailService: EmailService,
    private auditService: AuditService,
  ) {}

  async validateUser(email: string, password: string) {
    const user = await this.usersService.findByEmailWithPassword(email);
    const ok = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
    if (!user || !ok || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const { password: _, ...safe } = user;
    return safe;
  }

  async login(loginDto: LoginDto, meta: { ip?: string; userAgent?: string } = {}) {
    let user: Awaited<ReturnType<AuthService['validateUser']>>;
    try {
      user = await this.validateUser(loginDto.email, loginDto.password);
    } catch (e) {
      await this.auditService.log({
        action: 'LOGIN', module: 'auth', outcome: 'failure',
        description: 'Failed login', payload: { email: loginDto.email?.toLowerCase() },
        ipAddress: meta.ip, userAgent: meta.userAgent,
      });
      throw e;
    }
    await this.auditService.log({
      action: 'LOGIN', module: 'auth', description: 'Login',
      actorId: user.id, actorName: `${user.firstName} ${user.lastName}`,
      parishId: user.parishId, presbyteryId: user.presbyteryId,
      ipAddress: meta.ip, userAgent: meta.userAgent,
    });
    const payload = { sub: user.id, role: user.role };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        presbyteryId: user.presbyteryId,
        parishId: user.parishId,
        communityId: user.communityId,
        avatarUrl: user.avatarUrl,
        memberId: user.memberId ?? null,
        preferredLanguage: user.preferredLanguage,
      },
    };
  }

  private ensureValidSuperadminKey(key: string) {
    const expected = this.configService.get<string>('SUPERADMIN_CREATION_KEY');
    if (!expected || expected.length < 24 || !key) {
      throw new ForbiddenException('Invalid or missing super admin creation key');
    }
    const a = crypto.createHash('sha256').update(key).digest();
    const b = crypto.createHash('sha256').update(expected).digest();
    if (!crypto.timingSafeEqual(a, b)) {
      throw new ForbiddenException('Invalid or missing super admin creation key');
    }
  }

  async verifySuperAdminKey(superadminCreationKey: string) {
    this.ensureValidSuperadminKey(superadminCreationKey);
    return { message: 'Key is valid.' };
  }

  /** One-time bootstrap: works only while no system administrator exists. */
  async createSuperAdmin(dto: CreateSuperAdminDto) {
    this.ensureValidSuperadminKey(dto.superadminCreationKey);
    try {
      const user = await this.usersService.createSuperAdmin(dto);
      return { id: user.id, email: user.email, role: user.role };
    } catch (e) {
      if (e instanceof ConflictException) throw new ForbiddenException('Setup has already been completed');
      throw e;
    }
  }

  async forgotPassword(email: string, lang?: Lang) {
    const generic = { message: 'If this email exists, a password reset link has been sent.' };
    const user = await this.usersService.findByEmail(email);
    if (!user || !user.isActive) return generic;
    const token = await this.usersService.issueResetToken(user.id);
    await this.emailService.sendPasswordResetEmail(user.email, token, user.firstName, user.preferredLanguage ?? lang);
    return generic;
  }

  async setPassword(token: string, newPassword: string) {
    const user = await this.usersService.findByValidToken(token);
    if (!user) throw new UnauthorizedException('Invalid or expired token');
    await this.usersService.setPassword(user.id, newPassword);
    return { message: 'Password set successfully' };
  }
}
