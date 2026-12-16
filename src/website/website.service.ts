import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WebEntry, WebEntryKind, WebText } from '../entities/web-entry.entity';
import { WebMessage, WebMessageType } from '../entities/web-message.entity';
import { Setting } from '../entities/setting.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { Parish } from '../entities/parish.entity';
import { Community } from '../entities/community.entity';
import { Member, MemberStatus } from '../entities/member.entity';
import { Clergy, ClergyStatus } from '../entities/clergy.entity';
import { ListQuery, list, search } from '../common/dto/paging';
import { ContactMessageDto, CreateWebEntryDto, NewsletterDto, SiteSettingsDto, UpdateWebEntryDto } from './dto/web-entry.dto';

const SITE_KEY = 'WEBSITE';

/** "Building Classrooms, Building Futures!" → "building-classrooms-building-futures" */
export function slugify(text: string): string {
  return (
    text
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80)
      .replace(/-+$/, '') || 'entry'
  );
}

const firstText = (t?: WebText) => t?.en?.trim() || t?.fr?.trim() || t?.rw?.trim() || '';

@Injectable()
export class WebsiteService {
  constructor(
    @InjectRepository(WebEntry) private readonly entries: Repository<WebEntry>,
    @InjectRepository(WebMessage) private readonly messages: Repository<WebMessage>,
    @InjectRepository(Setting) private readonly settings: Repository<Setting>,
    @InjectRepository(Presbytery) private readonly presbyteries: Repository<Presbytery>,
    @InjectRepository(Parish) private readonly parishes: Repository<Parish>,
    @InjectRepository(Community) private readonly communities: Repository<Community>,
    @InjectRepository(Member) private readonly members: Repository<Member>,
    @InjectRepository(Clergy) private readonly clergy: Repository<Clergy>,
  ) {}

  // ------------------------------------------------------------------ admin

  async list(q: ListQuery, filter: { kind?: string; published?: string }) {
    const qb = this.entries.createQueryBuilder('e');
    if (filter.kind) qb.andWhere('e.kind = :kind', { kind: filter.kind });
    if (filter.published === 'true' || filter.published === 'false') qb.andWhere('e.published = :p', { p: filter.published === 'true' });
    search(qb, q.q, ["e.title->>'en'", "e.title->>'fr'", "e.title->>'rw'", 'e.slug']);
    qb.orderBy('e.kind').addOrderBy('e.sortOrder').addOrderBy('e.publishedAt', 'DESC', 'NULLS LAST').addOrderBy('e.createdAt', 'DESC');
    return list(qb, q);
  }

  async findOne(id: string) {
    const entry = await this.entries.findOne({ where: { id } });
    if (!entry) throw new NotFoundException('Website entry not found');
    return entry;
  }

  private async uniqueSlug(kind: WebEntryKind, title: string, exceptId?: string) {
    const base = slugify(title);
    for (let n = 1; ; n++) {
      const slug = n === 1 ? base : `${base}-${n}`;
      const taken = await this.entries.findOne({ where: { kind, slug } });
      if (!taken || taken.id === exceptId) return slug;
    }
  }

  async create(dto: CreateWebEntryDto, userId: string) {
    const title = firstText(dto.title);
    if (!title) throw new BadRequestException('Give a title in at least one language');
    if (dto.sourceUrl && (await this.entries.findOne({ where: { sourceUrl: dto.sourceUrl } }))) {
      throw new BadRequestException('This page was already imported');
    }
    const entry = this.entries.create({
      ...dto,
      summary: dto.summary ?? {},
      body: dto.body ?? {},
      images: dto.images ?? [],
      slug: await this.uniqueSlug(dto.kind, title),
      publishedAt: dto.publishedAt ? new Date(dto.publishedAt) : dto.published ? new Date() : null,
      updatedById: userId,
    });
    return this.entries.save(entry);
  }

  async update(id: string, dto: UpdateWebEntryDto, userId: string) {
    const entry = await this.findOne(id);
    const kind = dto.kind ?? entry.kind;
    const titleBefore = firstText(entry.title);
    Object.assign(entry, dto, { updatedById: userId });
    if (dto.publishedAt) entry.publishedAt = new Date(dto.publishedAt);
    if (entry.published && !entry.publishedAt) entry.publishedAt = new Date();
    const title = firstText(entry.title);
    if (!title) throw new BadRequestException('Give a title in at least one language');
    // The address follows the title until the entry is first published; after that, links to it keep working.
    if (kind !== entry.kind || (!entry.published && title !== titleBefore)) entry.slug = await this.uniqueSlug(kind, title, id);
    return this.entries.save(entry);
  }

  async remove(id: string) {
    await this.entries.remove(await this.findOne(id));
  }

  async getSite(): Promise<SiteSettingsDto> {
    const row = await this.settings.findOne({ where: { key: SITE_KEY } });
    try {
      return row?.value ? JSON.parse(row.value) : {};
    } catch {
      return {};
    }
  }

  async saveSite(dto: SiteSettingsDto) {
    const next = { ...(await this.getSite()), ...dto };
    let row = await this.settings.findOne({ where: { key: SITE_KEY } });
    row ??= this.settings.create({ key: SITE_KEY, type: 'json', group: 'WEBSITE', description: 'Public website texts and contacts' });
    row.value = JSON.stringify(next);
    await this.settings.save(row);
    return next;
  }

