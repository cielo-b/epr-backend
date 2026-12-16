import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Contribution } from '../entities/contribution.entity';
import { Expense, ExpenseStatus } from '../entities/expense.entity';
import { Member } from '../entities/member.entity';
import { Sacrament, SacramentType } from '../entities/sacrament.entity';
import { Parish } from '../entities/parish.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { Clergy, ClergyRank, ClergyStatus } from '../entities/clergy.entity';
import { ChurchEvent, EventType } from '../entities/event.entity';
import { Community } from '../entities/community.entity';
import { LocalChurch } from '../entities/local-church.entity';
import { Budget } from '../entities/budget.entity';
import { Remittance } from '../entities/remittance.entity';
import { PaymentMethod } from '../entities/contribution.entity';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { Lang } from '../common/i18n/lang';
import { enumWord, fmtDate, fmtMoney, fmtNum, word } from '../common/documents/labels';
import { Block, renderPdf } from '../common/documents/pdf';
import { renderXlsx, Sheet } from '../common/documents/xlsx';

export type ReportFilters = { from: string; to: string; presbyteryId?: string; parishId?: string };
export type Table = { title: string; columns: { label: string; numeric?: boolean; money?: boolean }[]; rows: (string | number)[][]; total?: (string | number)[] };
export type Report = { title: string; subtitle: string; tables: Table[] };

