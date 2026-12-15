import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ObjectLiteral, Repository, SelectQueryBuilder } from 'typeorm';
import { User } from '../entities/user.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { Parish } from '../entities/parish.entity';
import { Community } from '../entities/community.entity';
import { Member } from '../entities/member.entity';
import { Contribution } from '../entities/contribution.entity';
import { ChurchEvent } from '../entities/event.entity';
import { Clergy } from '../entities/clergy.entity';
import { Expense } from '../entities/expense.entity';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { AccessLevel } from '../common/access/access-policy';

const NONE = '00000000-0000-0000-0000-000000000000';
const num = (v: any) => Number(v ?? 0);

/** Dashboard and statistics, always limited to the caller's part of the church. */
@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User) private userRepository: Repository<User>,
    @InjectRepository(Presbytery) private presbyteryRepository: Repository<Presbytery>,
    @InjectRepository(Parish) private parishRepository: Repository<Parish>,
    @InjectRepository(Community) private communityRepository: Repository<Community>,
    @InjectRepository(Member) private memberRepository: Repository<Member>,
    @InjectRepository(Contribution) private contributionRepository: Repository<Contribution>,
    @InjectRepository(ChurchEvent) private eventRepository: Repository<ChurchEvent>,
    @InjectRepository(Clergy) private clergyRepository: Repository<Clergy>,
    @InjectRepository(Expense) private expenseRepository: Repository<Expense>,
    private readonly scopeService: AccessScopeService,
  ) {}

  private scoped<T extends ObjectLiteral>(
    repo: Repository<T>,
    alias: string,
    scope: AccessScope,
    opts: { community?: boolean; presbytery?: boolean } = {},
  ): SelectQueryBuilder<T> {
    const qb = repo.createQueryBuilder(alias);
    const s = this.scopeService.sql(scope, alias, opts);
    if (s) qb.andWhere(s.clause, s.params);
    return qb;
  }

  private members = (scope: AccessScope) => this.scoped(this.memberRepository, 'member', scope, { community: true });
  private contributions = (scope: AccessScope) => this.scoped(this.contributionRepository, 'contribution', scope, { presbytery: true });
  private expenses = (scope: AccessScope) => this.scoped(this.expenseRepository, 'expense', scope, { presbytery: true });
  private clergy = (scope: AccessScope) => this.scoped(this.clergyRepository, 'clergy', scope, { presbytery: true });

  private users(scope: AccessScope) {
    const qb = this.userRepository.createQueryBuilder('user');
    if (!scope.all) {
      if (scope.communityId) qb.andWhere('user.communityId = :cid', { cid: scope.communityId });
      else if (scope.level === AccessLevel.PRESBYTERY)
        qb.andWhere('(user.presbyteryId = :pid OR user.parishId IN (:...ids))', { pid: scope.presbyteryId ?? NONE, ids: scope.parishIds.length ? scope.parishIds : [NONE] });
      else qb.andWhere('user.parishId IN (:...ids)', { ids: scope.parishIds.length ? scope.parishIds : [NONE] });
    }
    return qb;
  }

  private presbyteries(scope: AccessScope) {
    const qb = this.presbyteryRepository.createQueryBuilder('p');
    if (!scope.all) qb.andWhere('p.id = :pid', { pid: scope.presbyteryId ?? NONE });
    return qb;
  }

  private parishCount(scope: AccessScope) {
    return scope.all ? this.parishRepository.count() : Promise.resolve(scope.communityId ? 1 : scope.parishIds.length);
  }

  private communities(scope: AccessScope) {
    const qb = this.communityRepository.createQueryBuilder('c');
    if (!scope.all) {
      if (scope.communityId) qb.andWhere('c.id = :cid', { cid: scope.communityId });
      else qb.andWhere('c.parishId IN (:...ids)', { ids: scope.parishIds.length ? scope.parishIds : [NONE] });
    }
    return qb;
  }

  /** Live member / parish / community counts per presbytery. */
  private async presbyteryStats(scope: AccessScope) {
    const list = await this.presbyteries(scope).select(['p.id', 'p.name']).orderBy('p.name').getMany();
    if (!list.length) return [];
    const ids = list.map((p) => p.id);
    const rows = async (qb: SelectQueryBuilder<any>) =>
      Object.fromEntries((await qb.getRawMany()).map((r) => [r.id, num(r.count)]));
    const parishes = await rows(
      this.parishRepository.createQueryBuilder('parish').select('parish.presbyteryId', 'id').addSelect('COUNT(*)', 'count')
        .where('parish.presbyteryId IN (:...ids)', { ids }).groupBy('parish.presbyteryId'),
    );
    const communities = await rows(
      this.communityRepository.createQueryBuilder('c').innerJoin('c.parish', 'parish').select('parish.presbyteryId', 'id').addSelect('COUNT(*)', 'count')
        .where('parish.presbyteryId IN (:...ids)', { ids }).groupBy('parish.presbyteryId'),
    );
    const members = await rows(
      this.memberRepository.createQueryBuilder('m').innerJoin('m.parish', 'parish').select('parish.presbyteryId', 'id').addSelect('COUNT(*)', 'count')
        .where('parish.presbyteryId IN (:...ids)', { ids }).groupBy('parish.presbyteryId'),
    );
    return list.map((p) => ({
      id: p.id,
      name: p.name,
      totalParishes: parishes[p.id] ?? 0,
      totalCommunities: communities[p.id] ?? 0,
      totalMembers: members[p.id] ?? 0,
    }));
  }

  async getDashboardStats(scope: AccessScope) {
    const since = new Date();
    since.setDate(since.getDate() - 30);
    const [
      totalUsers, activeUsers, totalPresbyteries, totalParishes, totalCommunities, totalMembers,
      contributionTotal, totalEvents, recentUsers, usersByRole, newMembers, recentContributions,
    ] = await Promise.all([
      this.users(scope).getCount(),
      this.users(scope).andWhere('user.isActive = true').getCount(),
      this.presbyteries(scope).getCount(),
      this.parishCount(scope),
      this.communities(scope).getCount(),
      this.members(scope).getCount(),
      this.contributions(scope).select('COALESCE(SUM(contribution.amount), 0)', 'total').getRawOne(),
      this.scoped(this.eventRepository, 'event', scope, { presbytery: true }).getCount(),
      this.users(scope).select(['user.id', 'user.firstName', 'user.lastName', 'user.email', 'user.role', 'user.createdAt'])
        .orderBy('user.createdAt', 'DESC').take(10).getMany(),
      this.users(scope).select('user.role', 'role').addSelect('COUNT(*)', 'count').groupBy('user.role').getRawMany(),
      this.members(scope).andWhere('member.createdAt >= :since', { since }).getCount(),
      this.contributions(scope).andWhere('contribution.date >= :since', { since }).select('COALESCE(SUM(contribution.amount), 0)', 'total').getRawOne(),
    ]);
    return {
      overview: {
        totalUsers, activeUsers, totalPresbyteries, totalParishes, totalCommunities, totalMembers,
        totalContributions: num(contributionTotal?.total), totalEvents,
      },
      usersByRole: usersByRole.map((r) => ({ role: r.role, count: num(r.count) })),
      presbyteryStats: await this.presbyteryStats(scope),
      recentActivity: { newMembers, contributions: num(recentContributions?.total), period: '30 days' },
      recentUsers,
    };
  }

  async getSystemHealth() {
    let database = 'connected';
    try {
      await this.userRepository.query('SELECT 1');
    } catch {
      database = 'disconnected';
    }
    return { status: database === 'connected' ? 'healthy' : 'degraded', database, timestamp: new Date(), uptime: process.uptime() };
  }

  async getUserStatistics(scope: AccessScope) {
    const total = await this.users(scope).getCount();
    const active = await this.users(scope).andWhere('user.isActive = true').getCount();
    const byRole = await this.users(scope).select('user.role', 'role').addSelect('COUNT(*)', 'count').groupBy('user.role').getRawMany();
    const growth = await this.users(scope)
      .select("DATE_TRUNC('month', user.createdAt)", 'month').addSelect('COUNT(*)', 'count')
      .groupBy("DATE_TRUNC('month', user.createdAt)").orderBy("DATE_TRUNC('month', user.createdAt)", 'DESC').limit(12).getRawMany();
    return { total, active, inactive: total - active, byRole, growth };
  }

  async getChurchStatistics(scope: AccessScope) {
    const [presbyteries, parishes, communities, members, byStatus, byGender] = await Promise.all([
      this.presbyteryStats(scope),
      this.parishCount(scope),
      this.communities(scope).getCount(),
      this.members(scope).getCount(),
      this.members(scope).select('member.status', 'status').addSelect('COUNT(*)', 'count').groupBy('member.status').getRawMany(),
      this.members(scope).select('member.gender', 'gender').addSelect('COUNT(*)', 'count').groupBy('member.gender').getRawMany(),
    ]);
    return {
      presbyteries: { total: presbyteries.length, list: presbyteries },
      parishes: { total: parishes },
      communities: { total: communities },
      members: { total: members, byStatus, byGender },
    };
  }

  async getFinancialStatistics(scope: AccessScope) {
    const total = await this.contributions(scope).select('COALESCE(SUM(contribution.amount), 0)', 'total').addSelect('COUNT(*)', 'count').getRawOne();
    const byType = await this.contributions(scope)
      .select('contribution.type', 'type').addSelect('SUM(contribution.amount)', 'total').addSelect('COUNT(*)', 'count')
      .groupBy('contribution.type').getRawMany();
    const byMonth = await this.contributions(scope)
      .select("DATE_TRUNC('month', contribution.date)", 'month').addSelect('SUM(contribution.amount)', 'total').addSelect('COUNT(*)', 'count')
      .groupBy("DATE_TRUNC('month', contribution.date)").orderBy("DATE_TRUNC('month', contribution.date)", 'DESC').limit(12).getRawMany();
    return { total: { amount: num(total?.total), count: num(total?.count) }, byType, byMonth };
  }

  async getExpenseStatistics(scope: AccessScope) {
    const total = await this.expenses(scope).select('COALESCE(SUM(expense.amount), 0)', 'total').addSelect('COUNT(*)', 'count').getRawOne();
    const byCategory = await this.expenses(scope)
      .select('expense.category', 'category').addSelect('SUM(expense.amount)', 'total').groupBy('expense.category').getRawMany();
    const byMonth = await this.expenses(scope)
      .select("DATE_TRUNC('month', expense.date)", 'month').addSelect('SUM(expense.amount)', 'total')
      .groupBy("DATE_TRUNC('month', expense.date)").orderBy("DATE_TRUNC('month', expense.date)", 'DESC').limit(12).getRawMany();
    return { total: { amount: num(total?.total), count: num(total?.count) }, byCategory, byMonth };
  }

  async getClergyStatistics(scope: AccessScope) {
    const total = await this.clergy(scope).andWhere('clergy.isActive = true').getCount();
    const byRank = await this.clergy(scope)
      .select('clergy.rank', 'rank').addSelect('COUNT(*)', 'count').andWhere('clergy.isActive = true').groupBy('clergy.rank').getRawMany();
    return { total, byRank };
  }
}
