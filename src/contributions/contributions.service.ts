import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Contribution, ContributionType } from '../entities/contribution.entity';
import { Member } from '../entities/member.entity';
import { User } from '../entities/user.entity';
import { CreateContributionDto } from './dto/create-contribution.dto';
import { UpdateContributionDto } from './dto/update-contribution.dto';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { paging } from '../common/dto/paging';

export interface ContributionFilters {
  parishId?: string;
  presbyteryId?: string;
  memberId?: string;
  type?: ContributionType;
  fund?: string;
  startDate?: string;
  endDate?: string;
  limit?: string;
  offset?: string;
}

@Injectable()
export class ContributionsService {
  constructor(
    @InjectRepository(Contribution) private contributionRepository: Repository<Contribution>,
    @InjectRepository(Member) private memberRepository: Repository<Member>,
    private readonly scopeService: AccessScopeService,
  ) {}

  private query(scope: AccessScope, filters: ContributionFilters = {}): SelectQueryBuilder<Contribution> {
    const qb = this.contributionRepository.createQueryBuilder('c');
    const s = this.scopeService.sql(scope, 'c', { presbytery: true });
    if (s) qb.andWhere(s.clause, s.params);
    if (filters.parishId) qb.andWhere('c.parishId = :parishId', { parishId: filters.parishId });
    if (filters.presbyteryId) qb.andWhere('c.presbyteryId = :presbyteryId', { presbyteryId: filters.presbyteryId });
    if (filters.memberId) qb.andWhere('c.memberId = :memberId', { memberId: filters.memberId });
    if (filters.type) qb.andWhere('c.type = :type', { type: filters.type });
    if (filters.fund) qb.andWhere('c.fund = :fund', { fund: filters.fund });
    if (filters.startDate) qb.andWhere('c.date >= :startDate', { startDate: filters.startDate });
    if (filters.endDate) qb.andWhere('c.date <= :endDate', { endDate: filters.endDate });
    return qb;
  }

  private withRelations(qb: SelectQueryBuilder<Contribution>) {
    return qb
      .leftJoinAndSelect('c.parish', 'parish')
      .leftJoinAndSelect('c.presbytery', 'presbytery')
      .leftJoinAndSelect('c.member', 'member');
  }

  /** RCT-202612-00001, sequence per month. */
  private async generateReceiptNumber(date: Date): Promise<string> {
    const prefix = `RCT-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}-`;
    let n = (await this.contributionRepository.createQueryBuilder('c').where('c.receiptNumber LIKE :p', { p: `${prefix}%` }).getCount()) + 1;
    for (;;) {
      const candidate = `${prefix}${String(n).padStart(5, '0')}`;
      if (!(await this.contributionRepository.findOne({ where: { receiptNumber: candidate }, select: ['id'] }))) return candidate;
      n++;
    }
  }

  private async checkMember(memberId: string | undefined, scope: AccessScope) {
    if (!memberId) return;
    const member = await this.memberRepository.findOne({ where: { id: memberId } });
    if (!member) throw new BadRequestException('Unknown member');
    this.scopeService.assertCovers(scope, member, 'member');
  }

  async create(dto: CreateContributionDto, user: User, scope: AccessScope): Promise<Contribution> {
    await this.checkMember(dto.memberId, scope);
    await this.scopeService.prepareWrite(scope, dto, 'parish');
    if (dto.receiptNumber) {
      if (await this.contributionRepository.findOne({ where: { receiptNumber: dto.receiptNumber } })) {
        throw new BadRequestException('Receipt number already exists');
      }
    } else {
      dto.receiptNumber = await this.generateReceiptNumber(new Date(dto.date));
    }
    return this.contributionRepository.save(
      this.contributionRepository.create({
        ...dto,
        collectedBy: user.id,
        collectorName: `${user.firstName} ${user.lastName}`,
      } as unknown as Partial<Contribution>),
    );
  }

  async findAll(scope: AccessScope, filters: ContributionFilters = {}): Promise<Contribution[]> {
    const { take, skip } = paging(filters.limit, filters.offset);
    return this.withRelations(this.query(scope, filters)).orderBy('c.date', 'DESC').take(take).skip(skip).getMany();
  }

