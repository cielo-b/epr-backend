import { BadRequestException, Injectable } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import * as ExcelJS from 'exceljs';
import PDFDocument = require('pdfkit');
import { User } from '../entities/user.entity';
import { PermissionResource as R } from '../entities/user-permission.entity';
import { AccessScope } from '../common/access/access-scope.service';
import { MembersService } from '../members/members.service';
import { ClergyService } from '../clergy/clergy.service';
import { ExpensesService } from '../expenses/expenses.service';
import { PresbyteriesService } from '../presbyteries/presbyteries.service';
import { ParishesService } from '../parishes/parishes.service';
import { ContributionsService } from '../contributions/contributions.service';
import { SacramentsService } from '../sacraments/sacraments.service';
import { CreateMemberDto } from '../members/dto/create-member.dto';
import { CreateClergyDto } from '../clergy/dto/create-clergy.dto';
import { CreateExpenseDto } from '../expenses/dto/create-expense.dto';
import { CreatePresbyteryDto } from '../presbyteries/dto/create-presbytery.dto';
import { CreateParishDto } from '../parishes/dto/create-parish.dto';
import { AuditService } from '../audit/audit.service';
import { Lang } from '../common/i18n/lang';
import { translate, tri } from '../common/i18n/translate';
import { FIELDS } from '../common/i18n/fields';
import { ENUMS } from '../common/i18n/enums';
import { CHURCH } from '../common/i18n/glossary';
import { EXPORT } from '../common/i18n/texts';

export const IMPORT_MODULES = ['members', 'clergy', 'expenses', 'presbyteries', 'parishes'] as const;
export const EXPORT_MODULES = ['members', 'clergy', 'expenses', 'contributions', 'sacraments', 'presbyteries', 'parishes'] as const;
export type ImportModule = (typeof IMPORT_MODULES)[number];
export type ExportModule = (typeof EXPORT_MODULES)[number];

export const MODULE_RESOURCE: Record<ExportModule, R> = {
  members: R.MEMBERS,
  clergy: R.CLERGY,
  expenses: R.EXPENSES,
  contributions: R.CONTRIBUTIONS,
  sacraments: R.SACRAMENTS,
  presbyteries: R.PRESBYTERIES,
  parishes: R.PARISHES,
};

const MAX_ROWS = 5000;

/** Template columns; * marks required ones. */
export const TEMPLATES: Record<ImportModule, string[]> = {
  members: ['firstName*', 'lastName*', 'middleName', 'gender*', 'dateOfBirth*', 'membershipDate*', 'phone', 'email', 'nationalId',
    'parishId', 'communityId', 'maritalStatus', 'address', 'sector', 'cell', 'village', 'occupation', 'baptismDate', 'consentGiven', 'guardianName'],
  clergy: ['clergyNumber', 'firstName*', 'lastName*', 'rank*', 'dateOfBirth*', 'ordinationDate*', 'phone*', 'email*', 'parishId', 'presbyteryId', 'nationalId'],
  expenses: ['category*', 'description*', 'amount*', 'date*', 'parishId', 'presbyteryId', 'payeeName', 'payeePhone', 'fund', 'notes'],
  presbyteries: ['name*', 'description', 'location', 'region', 'leaderName', 'leaderPhone', 'leaderEmail', 'officeAddress', 'officePhone', 'officeEmail'],
  parishes: ['name*', 'presbyteryId*', 'code', 'description', 'location', 'district', 'sector', 'pastorName', 'pastorEmail', 'pastorPhone',
    'churchAddress', 'churchPhone', 'churchEmail', 'foundedDate'],
};

