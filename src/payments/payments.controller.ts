import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { PaymentsService } from './payments.service';
import { GiveDto, RequestPaymentDto } from './dto/payment.dto';
import { MOBILE_MONEY_PROVIDER, MobileMoneyProvider } from './providers/mobile-money.provider';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { ApiList, List, ListQuery } from '../common/dto/paging';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { User } from '../entities/user.entity';

@ApiTags('Mobile money')
@ApiBearerAuth()
@Controller()
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly scopes: AccessScopeService,
    @Inject(MOBILE_MONEY_PROVIDER) private readonly provider: MobileMoneyProvider,
  ) {}

  @Post('me/member/give')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Give to your parish from your phone' })
  give(@Body() dto: GiveDto, @CurrentUser() user: User) {
    return this.payments.give(dto, user);
  }

  @Get('me/member/giving')
  @ApiOperation({ summary: 'Whether giving by phone is available' })
  giving() {
    return { enabled: this.payments.providerName !== 'off', test: this.payments.providerName === 'test' };
  }

  @Get('me/member/give/:id')
  myStatus(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.payments.status(id, (r) => r.requestedById === user.id);
  }

  @Get('payments')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  @ApiList()
  findAll(@Scope() scope: AccessScope, @List() list: ListQuery, @Query('status') status?: string, @Query('from') from?: string, @Query('to') to?: string) {
    return this.payments.findAll(scope, { ...list, status, from, to });
  }

  @Get('payments/provider')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  providerInfo() {
    return { provider: this.payments.providerName, test: this.payments.providerName === "test", enabled: this.payments.providerName !== "off" };
  }

  @Post('payments')
  @RequirePermission(R.CONTRIBUTIONS, A.CREATE)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Send a payment prompt to a giver’s phone' })
  request(@Body() dto: RequestPaymentDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.payments.request(dto, user, scope);
  }

  @Get('payments/:id')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  status(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.payments.status(id, (r) => this.scopes.covers(scope, r));
  }

  /** Operator callbacks. Each provider checks its own signature or secret. */
  @Public()
  @Post('payments/callback')
  @HttpCode(200)
  callback(@Req() req: Request) {
    return this.payments.callback(this.provider.parseCallback(req));
  }
}
