import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { Request, Response } from 'express';
import { paymentVoucher, sendFile } from '../common/documents/church-documents';
import { langOfRequest } from '../common/i18n/lang';
import * as crypto from 'crypto';
import { ExpensesService, RECEIPT_DIR } from './expenses.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { PayExpenseDto, RejectExpenseDto } from './dto/expense-actions.dto';
import { ExpenseCategory, ExpenseStatus } from '../entities/expense.entity';
import { User } from '../entities/user.entity';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { ApiList, List, ListQuery } from '../common/dto/paging';

const RECEIPT_TYPES: Record<string, string> = { 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png' };

const receiptUpload = FileInterceptor('file', {
  storage: diskStorage({
    destination: RECEIPT_DIR,
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${RECEIPT_TYPES[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    RECEIPT_TYPES[file.mimetype] ? cb(null, true) : cb(new BadRequestException('Receipts must be PDF, JPEG or PNG'), false),
});

@ApiTags('Expenses')
@ApiBearerAuth()
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Post()
  @RequirePermission(R.EXPENSES, A.CREATE)
  @ApiOperation({ summary: 'Request an expense (starts as pending)' })
  create(@Body() dto: CreateExpenseDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.expensesService.create(dto, user, scope);
  }

  @Get()
  @ApiList()
  @RequirePermission(R.EXPENSES, A.VIEW)
  findAll(
    @Scope() scope: AccessScope,
    @List() list: ListQuery,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('category') category?: ExpenseCategory,
    @Query('status') status?: ExpenseStatus,
    @Query('fund') fund?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.expensesService.findAll(scope, { parishId, presbyteryId, category, status, fund, startDate, endDate, ...list });
  }

  @Get('generate-voucher')
  @RequirePermission(R.EXPENSES, A.CREATE)
  async generateVoucher() {
    return { voucherNumber: await this.expensesService.generateVoucherNumber() };
  }

  @Get('statistics')
  @RequirePermission(R.EXPENSES, A.VIEW)
  getStatistics(
    @Scope() scope: AccessScope,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('fund') fund?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.expensesService.getStatistics(scope, { parishId, presbyteryId, fund, startDate, endDate });
  }

  @Get(':id')
  @RequirePermission(R.EXPENSES, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.expensesService.findOne(id, scope);
  }

  @Patch(':id')
  @RequirePermission(R.EXPENSES, A.UPDATE)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateExpenseDto, @Scope() scope: AccessScope) {
    return this.expensesService.update(id, dto, scope);
  }

  @Patch(':id/approve')
  @RequirePermission(R.EXPENSES, A.ASSIGN)
  @ApiOperation({ summary: 'Approve a pending expense (not your own request)' })
  approve(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.expensesService.approveExpense(id, user, scope);
  }

  @Patch(':id/reject')
  @RequirePermission(R.EXPENSES, A.ASSIGN)
  reject(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RejectExpenseDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.expensesService.rejectExpense(id, dto.reason, user, scope);
  }

  @Patch(':id/pay')
  @RequirePermission(R.EXPENSES, A.UPDATE)
  @ApiOperation({ summary: 'Record payment of an approved expense' })
  pay(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PayExpenseDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.expensesService.markAsPaid(id, dto, user, scope);
  }

  @Post(':id/receipt')
  @RequirePermission(R.EXPENSES, A.UPLOAD)
  @UseInterceptors(receiptUpload)
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  attachReceipt(@Param('id', ParseUUIDPipe) id: string, @UploadedFile() file: Express.Multer.File, @Scope() scope: AccessScope) {
    if (!file) throw new BadRequestException('No file uploaded');
    return this.expensesService.attachReceipt(id, file.filename, scope);
  }

  @Get(':id/voucher.pdf')
  @RequirePermission(R.EXPENSES, A.VIEW)
  @ApiOperation({ summary: 'Payment voucher of one expense, as PDF' })
  async voucherPdf(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope, @Req() req: Request, @Res() res: Response) {
    const e = await this.expensesService.findOne(id, scope);
    sendFile(res, await paymentVoucher(e, langOfRequest(req)), `voucher-${e.voucherNumber}.pdf`);
  }

  @Get(':id/receipt')
  @RequirePermission(R.EXPENSES, A.VIEW)
  async downloadReceipt(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope, @Res() res: Response) {
    res.sendFile(await this.expensesService.receiptPath(id, scope));
  }

  @Delete(':id')
  @RequirePermission(R.EXPENSES, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.expensesService.remove(id, scope);
  }
}
