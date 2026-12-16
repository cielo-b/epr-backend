import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Remittance, RemittanceStatus } from '../entities/remittance.entity';
import { Contribution, ContributionType } from '../entities/contribution.entity';
import { Parish } from '../entities/parish.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { Setting } from '../entities/setting.entity';
import { User } from '../entities/user.entity';
import { AccessScope } from '../common/access/access-scope.service';
import { AccessLevel } from '../common/access/access-policy';
import { nextCode } from '../common/codes';
import { NotificationsService } from '../notifications/notifications.service';
import { DisputeDto, RatesDto, SendRemittanceDto } from './dto/finance.dto';
import { coversUnit, periodOf } from './units';

/** Kinds of income the shares are counted on, unless the Synod changes them. Gifts for a set purpose stay where they were given. */
const DEFAULT_KINDS = [ContributionType.TITHE, ContributionType.OFFERING, ContributionType.THANKSGIVING, ContributionType.SPECIAL_OFFERING];
const KEYS = { parishRate: 'remittance.parishRate', presbyteryRate: 'remittance.presbyteryRate', kinds: 'remittance.kinds' };

@Injectable()
export class RemittancesService {
  constructor(
    @InjectRepository(Remittance) private readonly remittances: Repository<Remittance>,
    @InjectRepository(Contribution) private readonly gifts: Repository<Contribution>,
    @InjectRepository(Parish) private readonly parishes: Repository<Parish>,
    @InjectRepository(Presbytery) private readonly presbyteries: Repository<Presbytery>,
    @InjectRepository(Setting) private readonly settings: Repository<Setting>,
    private readonly notifications: NotificationsService,
  ) {}

  async rates() {
    const rows = await this.settings.find({ where: { key: In(Object.values(KEYS)) } });
    const v = new Map(rows.map((r) => [r.key, r.value]));
    const kinds = (v.get(KEYS.kinds) ?? '').split(',').filter((k) => (Object.values(ContributionType) as string[]).includes(k));
    return {
      parishRate: Number(v.get(KEYS.parishRate) ?? 10),
      presbyteryRate: Number(v.get(KEYS.presbyteryRate) ?? 10),
      kinds: kinds.length ? kinds : DEFAULT_KINDS,
      set: v.has(KEYS.parishRate),
    };
  }

  async setRates(dto: RatesDto, scope: AccessScope) {
    if (!scope.all) throw new ForbiddenException('Only the Synod sets the shares');
    const kinds = dto.kinds.filter((k) => (Object.values(ContributionType) as string[]).includes(k));
    if (!kinds.length) throw new BadRequestException('Choose at least one kind of income');
    const put = async (key: string, value: string) => {
      const s = (await this.settings.findOne({ where: { key } })) ?? this.settings.create({ key, group: 'FINANCIAL', type: 'string' });
      s.value = value;
      await this.settings.save(s);
    };
    await put(KEYS.parishRate, String(dto.parishRate));
    await put(KEYS.presbyteryRate, String(dto.presbyteryRate));
    await put(KEYS.kinds, kinds.join(','));
    return this.rates();
  }