  listMessages(q: ListQuery, filter: { type?: string; handled?: string }) {
    const qb = this.messages.createQueryBuilder('m');
    if (filter.type) qb.andWhere('m.type = :type', { type: filter.type });
    if (filter.handled === 'true' || filter.handled === 'false') qb.andWhere('m.handled = :h', { h: filter.handled === 'true' });
    search(qb, q.q, ['m.name', 'm.email', 'm.subject', 'm.message']);
    qb.orderBy('m.createdAt', 'DESC');
    return list(qb, q);
  }

  async markMessage(id: string, handled: boolean) {
    const m = await this.messages.findOne({ where: { id } });
    if (!m) throw new NotFoundException('Message not found');
    m.handled = handled;
    return this.messages.save(m);
  }

  async removeMessage(id: string) {
    const m = await this.messages.findOne({ where: { id } });
    if (!m) throw new NotFoundException('Message not found');
    await this.messages.remove(m);
  }

  // ------------------------------------------------------------------ public

  private publishedQuery(kind?: string) {
    const qb = this.entries
      .createQueryBuilder('e')
      .where('e.published = true')
      .andWhere('(e.publishedAt IS NULL OR e.publishedAt <= now())');
    if (kind) qb.andWhere('e.kind = :kind', { kind });
    return qb;
  }

  publicList(kind: string | undefined, q: ListQuery, section?: string) {
    const qb = this.publishedQuery(kind);
    if (section) qb.andWhere('e.section = :section', { section });
    search(qb, q.q, ["e.title->>'en'", "e.title->>'fr'", "e.title->>'rw'"]);
    if (kind === WebEntryKind.NEWS) qb.orderBy('e.publishedAt', 'DESC');
    else qb.orderBy('e.sortOrder').addOrderBy('e.publishedAt', 'DESC');
    // Lists don't carry full bodies.
    qb.select(['e.id', 'e.kind', 'e.slug', 'e.title', 'e.summary', 'e.imageUrl', 'e.images', 'e.linkUrl', 'e.section', 'e.presbyteryId', 'e.sortOrder', 'e.publishedAt']);
    return list(qb, q, 100);
  }

  async publicOne(kind: string, slug: string) {
    const entry = await this.publishedQuery(kind).andWhere('e.slug = :slug', { slug }).getOne();
    if (!entry) throw new NotFoundException('Page not found');
    let figures: Record<string, number> | undefined;
    if (entry.kind === WebEntryKind.PRESBYTERY && entry.presbyteryId) figures = await this.figures(entry.presbyteryId);
    return { ...entry, figures };
  }

  /** Live counts from the register, for the whole church or one presbytery. Totals only: no personal data. */
  async figures(presbyteryId?: string) {
    const parishQ = this.parishes.createQueryBuilder('p');
    if (presbyteryId) parishQ.where('p.presbyteryId = :presbyteryId', { presbyteryId });
    const parishIds = (await parishQ.select('p.id').getMany()).map((p) => p.id);
    const inParishes = <T>(qb: import('typeorm').SelectQueryBuilder<T>, col: string) =>
      presbyteryId ? (parishIds.length ? qb.andWhere(`${col} IN (:...ids)`, { ids: parishIds }) : qb.andWhere('1 = 0')) : qb;

    const [presbyteries, communities, members, clergy] = await Promise.all([
      presbyteryId ? Promise.resolve(1) : this.presbyteries.count(),
      inParishes(this.communities.createQueryBuilder('c'), 'c.parishId').getCount(),
      inParishes(this.members.createQueryBuilder('m').where('m.status = :s', { s: MemberStatus.ACTIVE }), 'm.parishId').getCount(),
      presbyteryId
        ? this.clergy.createQueryBuilder('c').where('c.status = :s', { s: ClergyStatus.ACTIVE }).andWhere('c.presbyteryId = :presbyteryId', { presbyteryId }).getCount()
        : this.clergy.count({ where: { status: ClergyStatus.ACTIVE } }),
    ]);
    return { presbyteries, parishes: parishIds.length, communities, members, clergy };
  }

  async publicSite() {
    const site = await this.getSite();
    const nav = await this.publishedQuery()
      .andWhere('e.kind IN (:...kinds)', { kinds: [WebEntryKind.PAGE, WebEntryKind.DEPARTMENT, WebEntryKind.PRESBYTERY] })
      .select(['e.kind', 'e.slug', 'e.title', 'e.sortOrder'])
      .orderBy('e.sortOrder')
      .getMany();
    return { site, nav, figures: site.showLiveFigures === false ? null : await this.figures() };
  }

  async contact(dto: ContactMessageDto) {
    if (dto.website) return { received: true }; // a bot filled the hidden field
    await this.messages.save(this.messages.create({ type: WebMessageType.CONTACT, name: dto.name, email: dto.email.toLowerCase(), phone: dto.phone, subject: dto.subject, message: dto.message }));
    return { received: true };
  }

  async subscribe(dto: NewsletterDto) {
    if (dto.website) return { received: true };
    const email = dto.email.toLowerCase();
    const known = await this.messages.findOne({ where: { type: WebMessageType.NEWSLETTER, email } });
    if (!known) await this.messages.save(this.messages.create({ type: WebMessageType.NEWSLETTER, email }));
    return { received: true };
  }
}
