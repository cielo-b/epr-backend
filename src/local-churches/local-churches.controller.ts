import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { LocalChurchesService } from './local-churches.service';
import { CreateLocalChurchDto, UpdateLocalChurchDto } from './dto/local-church.dto';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { ApiList, List, ListQuery } from '../common/dto/paging';

/** Local churches (chapels) of a parish. Same rights as communities. */
@ApiTags('Local churches')
@ApiBearerAuth()
@Controller('local-churches')
export class LocalChurchesController {
  constructor(private readonly service: LocalChurchesService) {}

  @Post()
  @RequirePermission(R.COMMUNITIES, A.CREATE)
  create(@Body() dto: CreateLocalChurchDto, @Scope() scope: AccessScope) {
    return this.service.create(dto, scope);
  }

  @Get()
  @ApiList()
  @RequirePermission(R.COMMUNITIES, A.VIEW)
  findAll(@Scope() scope: AccessScope, @List() q: ListQuery, @Query('parishId') parishId?: string, @Query('presbyteryId') presbyteryId?: string) {
    return this.service.findAll(scope, { parishId, presbyteryId }, q);
  }

  @Get(':id')
  @RequirePermission(R.COMMUNITIES, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.service.findOne(id, scope);
  }

  @Patch(':id')
  @RequirePermission(R.COMMUNITIES, A.UPDATE)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLocalChurchDto, @Scope() scope: AccessScope) {
    return this.service.update(id, dto, scope);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(R.COMMUNITIES, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.service.remove(id, scope);
  }
}
