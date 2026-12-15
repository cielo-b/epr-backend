import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { Expense, ExpenseCategory, ExpenseStatus } from '../entities/expense.entity';
import { User, UserRole } from '../entities/user.entity';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { PayExpenseDto } from './dto/expense-actions.dto';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { AccessLevel } from '../common/access/access-policy';
import { paging } from '../common/dto/paging';

/** Receipts are private: kept outside the publicly served /uploads folder. */
export const RECEIPT_DIR = path.join(process.cwd(), 'private-uploads', 'receipts');

export interface ExpenseFilters {
  parishId?: string;
  presbyteryId?: string;
  category?: ExpenseCategory;
  status?: ExpenseStatus;
  fund?: string;
  startDate?: string;
  endDate?: string;
  limit?: string;
  offset?: string;
}

const fullName = (u: User) => `${u.firstName} ${u.lastName}`;

/**
 * Workflow: PENDING -> APPROVED | REJECTED, APPROVED -> PAID, REJECTED -> PENDING (after editing).
 * The approver can never be the requester.
 */
@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(Expense) private readonly expenseRepository: Repository<Expense>,
    private readonly scopeService: AccessScopeService,
  ) {
    fs.mkdirSync(RECEIPT_DIR, { recursive: true });
  }

  private query(scope: AccessScope, filters: ExpenseFilters = {}): SelectQueryBuilder<Expense> {
    const qb = this.expenseRepository.createQueryBuilder('expense');
    const s = this.scopeService.sql(scope, 'expense', { presbytery: true });
    if (s) qb.andWhere(s.clause, s.params);
    if (filters.parishId) qb.andWhere('expense.parishId = :parishId', { parishId: filters.parishId });
    if (filters.presbyteryId) qb.andWhere('expense.presbyteryId = :presbyteryId', { presbyteryId: filters.presbyteryId });
    if (filters.category) qb.andWhere('expense.category = :category', { category: filters.category });
    if (filters.status) qb.andWhere('expense.status = :status', { status: filters.status });
    if (filters.fund) qb.andWhere('expense.fund = :fund', { fund: filters.fund });
    if (filters.startDate) qb.andWhere('expense.date >= :startDate', { startDate: filters.startDate });
    if (filters.endDate) qb.andWhere('expense.date <= :endDate', { endDate: filters.endDate });
    return qb;
  }

  /** Expenses of a presbytery office have no parish; expenses of a parish do. */
  private async placement(scope: AccessScope, dto: { parishId?: string; presbyteryId?: string }): Promise<{ parishId?: string; presbyteryId?: string }> {
    if (dto.parishId) return this.scopeService.prepareWrite(scope, { parishId: dto.parishId, presbyteryId: dto.presbyteryId }, 'parish');
    if (!scope.all && scope.level !== AccessLevel.PRESBYTERY && scope.parishIds.length === 1) {
      return this.scopeService.prepareWrite(scope, { parishId: scope.parishIds[0] } as { parishId?: string; presbyteryId?: string }, 'parish');
    }
    const record = { presbyteryId: dto.presbyteryId ?? scope.presbyteryId, parishId: undefined as string | undefined };
    if (!scope.all) this.scopeService.assertCovers(scope, record, 'presbytery');
    return record;
  }

  async generateVoucherNumber(date = new Date()): Promise<string> {
    const prefix = `VOU-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}-`;
    let n = (await this.expenseRepository.createQueryBuilder('e').where('e.voucherNumber LIKE :p', { p: `${prefix}%` }).getCount()) + 1;
    for (;;) {
      const candidate = `${prefix}${String(n).padStart(4, '0')}`;
      if (!(await this.expenseRepository.findOne({ where: { voucherNumber: candidate }, select: ['id'] }))) return candidate;
      n++;
    }
  }

  async create(dto: CreateExpenseDto, user: User, scope: AccessScope): Promise<Expense> {
    const where = await this.placement(scope, dto);
    if (dto.voucherNumber) {
      if (await this.expenseRepository.findOne({ where: { voucherNumber: dto.voucherNumber } })) {
        throw new ConflictException('Voucher number already exists');
      }
    } else {
      dto.voucherNumber = await this.generateVoucherNumber(new Date(dto.date));
    }
    return this.expenseRepository.save(
      this.expenseRepository.create({
        ...dto,
        parishId: where.parishId ?? null,
        presbyteryId: where.presbyteryId ?? null,
        date: new Date(dto.date),
        status: ExpenseStatus.PENDING,
        requestedBy: user.id,
        requestedByName: fullName(user),
      } as Partial<Expense>),
    );
  }

  async findAll(scope: AccessScope, filters: ExpenseFilters = {}): Promise<Expense[]> {
    const { take, skip } = paging(filters.limit, filters.offset);
    return this.query(scope, filters)
      .leftJoinAndSelect('expense.parish', 'parish')
      .leftJoinAndSelect('expense.presbytery', 'presbytery')
      .orderBy('expense.date', 'DESC')
      .take(take)
      .skip(skip)
      .getMany();
  }

  async findOne(id: string, scope: AccessScope): Promise<Expense> {
    const expense = await this.query(scope)
      .leftJoinAndSelect('expense.parish', 'parish')
      .leftJoinAndSelect('expense.presbytery', 'presbytery')
      .andWhere('expense.id = :id', { id })
      .getOne();
    if (!expense) throw new NotFoundException(`Expense with ID ${id} not found`);
    return expense;
  }

  async update(id: string, dto: UpdateExpenseDto, scope: AccessScope): Promise<Expense> {
    const expense = await this.findOne(id, scope);
    if (![ExpenseStatus.PENDING, ExpenseStatus.REJECTED].includes(expense.status)) {
      throw new BadRequestException('Only pending or rejected expenses can be edited');
    }
    if (dto.voucherNumber && dto.voucherNumber !== expense.voucherNumber) {
      if (await this.expenseRepository.findOne({ where: { voucherNumber: dto.voucherNumber } })) {
        throw new ConflictException('Voucher number already exists');
      }
    }
    const data: any = { ...dto };
    if (dto.parishId !== undefined || dto.presbyteryId !== undefined) {
      const where = await this.placement(scope, { parishId: dto.parishId ?? expense.parishId, presbyteryId: dto.presbyteryId ?? expense.presbyteryId });
      data.parishId = where.parishId ?? null;
      data.presbyteryId = where.presbyteryId ?? null;
    }
    if (dto.date) data.date = new Date(dto.date);
    // Editing a rejected expense resubmits it.
    if (expense.status === ExpenseStatus.REJECTED) {
      data.status = ExpenseStatus.PENDING;
      data.rejectionReason = null;
    }
    await this.expenseRepository.update(id, data);
    return this.findOne(id, scope);
  }

  async approveExpense(id: string, user: User, scope: AccessScope): Promise<Expense> {
    const expense = await this.findOne(id, scope);
    if (expense.status !== ExpenseStatus.PENDING) throw new BadRequestException(`Cannot approve an expense that is ${expense.status}`);
    if (expense.requestedBy === user.id && user.role !== UserRole.SUPERADMIN) {
      throw new ForbiddenException('You cannot approve an expense you requested');
    }
    await this.expenseRepository.update(id, {
      status: ExpenseStatus.APPROVED,
      approvedBy: user.id,
      approvedByName: fullName(user),
      approvedDate: new Date(),
    });
    return this.findOne(id, scope);
  }

  async rejectExpense(id: string, reason: string, user: User, scope: AccessScope): Promise<Expense> {
    const expense = await this.findOne(id, scope);
    if (expense.status !== ExpenseStatus.PENDING) throw new BadRequestException(`Cannot reject an expense that is ${expense.status}`);
    await this.expenseRepository.update(id, {
      status: ExpenseStatus.REJECTED,
      rejectionReason: reason,
      approvedBy: user.id,
      approvedByName: fullName(user),
      approvedDate: new Date(),
    });
    return this.findOne(id, scope);
  }

  async markAsPaid(id: string, dto: PayExpenseDto, user: User, scope: AccessScope): Promise<Expense> {
    const expense = await this.findOne(id, scope);
    if (expense.status !== ExpenseStatus.APPROVED) throw new BadRequestException('Only approved expenses can be paid');
    await this.expenseRepository.update(id, {
      status: ExpenseStatus.PAID,
      paidBy: user.id,
      paidByName: fullName(user),
      paidDate: new Date(),
      paymentMethod: dto.method,
      transactionReference: dto.reference,
    });
    return this.findOne(id, scope);
  }

  async attachReceipt(id: string, filename: string, scope: AccessScope): Promise<Expense> {
    const expense = await this.findOne(id, scope);
    if (expense.receiptUrl) fs.rm(path.join(RECEIPT_DIR, path.basename(expense.receiptUrl)), { force: true }, () => undefined);
    await this.expenseRepository.update(id, { receiptUrl: filename });
    return this.findOne(id, scope);
  }

  async receiptPath(id: string, scope: AccessScope): Promise<string> {
    const expense = await this.findOne(id, scope);
    if (!expense.receiptUrl) throw new NotFoundException('No receipt attached');
    const file = path.join(RECEIPT_DIR, path.basename(expense.receiptUrl));
    if (!fs.existsSync(file)) throw new NotFoundException('Receipt file missing');
    return file;
  }

  async getStatistics(scope: AccessScope, filters: ExpenseFilters = {}) {
    const total = await this.query(scope, filters).select('COALESCE(SUM(expense.amount), 0)', 'total').getRawOne();
    const byCategory = await this.query(scope, filters)
      .select('expense.category', 'category')
      .addSelect('COUNT(*)', 'count')
      .addSelect('COALESCE(SUM(expense.amount), 0)', 'total')
      .groupBy('expense.category')
      .getRawMany();
    const byStatus = await this.query(scope, filters)
      .select('expense.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .addSelect('COALESCE(SUM(expense.amount), 0)', 'total')
      .groupBy('expense.status')
      .getRawMany();
    return {
      totalAmount: Number(total.total),
      byCategory: byCategory.map((r) => ({ ...r, count: Number(r.count), total: Number(r.total) })),
      byStatus: byStatus.map((r) => ({ ...r, count: Number(r.count), total: Number(r.total) })),
    };
  }

  async remove(id: string, scope: AccessScope): Promise<void> {
    const expense = await this.findOne(id, scope);
    if (![ExpenseStatus.PENDING, ExpenseStatus.REJECTED].includes(expense.status)) {
      throw new BadRequestException('Approved or paid expenses are kept for the audit trail');
    }
    await this.expenseRepository.delete(expense.id);
  }
}
