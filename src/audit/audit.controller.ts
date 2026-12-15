import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuditService } from './audit.service';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';

@ApiTags('Audit Logs')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @RequirePermission(R.AUDIT_LOGS, A.VIEW)
  @ApiOperation({ summary: 'Activity log (synod-level users see everything, others see actions of users in their units)' })
  findAll(
    @Scope() scope: AccessScope,
    @Query('module') module?: string,
    @Query('action') action?: string,
    @Query('actorId') actorId?: string,
    @Query('recordId') recordId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.auditService.findAll(scope, { module, action, actorId, recordId, startDate, endDate, limit, offset });
  }
}