  async findOne(id: string, scope: AccessScope): Promise<Contribution> {
    const c = await this.withRelations(this.query(scope)).andWhere('c.id = :id', { id }).getOne();
    if (!c) throw new NotFoundException(`Contribution with ID ${id} not found`);
    return c;
  }

  async findByReceiptNumber(receiptNumber: string, scope: AccessScope): Promise<Contribution> {
    const c = await this.withRelations(this.query(scope)).andWhere('c.receiptNumber = :n', { n: receiptNumber }).getOne();
    if (!c) throw new NotFoundException(`Contribution with receipt number ${receiptNumber} not found`);
    return c;
  }

  async update(id: string, dto: UpdateContributionDto, scope: AccessScope): Promise<Contribution> {
    const existing = await this.findOne(id, scope);
    if (dto.receiptNumber && dto.receiptNumber !== existing.receiptNumber) {
      if (await this.contributionRepository.findOne({ where: { receiptNumber: dto.receiptNumber } })) {
        throw new BadRequestException('Receipt number already exists');
      }
    }
    if (dto.memberId) await this.checkMember(dto.memberId, scope);
    if (dto.parishId || dto.presbyteryId) {
      await this.scopeService.prepareWrite(scope, { parishId: dto.parishId ?? existing.parishId, presbyteryId: dto.presbyteryId });
    }
    await this.contributionRepository.update(id, dto);
    return this.findOne(id, scope);
  }

  async remove(id: string, scope: AccessScope): Promise<void> {
    const c = await this.findOne(id, scope);
    await this.contributionRepository.delete(c.id);
  }

  /** Totals computed in the database. */
  async getFinancialSummary(scope: AccessScope, filters: ContributionFilters = {}) {
    const totals = await this.query(scope, filters)
      .select('COALESCE(SUM(c.amount), 0)', 'amount')
      .addSelect('COUNT(*)', 'count')
      .getRawOne();
    const group = (field: string) =>
      this.query(scope, filters)
        .select(`c.${field}`, 'key')
        .addSelect('COUNT(*)', 'count')
        .addSelect('COALESCE(SUM(c.amount), 0)', 'amount')
        .groupBy(`c.${field}`)
        .getRawMany();
    const [types, methods, funds] = await Promise.all([group('type'), group('paymentMethod'), group('fund')]);
    const toMap = (rows: any[]) => Object.fromEntries(rows.map((r) => [r.key, { count: Number(r.count), amount: Number(r.amount) }]));
    const byType = toMap(types);
    for (const t of Object.values(ContributionType)) byType[t] ??= { count: 0, amount: 0 };
    return {
      totalAmount: Number(totals.amount),
      totalCount: Number(totals.count),
      byType,
      byPaymentMethod: toMap(methods),
      byFund: toMap(funds),
      period: filters.startDate || filters.endDate ? { start: filters.startDate ?? null, end: filters.endDate ?? null } : null,
    };
  }

  async getMonthlyReport(scope: AccessScope, year: number, month: number, parishId?: string) {
    if (!(month >= 1 && month <= 12) || !(year > 1900)) throw new BadRequestException('Invalid year or month');
    const start = `${year}-${String(month).padStart(2, '0')}-01`;
    const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    return this.getFinancialSummary(scope, { parishId, startDate: start, endDate: end });
  }

  /** Giving statement for one member over a period (e.g. a year). */
  async memberStatement(memberId: string, scope: AccessScope, startDate?: string, endDate?: string) {
    const member = await this.memberRepository.findOne({ where: { id: memberId } });
    if (!member) throw new NotFoundException('Member not found');
    this.scopeService.assertCovers(scope, member, 'member');
    const items = await this.query({ all: true } as AccessScope, { memberId, startDate, endDate }).orderBy('c.date', 'ASC').getMany();
    return {
      member: { id: member.id, membershipNumber: member.membershipNumber, name: `${member.firstName} ${member.lastName}` },
      period: { start: startDate ?? null, end: endDate ?? null },
      total: items.reduce((sum, c) => sum + Number(c.amount), 0),
      items: items.map((c) => ({ date: c.date, receiptNumber: c.receiptNumber, type: c.type, fund: c.fund, amount: Number(c.amount), currency: c.currency })),
    };
  }
}
