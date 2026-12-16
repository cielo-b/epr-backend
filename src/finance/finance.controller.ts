import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BudgetsService } from './budgets.service';
import { RemittancesService } from './remittances.service';
import { DisputeDto, RatesDto, SaveBudgetDto, SendRemittanceDto } from './dto/finance.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { User } from '../entities/user.entity';

const optMonth = (m?: string) => (m ? Number(m) : undefined);

@ApiTags('Budgets and remittances')
@ApiBearerAuth()
@Controller()
export class FinanceController {
  constructor(
    private readonly budgets: BudgetsService,
    private readonly remittances: RemittancesService,
  ) {}

  @Get('budgets/overview')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  overview(@Query('year', ParseIntPipe) year: number, @Scope() scope: AccessScope) {
    return this.budgets.overview(year, scope);
  }

  @Get('budgets')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  @ApiOperation({ summary: 'One unit’s budget with actual figures. No parish or presbytery means the Synod office.' })
  get(@Query('year', ParseIntPipe) year: number, @Scope() scope: AccessScope, @Query('parishId') parishId?: string, @Query('presbyteryId') presbyteryId?: string) {
    return this.budgets.get(year, { parishId: parishId || undefined, presbyteryId: presbyteryId || undefined }, scope);
  }

  /** Accountants draft budgets. */
  @Put('budgets')
  @RequirePermission(R.CONTRIBUTIONS, A.UPDATE)
  save(@Body() dto: SaveBudgetDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.budgets.save(dto, user, scope);
  }

  /** Leaders who approve expenses also approve budgets. */
  @Post('budgets/:id/approve')
  @RequirePermission(R.EXPENSES, A.ASSIGN)
  approve(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.budgets.approve(id, user, scope);
  }

  @Delete('budgets/:id')
  @HttpCode(204)
  @RequirePermission(R.CONTRIBUTIONS, A.UPDATE)
  removeBudget(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.budgets.remove(id, scope);
  }

  @Get('remittances')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  @ApiOperation({ summary: 'What each unit owes upwards for a year or month, and what it has sent' })
  statement(@Query('year', ParseIntPipe) year: number, @Scope() scope: AccessScope, @Query('month') month?: string) {
    return this.remittances.statement(scope, year, optMonth(month));
  }

  @Get('remittances/history')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  history(@Query('year', ParseIntPipe) year: number, @Scope() scope: AccessScope, @Query('month') month?: string) {
    return this.remittances.history(scope, year, optMonth(month));
  }

  @Get('remittances/rates')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  rates() {
    return this.remittances.rates();
  }

  @Put('remittances/rates')
  @RequirePermission(R.CONTRIBUTIONS, A.UPDATE)
  setRates(@Body() dto: RatesDto, @Scope() scope: AccessScope) {
    return this.remittances.setRates(dto, scope);
  }

  @Post('remittances')
  @RequirePermission(R.CONTRIBUTIONS, A.CREATE)
  send(@Body() dto: SendRemittanceDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.remittances.send(dto, user, scope);
  }

  @Delete('remittances/:id')
  @HttpCode(204)
  @RequirePermission(R.CONTRIBUTIONS, A.CREATE)
  removeRemittance(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.remittances.remove(id, scope);
  }

  @Post('remittances/:id/confirm')
  @RequirePermission(R.CONTRIBUTIONS, A.UPDATE)
  confirm(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.remittances.confirm(id, user, scope);
  }

  @Post('remittances/:id/dispute')
  @RequirePermission(R.CONTRIBUTIONS, A.UPDATE)
  dispute(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DisputeDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.remittances.dispute(id, dto, user, scope);
  }
}
