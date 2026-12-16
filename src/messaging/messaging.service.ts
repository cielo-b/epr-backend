import { BadRequestException, ForbiddenException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Broadcast, BroadcastAudience, BroadcastRecipient, BroadcastStatus, BroadcastTarget } from '../entities/broadcast.entity';
import { Member, MemberStatus } from '../entities/member.entity';
import { Parish } from '../entities/parish.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { Community } from '../entities/community.entity';
import { User } from '../entities/user.entity';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { AccessLevel } from '../common/access/access-policy';
import { nextCode } from '../common/codes';
import { list, ListQuery, search } from '../common/dto/paging';
import { PeopleService } from '../users/people.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AudienceDto, PreviewDto, SendBroadcastDto } from './dto/broadcast.dto';
import { SMS_PROVIDER, SmsProvider, SmsResult, segments } from './providers/sms.provider';

type Target = { type: BroadcastTarget; id: string | null; name: string; presbyteryId: string | null; parishId: string | null; communityId: string | null };
type Person = { phone: string; name: string; memberId?: string; userId?: string };

/** Rwandan mobiles in any common spelling → +2507XXXXXXXX; anything else is not texted. */
export function mobile(raw?: string | null) {
  const p = (raw ?? '').replace(/[\s\-().]/g, '');
  const m = p.match(/^(?:\+?250|0)?(7[2389]\d{7})$/);
  return m ? `+250${m[1]}` : null;
}

const BATCH = 100;

@Injectable()
export class MessagingService {
  private readonly logger = new Logger('Messaging');

  constructor(
    @InjectRepository(Broadcast) private readonly broadcasts: Repository<Broadcast>,
    @InjectRepository(BroadcastRecipient) private readonly recipients: Repository<BroadcastRecipient>,
    @InjectRepository(Member) private readonly members: Repository<Member>,
    @InjectRepository(Presbytery) private readonly presbyteries: Repository<Presbytery>,
    @InjectRepository(Parish) private readonly parishes: Repository<Parish>,
    @InjectRepository(Community) private readonly communities: Repository<Community>,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
    private readonly scopes: AccessScopeService,
    private readonly people: PeopleService,
    private readonly notifications: NotificationsService,
  ) {}

  get smsProvider() {
    return { name: this.sms.name, enabled: this.sms.name !== 'off', test: this.sms.name === 'test' };
  }

  /** The unit, checked against the sender's part of the church. */
  private async target(dto: AudienceDto, scope: AccessScope): Promise<Target> {
    const deny = () => new ForbiddenException('You can message only your own part of the church');
    switch (dto.targetType) {
      case BroadcastTarget.SYNOD:
        if (!scope.all) throw deny();
        return { type: dto.targetType, id: null, name: '', presbyteryId: null, parishId: null, communityId: null };
      case BroadcastTarget.PRESBYTERY: {
        const p = dto.targetId && (await this.presbyteries.findOne({ where: { id: dto.targetId }, select: ['id', 'name'] }));
        if (!p) throw new BadRequestException('Unknown presbytery');
        if (!scope.all && !(scope.level === AccessLevel.PRESBYTERY && scope.presbyteryId === p.id)) throw deny();
        return { type: dto.targetType, id: p.id, name: p.name, presbyteryId: p.id, parishId: null, communityId: null };
      }
      case BroadcastTarget.PARISH: {
        const p = dto.targetId && (await this.parishes.findOne({ where: { id: dto.targetId }, select: ['id', 'name', 'presbyteryId'] }));
        if (!p) throw new BadRequestException('Unknown parish');
        if (!scope.all && (scope.communityId || !scope.parishIds.includes(p.id))) throw deny();
        return { type: dto.targetType, id: p.id, name: p.name, presbyteryId: p.presbyteryId, parishId: p.id, communityId: null };
      }
      case BroadcastTarget.COMMUNITY: {
        const c = dto.targetId && (await this.communities.findOne({ where: { id: dto.targetId }, relations: ['parish'] }));
        if (!c) throw new BadRequestException('Unknown community');
        if (!this.scopes.covers(scope, { parishId: c.parishId, communityId: c.id })) throw deny();
        return { type: dto.targetType, id: c.id, name: c.name, presbyteryId: (c as any).parish?.presbyteryId ?? null, parishId: c.parishId, communityId: c.id };
      }
    }
  }

