import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ClergyService } from './clergy.service';
import { CreateClergyDto } from './dto/create-clergy.dto';
import { UpdateClergyDto } from './dto/update-clergy.dto';
import { TransferClergyDto } from './dto/transfer-clergy.dto';
import { ClergyRank, ClergyStatus } from '../entities/clergy.entity';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { ApiList, List, ListQuery } from '../common/dto/paging';

@ApiTags('Clergy')
@ApiBearerAuth()
@Controller('clergy')
export class ClergyController {
  constructor(private readonly clergyService: ClergyService) {}

  @Post()
  @RequirePermission(R.CLERGY, A.CREATE)
  create(@Body() dto: CreateClergyDto, @Scope() scope: AccessScope) {
    return this.clergyService.create(dto, scope);
  }

  @Get()
  @ApiList()
  @RequirePermission(R.CLERGY, A.VIEW)
  findAll(
    @Scope() scope: AccessScope,
    @List() list: ListQuery,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('rank') rank?: ClergyRank,
    @Query('status') status?: ClergyStatus,
  ) {
    return this.clergyService.findAll(scope, { parishId, presbyteryId, rank, status, ...list });
  }

  @Get('search')
  @RequirePermission(R.CLERGY, A.VIEW)
  search(@Query('q') q: string, @Scope() scope: AccessScope) {
    return this.clergyService.search(q, scope);
  }

  @Get('statistics')
  @RequirePermission(R.CLERGY, A.VIEW)
  getStatistics(@Scope() scope: AccessScope) {
    return this.clergyService.getStatistics(scope);
  }

  @Get('number/:clergyNumber')
  @RequirePermission(R.CLERGY, A.VIEW)
  findByClergyNumber(@Param('clergyNumber') n: string, @Scope() scope: AccessScope) {
    return this.clergyService.findByClergyNumber(n, scope);
  }

  @Get(':id')
  @RequirePermission(R.CLERGY, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.clergyService.findOne(id, scope);
  }

  @Patch(':id')
  @RequirePermission(R.CLERGY, A.UPDATE)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateClergyDto, @Scope() scope: AccessScope) {
    return this.clergyService.update(id, dto, scope);
  }

  @Patch(':id/transfer')
  @RequirePermission(R.CLERGY, A.UPDATE)
  @ApiOperation({ summary: 'Reassign a pastor; the old posting is kept in their history' })
  registerTransfer(@Param('id', ParseUUIDPipe) id: string, @Body() dto: TransferClergyDto, @Scope() scope: AccessScope) {
    return this.clergyService.registerTransfer(id, dto, scope);
  }

  @Delete(':id')
  @RequirePermission(R.CLERGY, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.clergyService.remove(id, scope);
  }
}
