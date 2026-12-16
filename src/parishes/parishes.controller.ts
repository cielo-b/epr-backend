import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ParishesService } from './parishes.service';
import { CreateParishDto } from './dto/create-parish.dto';
import { UpdateParishDto } from './dto/update-parish.dto';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { ApiList, List, ListQuery } from '../common/dto/paging';

@ApiTags('Parishes')
@ApiBearerAuth()
@Controller('parishes')
export class ParishesController {
  constructor(private readonly parishesService: ParishesService) {}

  @Post()
  @RequirePermission(R.PARISHES, A.CREATE)
  create(@Body() dto: CreateParishDto, @Scope() scope: AccessScope) {
    return this.parishesService.create(dto, scope);
  }

  @Get()
  @ApiList()
  @RequirePermission(R.PARISHES, A.VIEW)
  @ApiQuery({ name: 'presbyteryId', required: false })
  @ApiQuery({ name: 'kind', required: false, description: 'parish or sub_parish' })
  @ApiQuery({ name: 'parentParishId', required: false, description: 'Sub-parishes of this parish' })
  findAll(
    @Scope() scope: AccessScope, @List() list: ListQuery, @Query('presbyteryId') presbyteryId?: string,
    @Query('kind') kind?: string, @Query('parentParishId') parentParishId?: string,
  ) {
    return this.parishesService.findAll(scope, presbyteryId, list, { kind, parentParishId });
  }

  @Get('search')
  @RequirePermission(R.PARISHES, A.VIEW)
  search(@Query('q') q: string, @Scope() scope: AccessScope) {
    return this.parishesService.search(q, scope);
  }

  @Get('code/:code')
  @RequirePermission(R.PARISHES, A.VIEW)
  findByCode(@Param('code') code: string, @Scope() scope: AccessScope) {
    return this.parishesService.findByCode(code, scope);
  }

  @Get(':id')
  @RequirePermission(R.PARISHES, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.parishesService.findOne(id, scope);
  }

  @Get(':id/statistics')
  @RequirePermission(R.PARISHES, A.VIEW)
  getStatistics(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.parishesService.getStatistics(id, scope);
  }

  @Patch(':id')
  @RequirePermission(R.PARISHES, A.UPDATE)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateParishDto, @Scope() scope: AccessScope) {
    return this.parishesService.update(id, dto, scope);
  }

  @Patch(':id/update-statistics')
  @RequirePermission(R.PARISHES, A.VIEW)
  updateStatistics(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.parishesService.updateStatistics(id, scope);
  }

  @Delete(':id')
  @RequirePermission(R.PARISHES, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.parishesService.remove(id, scope);
  }
}
