import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { PrivacyService } from './privacy.service';
import { CreateDataRequestDto, HandleDataRequestDto } from './dto/privacy.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { ApiList, List, ListQuery } from '../common/dto/paging';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { User } from '../entities/user.entity';

/**
 * Data-protection rights. Anyone signed in can download their data and make a
 * request; people who may delete member records (parish, presbytery and Synod
 * leaders) answer them.
 */
@ApiTags('Personal data')
@ApiBearerAuth()
@Controller()
export class PrivacyController {
  constructor(private readonly privacy: PrivacyService) {}

  @Get('me/data')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Download everything the church holds about you' })
  async export(@CurrentUser() user: User, @Res() res: Response) {
    const data = await this.privacy.export(user);
    res.set({ 'Content-Disposition': `attachment; filename="my-data-${new Date().toISOString().slice(0, 10)}.json"`, 'Cache-Control': 'no-store' });
    res.json(data);
  }

  @Get('me/data-requests')
  mine(@CurrentUser() user: User) {
    return this.privacy.mine(user);
  }

  @Post('me/data-requests')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  create(@Body() dto: CreateDataRequestDto, @CurrentUser() user: User) {
    return this.privacy.create(dto, user);
  }

  @Get('data-requests')
  @RequirePermission(R.MEMBERS, A.DELETE)
  @ApiList()
  findAll(@Scope() scope: AccessScope, @List() list: ListQuery, @Query('status') status?: string) {
    return this.privacy.findAll(scope, { ...list, status });
  }

  @Patch('data-requests/:id')
  @RequirePermission(R.MEMBERS, A.DELETE)
  handle(@Param('id', ParseUUIDPipe) id: string, @Body() dto: HandleDataRequestDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.privacy.handle(id, dto, user, scope);
  }
}
