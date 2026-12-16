import { Body, Controller, Delete, Get, Param, ParseIntPipe, ParseUUIDPipe, Patch, Post, Query, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { giftReceipt, givingStatement, sendFile } from '../common/documents/church-documents';
import { langOfRequest } from '../common/i18n/lang';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ContributionsService } from './contributions.service';
import { CreateContributionDto } from './dto/create-contribution.dto';
import { UpdateContributionDto } from './dto/update-contribution.dto';
import { ContributionType } from '../entities/contribution.entity';
import { User } from '../entities/user.entity';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { ApiList, List, ListQuery } from '../common/dto/paging';

@ApiTags('Contributions')
@ApiBearerAuth()
@Controller('contributions')
export class ContributionsController {
  constructor(private readonly contributionsService: ContributionsService) {}

  @Post()
  @RequirePermission(R.CONTRIBUTIONS, A.CREATE)
  @ApiOperation({ summary: 'Record a contribution (the collector is the logged-in user)' })
  create(@Body() dto: CreateContributionDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.contributionsService.create(dto, user, scope);
  }

  @Get()
  @ApiList()
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  findAll(
    @Scope() scope: AccessScope,
    @List() list: ListQuery,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('memberId') memberId?: string,
    @Query('type') type?: ContributionType,
    @Query('fund') fund?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.contributionsService.findAll(scope, { parishId, presbyteryId, memberId, type, fund, startDate, endDate, ...list });
  }

  @Get('summary')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  getFinancialSummary(
    @Scope() scope: AccessScope,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('type') type?: ContributionType,
    @Query('fund') fund?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.contributionsService.getFinancialSummary(scope, { parishId, presbyteryId, type, fund, startDate, endDate });
  }

  @Get('monthly-report/:year/:month')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  getMonthlyReport(
    @Scope() scope: AccessScope,
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @Query('parishId') parishId?: string,
  ) {
    return this.contributionsService.getMonthlyReport(scope, year, month, parishId);
  }

  @Get('statement/:memberId')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  @ApiOperation({ summary: 'Giving statement for one member' })
  memberStatement(
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Scope() scope: AccessScope,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.contributionsService.memberStatement(memberId, scope, startDate, endDate);
  }

  @Get('statement/:memberId/pdf')
  @RequirePermission(R.CONTRIBUTIONS, A.DOWNLOAD)
  @ApiOperation({ summary: 'Giving statement for one member and year, as PDF' })
  async memberStatementPdf(
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Query('year', ParseIntPipe) year: number,
    @Scope() scope: AccessScope,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const s = await this.contributionsService.memberStatement(memberId, scope, `${year}-01-01`, `${year}-12-31`);
    const pdf = await givingStatement({ member: s.member, period: String(year), items: s.items, total: s.total }, langOfRequest(req));
    sendFile(res, pdf, `statement-${s.member.membershipNumber}-${year}.pdf`);
  }

  @Get(':id/receipt.pdf')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  @ApiOperation({ summary: 'Receipt of one gift, as PDF' })
  async receiptPdf(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope, @Req() req: Request, @Res() res: Response) {
    const c = await this.contributionsService.findOne(id, scope);
    sendFile(res, await giftReceipt(c, langOfRequest(req)), `receipt-${c.receiptNumber}.pdf`);
  }

  @Get('receipt/:receiptNumber')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  findByReceiptNumber(@Param('receiptNumber') n: string, @Scope() scope: AccessScope) {
    return this.contributionsService.findByReceiptNumber(n, scope);
  }

  @Get(':id')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.contributionsService.findOne(id, scope);
  }

  @Patch(':id')
  @RequirePermission(R.CONTRIBUTIONS, A.UPDATE)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateContributionDto, @Scope() scope: AccessScope) {
    return this.contributionsService.update(id, dto, scope);
  }

  @Delete(':id')
  @RequirePermission(R.CONTRIBUTIONS, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.contributionsService.remove(id, scope);
  }
}
