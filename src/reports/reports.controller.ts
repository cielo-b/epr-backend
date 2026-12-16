import { ForbiddenException, Controller, Get, Query, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { ReportFilters, ReportsService, Report } from './reports.service';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { User } from '../entities/user.entity';
import { PermissionsService } from '../permissions/permissions.service';
import { langOfRequest } from '../common/i18n/lang';
import { sendFile } from '../common/documents/church-documents';

const FILTERS = ['from', 'to', 'presbyteryId', 'parishId'];

/** Reports for a period and part of the church: on screen (format=json), PDF or Excel. */
@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly permissions: PermissionsService,
  ) {}

  private async out(report: Report, kind: string, f: ReportFilters, format: string | undefined, req: Request, res: Response) {
    if (!format || format === 'json') return res.json(report);
    const { data, ext } = await this.reports.render(report, format, langOfRequest(req));
    sendFile(res, data, `${kind}-${f.from}-${f.to}.${ext}`);
  }

  @Get('finance')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  @ApiOperation({ summary: 'Income by kind, fund and method; paid expenses (if you may see them); totals per parish' })
  @ApiQuery({ name: 'format', required: false, enum: ['json', 'pdf', 'xlsx'] })
  async finance(@Query() q: ReportFilters & { format?: string }, @Scope() scope: AccessScope, @CurrentUser() user: User, @Req() req: Request, @Res() res: Response) {
    const withExpenses = await this.permissions.can(user, R.EXPENSES, A.VIEW);
    const r = await this.reports.finance(scope, pick(q), langOfRequest(req), withExpenses);
    return this.out(r, 'finance', q, q.format, req, res);
  }

  @Get('membership')
  @RequirePermission(R.MEMBERS, A.VIEW)
  @ApiQuery({ name: 'format', required: false, enum: ['json', 'pdf', 'xlsx'] })
  async membership(@Query() q: ReportFilters & { format?: string }, @Scope() scope: AccessScope, @Req() req: Request, @Res() res: Response) {
    return this.out(await this.reports.membership(scope, pick(q), langOfRequest(req)), 'membership', q, q.format, req, res);
  }

  @Get('sacraments')
  @RequirePermission(R.SACRAMENTS, A.VIEW)
  @ApiQuery({ name: 'format', required: false, enum: ['json', 'pdf', 'xlsx'] })
  async sacraments(@Query() q: ReportFilters & { format?: string }, @Scope() scope: AccessScope, @Req() req: Request, @Res() res: Response) {
    return this.out(await this.reports.sacramentsReport(scope, pick(q), langOfRequest(req)), 'sacraments', q, q.format, req, res);
  }

  /** Needs both the registers and the books: it is the whole picture of the unit. */
  @Get('annual')
  @RequirePermission(R.CONTRIBUTIONS, A.VIEW)
  @ApiOperation({ summary: 'Annual report for the Rwanda Governance Board: size, people, clergy, activities, money against plan, traceability' })
  @ApiQuery({ name: 'format', required: false, enum: ['json', 'pdf', 'xlsx'] })
  async annual(@Query() q: { year?: string; presbyteryId?: string; parishId?: string; format?: string }, @Scope() scope: AccessScope, @CurrentUser() user: User, @Req() req: Request, @Res() res: Response) {
    if (!(await this.permissions.can(user, R.MEMBERS, A.VIEW))) throw new ForbiddenException('Your role cannot do this');
    const withExpenses = await this.permissions.can(user, R.EXPENSES, A.VIEW);
    const year = Number(q.year);
    const r = await this.reports.annual(scope, year, { presbyteryId: q.presbyteryId || undefined, parishId: q.parishId || undefined }, langOfRequest(req), withExpenses);
    return this.out(r, `annual-${year}`, { from: `${year}-01-01`, to: `${year}-12-31` }, q.format, req, res);
  }
}

function pick(q: Record<string, any>): ReportFilters {
  return Object.fromEntries(FILTERS.filter((k) => typeof q[k] === 'string' && q[k]).map((k) => [k, q[k]])) as ReportFilters;

}
