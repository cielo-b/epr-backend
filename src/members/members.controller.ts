import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { MembersService } from './members.service';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateMemberDto } from './dto/update-member.dto';
import { MarkDeceasedDto, TransferMemberDto } from './dto/transfer-member.dto';
import { MemberStatus } from '../entities/member.entity';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';

@ApiTags('Members')
@ApiBearerAuth()
@Controller('members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Post()
  @RequirePermission(R.MEMBERS, A.CREATE)
  @ApiOperation({ summary: 'Register a new member in your parish/community' })
  create(@Body() dto: CreateMemberDto, @Scope() scope: AccessScope) {
    return this.membersService.create(dto, scope);
  }

  @Get()
  @RequirePermission(R.MEMBERS, A.VIEW)
  @ApiQuery({ name: 'parishId', required: false })
  @ApiQuery({ name: 'communityId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: MemberStatus })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'offset', required: false })
  findAll(
    @Scope() scope: AccessScope,
    @Query('parishId') parishId?: string,
    @Query('communityId') communityId?: string,
    @Query('status') status?: MemberStatus,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.membersService.findAll(scope, { parishId, communityId, status, limit, offset });
  }

  @Get('search')
  @RequirePermission(R.MEMBERS, A.VIEW)
  search(@Query('q') q: string, @Scope() scope: AccessScope) {
    return this.membersService.search(q, scope);
  }

  @Get('statistics/parish/:parishId')
  @RequirePermission(R.MEMBERS, A.VIEW)
  getStatisticsByParish(@Param('parishId', ParseUUIDPipe) parishId: string, @Scope() scope: AccessScope) {
    return this.membersService.getStatisticsByParish(parishId, scope);
  }

  @Get('membership/:membershipNumber')
  @RequirePermission(R.MEMBERS, A.VIEW)
  findByMembershipNumber(@Param('membershipNumber') n: string, @Scope() scope: AccessScope) {
    return this.membersService.findByMembershipNumber(n, scope);
  }

  @Get(':id')
  @RequirePermission(R.MEMBERS, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.membersService.findOne(id, scope);
  }

  @Patch(':id')
  @RequirePermission(R.MEMBERS, A.UPDATE)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateMemberDto, @Scope() scope: AccessScope) {
    return this.membersService.update(id, dto, scope);
  }

  @Patch(':id/transfer')
  @RequirePermission(R.MEMBERS, A.UPDATE)
  @ApiOperation({ summary: 'Transfer a member to another parish' })
  transferMember(@Param('id', ParseUUIDPipe) id: string, @Body() dto: TransferMemberDto, @Scope() scope: AccessScope) {
    return this.membersService.transferMember(id, dto.newParishId, dto.newCommunityId, scope);
  }

  @Patch(':id/mark-deceased')
  @RequirePermission(R.MEMBERS, A.UPDATE)
  markAsDeceased(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MarkDeceasedDto, @Scope() scope: AccessScope) {
    return this.membersService.markAsDeceased(id, new Date(dto.deceasedDate), scope);
  }

  @Delete(':id')
  @RequirePermission(R.MEMBERS, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.membersService.remove(id, scope);
  }
}