const NONE = '00000000-0000-0000-0000-000000000000';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const T = {
  finance: { en: 'Financial report', fr: 'Rapport financier', rw: 'Raporo y’imari' },
  membership: { en: 'Membership report', fr: 'Rapport des membres', rw: 'Raporo y’abakristo' },
  sacraments: { en: 'Sacraments report', fr: 'Rapport des sacrements', rw: 'Raporo y’amasakaramentu' },
  incomeByType: { en: 'Income by kind', fr: 'Recettes par nature', rw: 'Amafaranga yinjiye ku bwoko' },
  incomeByFund: { en: 'Income by fund', fr: 'Recettes par fonds', rw: 'Amafaranga yinjiye ku kigega' },
  incomeByMethod: { en: 'Income by payment method', fr: 'Recettes par mode de paiement', rw: 'Amafaranga yinjiye ku buryo bwo kwishyura' },
  expensesByCategory: { en: 'Paid expenses by category', fr: 'Dépenses payées par catégorie', rw: 'Amafaranga yasohotse ku cyiciro' },
  office: { en: 'Presbytery office', fr: 'Bureau du presbytère', rw: 'Ibiro by’ururembo' },
  synodOffice: { en: 'Synod office', fr: 'Bureau du Synode', rw: 'Ibiro bya Sinodi' },
  method: { en: 'Method', fr: 'Mode', rw: 'Uburyo' },
  byOffice: { en: 'By unit', fr: 'Par unité', rw: 'Ku rwego' },
  unit: { en: 'Unit', fr: 'Unité', rw: 'Urwego' },
  byUnit: { en: 'By parish', fr: 'Par paroisse', rw: 'Ku paruwasi' },
  gifts: { en: 'Gifts', fr: 'Dons', rw: 'Amaturo' },
  income: { en: 'Income', fr: 'Recettes', rw: 'Ibyinjiye' },
  expenses: { en: 'Expenses', fr: 'Dépenses', rw: 'Ibyasohotse' },
  balance: { en: 'Balance', fr: 'Solde', rw: 'Igisigaye' },
  count: { en: 'Number', fr: 'Nombre', rw: 'Umubare' },
  members: { en: 'Members', fr: 'Membres', rw: 'Abakristo' },
  active: { en: 'Active', fr: 'Actifs', rw: 'Bakora' },
  men: { en: 'Men', fr: 'Hommes', rw: 'Abagabo' },
  women: { en: 'Women', fr: 'Femmes', rw: 'Abagore' },
  youth: { en: 'Under 18', fr: 'Moins de 18 ans', rw: 'Munsi y’imyaka 18' },
  newMembers: { en: 'New in period', fr: 'Nouveaux sur la période', rw: 'Bashya muri iki gihe' },
  transferred: { en: 'Transferred', fr: 'Transférés', rw: 'Bimutse' },
  deceased: { en: 'Deceased', fr: 'Décédés', rw: 'Bitabye Imana' },
  baptized: { en: 'Baptized', fr: 'Baptisés', rw: 'Babatijwe' },
  status: { en: 'By status', fr: 'Par statut', rw: 'Uko bahagaze' },
  annual: { en: 'Annual report', fr: 'Rapport annuel', rw: 'Raporo y’umwaka' },
  annualFor: { en: 'Prepared for the Rwanda Governance Board', fr: 'Établi pour le Rwanda Governance Board', rw: 'Yateguriwe Urwego rw’Igihugu rw’Imiyoborere (RGB)' },
  organisation: { en: 'The church in numbers', fr: 'L’Église en chiffres', rw: 'Itorero mu mibare' },
  item: { en: 'Item', fr: 'Élément', rw: 'Ikintu' },
  value: { en: 'Number', fr: 'Nombre', rw: 'Umubare' },
  presbyteries: { en: 'Presbyteries', fr: 'Presbytères', rw: 'Inturembo' },
  parishes: { en: 'Parishes', fr: 'Paroisses', rw: 'Paruwasi' },
  subParishes: { en: 'of which sub-parishes', fr: 'dont paroisses filles', rw: 'harimo paruwasi nshamikiye' },
  localChurches: { en: 'Local churches (chapels)', fr: 'Églises locales (chapelles)', rw: 'Insengero z’ibanze' },
  communities: { en: 'Basic communities', fr: 'Communautés de base', rw: 'Amatorero y’ibanze' },
  activeMembers: { en: 'Active members', fr: 'Membres actifs', rw: 'Abakristo bakora' },
  activeClergy: { en: 'Clergy in service', fr: 'Clergé en service', rw: 'Abashumba bari mu murimo' },
  clergy: { en: 'Clergy by rank', fr: 'Clergé par rang', rw: 'Abashumba ku rwego' },
  inService: { en: 'In service', fr: 'En service', rw: 'Bari mu murimo' },
  retired: { en: 'Retired', fr: 'Retraités', rw: 'Basezerewe' },
  activities: { en: 'Activities held', fr: 'Activités tenues', rw: 'Ibikorwa byakozwe' },
  attendance: { en: 'Attendance', fr: 'Participation', rw: 'Abitabiriye' },
  budget: { en: 'Budget against actual', fr: 'Budget et réalisations', rw: 'Ingengo y’imari n’ibyakozwe' },
  planned: { en: 'Planned', fr: 'Prévu', rw: 'Byateganyijwe' },
  actual: { en: 'Actual', fr: 'Réalisé', rw: 'Byakozwe' },
  traceable: { en: 'Traceability of income', fr: 'Traçabilité des recettes', rw: 'Uko amafaranga yinjiye akurikiranwa' },
  share: { en: 'Share', fr: 'Part', rw: 'Igice' },
  throughBank: { en: 'Through a bank or mobile money', fr: 'Par banque ou mobile money', rw: 'Binyuze muri banki cyangwa mobile money' },
  inCash: { en: 'In cash', fr: 'En espèces', rw: 'Mu ntoki' },
  remittances: { en: 'Shares sent upwards (confirmed)', fr: 'Parts versées (confirmées)', rw: 'Imigabane yoherejwe (yemejwe)' },
  parishToPresbytery: { en: 'Parishes to presbyteries', fr: 'Paroisses aux presbytères', rw: 'Paruwasi ku nturembo' },
  presbyteryToSynod: { en: 'Presbyteries to the Synod', fr: 'Presbytères au Synode', rw: 'Inturembo kuri Sinodi' },
} as const;

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Contribution) private readonly gifts: Repository<Contribution>,
    @InjectRepository(Expense) private readonly expenses: Repository<Expense>,
    @InjectRepository(Member) private readonly members: Repository<Member>,
    @InjectRepository(Sacrament) private readonly sacraments: Repository<Sacrament>,
    @InjectRepository(Parish) private readonly parishes: Repository<Parish>,
    @InjectRepository(Presbytery) private readonly presbyteries: Repository<Presbytery>,
    @InjectRepository(Clergy) private readonly clergy: Repository<Clergy>,
    @InjectRepository(ChurchEvent) private readonly events: Repository<ChurchEvent>,
    @InjectRepository(Community) private readonly communities: Repository<Community>,
    @InjectRepository(LocalChurch) private readonly localChurches: Repository<LocalChurch>,
    @InjectRepository(Budget) private readonly budgets: Repository<Budget>,
    @InjectRepository(Remittance) private readonly remittances: Repository<Remittance>,
    private readonly scopes: AccessScopeService,
  ) {}

  checkFilters(f: ReportFilters) {
    if (!DATE.test(f.from ?? '') || !DATE.test(f.to ?? '') || f.from > f.to) throw new BadRequestException('Choose a valid period');
  }

  /** Parishes the report covers: the caller's, narrowed by the filters. */
  async parishesFor(scope: AccessScope, f: ReportFilters) {
    const qb = this.parishes.createQueryBuilder('p').select(['p.id', 'p.name', 'p.presbyteryId']).orderBy('p.name');
    if (!scope.all) qb.andWhere('p.id IN (:...ids)', { ids: scope.parishIds.length ? scope.parishIds : [NONE] });
    if (f.presbyteryId) qb.andWhere('p.presbyteryId = :pr', { pr: f.presbyteryId });
    if (f.parishId) qb.andWhere('p.id = :pa', { pa: f.parishId });
    return qb.getMany();
  }

  async subtitle(lang: Lang, f: ReportFilters) {
    const unit = f.parishId
      ? (await this.parishes.findOne({ where: { id: f.parishId }, select: ['name'] }))?.name
      : f.presbyteryId
        ? (await this.presbyteries.findOne({ where: { id: f.presbyteryId }, select: ['name'] }))?.name
        : word(lang, 'allChurch');
    return `${unit ?? ''} · ${fmtDate(lang, f.from)} – ${fmtDate(lang, f.to)}`;
  }

  /**
   * Money is recorded at parish, presbytery office or Synod office level: keep what the caller may
   * see (same rule as the registers), then narrow to the chosen presbytery or parish.
   */
  private moneyScope<T>(qb: SelectQueryBuilder<T>, alias: string, scope: AccessScope, f: ReportFilters) {
    const s = this.scopes.sql(scope, alias, { presbytery: true });
    if (s) qb.andWhere(s.clause, s.params);
    if (f.parishId) qb.andWhere(`${alias}.parishId = :fParish`, { fParish: f.parishId });
    else if (f.presbyteryId) qb.andWhere(`${alias}.presbyteryId = :fPres`, { fPres: f.presbyteryId });
    return qb.andWhere(`${alias}.date BETWEEN :from AND :to`, { from: f.from, to: f.to });
  }

  private inParishes<T>(qb: SelectQueryBuilder<T>, alias: string, ids: string[]) {
    return qb.andWhere(`${alias}.parishId IN (:...pids)`, { pids: ids.length ? ids : [NONE] });
  }

  async finance(scope: AccessScope, f: ReportFilters, lang: Lang, withExpenses: boolean): Promise<Report> {
    this.checkFilters(f);
    const parishes = await this.parishesFor(scope, f);
    const income = (field: string) =>
      this.moneyScope(this.gifts.createQueryBuilder('c'), 'c', scope, f)
        .select(field === 'unit' ? 'COALESCE("c"."parishId"::text, \'p:\' || "c"."presbyteryId"::text, \'synod\')' : `c.${field}`, 'key')
        .addSelect('COUNT(*)::int', 'count')
        .addSelect('COALESCE(SUM(c.amount),0)::float', 'amount')
        .groupBy('key')
        .orderBy('amount', 'DESC')
        .getRawMany<{ key: string; count: number; amount: number }>();
    const [byType, byFund, byMethod, byParishIn] = await Promise.all([income('type'), income('fund'), income('paymentMethod'), income('unit')]);
    const sum = (rows: { amount: number }[]) => rows.reduce((s, r) => s + Number(r.amount), 0);
    const cnt = (rows: { count: number }[]) => rows.reduce((s, r) => s + Number(r.count), 0);
    const t = (k: keyof typeof T) => T[k][lang];
    const groupTable = (title: string, head: string, rows: { key: string; count: number; amount: number }[], label: (k: string) => string): Table => ({
      title,
      columns: [{ label: head }, { label: t('count'), numeric: true }, { label: word(lang, 'amount'), numeric: true, money: true }],
      rows: rows.map((r) => [label(r.key) || '—', r.count, Number(r.amount)]),
      total: [word(lang, 'total'), cnt(rows), sum(rows)],
    });
    const tables: Table[] = [
      groupTable(t('incomeByType'), word(lang, 'kind'), byType, (k) => enumWord(lang, 'contributionType', k)),
      groupTable(t('incomeByFund'), word(lang, 'fund'), byFund, (k) => k),
      groupTable(t('incomeByMethod'), T.method[lang], byMethod, (k) => enumWord(lang, 'paymentMethod', k)),
    ];
    const outByParish = new Map<string, number>();
    if (withExpenses) {
      const paid = (field: string) =>
        this.moneyScope(this.expenses.createQueryBuilder('e'), 'e', scope, f)
          .andWhere('e.status = :paid', { paid: ExpenseStatus.PAID })
          .select(field === 'unit' ? 'COALESCE("e"."parishId"::text, \'p:\' || "e"."presbyteryId"::text, \'synod\')' : `e.${field}`, 'key')
          .addSelect('COUNT(*)::int', 'count')
          .addSelect('COALESCE(SUM(e.amount),0)::float', 'amount')
          .groupBy('key')
          .orderBy('amount', 'DESC')
          .getRawMany<{ key: string; count: number; amount: number }>();
      const [byCat, byParishOut] = await Promise.all([paid('category'), paid('unit')]);
      tables.push(groupTable(t('expensesByCategory'), word(lang, 'category'), byCat, (k) => enumWord(lang, 'expenseCategory', k)));
      for (const r of byParishOut) outByParish.set(r.key, Number(r.amount));
    }
    const inByParish = new Map(byParishIn.map((r) => [r.key, Number(r.amount)]));
    // Offices first (presbytery and Synod), then every parish in the report, even with nothing recorded.
    const officeKeys = [...new Set([...inByParish.keys(), ...outByParish.keys()])].filter((k) => k === 'synod' || k.startsWith('p:'));
    const officeNames = new Map(
      (await this.presbyteries.find({ select: ['id', 'name'] })).map((p) => [`p:${p.id}`, `${T.office[lang]}: ${p.name}`]),
    );
    const units: [string, string][] = [
      ...officeKeys.map((k): [string, string] => [k, k === 'synod' ? T.synodOffice[lang] : officeNames.get(k) ?? k]),
      ...parishes.map((p): [string, string] => [p.id, p.name]),
    ];
    const unitRows = units.map(([key, name]) => {
      const i = inByParish.get(key) ?? 0;
      const o = outByParish.get(key) ?? 0;
      return withExpenses ? [name, i, o, i - o] : [name, i];
    });
    const totalIn = unitRows.reduce((s, r) => s + Number(r[1]), 0);
    const totalOut = withExpenses ? unitRows.reduce((s, r) => s + Number(r[2]), 0) : 0;
    tables.push({
      title: T.byOffice[lang],
      columns: withExpenses
        ? [{ label: T.unit[lang] }, { label: t('income'), numeric: true, money: true }, { label: t('expenses'), numeric: true, money: true }, { label: t('balance'), numeric: true, money: true }]
        : [{ label: T.unit[lang] }, { label: t('income'), numeric: true, money: true }],
      rows: unitRows,
      total: withExpenses ? [word(lang, 'total'), totalIn, totalOut, totalIn - totalOut] : [word(lang, 'total'), totalIn],
    });
    return { title: t('finance'), subtitle: await this.subtitle(lang, f), tables };
  }

  async membership(scope: AccessScope, f: ReportFilters, lang: Lang): Promise<Report> {
    this.checkFilters(f);
    const parishes = await this.parishesFor(scope, f);
    const ids = parishes.map((p) => p.id);
    const qb = this.inParishes(this.members.createQueryBuilder('m'), 'm', ids);
    if (scope.communityId) qb.andWhere('m.communityId = :cid', { cid: scope.communityId });
    const rows = await qb
      .select('m.parishId', 'parishId')
      .addSelect('COUNT(*)::int', 'total')
      .addSelect("COUNT(*) FILTER (WHERE m.status = 'active')::int", 'active')
      .addSelect("COUNT(*) FILTER (WHERE m.status = 'active' AND m.gender = 'male')::int", 'men')
      .addSelect("COUNT(*) FILTER (WHERE m.status = 'active' AND m.gender = 'female')::int", 'women')
      .addSelect("COUNT(*) FILTER (WHERE m.status = 'active' AND m.dateOfBirth > (CAST(:to AS date) - INTERVAL '18 years'))::int", 'youth')
      .addSelect("COUNT(*) FILTER (WHERE m.status = 'active' AND m.baptismDate IS NOT NULL)::int", 'baptized')
      .addSelect('COUNT(*) FILTER (WHERE m.membershipDate BETWEEN :from AND :to)::int', 'newMembers')
      .addSelect("COUNT(*) FILTER (WHERE m.status = 'transferred')::int", 'transferred')
      .addSelect("COUNT(*) FILTER (WHERE m.status = 'deceased')::int", 'deceased')
      .setParameters(f)
      .groupBy('m.parishId')
      .getRawMany();
    const by = new Map(rows.map((r) => [r.parishId, r]));
    const keys = ['active', 'men', 'women', 'youth', 'baptized', 'newMembers', 'transferred', 'deceased'] as const;
    const t = (k: keyof typeof T) => T[k][lang];
    const body = parishes.map((p) => [p.name, ...keys.map((k) => Number(by.get(p.id)?.[k] ?? 0))]);
    const total = keys.map((_, i) => body.reduce((s, r) => s + Number(r[i + 1]), 0));
    return {
      title: t('membership'),
      subtitle: await this.subtitle(lang, f),
      tables: [
        {
          title: t('byUnit'),
          columns: [{ label: word(lang, 'parish') }, ...keys.map((k) => ({ label: t(k), numeric: true }))],
          rows: body,
          total: [word(lang, 'total'), ...total],
        },
      ],
    };
  }

  async sacramentsReport(scope: AccessScope, f: ReportFilters, lang: Lang): Promise<Report> {
    this.checkFilters(f);
    const parishes = await this.parishesFor(scope, f);
    const ids = parishes.map((p) => p.id);
    const rows = await this.inParishes(this.sacraments.createQueryBuilder('s'), 's', ids)
      .andWhere('s.date BETWEEN :from AND :to', f)
      .select('s.parishId', 'parishId')
      .addSelect('s.type', 'type')
      .addSelect('COUNT(*)::int', 'n')
      .groupBy('s.parishId')
      .addGroupBy('s.type')
      .getRawMany();
    const types = Object.values(SacramentType);
    const key = (p: string, ty: string) => `${p}:${ty}`;
    const by = new Map(rows.map((r) => [key(r.parishId, r.type), Number(r.n)]));
    const body = parishes.map((p) => [p.name, ...types.map((ty) => by.get(key(p.id, ty)) ?? 0)]);
    const total = types.map((_, i) => body.reduce((s, r) => s + Number(r[i + 1]), 0));
    return {
      title: T.sacraments[lang],
      subtitle: await this.subtitle(lang, f),
      tables: [
        {
          title: T.byUnit[lang],
          columns: [{ label: word(lang, 'parish') }, ...types.map((ty) => ({ label: enumWord(lang, 'sacramentType', ty), numeric: true }))],
          rows: body,
          total: [word(lang, 'total'), ...total],
        },
      ],
    };
  }

  /**
   * The yearly picture RGB asks faith-based organisations for: size, people,
   * clergy, activities, money against plan, and how much of it went through
   * banks or mobile money. Built from the same registers as the other reports.
   */
  async annual(scope: AccessScope, year: number, f: Pick<ReportFilters, 'presbyteryId' | 'parishId'>, lang: Lang, withExpenses: boolean): Promise<Report> {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new BadRequestException('Choose a valid period');
    const period: ReportFilters = { ...f, from: `${year}-01-01`, to: `${year}-12-31` };
    const t = (k: keyof typeof T) => T[k][lang];
    const parishes = await this.parishesFor(scope, period);
    const ids = parishes.length ? parishes.map((p) => p.id) : [NONE];
    const presbyteryIds = [...new Set(parishes.map((p) => p.presbyteryId))];

    const [subParishes, localChurches, communities, activeMembers] = await Promise.all([
      this.parishes.createQueryBuilder('p').where('p.id IN (:...ids)', { ids }).andWhere("p.kind = 'sub_parish'").getCount(),
      this.localChurches.createQueryBuilder('l').where('l.parishId IN (:...ids)', { ids }).getCount(),
      this.communities.createQueryBuilder('c').where('c.parishId IN (:...ids)', { ids }).getCount(),
      this.members.createQueryBuilder('m').where('m.parishId IN (:...ids)', { ids }).andWhere("m.status = 'active'").getCount(),
    ]);

    // Clergy and activities belong to a parish or a presbytery office.
    const unitSql = (alias: string) => {
      const s = this.scopes.sql(scope, alias, { presbytery: true });
      return s;
    };
    const clergyQb = this.clergy.createQueryBuilder('c');
    const cs = unitSql('c');
    if (cs) clergyQb.andWhere(cs.clause, cs.params);
    if (f.parishId) clergyQb.andWhere('c.parishId = :pa', { pa: f.parishId });
    else if (f.presbyteryId) clergyQb.andWhere('c.presbyteryId = :pr', { pr: f.presbyteryId });
    const clergyRows = await clergyQb
      .select('c.rank', 'rank')
      .addSelect(`COUNT(*) FILTER (WHERE c.status = '${ClergyStatus.ACTIVE}')::int`, 'active')
      .addSelect(`COUNT(*) FILTER (WHERE c.status = '${ClergyStatus.RETIRED}')::int`, 'retired')
      .groupBy('c.rank')
      .getRawMany();
    const clergyBy = new Map(clergyRows.map((r) => [r.rank, r]));
    const clergyBody = Object.values(ClergyRank).map((r) => [enumWord(lang, 'clergyRank', r), Number(clergyBy.get(r)?.active ?? 0), Number(clergyBy.get(r)?.retired ?? 0)]);
    const activeClergy = clergyBody.reduce((s, r) => s + Number(r[1]), 0);

    const evQb = this.events.createQueryBuilder('e').where('e.startDate BETWEEN :from AND :to', { from: period.from, to: `${period.to} 23:59:59` });
    const es = unitSql('e');
    if (es) evQb.andWhere(es.clause, es.params);
    if (f.parishId) evQb.andWhere('e.parishId = :pa', { pa: f.parishId });
    else if (f.presbyteryId) evQb.andWhere('e.presbyteryId = :pr', { pr: f.presbyteryId });
    const evRows = await evQb.select('e.type', 'type').addSelect('COUNT(*)::int', 'n').addSelect('COALESCE(SUM(e.actualAttendance),0)::int', 'people').groupBy('e.type').getRawMany();
    const evBy = new Map(evRows.map((r) => [r.type, r]));
    const evBody = Object.values(EventType)
      .map((ty) => [enumWord(lang, 'eventType', ty), Number(evBy.get(ty)?.n ?? 0), Number(evBy.get(ty)?.people ?? 0)])
      .filter((r) => Number(r[1]) > 0);

    // Income by method: cash versus traceable channels (the 2025 RGB rules ask for banked money).
    const methodRows = await this.moneyScope(this.gifts.createQueryBuilder('c'), 'c', scope, period)
      .select('c.paymentMethod', 'method')
      .addSelect('COALESCE(SUM(c.amount),0)', 'total')
      .groupBy('c.paymentMethod')
      .getRawMany();
    const cash = methodRows.filter((r) => r.method === PaymentMethod.CASH).reduce((s, r) => s + Number(r.total), 0);
    const allIncome = methodRows.reduce((s, r) => s + Number(r.total), 0);
    const pct = (n: number) => (allIncome ? `${Math.round((n / allIncome) * 100)}%` : '—');

    // Budget against actual, for the units covered.
    const bQb = this.budgets.createQueryBuilder('b').leftJoin('b.lines', 'l').where('b.year = :year', { year });
    if (!scope.all || f.parishId || f.presbyteryId) {
      bQb.andWhere(
        f.parishId ? 'b.parishId = :pa' : '(b.parishId IN (:...ids) OR (b.parishId IS NULL AND b.presbyteryId IN (:...prs)))',
        { pa: f.parishId, ids, prs: presbyteryIds.length ? presbyteryIds : [NONE] },
      );
    }
    const plan = await bQb
      .select(`COALESCE(SUM(l.amount) FILTER (WHERE l.direction = 'income'),0)`, 'income')
      .addSelect(`COALESCE(SUM(l.amount) FILTER (WHERE l.direction = 'expense'),0)`, 'expense')
      .getRawOne();
    const spent = withExpenses
      ? Number(
          (
            await this.moneyScope(this.expenses.createQueryBuilder('e'), 'e', scope, period)
              .andWhere('e.status = :paid', { paid: ExpenseStatus.PAID })
              .select('COALESCE(SUM(e.amount),0)', 't')
              .getRawOne()
          ).t,
        )
      : null;

    const remQb = this.remittances.createQueryBuilder('r').where("r.year = :year AND r.status = 'confirmed'", { year });
    if (!scope.all || f.parishId || f.presbyteryId) {
      remQb.andWhere(f.parishId ? 'r.parishId = :pa' : 'r.presbyteryId IN (:...prs)', { pa: f.parishId, prs: presbyteryIds.length ? presbyteryIds : [NONE] });
    }
    const rem = await remQb
      .select('COALESCE(SUM(r.amount) FILTER (WHERE r.parishId IS NOT NULL),0)', 'up1')
      .addSelect('COALESCE(SUM(r.amount) FILTER (WHERE r.parishId IS NULL),0)', 'up2')
      .getRawOne();

    const finance = await this.finance(scope, period, lang, withExpenses);
    const membership = await this.membership(scope, period, lang);
    const sacraments = await this.sacramentsReport(scope, period, lang);
    const money = (label: string, v: number | null) => (v === null ? [] : [[label, v]]);

    return {
      title: `${t('annual')} ${year}`,
      subtitle: `${t('annualFor')} · ${await this.subtitle(lang, period)}`,
      tables: [
        {
          title: t('organisation'),
          columns: [{ label: t('item') }, { label: t('value'), numeric: true }],
          rows: [
            [t('presbyteries'), presbyteryIds.length],
            [t('parishes'), parishes.length],
            [t('subParishes'), subParishes],
            [t('localChurches'), localChurches],
            [t('communities'), communities],
            [t('activeMembers'), activeMembers],
            [t('activeClergy'), activeClergy],
          ],
        },
        { ...membership.tables[0], title: `${t('membership')}: ${membership.tables[0].title.toLowerCase()}` },
        {
          title: t('clergy'),
          columns: [{ label: t('item') }, { label: t('inService'), numeric: true }, { label: t('retired'), numeric: true }],
          rows: clergyBody,
          total: [word(lang, 'total'), activeClergy, clergyBody.reduce((s, r) => s + Number(r[2]), 0)],
        },
        { ...sacraments.tables[0], title: `${t('sacraments')}: ${sacraments.tables[0].title.toLowerCase()}` },
        {
          title: t('activities'),
          columns: [{ label: t('item') }, { label: t('count'), numeric: true }, { label: t('attendance'), numeric: true }],
          rows: evBody,
          total: [word(lang, 'total'), evBody.reduce((s, r) => s + Number(r[1]), 0), evBody.reduce((s, r) => s + Number(r[2]), 0)],
        },
        ...finance.tables,
        {
          title: t('budget'),
          columns: [{ label: t('item') }, { label: t('planned'), numeric: true, money: true }, { label: t('actual'), numeric: true, money: true }],
          rows: [[t('income'), Number(plan?.income ?? 0), allIncome], ...(spent === null ? [] : [[t('expenses'), Number(plan?.expense ?? 0), spent]])],
        },
        {
          title: t('traceable'),
          columns: [{ label: t('item') }, { label: word(lang, 'amount'), numeric: true, money: true }, { label: t('share') }],
          rows: [
            [t('throughBank'), allIncome - cash, pct(allIncome - cash)],
            [t('inCash'), cash, pct(cash)],
          ],
          total: [word(lang, 'total'), allIncome, allIncome ? '100%' : '—'],
        },
        {
          title: t('remittances'),
          columns: [{ label: t('item') }, { label: word(lang, 'amount'), numeric: true, money: true }],
          rows: [...money(t('parishToPresbytery'), Number(rem?.up1 ?? 0)), ...money(t('presbyteryToSynod'), Number(rem?.up2 ?? 0))],
        },
      ],
    };
  }

  /** Same report, three outputs: JSON for the screen, PDF, Excel. */
  async render(report: Report, format: string, lang: Lang): Promise<{ data: Buffer; ext: 'pdf' | 'xlsx' }> {
    const cell = (v: string | number, money?: boolean) => (typeof v === 'number' ? (money ? fmtMoney(lang, v) : fmtNum(lang, v)) : String(v));
    if (format === 'xlsx') {
      const sheets: Sheet[] = report.tables.map((tb, i) => ({
        name: tb.title,
        title: i === 0 ? report.title : tb.title,
        subtitle: report.subtitle,
        columns: tb.columns.map((c) => ({ label: c.label, numeric: c.numeric, width: c.numeric ? 16 : 28 })),
        rows: tb.rows,
        total: tb.total,
      }));
      return { data: await renderXlsx(sheets), ext: 'xlsx' };
    }
    const wide = report.tables.some((tb) => tb.columns.length > 6);
    const blocks: Block[] = report.tables.flatMap((tb): Block[] => [
      { kind: 'heading', text: tb.title },
      {
        kind: 'table',
        columns: tb.columns.map((c, i) => ({ label: c.label, align: c.numeric ? 'right' : 'left', width: i === 0 ? 2.2 : 1 })),
        rows: tb.rows.map((r) => r.map((v, i) => cell(v, tb.columns[i]?.money))),
        total: tb.total?.map((v, i) => cell(v, tb.columns[i]?.money)),
      },
    ]);
    return { data: await renderPdf({ lang, title: report.title, subtitle: report.subtitle, blocks, landscape: wide }), ext: 'pdf' };
  }
}
