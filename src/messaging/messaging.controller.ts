import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { MessagingService } from './messaging.service';
import { PreviewDto, SendBroadcastDto } from './dto/broadcast.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { ApiList, List, ListQuery } from '../common/dto/paging';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { User } from '../entities/user.entity';

@ApiTags('Messages to units')
@ApiBearerAuth()
@Controller('broadcasts')
export class MessagingController {
  constructor(private readonly messaging: MessagingService) {}

  @Get()
  @RequirePermission(R.MESSAGES, A.VIEW)
  @ApiList()
  findAll(@Scope() scope: AccessScope, @CurrentUser() user: User, @List() list: ListQuery) {
    return this.messaging.findAll(scope, user, list);
  }

  @Get('provider')
  @RequirePermission(R.MESSAGES, A.VIEW)
  provider() {
    return this.messaging.smsProvider;
  }

  @Post('preview')
  @RequirePermission(R.MESSAGES, A.CREATE)
  @ApiOperation({ summary: 'How many people a message would reach, and how many texts it costs' })
  preview(@Body() dto: PreviewDto, @Scope() scope: AccessScope) {
    return this.messaging.preview(dto, scope);
  }

  @Post()
  @RequirePermission(R.MESSAGES, A.CREATE)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Send a message to everyone in a unit by text and/or in the app' })
  send(@Body() dto: SendBroadcastDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.messaging.send(dto, user, scope);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(R.MESSAGES, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.messaging.remove(id, scope);
  }

  @Get(':id')
  @RequirePermission(R.MESSAGES, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope, @CurrentUser() user: User) {
    return this.messaging.findOne(id, scope, user);
  }
}
