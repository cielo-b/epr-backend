import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PresbyteriesService } from './presbyteries.service';
import { CreatePresbyteryDto } from './dto/create-presbytery.dto';
import { UpdatePresbyteryDto } from './dto/update-presbytery.dto';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { ApiList, List, ListQuery } from '../common/dto/paging';

@ApiTags('Presbyteries')
@ApiBearerAuth()
@Controller('presbyteries')
export class PresbyteriesController {
  constructor(private readonly presbyteriesService: PresbyteriesService) {}

  @Post()
  @RequirePermission(R.PRESBYTERIES, A.CREATE)
  @ApiOperation({ summary: 'Create a presbytery (General Synod level)' })
  create(@Body() dto: CreatePresbyteryDto) {
    return this.presbyteriesService.create(dto);
  }

  @Get()
  @ApiList()
  @RequirePermission(R.PRESBYTERIES, A.VIEW)
  findAll(@Scope() scope: AccessScope, @List() list: ListQuery) {
    return this.presbyteriesService.findAll(scope, list);
  }

  @Get(':id')
  @RequirePermission(R.PRESBYTERIES, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.presbyteriesService.findOne(id, scope);
  }

  @Get(':id/statistics')
  @RequirePermission(R.PRESBYTERIES, A.VIEW)
  getStatistics(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.presbyteriesService.getStatistics(id, scope);
  }

  @Patch(':id')
  @RequirePermission(R.PRESBYTERIES, A.UPDATE)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePresbyteryDto, @Scope() scope: AccessScope) {
    return this.presbyteriesService.update(id, dto, scope);
  }

  @Patch(':id/update-statistics')
  @RequirePermission(R.PRESBYTERIES, A.VIEW)
  updateStatistics(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.presbyteriesService.updateStatistics(id, scope);
  }

  @Delete(':id')
  @RequirePermission(R.PRESBYTERIES, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.presbyteriesService.remove(id, scope);
  }
}