  /** Who the message reaches, with phones cleaned and duplicates removed. */
  private async gather(t: Target, audience: BroadcastAudience, scope: AccessScope) {
    const people: Person[] = [];
    let noPhone = 0;
    let optedOut = 0;
    if (audience !== BroadcastAudience.ACCOUNTS) {
      const qb = this.members
        .createQueryBuilder('m')
        .select(['m.id', 'm.firstName', 'm.lastName', 'm.phone', 'm.smsOptOut'])
        .where('m.isActive = true AND m.status = :active', { active: MemberStatus.ACTIVE });
      if (t.communityId) qb.andWhere('m.communityId = :c', { c: t.communityId });
      else if (t.parishId) qb.andWhere('m.parishId = :p', { p: t.parishId });
      else if (t.presbyteryId) qb.innerJoin('m.parish', 'parish').andWhere('parish.presbyteryId = :pr', { pr: t.presbyteryId });
      for (const m of await qb.getMany()) {
        const phone = mobile(m.phone);
        if (!phone) noPhone++;
        else if (m.smsOptOut) optedOut++;
        else people.push({ phone, name: `${m.firstName} ${m.lastName}`, memberId: m.id });
      }
    }
    const accounts =
      audience === BroadcastAudience.MEMBERS
        ? []
        : await this.people.find(scope, { presbyteryId: t.presbyteryId ?? undefined, parishId: t.parishId ?? undefined, communityId: t.communityId ?? undefined });
    for (const a of accounts) {
      const phone = mobile(a.phone);
      if (phone) people.push({ phone, name: `${a.firstName} ${a.lastName}`, userId: a.id });
      else if (audience === BroadcastAudience.ACCOUNTS) noPhone++;
    }
    const byPhone = new Map<string, Person>();
    for (const p of people) byPhone.set(p.phone, { ...byPhone.get(p.phone), ...p });
    return { phones: [...byPhone.values()], accounts, noPhone, optedOut };
  }

  async preview(dto: PreviewDto, scope: AccessScope) {
    const t = await this.target(dto, scope);
    const g = await this.gather(t, dto.audience, scope);
    const seg = dto.text ? segments(dto.text) : 1;
    return { phones: g.phones.length, accounts: g.accounts.length, noPhone: g.noPhone, optedOut: g.optedOut, segments: seg, messages: g.phones.length * seg, sms: this.smsProvider };
  }

  async send(dto: SendBroadcastDto, user: User, scope: AccessScope) {
    const sms = dto.sms ?? true;
    const inApp = dto.inApp ?? false;
    if (!sms && !inApp) throw new BadRequestException('Choose text message, in the app, or both');
    if (sms && !this.smsProvider.enabled) throw new BadRequestException('Text messages are not set up yet');
    if (inApp && dto.audience === BroadcastAudience.MEMBERS) throw new BadRequestException('Only people with an account can be told in the app');
    const t = await this.target(dto, scope);
    const g = await this.gather(t, dto.audience, scope);
    if ((!sms || !g.phones.length) && (!inApp || !g.accounts.length)) throw new BadRequestException('Nobody in this group can be reached');
    const year = new Date().getFullYear();
    const b = await this.broadcasts.save(
      this.broadcasts.create({
        code: await nextCode(this.broadcasts, 'code', `MSG-${year}-`, 5),
        targetType: t.type,
        targetId: t.id,
        targetName: t.name,
        presbyteryId: t.presbyteryId,
        parishId: t.parishId,
        audience: dto.audience,
        sms,
        inApp,
        text: dto.text.trim(),
        segments: segments(dto.text.trim()),
        recipients: sms ? g.phones.length : 0,
        provider: sms ? this.sms.name : null,
        sentById: user.id,
        sentByName: `${user.firstName} ${user.lastName}`,
      }),
    );
    if (sms && g.phones.length) {
      for (let i = 0; i < g.phones.length; i += 500) {
        await this.recipients.insert(
          g.phones.slice(i, i + 500).map((p) => ({ broadcastId: b.id, phone: p.phone, name: p.name, memberId: p.memberId ?? null, userId: p.userId ?? null })),
        );
      }
    }
    // Sending runs after the reply so a big parish does not keep the sender waiting.
    setImmediate(() => this.deliver(b, inApp ? g.accounts.map((a) => a.id) : [], user).catch((e) => this.logger.error(`${b.code}: ${e.message}`)));
    return b;
  }

