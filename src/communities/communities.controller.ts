import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CommunitiesService } from './communities.service';
import { CreateCommunityDto } from './dto/create-community.dto';
import { UpdateCommunityDto } from './dto/update-community.dto';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { ApiList, List, ListQuery } from '../common/dto/paging';

@ApiTags('Communities')
@ApiBearerAuth()
@Controller('communities')
export class CommunitiesController {
  constructor(private readonly communitiesService: CommunitiesService) {}

  @Post()
  @RequirePermission(R.COMMUNITIES, A.CREATE)
  create(@Body() dto: CreateCommunityDto, @Scope() scope: AccessScope) {
    return this.communitiesService.create(dto, scope);
  }

  @Get()
  @ApiList()
  @RequirePermission(R.COMMUNITIES, A.VIEW)
  @ApiQuery({ name: 'parishId', required: false })
  @ApiQuery({ name: 'presbyteryId', required: false })
  findAll(
    @Scope() scope: AccessScope, @List() list: ListQuery,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('localChurchId') localChurchId?: string,
  ) {
    return this.communitiesService.findAll(scope, { parishId, presbyteryId, localChurchId }, list);
  }

  @Get('search')
  @RequirePermission(R.COMMUNITIES, A.VIEW)
  search(@Query('q') q: string, @Scope() scope: AccessScope) {
    return this.communitiesService.search(q, scope);
  }

  @Get('code/:code')
  @RequirePermission(R.COMMUNITIES, A.VIEW)
  findByCode(@Param('code') code: string, @Scope() scope: AccessScope) {
    return this.communitiesService.findByCode(code, scope);
  }

  @Get(':id')
  @RequirePermission(R.COMMUNITIES, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.communitiesService.findOne(id, scope);
  }

  @Get(':id/statistics')
  @RequirePermission(R.COMMUNITIES, A.VIEW)
  getStatistics(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.communitiesService.getStatistics(id, scope);
  }

  @Patch(':id')
  @RequirePermission(R.COMMUNITIES, A.UPDATE)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCommunityDto, @Scope() scope: AccessScope) {
    return this.communitiesService.update(id, dto, scope);
  }

  @Patch(':id/update-statistics')
  @RequirePermission(R.COMMUNITIES, A.VIEW)
  updateStatistics(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.communitiesService.updateStatistics(id, scope);
  }

  @Delete(':id')
  @RequirePermission(R.COMMUNITIES, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.communitiesService.remove(id, scope);
  }
}
