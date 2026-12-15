import { SetMetadata } from '@nestjs/common';
import { PermissionAction, PermissionResource } from '../../entities/user-permission.entity';

export const REQUIRE_PERMISSION_KEY = 'requirePermission';

export interface RequiredPermission {
  resource: PermissionResource;
  action: PermissionAction;
}

/** Route may only be used by users allowed `action` on `resource`. */
export const RequirePermission = (resource: PermissionResource, action: PermissionAction) =>
  SetMetadata(REQUIRE_PERMISSION_KEY, { resource, action } as RequiredPermission);
