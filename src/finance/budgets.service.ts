import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Budget, BudgetDirection, BudgetLine, BudgetStatus } from '../entities/budget.entity';
import { Contribution, ContributionType } from '../entities/contribution.entity';
import { Expense, ExpenseCategory, ExpenseStatus } from '../entities/expense.entity';
import { Parish } from '../entities/parish.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { User, UserRole } from '../entities/user.entity';
import { AccessScope } from '../common/access/access-scope.service';
import { SaveBudgetDto } from './dto/finance.dto';
import { assertUnit, periodOf, Unit, unitKey, unitSql } from './units';

const INCOME = new Set<string>(Object.values(ContributionType));
const SPENDING = new Set<string>(Object.values(ExpenseCategory));

@Injectable()
export class BudgetsService {
  constructor(
    @InjectRepository(Budget) private readonly budgets: Repository<Budget>,
    @InjectRepository(BudgetLine) private readonly lines: Repository<BudgetLine>,
    @InjectRepository(Contribution) private readonly gifts: Repository<Contribution>,
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(Parish) private readonly parishes: Repository<Parish>,
    @InjectRepository(Presbytery) private readonly presbyteries: Repository<Presbytery>,
    private readonly db: DataSource,
  ) {}

  /** Fills the presbytery of a parish and checks the unit exists and is the editor's. */
  async unit(input: { parishId?: string | null; presbyteryId?: string | null }, scope: AccessScope): Promise<Unit> {
    let u: Unit = { parishId: null, presbyteryId: null };
    if (input.parishId) {
      const p = await this.parishes.findOne({ where: { id: input.parishId }, select: ['id', 'presbyteryId'] });
      if (!p) throw new BadRequestException('Unknown parish');
      u = { parishId: p.id, presbyteryId: p.presbyteryId };
    } else if (input.presbyteryId) {
      if (!(await this.presbyteries.count({ where: { id: input.presbyteryId } }))) throw new BadRequestException('Unknown presbytery');
      u = { parishId: null, presbyteryId: input.presbyteryId };
    }
    assertUnit(scope, u);
    return u;
  }

  /** Actual income by kind and paid spending by category for one unit and year. */
  private async actuals(u: Unit, year: number) {
    const { from, to } = periodOf(year);
    const g = unitSql('c', u);
    const income = await this.gifts
      .createQueryBuilder('c')
      .select('c.type', 'category')
      .addSelect('SUM(c.amount)', 'total')
      .where(g.clause, g.params)
      .andWhere('c.date BETWEEN :from AND :to', { from, to })
      .groupBy('c.type')
      .getRawMany();
    const e = unitSql('e', u);
    const spent = await this.expenses
      .createQueryBuilder('e')
      .select('e.category', 'category')
      .addSelect('SUM(e.amount)', 'total')
      .where(e.clause, e.params)
      .andWhere('e.status = :paid', { paid: ExpenseStatus.PAID })
      .andWhere('e.date BETWEEN :from AND :to', { from, to })
      .groupBy('e.category')
      .getRawMany();
    return {
      [BudgetDirection.INCOME]: new Map(income.map((r) => [r.category, Number(r.total)])),
      [BudgetDirection.EXPENSE]: new Map(spent.map((r) => [r.category, Number(r.total)])),
    };
  }

