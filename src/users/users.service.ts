import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ChangePasswordDto, UpdateMeDto } from './dto/update-me.dto';
import { User, UserRole } from '../entities/user.entity';
import { UserPermission } from '../entities/user-permission.entity';
import { Member } from '../entities/member.entity';
import { CreateSuperAdminDto } from '../auth/dto/create-superadmin.dto';
import { EmailService } from '../email/email.service';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { AccessLevel, canAssignRole, ROLE_LEVEL } from '../common/access/access-policy';
import { list, listArray, ListQuery } from '../common/dto/paging';

const BCRYPT_ROUNDS = 12;
const INVITE_TTL_MS = 72 * 60 * 60 * 1000;

/** Tokens are emailed in clear and stored only as a SHA-256 hash. */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Fields safe to send to other users (no email, no permissions). */
const DIRECTORY_FIELDS: (keyof User)[] = ['id', 'firstName', 'lastName', 'role', 'avatarUrl', 'parishId'];

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(UserPermission)
    private readonly userPermissionsRepository: Repository<UserPermission>,
    @InjectRepository(Member)
    private readonly membersRepository: Repository<Member>,
    private readonly emailService: EmailService,
    private readonly scopeService: AccessScopeService,
  ) {}

  // ---------------------------------------------------------------- helpers

  /** A user record is "in scope" when the unit it is attached to is. */
  private userInScope(scope: AccessScope, user: Pick<User, 'presbyteryId' | 'parishId' | 'communityId' | 'role'>) {
    if (scope.all) return true;
    if (user.role === UserRole.SUPERADMIN || ROLE_LEVEL[user.role] === AccessLevel.SYNOD) return false;
    if (user.communityId || user.parishId) {
      return this.scopeService.covers(scope, { parishId: user.parishId, communityId: user.communityId });
    }
    return scope.level === AccessLevel.PRESBYTERY && !!user.presbyteryId && user.presbyteryId === scope.presbyteryId;
  }

  private async assertAssignable(actor: User, scope: AccessScope, dto: Partial<CreateUserDto>, target?: User) {
    const role = dto.role ?? target?.role;
    if (dto.role !== undefined && !canAssignRole(actor.role, dto.role)) {
      throw new ForbiddenException('You cannot give a role at or above your own position');
    }
    if (dto.permissions !== undefined && actor.role !== UserRole.SUPERADMIN) {
      throw new ForbiddenException('Only the system administrator can grant individual permissions');
    }
    if (dto.customRoleId !== undefined && actor.role !== UserRole.SUPERADMIN) {
      throw new ForbiddenException('Only the system administrator can assign custom roles');
    }
    const placement = {
      role,
      presbyteryId: dto.presbyteryId ?? target?.presbyteryId,
      parishId: dto.parishId ?? target?.parishId,
      communityId: dto.communityId ?? target?.communityId,
    } as User;
    if (!scope.all) {
      // Units must be inside the actor's own part of the church.
      if (!placement.parishId && !placement.communityId && scope.level !== AccessLevel.PRESBYTERY) {
        placement.parishId = scope.parishIds[0];
        dto.parishId = placement.parishId;
      }
      if (!placement.presbyteryId && scope.presbyteryId) {
        placement.presbyteryId = scope.presbyteryId;
        dto.presbyteryId = scope.presbyteryId;
      }
      if (!this.userInScope(scope, placement)) {
        throw new ForbiddenException('You can only manage users in your own part of the church');
      }
    }
    if (dto.memberId) {
      const member = await this.membersRepository.findOne({ where: { id: dto.memberId }, select: ['id', 'parishId', 'communityId'] });
      if (!member || !this.scopeService.covers(scope, { parishId: member.parishId, communityId: member.communityId })) {
        throw new NotFoundException('Member not found');
      }
      const owner = await this.usersRepository.findOne({ where: { memberId: dto.memberId }, select: ['id'] });
      if (owner && owner.id !== target?.id) throw new ConflictException('This member already has a sign-in');
    }
  }

  private async issueToken(userId: string, ttlMs: number): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex');
    await this.usersRepository.update(userId, {
      resetToken: hashToken(token),
      resetTokenExpires: new Date(Date.now() + ttlMs),
    });
    return token;
  }

  // ---------------------------------------------------------------- admin CRUD

  async create(dto: CreateUserDto, actor: User | null, scope?: AccessScope) {
    if (dto.role === UserRole.SUPERADMIN && actor) {
      throw new ForbiddenException('The system administrator account cannot be created here');
    }
    if (actor && scope) await this.assertAssignable(actor, scope, dto);

    const email = dto.email.trim().toLowerCase();
    if (await this.usersRepository.findOne({ where: { email } })) {
      throw new ConflictException('User with this email already exists');
    }

    const { permissions, password, ...data } = dto;
    // Without a password the account is unusable until the invitation is accepted.
    const hashedPassword = await bcrypt.hash(password || crypto.randomBytes(32).toString('hex'), BCRYPT_ROUNDS);
    const saved = await this.usersRepository.save(
      this.usersRepository.create({ ...data, email, password: hashedPassword, createdById: actor?.id ?? null }),
    );

    if (permissions?.length) {
      await this.userPermissionsRepository.save(
        permissions.map((p) => this.userPermissionsRepository.create({ ...p, userId: saved.id, grantedBy: actor?.id ?? null })),
      );
    }
    if (!password) {
      const token = await this.issueToken(saved.id, INVITE_TTL_MS);
      await this.emailService.sendInvitation(saved.email, token, saved.preferredLanguage ?? undefined, saved.firstName);
    }
    return this.findOne(saved.id);
  }

  async findAll(scope: AccessScope, q: ListQuery = {}) {
    const users = await this.usersRepository.find({
      where: { role: Not(UserRole.SUPERADMIN) },
      relations: ['createdBy', 'customRole'],
      order: { createdAt: 'DESC' },
    });
    // Scope rules live in code (userInScope), so filter and page in memory: accounts are few.
    const words = (q.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const rows = users.filter(
      (u) => this.userInScope(scope, u) && words.every((w) => `${u.firstName} ${u.lastName} ${u.email}`.toLowerCase().includes(w)),
    );
    return listArray(rows, q);
  }

  /** Minimal list of active users, for choosing chat partners and the like. */
  async directory() {
    return this.usersRepository.find({
      where: { isActive: true, role: Not(UserRole.SUPERADMIN) },
      select: DIRECTORY_FIELDS,
      order: { firstName: 'ASC' },
    });
  }

  async findOne(id: string) {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: ['createdBy', 'permissions', 'customRole'],
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async findOneScoped(id: string, scope: AccessScope) {
    const user = await this.findOne(id);
    if (!this.userInScope(scope, user)) throw new NotFoundException('User not found');
    return user;
  }

  async update(id: string, dto: UpdateUserDto, actor: User, scope: AccessScope) {
    const target = await this.findOneScoped(id, scope);
    if (target.role === UserRole.SUPERADMIN && actor.role !== UserRole.SUPERADMIN) {
      throw new ForbiddenException('You cannot change the system administrator');
    }
    if (target.id === actor.id && (dto.role !== undefined || dto.isActive === false)) {
      throw new ForbiddenException('You cannot change your own role or deactivate yourself');
    }
    if (target.role !== UserRole.SUPERADMIN && !canAssignRole(actor.role, target.role)) {
      throw new ForbiddenException('You cannot change a user at or above your own position');
    }
    if (dto.role === UserRole.SUPERADMIN) throw new ForbiddenException('Cannot promote to system administrator');
    await this.assertAssignable(actor, scope, dto, target);

    const { permissions, ...data } = dto;
    if (data.email) {
      data.email = data.email.trim().toLowerCase();
      const clash = await this.usersRepository.findOne({ where: { email: data.email, id: Not(id) } });
      if (clash) throw new ConflictException('User with this email already exists');
    }
    if (Object.keys(data).length) await this.usersRepository.update(id, data);

    // Someone else moved this account to a new address: tell the old one, so a takeover is noticed.
    if (data.email && data.email !== target.email && target.id !== actor.id) {
      const lang = target.preferredLanguage ?? undefined;
      this.emailService
        .sendEmailChangedNotice(target.email, data.email, `${actor.firstName} ${actor.lastName}`.trim(), target.firstName, lang)
        .catch(() => undefined);
    }

    if (permissions) {
      await this.userPermissionsRepository.delete({ userId: id });
      if (permissions.length) {
        await this.userPermissionsRepository.save(
          permissions.map((p) => this.userPermissionsRepository.create({ ...p, userId: id, grantedBy: actor.id })),
        );
      }
    }
    return this.findOne(id);
  }

  async remove(id: string, actor: User, scope: AccessScope) {
    const target = await this.findOneScoped(id, scope);
    if (target.id === actor.id) throw new ForbiddenException('You cannot delete your own account');
    if (target.role === UserRole.SUPERADMIN) throw new ForbiddenException('Cannot delete the system administrator');
    if (!canAssignRole(actor.role, target.role)) throw new ForbiddenException('You cannot delete a user at or above your own position');
    await this.usersRepository.delete(id);
    return { message: 'User deleted successfully' };
  }

  async getUsersByRole(role: UserRole, scope: AccessScope) {
    const users = await this.usersRepository.find({ where: { role, isActive: true } });
    return users.filter((u) => this.userInScope(scope, u));
  }

  // ---------------------------------------------------------------- self-service

  async updateMe(userId: string, dto: UpdateMeDto) {
    await this.usersRepository.update(userId, dto);
    return this.findOne(userId);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.findByIdWithPassword(userId);
    if (!user || !(await bcrypt.compare(dto.currentPassword, user.password))) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('The new password must be different');
    }
    await this.setPassword(userId, dto.newPassword);
    return { message: 'Password changed' };
  }

  async updateAvatar(id: string, avatarUrl: string) {
    await this.usersRepository.update(id, { avatarUrl });
    return this.findOne(id);
  }

  // ---------------------------------------------------------------- auth support

  async findByEmailWithPassword(email: string) {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('LOWER(user.email) = LOWER(:email)', { email: email.trim() })
      .getOne();
  }

  async findByEmail(email: string) {
    return this.usersRepository
      .createQueryBuilder('user')
      .where('LOWER(user.email) = LOWER(:email)', { email: email.trim() })
      .getOne();
  }

  private async findByIdWithPassword(id: string) {
    return this.usersRepository.createQueryBuilder('user').addSelect('user.password').where('user.id = :id', { id }).getOne();
  }

  /** Looks up a user by an emailed token; returns null if unknown or expired. */
  async findByValidToken(token: string) {
    const user = await this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.resetTokenExpires')
      .where('user.resetToken = :hash', { hash: hashToken(token) })
      .getOne();
    if (!user || !user.resetTokenExpires || user.resetTokenExpires < new Date()) return null;
    return user;
  }

  async issueResetToken(userId: string) {
    return this.issueToken(userId, 60 * 60 * 1000);
  }

  async setPassword(userId: string, newPassword: string) {
    await this.usersRepository.update(userId, {
      password: await bcrypt.hash(newPassword, BCRYPT_ROUNDS),
      passwordChangedAt: new Date(),
      resetToken: null,
      resetTokenExpires: null,
    });
  }

  async createSuperAdmin(dto: CreateSuperAdminDto) {
    if (await this.usersRepository.findOne({ where: { role: UserRole.SUPERADMIN } })) {
      throw new ConflictException('A Superadmin already exists');
    }
    return this.create(
      {
        email: dto.email,
        password: dto.password,
        firstName: dto.firstName,
        lastName: dto.lastName,
        role: UserRole.SUPERADMIN,
        isActive: true,
      },
      null,
    );
  }

  /** Used by chat etc. to check participants exist. */
  async existingIds(ids: string[]) {
    if (!ids.length) return [];
    const rows = await this.usersRepository.find({ where: { id: In(ids) }, select: ['id'] });
    return rows.map((r) => r.id);
  }
}
