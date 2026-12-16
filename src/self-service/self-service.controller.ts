import { Body, Controller, Get, Param, ParseIntPipe, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SelfServiceService } from './self-service.service';
import { MemberAccountDto, UpdateMyContactDto } from './dto/self-service.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { User } from '../entities/user.entity';

/** A member's own record. Any signed-in user whose account is linked to a member. */
@ApiTags('Self-service')
@ApiBearerAuth()
@Controller()
export class SelfServiceController {
  constructor(private readonly service: SelfServiceService) {}

  @Get('me/member')
  record(@CurrentUser() user: User) {
    return this.service.record(user);
  }

  @Patch('me/member')
  update(@CurrentUser() user: User, @Body() dto: UpdateMyContactDto) {
    return this.service.updateContact(user, dto);
  }

  @Get('me/member/statement')
  statement(@CurrentUser() user: User, @Query('year', ParseIntPipe) year: number) {
    return this.service.statement(user, year);
  }

  @Post('members/:id/account')
  @RequirePermission(R.USERS, A.CREATE)
  createAccount(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MemberAccountDto, @CurrentUser() actor: User, @Scope() scope: AccessScope) {
    return this.service.createAccount(id, dto, actor, scope);
  }
}