  /** The budget of one unit with what has actually come in and gone out. */
  async get(year: number, input: { parishId?: string; presbyteryId?: string }, scope: AccessScope) {
    periodOf(year);
    const u = await this.unit(input, scope);
    const budget = await this.budgets.findOne({ where: { year, unitKey: unitKey(u) }, relations: ['lines'] });
    const actual = await this.actuals(u, year);
    const rows: { direction: BudgetDirection; category: string; planned: number; actual: number; note: string | null }[] = [];
    for (const dir of [BudgetDirection.INCOME, BudgetDirection.EXPENSE]) {
      const planned = new Map((budget?.lines ?? []).filter((l) => l.direction === dir).map((l) => [l.category, l]));
      const cats = new Set([...planned.keys(), ...actual[dir].keys()]);
      for (const c of cats) rows.push({ direction: dir, category: c, planned: Number(planned.get(c)?.amount ?? 0), actual: actual[dir].get(c) ?? 0, note: planned.get(c)?.note ?? null });
    }
    const sum = (dir: BudgetDirection, k: 'planned' | 'actual') => rows.filter((r) => r.direction === dir).reduce((a, r) => a + r[k], 0);
    const { lines: _l, ...head } = budget ?? ({} as Budget);
    return {
      year,
      unit: u,
      budget: budget ? head : null,
      lines: rows,
      totals: {
        plannedIncome: sum(BudgetDirection.INCOME, 'planned'),
        actualIncome: sum(BudgetDirection.INCOME, 'actual'),
        plannedExpense: sum(BudgetDirection.EXPENSE, 'planned'),
        actualExpense: sum(BudgetDirection.EXPENSE, 'actual'),
      },
    };
  }

  /** Saves the whole plan. Changing an approved budget sends it back to draft for approval again. */
  async save(dto: SaveBudgetDto, user: User, scope: AccessScope) {
    const u = await this.unit(dto, scope);
    const seen = new Set<string>();
    for (const l of dto.lines) {
      const ok = l.direction === BudgetDirection.INCOME ? INCOME.has(l.category) : SPENDING.has(l.category);
      if (!ok) throw new BadRequestException('Choose a kind of income or spending from the list');
      const k = `${l.direction}:${l.category}`;
      if (seen.has(k)) throw new BadRequestException('Each kind can appear only once in a budget');
      seen.add(k);
    }
    await this.db.transaction(async (m) => {
      let b = await m.findOne(Budget, { where: { year: dto.year, unitKey: unitKey(u) } });
      b ??= m.create(Budget, { year: dto.year, unitKey: unitKey(u), ...u });
      Object.assign(b, {
        notes: dto.notes ?? b.notes ?? null,
        status: BudgetStatus.DRAFT,
        approvedById: null,
        approvedByName: null,
        approvedAt: null,
        preparedById: user.id,
        preparedByName: `${user.firstName} ${user.lastName}`,
      });
      b = await m.save(Budget, b);
      await m.delete(BudgetLine, { budgetId: b.id });
      const keep = dto.lines.filter((l) => l.amount > 0);
      if (keep.length) await m.insert(BudgetLine, keep.map((l) => ({ ...l, note: l.note ?? null, budgetId: b!.id })));
    });
    return this.get(dto.year, { parishId: u.parishId ?? undefined, presbyteryId: u.presbyteryId ?? undefined }, scope);
  }

  /** Approval by the leadership; the person who prepared it cannot approve it. */
  async approve(id: string, user: User, scope: AccessScope) {
    const b = await this.budgets.findOne({ where: { id } });
    if (!b) throw new NotFoundException('Budget not found');
    assertUnit(scope, b);
    if (b.preparedById === user.id && user.role !== UserRole.SUPERADMIN) throw new ForbiddenException('Someone else must approve a budget you prepared');
    if (!(await this.lines.count({ where: { budgetId: id } }))) throw new BadRequestException('Add at least one line before approving');
    await this.budgets.update(id, { status: BudgetStatus.APPROVED, approvedById: user.id, approvedByName: `${user.firstName} ${user.lastName}`, approvedAt: new Date() });
    return this.get(b.year, { parishId: b.parishId ?? undefined, presbyteryId: b.presbyteryId ?? undefined }, scope);
  }

  /** Drafts can be thrown away; an approved budget stays on record. */
  async remove(id: string, scope: AccessScope) {
    const b = await this.budgets.findOne({ where: { id } });
    if (!b) throw new NotFoundException('Budget not found');
    assertUnit(scope, b);
    if (b.status === BudgetStatus.APPROVED && !scope.all) throw new ForbiddenException('An approved budget cannot be deleted');
    await this.budgets.delete(id);
  }

