import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { langOfRequest } from '../common/i18n/lang';
import { SacramentsService } from './sacraments.service';
import { CreateSacramentDto } from './dto/create-sacrament.dto';
import { UpdateSacramentDto } from './dto/update-sacrament.dto';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { CertificateLang } from './certificate';
import { ApiList, List, ListQuery } from '../common/dto/paging';

const date = (v?: string) => (v ? new Date(v) : undefined);

@ApiTags('Sacraments')
@ApiBearerAuth()
@Controller('sacraments')
export class SacramentsController {
  constructor(private readonly sacramentsService: SacramentsService) {}

  @Post()
  @RequirePermission(R.SACRAMENTS, A.CREATE)
  @ApiOperation({ summary: 'Record a baptism, confirmation, marriage, communion or funeral' })
  create(@Body() dto: CreateSacramentDto, @Scope() scope: AccessScope) {
    return this.sacramentsService.create(dto, scope);
  }

  @Get()
  @ApiList()
  @RequirePermission(R.SACRAMENTS, A.VIEW)
  findAll(
    @Scope() scope: AccessScope,
    @List() list: ListQuery,
    @Query('type') type?: string,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('memberId') memberId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.sacramentsService.findAll(scope, {
      type, parishId, presbyteryId, memberId, startDate: date(startDate), endDate: date(endDate), ...list });
  }

  @Get('statistics')
  @RequirePermission(R.SACRAMENTS, A.VIEW)
  getStatistics(
    @Scope() scope: AccessScope,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.sacramentsService.getStatistics(scope, { parishId, presbyteryId, startDate: date(startDate), endDate: date(endDate) });
  }

  @Get('certificate/:certificateNumber')
  @RequirePermission(R.SACRAMENTS, A.VIEW)
  findByCertificateNumber(@Param('certificateNumber') n: string, @Scope() scope: AccessScope) {
    return this.sacramentsService.findByCertificateNumber(n, scope);
  }

  @Get(':id')
  @RequirePermission(R.SACRAMENTS, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.sacramentsService.findOne(id, scope);
  }

  @Get(':id/certificate')
  @RequirePermission(R.SACRAMENTS, A.DOWNLOAD)
  @ApiQuery({ name: 'lang', required: false, enum: ['fr', 'en', 'rw'] })
  @ApiOperation({ summary: 'Certificate as PDF in the reader’s language (?lang=fr|en|rw or Accept-Language)' })
  async generateCertificate(
    @Param('id', ParseUUIDPipe) id: string,
    @Scope() scope: AccessScope,
    @Res() res: Response,
    @Req() req: Request,
  ) {
    const lang = langOfRequest(req) as CertificateLang;
    const { pdf, filename } = await this.sacramentsService.generateCertificate(id, lang, scope);
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${filename}"` });
    res.send(pdf);
  }

  @Patch(':id')
  @RequirePermission(R.SACRAMENTS, A.UPDATE)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSacramentDto, @Scope() scope: AccessScope) {
    return this.sacramentsService.update(id, dto, scope);
  }

  @Delete(':id')
  @RequirePermission(R.SACRAMENTS, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.sacramentsService.remove(id, scope);
  }
}