/** Columns written to exports (no national IDs, notes or other sensitive extras). */
const EXPORT_COLUMNS: Record<ExportModule, string[]> = {
  members: ['membershipNumber', 'firstName', 'lastName', 'gender', 'dateOfBirth', 'phone', 'email', 'status', 'membershipDate', 'parish.name', 'community.name'],
  clergy: ['clergyNumber', 'firstName', 'lastName', 'rank', 'status', 'phone', 'email', 'ordinationDate', 'parish.name', 'presbytery.name'],
  expenses: ['voucherNumber', 'date', 'category', 'description', 'amount', 'currency', 'fund', 'status', 'payeeName', 'requestedByName', 'approvedByName', 'parish.name'],
  contributions: ['receiptNumber', 'date', 'type', 'amount', 'currency', 'fund', 'paymentMethod', 'contributorName', 'collectorName', 'parish.name'],
  sacraments: ['certificateNumber', 'type', 'date', 'memberName', 'clergyName', 'location', 'parish.name'],
  presbyteries: ['name', 'region', 'location', 'leaderName', 'leaderPhone', 'officeEmail'],
  parishes: ['name', 'code', 'district', 'sector', 'pastorName', 'pastorPhone', 'churchEmail', 'presbytery.name'],
};

/** Which list of labels translates a column's values. */
const COLUMN_ENUM: Record<string, string> = {
  gender: 'gender',
  maritalStatus: 'maritalStatus',
  paymentMethod: 'paymentMethod',
  category: 'expenseCategory',
  rank: 'clergyRank',
};
const MODULE_ENUM: Record<string, Record<string, string>> = {
  members: { status: 'memberStatus' },
  clergy: { status: 'clergyStatus' },
  expenses: { status: 'expenseStatus' },
  contributions: { type: 'contributionType' },
  sacraments: { type: 'sacramentType' },
};

const columnLabel = (col: string, lang: Lang) => tri(EXPORT.columns[col] ?? FIELDS[col] ?? { en: col, fr: col, rw: col }, lang);
const fillVars = (text: string, vars: Record<string, string | number>) =>
  Object.entries(vars).reduce((t, [k, v]) => t.split(`{${k}}`).join(String(v)), text);

const get = (row: any, path: string) => path.split('.').reduce((v, k) => (v == null ? v : v[k]), row);
const cellText = (v: any): string => {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v);
};

@Injectable()
export class ImportExportService {
  constructor(
    private readonly members: MembersService,
    private readonly clergy: ClergyService,
    private readonly expenses: ExpensesService,
    private readonly presbyteries: PresbyteriesService,
    private readonly parishes: ParishesService,
    private readonly contributions: ContributionsService,
    private readonly sacraments: SacramentsService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Import template. Row 1 holds the column codes the system reads; row 2 says what each
   * column means in the reader's language. The second sheet explains how to fill it in and
   * lists the accepted codes for every choice.
   */
  async template(module: ImportModule, lang: Lang): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(tri(EXPORT.modules[module], lang).slice(0, 31));
    const cols = TEMPLATES[module];
    ws.addRow(cols);
    ws.addRow(cols.map((c) => `(${columnLabel(c.replace(/\*$/, ''), lang)})`));
    ws.getRow(1).font = { bold: true };
    ws.getRow(2).font = { italic: true, color: { argb: 'FF6B7280' } };
    ws.columns.forEach((c) => (c.width = 20));
    const notes = wb.addWorksheet(tri(EXPORT.readmeSheet, lang));
    EXPORT.readme.forEach((line) => notes.addRow([fillVars(tri(line, lang), { max: MAX_ROWS })]));
    notes.addRow([]);
    const enumFor: Record<string, string> = { gender: 'gender', maritalStatus: 'maritalStatus', rank: 'clergyRank', category: 'expenseCategory' };
    for (const col of cols.map((c) => c.replace(/\*$/, ''))) {
      const list = ENUMS[enumFor[col]];
      if (!list) continue;
      notes.addRow([columnLabel(col, lang)]).font = { bold: true };
      for (const [code, label] of Object.entries(list)) notes.addRow([code, tri(label, lang)]);
      notes.addRow([]);
    }
    notes.getColumn(1).width = 30;
    notes.getColumn(2).width = 40;
    return Buffer.from(await wb.xlsx.writeBuffer());
  }