  /** Every unit the reader keeps books for, with its plan and actual totals for the year. */
  async overview(year: number, scope: AccessScope) {
    const { from, to } = periodOf(year);
    const parishes = await this.parishes
      .createQueryBuilder('p')
      .leftJoin('p.presbytery', 'pr')
      .select(['p.id', 'p.name', 'p.presbyteryId', 'pr.id', 'pr.name'])
      .where(scope.all ? '1=1' : scope.communityId ? '1=0' : 'p.id IN (:...ids)', { ids: scope.parishIds.length ? scope.parishIds : ['00000000-0000-0000-0000-000000000000'] })
      .orderBy('pr.name')
      .addOrderBy('p.name')
      .getMany();
    const offices = scope.all
      ? await this.presbyteries.find({ select: ['id', 'name'], order: { name: 'ASC' } })
      : scope.level === 'PRESBYTERY' && scope.presbyteryId
        ? await this.presbyteries.find({ where: { id: scope.presbyteryId }, select: ['id', 'name'] })
        : [];
    const units: { key: string; kind: 'synod' | 'presbytery' | 'parish'; name: string; presbytery?: string; parishId: string | null; presbyteryId: string | null }[] = [
      ...(scope.all ? [{ key: 'synod', kind: 'synod' as const, name: '', parishId: null, presbyteryId: null }] : []),
      ...offices.map((p) => ({ key: `presbytery:${p.id}`, kind: 'presbytery' as const, name: p.name, parishId: null, presbyteryId: p.id })),
      ...parishes.map((p) => ({ key: `parish:${p.id}`, kind: 'parish' as const, name: p.name, presbytery: (p as any).presbytery?.name, parishId: p.id, presbyteryId: p.presbyteryId })),
    ];
    const plans = await this.budgets
      .createQueryBuilder('b')
      .leftJoin('b.lines', 'l')
      .select('b.unitKey', 'key')
      .addSelect('b.id', 'id')
      .addSelect('b.status', 'status')
      .addSelect(`COALESCE(SUM(l.amount) FILTER (WHERE l.direction = 'income'), 0)`, 'income')
      .addSelect(`COALESCE(SUM(l.amount) FILTER (WHERE l.direction = 'expense'), 0)`, 'expense')
      .where('b.year = :year', { year })
      .groupBy('b.id')
      .getRawMany();
    const plan = new Map(plans.map((p) => [p.key, p]));
    const key = `COALESCE('parish:' || "x"."parishId"::text, 'presbytery:' || "x"."presbyteryId"::text, 'synod')`;
    const inc = await this.gifts.createQueryBuilder('x').select(key, 'key').addSelect('SUM(x.amount)', 't').where('x.date BETWEEN :from AND :to', { from, to }).groupBy('key').getRawMany();
    const out = await this.expenses
      .createQueryBuilder('x')
      .select(key, 'key')
      .addSelect('SUM(x.amount)', 't')
      .where('x.date BETWEEN :from AND :to', { from, to })
      .andWhere('x.status = :paid', { paid: ExpenseStatus.PAID })
      .groupBy('key')
      .getRawMany();
    const incM = new Map(inc.map((r) => [r.key, Number(r.t)]));
    const outM = new Map(out.map((r) => [r.key, Number(r.t)]));
    return units.map((u) => ({
      ...u,
      budgetId: plan.get(u.key)?.id ?? null,
      status: plan.get(u.key)?.status ?? null,
      plannedIncome: Number(plan.get(u.key)?.income ?? 0),
      actualIncome: incM.get(u.key) ?? 0,
      plannedExpense: Number(plan.get(u.key)?.expense ?? 0),
      actualExpense: outM.get(u.key) ?? 0,
    }));
  }
}