  private async deliver(b: Broadcast, notify: string[], user: User) {
    let notified = 0;
    for (const id of notify) {
      if (id === user.id) continue;
      await this.notifications
        .notifyUser(id, { en: `Message from ${b.sentByName}`, fr: `Message de ${b.sentByName}`, rw: `Ubutumwa buvuye kwa ${b.sentByName}` }, b.text, 'INFO', { skipEmail: true })
        .then(() => notified++)
        .catch(() => undefined);
    }
    let delivered = 0;
    let failed = 0;
    if (b.sms) {
      for (;;) {
        const batch = await this.recipients.find({ where: { broadcastId: b.id, status: 'pending' }, take: BATCH });
        if (!batch.length) break;
        let results: SmsResult[];
        try {
          results = await this.sms.send(batch.map((r) => r.phone), b.text);
        } catch (e) {
          results = batch.map((r) => ({ to: r.phone, ok: false as const, error: (e as Error).message }));
        }
        const byPhone = new Map(results.map((r) => [r.to, r]));
        for (const r of batch) {
          const res = byPhone.get(r.phone);
          if (res?.ok) {
            delivered++;
            await this.recipients.update(r.id, { status: 'sent', providerRef: res.ref ?? null });
          } else {
            failed++;
            await this.recipients.update(r.id, { status: 'failed', error: (res && 'error' in res ? res.error : null) ?? 'No answer' });
          }
        }
        await this.broadcasts.update(b.id, { delivered, failed });
      }
    }
    await this.broadcasts.update(b.id, {
      delivered,
      failed,
      notified,
      status: b.sms && delivered === 0 && failed > 0 ? BroadcastStatus.FAILED : BroadcastStatus.SENT,
    });
  }

  /** The Synod can remove a message from the history (for example a test). */
  async remove(id: string, scope: AccessScope) {
    if (!scope.all) throw new ForbiddenException('You can message only your own part of the church');
    await this.broadcasts.delete(id);
  }

  /** Messages sent to units the reader looks after (and their own). */
  async findAll(scope: AccessScope, user: User, q: ListQuery) {
    const qb = this.broadcasts.createQueryBuilder('b').orderBy('b.createdAt', 'DESC');
    if (!scope.all) {
      if (scope.level === AccessLevel.PRESBYTERY && scope.presbyteryId) qb.andWhere('(b.presbyteryId = :pr OR b.sentById = :me)', { pr: scope.presbyteryId, me: user.id });
      else if (scope.communityId) qb.andWhere('(b.targetId = :c OR b.sentById = :me)', { c: scope.communityId, me: user.id });
      else
        qb.andWhere('(b.parishId IN (:...ids) OR b.sentById = :me)', { ids: scope.parishIds.length ? scope.parishIds : ['00000000-0000-0000-0000-000000000000'], me: user.id });
    }
    search(qb, q.q, ['b.code', 'b.text', 'b.targetName', 'b.sentByName']);
    return list(qb, q);
  }

  async findOne(id: string, scope: AccessScope, user: User) {
    const b = await this.broadcasts.findOne({ where: { id } });
    if (!b) throw new NotFoundException('Message not found');
    const mine = b.sentById === user.id;
    const covered =
      scope.all ||
      (scope.level === AccessLevel.PRESBYTERY && b.presbyteryId === scope.presbyteryId) ||
      (scope.communityId ? b.targetId === scope.communityId : !!b.parishId && scope.parishIds.includes(b.parishId));
    if (!mine && !covered) throw new NotFoundException('Message not found');
    const failures = await this.recipients.find({ where: { broadcastId: id, status: 'failed' }, select: ['id', 'name', 'phone', 'error'], take: 200 });
    return { ...b, failures };
  }
}
