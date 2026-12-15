import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../entities/user.entity';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';

@ApiTags('Admin')
@ApiBearerAuth()
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Dashboard figures for the caller’s part of the church' })
  getDashboardStats(@Scope() scope: AccessScope) {
    return this.adminService.getDashboardStats(scope);
  }

  @Get('system-health')
  @Roles(UserRole.SUPERADMIN)
  getSystemHealth() {
    return this.adminService.getSystemHealth();
  }

  @Get('statistics/users')
  @RequirePermission(R.USERS, A.VIEW)
  getUserStatistics(@Scope() scope: AccessScope) {
    return this.adminService.getUserStatistics(scope);
  }

  @Get('statistics/church')
  @RequirePermission(R.MEMBERS, A.VIEW)
  getChurchStatistics(@Scope() scope: AccessScope) {
    return this.adminService.getChurchStatistics(scope);
  }

  @Get('statistics/financial')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  getFinancialStatistics(@Scope() scope: AccessScope) {
    return this.adminService.getFinancialStatistics(scope);
  }

  @Get('statistics/expenses')
  @RequirePermission(R.EXPENSES, A.VIEW)
  getExpenseStatistics(@Scope() scope: AccessScope) {
    return this.adminService.getExpenseStatistics(scope);
  }

  @Get('statistics/clergy')
  @RequirePermission(R.CLERGY, A.VIEW)
  getClergyStatistics(@Scope() scope: AccessScope) {
    return this.adminService.getClergyStatistics(scope);
  }
}
