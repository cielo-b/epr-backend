import { BadRequestException, Controller, ForbiddenException, Get, Param, Post, Query, Req, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { langOfRequest } from '../common/i18n/lang';
import { User } from '../entities/user.entity';
import { PermissionAction as A } from '../entities/user-permission.entity';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionsService } from '../permissions/permissions.service';
import {
  EXPORT_MODULES, ExportModule, IMPORT_MODULES, ImportExportService, ImportModule, MODULE_RESOURCE,
} from './import-export.service';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@ApiTags('Import / Export')
@ApiBearerAuth()
@Controller('data')
export class ImportExportController {
  constructor(
    private readonly dataService: ImportExportService,
    private readonly permissions: PermissionsService,
  ) {}

  /** The permission depends on the module in the URL, so it is checked here. */
  private async allow(user: User, module: string, action: A, list: readonly string[]) {
    if (!list.includes(module)) throw new BadRequestException(`Unknown module: ${module}`);
    if (!(await this.permissions.can(user, MODULE_RESOURCE[module as ExportModule], action))) throw new ForbiddenException();
  }

  @Post('import/:module')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
      fileFilter: (_req, file, cb) =>
        file.mimetype === XLSX_TYPE || file.originalname.toLowerCase().endsWith('.xlsx')
          ? cb(null, true)
          : cb(new BadRequestException('Upload an .xlsx file'), false),
    }),
  )
  async importData(@Param('module') module: string, @UploadedFile() file: Express.Multer.File, @CurrentUser() user: User, @Scope() scope: AccessScope, @Req() req: Request) {
    await this.allow(user, module, A.CREATE, IMPORT_MODULES);
    await this.allow(user, module, A.UPLOAD, IMPORT_MODULES);
    if (!file) throw new BadRequestException('No file uploaded');
    return this.dataService.importFromExcel(file.buffer, module as ImportModule, user, scope, langOfRequest(req));
  }

  @Get('template/:module')
  async getTemplate(@Param('module') module: string, @CurrentUser() user: User, @Res() res: Response, @Req() req: Request) {
    await this.allow(user, module, A.CREATE, IMPORT_MODULES);
    const buffer = await this.dataService.template(module as ImportModule, langOfRequest(req));
    res.set({ 'Content-Type': XLSX_TYPE, 'Content-Disposition': `attachment; filename="${module}_template.xlsx"` });
    res.end(buffer);
  }

  @Get('export/:format/:module')
  async export(
    @Param('format') format: string,
    @Param('module') module: string,
    @CurrentUser() user: User,
    @Scope() scope: AccessScope,
    @Res() res: Response,
    @Query() query: Record<string, string>,
    @Req() req: Request,
  ) {
    const lang = langOfRequest(req);
    await this.allow(user, module, A.DOWNLOAD, EXPORT_MODULES);
    const { parishId, presbyteryId, startDate, endDate, status, type } = query;
    const filters = { parishId, presbyteryId, startDate, endDate, status, type };
    if (format === 'pdf') {
      const pdf = await this.dataService.exportPdf(module as ExportModule, scope, filters, lang);
      res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${module}.pdf"` });
      return res.end(pdf);
    }
    if (format === 'excel' || format === 'xlsx') {
      const xlsx = await this.dataService.exportExcel(module as ExportModule, scope, filters, lang);
      res.set({ 'Content-Type': XLSX_TYPE, 'Content-Disposition': `attachment; filename="${module}.xlsx"` });
      return res.end(xlsx);
    }
    throw new BadRequestException('Format must be pdf or excel');
  }
}