  /**
   * What each unit the reader looks after owes for the period, and what it has
   * sent and had confirmed. Parishes owe a share of their own income; each
   * presbytery owes a share of its office income plus the parish shares it received.
   */
  async statement(scope: AccessScope, year: number, month?: number) {
    const { from, to } = periodOf(year, month);
    const r = await this.rates();
    const parishes = await this.parishes
      .createQueryBuilder('p')
      .leftJoin('p.presbytery', 'pr')
      .select(['p.id', 'p.name', 'p.code', 'p.presbyteryId', 'pr.id', 'pr.name'])
      .where(scope.all ? '1=1' : scope.communityId ? '1=0' : 'p.id IN (:...ids)', { ids: scope.parishIds.length ? scope.parishIds : ['00000000-0000-0000-0000-000000000000'] })
      .orderBy('pr.name')
      .addOrderBy('p.name')
      .getMany();
    const presbyteries = scope.all
      ? await this.presbyteries.find({ select: ['id', 'name'], order: { name: 'ASC' } })
      : scope.level === AccessLevel.PRESBYTERY && scope.presbyteryId
        ? await this.presbyteries.find({ where: { id: scope.presbyteryId }, select: ['id', 'name'] })
        : [];

    const income = await this.gifts
      .createQueryBuilder('c')
      .select(`COALESCE('parish:' || "c"."parishId"::text, 'presbytery:' || "c"."presbyteryId"::text, 'synod')`, 'key')
      .addSelect('SUM(c.amount)', 't')
      .where('c.date BETWEEN :from AND :to', { from, to })
      .andWhere('c.type IN (:...kinds)', { kinds: r.kinds })
      .groupBy('key')
      .getRawMany();
    const base = new Map(income.map((x) => [x.key, Number(x.t)]));

    const periodWhere = month ? 'r.year = :year AND r.month = :month' : 'r.year = :year';
    const sent = await this.remittances
      .createQueryBuilder('r')
      .select(`COALESCE('parish:' || "r"."parishId"::text, 'presbytery:' || "r"."presbyteryId"::text)`, 'key')
      .addSelect('r.presbyteryId', 'presbyteryId')
      .addSelect('r.parishId', 'parishId')
      .addSelect(`COALESCE(SUM(r.amount) FILTER (WHERE r.status <> 'disputed'), 0)`, 'sent')
      .addSelect(`COALESCE(SUM(r.amount) FILTER (WHERE r.status = 'confirmed'), 0)`, 'confirmed')
      .addSelect(`COUNT(*) FILTER (WHERE r.status = 'sent')::int`, 'waiting')
      .addSelect(`COUNT(*) FILTER (WHERE r.status = 'disputed')::int`, 'disputed')
      .where(periodWhere, { year, month })
      .groupBy('key')
      .addGroupBy('r.presbyteryId')
      .addGroupBy('r.parishId')
      .getRawMany();
    const sentM = new Map(sent.map((x) => [x.key, x]));
    // Parish shares a presbytery has confirmed count towards what it owes the Synod.
    const receivedBy = new Map<string, number>();
    for (const x of sent) if (x.parishId) receivedBy.set(x.presbyteryId, (receivedBy.get(x.presbyteryId) ?? 0) + Number(x.confirmed));

    const row = (key: string, ownIncome: number, extra: number, rate: number) => {
      const s = sentM.get(key);
      const due = Math.round(((ownIncome + extra) * rate) / 100);
      const sentAmt = Number(s?.sent ?? 0);
      return {
        income: ownIncome,
        received: extra,
        rate,
        due,
        sent: sentAmt,
        confirmed: Number(s?.confirmed ?? 0),
        balance: Math.max(0, due - sentAmt),
        waiting: Number(s?.waiting ?? 0),
        disputed: Number(s?.disputed ?? 0),
      };
    };
    return {
      year,
      month: month ?? null,
      rates: r,
      presbyteries: presbyteries.map((p) => ({ kind: 'presbytery', id: p.id, name: p.name, ...row(`presbytery:${p.id}`, base.get(`presbytery:${p.id}`) ?? 0, receivedBy.get(p.id) ?? 0, r.presbyteryRate) })),
      parishes: parishes.map((p) => ({
        kind: 'parish',
        id: p.id,
        name: p.name,
        presbyteryId: p.presbyteryId,
        presbytery: (p as any).presbytery?.name ?? '',
        ...row(`parish:${p.id}`, base.get(`parish:${p.id}`) ?? 0, 0, r.parishRate),
      })),
    };
  }

  /** Payments recorded for the period, for the history table. */
  async history(scope: AccessScope, year: number, month?: number) {
    periodOf(year, month);
    const qb = this.remittances
      .createQueryBuilder('r')
      .leftJoin('r.parish', 'parish')
      .addSelect(['parish.id', 'parish.name'])
      .leftJoin('r.presbytery', 'presbytery')
      .addSelect(['presbytery.id', 'presbytery.name'])
      .where(month ? 'r.year = :year AND r.month = :month' : 'r.year = :year', { year, month })
      .orderBy('r.sentDate', 'DESC')
      .addOrderBy('r.code', 'DESC');
    if (!scope.all) {
      if (scope.level === AccessLevel.PRESBYTERY && scope.presbyteryId) qb.andWhere('r.presbyteryId = :p', { p: scope.presbyteryId });
      else qb.andWhere('r.parishId IN (:...ids)', { ids: scope.parishIds.length ? scope.parishIds : ['00000000-0000-0000-0000-000000000000'] });
    }
    return qb.getMany();
  }

