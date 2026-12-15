import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsService } from '../../permissions/permissions.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { REQUIRE_PERMISSION_KEY, RequiredPermission } from '../access/require-permission.decorator';
import { AccessScopeService } from '../access/access-scope.service';
import { UserRole } from '../../entities/user.entity';

/**
 * Global authorization guard (runs after the global JwtAuthGuard):
 * - attaches the caller's AccessScope to the request for services to use;
 * - enforces @Roles(...) and @RequirePermission(resource, action).
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionsService: PermissionsService,
    private readonly scopeService: AccessScopeService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) throw new ForbiddenException('Not authenticated');

    request.accessScope = await this.scopeService.forUser(user);

    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, targets);
    if (roles?.length && user.role !== UserRole.SUPERADMIN && !roles.includes(user.role)) {
      throw new ForbiddenException('Your role cannot do this');
    }

    const required = this.reflector.getAllAndOverride<RequiredPermission>(REQUIRE_PERMISSION_KEY, targets);
    if (required && !(await this.permissionsService.can(user, required.resource, required.action))) {
      throw new ForbiddenException(`You are not allowed to ${required.action} ${required.resource}`);
    }
    return true;
  }
}