  private async readRows(buffer: Buffer): Promise<Record<string, any>[]> {
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(buffer as any);
    } catch {
      throw new BadRequestException('The file is not a valid .xlsx workbook');
    }
    const ws = wb.worksheets[0];
    if (!ws) throw new BadRequestException('The workbook has no sheet');
    const header = (ws.getRow(1).values as any[]).slice(1).map((h) => String(h ?? '').replace(/\*$/, '').trim());
    const rows: Record<string, any>[] = [];
    ws.eachRow((row, n) => {
      if (n === 1) return;
      // Row 2 of our template explains the columns in brackets: skip it.
      const first = String((row.values as any[])[1] ?? '');
      if (n === 2 && first.startsWith('(') && first.endsWith(')')) return;
      const values = (row.values as any[]).slice(1);
      const obj: Record<string, any> = Object.create(null);
      header.forEach((key, i) => {
        if (!key || key === '__proto__' || key === 'constructor' || key === 'prototype') return;
        let v = values[i];
        if (v && typeof v === 'object') v = v instanceof Date ? v.toISOString().slice(0, 10) : (v.text ?? v.result ?? String(v));
        if (v === '' || v == null) return;
        obj[key] = v;
      });
      if (Object.keys(obj).length) rows.push({ ...obj });
    });
    if (!rows.length) throw new BadRequestException('The file has no data rows');
    if (rows.length > MAX_ROWS) throw new BadRequestException(`At most ${MAX_ROWS} rows per file`);
    return rows;
  }

  private async toDto<T extends object>(cls: new () => T, row: Record<string, any>): Promise<T> {
    // Normalise spreadsheet types: numbers stay numbers for amounts, everything else as text.
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(row)) clean[k] = typeof v === 'string' ? v.trim() : v;
    if (typeof clean.gender === 'string') clean.gender = clean.gender.toLowerCase();
    if (typeof clean.consentGiven === 'string') clean.consentGiven = ['yes', 'true', '1', 'oui', 'yego'].includes(clean.consentGiven.toLowerCase());
    for (const k of ['phone', 'nationalId', 'clergyNumber', 'payeePhone', 'leaderPhone', 'officePhone', 'pastorPhone', 'churchPhone']) {
      if (clean[k] != null) clean[k] = String(clean[k]);
    }
    const dto = plainToInstance(cls, clean);
    const errors = await validate(dto as object, { whitelist: true, forbidNonWhitelisted: true });
    if (errors.length) {
      throw new BadRequestException(errors.flatMap((e) => Object.values(e.constraints ?? { [e.property]: `${e.property} must be an object` })));
    }
    return dto;
  }

  async importFromExcel(buffer: Buffer, module: ImportModule, user: User, scope: AccessScope, lang: Lang) {
    const rows = await this.readRows(buffer);
    const results = { success: 0, failed: 0, errors: [] as { row: number; error: string }[] };
    for (const [i, row] of rows.entries()) {
      try {
        switch (module) {
          case 'members':
            await this.members.create(await this.toDto(CreateMemberDto, row), scope);
            break;
          case 'clergy':
            await this.clergy.create(await this.toDto(CreateClergyDto, row), scope);
            break;
          case 'expenses':
            await this.expenses.create(await this.toDto(CreateExpenseDto, row), user, scope);
            break;
          case 'presbyteries':
            await this.presbyteries.create(await this.toDto(CreatePresbyteryDto, row));
            break;
          case 'parishes':
            await this.parishes.create(await this.toDto(CreateParishDto, row), scope);
            break;
        }
        results.success++;
      } catch (err) {
        results.failed++;
        // Row numbers as the user sees them in Excel (header is row 1).
        if (results.errors.length < 200) {
          const raw = (err as any)?.getResponse?.()?.message ?? (err as Error).message;
          const parts = (Array.isArray(raw) ? raw : String(raw).split('; ')).map((m: string) => translate(m, lang));
          results.errors.push({ row: i + 2, error: parts.join(' · ') });
        }
      }
    }
    await this.auditService.log({
      action: 'IMPORT',
      module,
      description: `Imported ${results.success} ${module}, ${results.failed} failed`,
      actorId: user.id,
      actorName: `${user.firstName} ${user.lastName}`,
      parishId: user.parishId,
      presbyteryId: user.presbyteryId,
      payload: { success: results.success, failed: results.failed },
    });
    return results;
  }

  /** Records the caller may see, flattened to the export columns. */
  async exportRows(module: ExportModule, scope: AccessScope, filters: Record<string, string | undefined>, lang: Lang) {
    // Exports take every matching record (up to the list limit), never one page.
    const all = { ...filters, page: undefined, limit: '2000' };
    const rowsOf = (r: unknown): any[] => (Array.isArray(r) ? r : (r as { items: any[] }).items);
    let data: any[] = [];
    switch (module) {
      case 'members': data = rowsOf(await this.members.findAll(scope, all as any)); break;
      case 'clergy': data = rowsOf(await this.clergy.findAll(scope, all as any)); break;
      case 'expenses': data = rowsOf(await this.expenses.findAll(scope, all as any)); break;
      case 'contributions': data = rowsOf(await this.contributions.findAll(scope, all as any)); break;
      case 'sacraments': data = rowsOf(await this.sacraments.findAll(scope, all as any)); break;
      case 'presbyteries': data = rowsOf(await this.presbyteries.findAll(scope, { limit: '2000' })); break;
      case 'parishes': data = rowsOf(await this.parishes.findAll(scope, filters.presbyteryId, { limit: '2000' })); break;
    }
    const cols = EXPORT_COLUMNS[module];
    const enumOf = (c: string) => ENUMS[MODULE_ENUM[module]?.[c] ?? COLUMN_ENUM[c]];
    const rows = data.map((r) =>
      cols.map((c) => {
        const v = get(r, c);
        const label = enumOf(c)?.[v as string];
        return label ? tri(label, lang) : cellText(v);
      }),
    );
    return { cols, headings: cols.map((c) => columnLabel(c, lang)), rows };
  }

  async exportExcel(module: ExportModule, scope: AccessScope, filters: Record<string, string | undefined>, lang: Lang): Promise<Buffer> {
    const { headings, rows } = await this.exportRows(module, scope, filters, lang);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(tri(EXPORT.modules[module], lang).slice(0, 31));
    ws.addRow(headings);
    ws.getRow(1).font = { bold: true };
    rows.forEach((r) => ws.addRow(r));
    ws.columns.forEach((c) => (c.width = 18));
    return Buffer.from(await wb.xlsx.writeBuffer());
  }

  async exportPdf(module: ExportModule, scope: AccessScope, filters: Record<string, string | undefined>, lang: Lang): Promise<Buffer> {
    const { cols, headings, rows } = await this.exportRows(module, scope, filters, lang);
    const show = cols.slice(0, 6);
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape', bufferPages: true });
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      const width = (doc.page.width - 80) / show.length;
      doc.fillColor('#1a4d8f').fontSize(16).text(tri(CHURCH.church, lang), { align: 'center' });
      doc.fillColor('#333').fontSize(12).text(`${tri(EXPORT.modules[module], lang)} — ${fillVars(tri(EXPORT.records, lang), { count: rows.length })}`, { align: 'center' });
      doc.fontSize(8).fillColor('#777').text(fillVars(tri(EXPORT.generated, lang), { date: new Date().toISOString().slice(0, 16).replace('T', ' ') }), { align: 'center' });
      doc.moveDown();
      const line = (cells: string[], bold = false) => {
        if (doc.y > doc.page.height - 60) doc.addPage();
        const y = doc.y;
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8).fillColor('#222');
        cells.forEach((t, i) => doc.text(t, 40 + i * width, y, { width: width - 6, height: 22, ellipsis: true }));
        doc.y = y + 16;
        doc.x = 40;
      };
      line(show.map((c) => headings[cols.indexOf(c)]), true);
      const idx = show.map((c) => cols.indexOf(c));
      rows.forEach((r) => line(idx.map((i) => r[i])));
      if (!rows.length) doc.text(tri(EXPORT.none, lang));
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc.fontSize(7).fillColor('#999').text(fillVars(tri(EXPORT.page, lang), { n: i + 1, total: range.count }), 40, doc.page.height - 30, { align: 'center' });
      }
      doc.end();
    });
  }
}