  async send(dto: SendRemittanceDto, user: User, scope: AccessScope) {
    if (!!dto.parishId === !!dto.presbyteryId) throw new BadRequestException('Choose the parish or presbytery that is sending');
    let presbyteryId: string;
    if (dto.parishId) {
      const p = await this.parishes.findOne({ where: { id: dto.parishId }, select: ['id', 'presbyteryId'] });
      if (!p) throw new BadRequestException('Unknown parish');
      if (!coversUnit(scope, { parishId: p.id, presbyteryId: p.presbyteryId })) throw new ForbiddenException('This record is outside your part of the church');
      presbyteryId = p.presbyteryId;
    } else {
      if (!(await this.presbyteries.count({ where: { id: dto.presbyteryId } }))) throw new BadRequestException('Unknown presbytery');
      if (!coversUnit(scope, { parishId: null, presbyteryId: dto.presbyteryId! })) throw new ForbiddenException('This record is outside your part of the church');
      presbyteryId = dto.presbyteryId!;
    }
    const saved = await this.remittances.save(
      this.remittances.create({
        code: await nextCode(this.remittances, 'code', `REM-${dto.year}-`, 5),
        parishId: dto.parishId ?? null,
        presbyteryId,
        year: dto.year,
        month: dto.month,
        amount: dto.amount,
        method: dto.method,
        reference: dto.reference ?? null,
        sentDate: dto.sentDate,
        note: dto.note ?? null,
        sentById: user.id,
        sentByName: `${user.firstName} ${user.lastName}`,
      }),
    );
    return saved;
  }

  /** Only the receiving side confirms: the presbytery for a parish, the Synod for a presbytery. */
  private async receiving(id: string, scope: AccessScope) {
    const r = await this.remittances.findOne({ where: { id } });
    if (!r) throw new NotFoundException('Remittance not found');
    const mine = r.parishId ? scope.all || (scope.level === AccessLevel.PRESBYTERY && scope.presbyteryId === r.presbyteryId) : scope.all;
    if (!mine) throw new ForbiddenException('Only the receiving office can confirm this');
    return r;
  }

  async confirm(id: string, user: User, scope: AccessScope) {
    const r = await this.receiving(id, scope);
    if (r.sentById === user.id) throw new ForbiddenException('Someone else must confirm money you recorded as sent');
    Object.assign(r, { status: RemittanceStatus.CONFIRMED, confirmedById: user.id, confirmedByName: `${user.firstName} ${user.lastName}`, confirmedAt: new Date() });
    await this.remittances.save(r);
    this.tellSender(r, true);
    return r;
  }

  async dispute(id: string, dto: DisputeDto, user: User, scope: AccessScope) {
    const r = await this.receiving(id, scope);
    Object.assign(r, { status: RemittanceStatus.DISPUTED, confirmedById: user.id, confirmedByName: `${user.firstName} ${user.lastName}`, confirmedAt: new Date(), note: dto.note });
    await this.remittances.save(r);
    this.tellSender(r, false);
    return r;
  }

  /** A remittance recorded by mistake is withdrawn by the sender before it is confirmed; the Synod can remove any. */
  async remove(id: string, scope: AccessScope) {
    const r = await this.remittances.findOne({ where: { id } });
    if (!r) throw new NotFoundException('Remittance not found');
    if (!scope.all) {
      if (!coversUnit(scope, { parishId: r.parishId, presbyteryId: r.presbyteryId })) throw new ForbiddenException('This record is outside your part of the church');
      if (r.status === RemittanceStatus.CONFIRMED) throw new ForbiddenException('A confirmed remittance cannot be deleted');
    }
    await this.remittances.delete(id);
  }

  private tellSender(r: Remittance, ok: boolean) {
    if (!r.sentById) return;
    const amount = `${Number(r.amount).toLocaleString('en')} ${r.currency}`;
    this.notifications
      .notifyUser(
        r.sentById,
        ok ? { en: 'Remittance confirmed', fr: 'Versement confirmé', rw: 'Umusanzu woherejwe wemejwe' } : { en: 'Remittance questioned', fr: 'Versement contesté', rw: 'Umusanzu woherejwe ufite ikibazo' },
        ok
          ? { en: `${r.code}: ${amount} was received.`, fr: `${r.code} : ${amount} ont été reçus.`, rw: `${r.code}: ${amount} byakiriwe.` }
          : { en: `${r.code}: ${amount} was not found. ${r.note ?? ''}`, fr: `${r.code} : ${amount} n’ont pas été trouvés. ${r.note ?? ''}`, rw: `${r.code}: ${amount} ntibyabonetse. ${r.note ?? ''}` },
        ok ? 'SUCCESS' : 'WARNING',
        { skipEmail: true },
      )
      .catch(() => undefined);
  }
}
