import { Body, Controller, Delete, Get, Param, ParseIntPipe, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ContributionsService } from './contributions.service';
import { CreateContributionDto } from './dto/create-contribution.dto';
import { UpdateContributionDto } from './dto/update-contribution.dto';
import { ContributionType } from '../entities/contribution.entity';
import { User } from '../entities/user.entity';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';

@ApiTags('Contributions')
@ApiBearerAuth()
@Controller('contributions')
export class ContributionsController {
  constructor(private readonly contributionsService: ContributionsService) {}

  @Post()
  @RequirePermission(R.CONTRIBUTIONS, A.CREATE)
  @ApiOperation({ summary: 'Record a contribution (the collector is the logged-in user)' })
  create(@Body() dto: CreateContributionDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.contributionsService.create(dto, user, scope);
  }

  @Get()
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  findAll(
    @Scope() scope: AccessScope,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('memberId') memberId?: string,
    @Query('type') type?: ContributionType,
    @Query('fund') fund?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.contributionsService.findAll(scope, { parishId, presbyteryId, memberId, type, fund, startDate, endDate, limit, offset });
  }

  @Get('summary')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  getFinancialSummary(
    @Scope() scope: AccessScope,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('fund') fund?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.contributionsService.getFinancialSummary(scope, { parishId, presbyteryId, fund, startDate, endDate });
  }

  @Get('monthly-report/:year/:month')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  getMonthlyReport(
    @Scope() scope: AccessScope,
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @Query('parishId') parishId?: string,
  ) {
    return this.contributionsService.getMonthlyReport(scope, year, month, parishId);
  }

  @Get('statement/:memberId')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  @ApiOperation({ summary: 'Giving statement for one member' })
  memberStatement(
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Scope() scope: AccessScope,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.contributionsService.memberStatement(memberId, scope, startDate, endDate);
  }

  @Get('receipt/:receiptNumber')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  findByReceiptNumber(@Param('receiptNumber') n: string, @Scope() scope: AccessScope) {
    return this.contributionsService.findByReceiptNumber(n, scope);
  }

  @Get(':id')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.contributionsService.findOne(id, scope);
  }

  @Patch(':id')
  @RequirePermission(R.CONTRIBUTIONS, A.UPDATE)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateContributionDto, @Scope() scope: AccessScope) {
    return this.contributionsService.update(id, dto, scope);
  }

  @Delete(':id')
  @RequirePermission(R.CONTRIBUTIONS, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.contributionsService.remove(id, scope);
  }
}
