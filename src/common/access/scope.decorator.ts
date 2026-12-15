import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AccessScope } from './access-scope.service';

/** The caller's AccessScope, computed by the global PermissionGuard. */
export const Scope = createParamDecorator((_: unknown, ctx: ExecutionContext): AccessScope => {
  const request = ctx.switchToHttp().getRequest();
  return request.accessScope;
});
