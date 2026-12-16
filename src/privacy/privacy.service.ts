import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { DataRequest, DataRequestStatus } from '../entities/data-request.entity';
import { Member } from '../entities/member.entity';
import { Sacrament } from '../entities/sacrament.entity';
import { Contribution } from '../entities/contribution.entity';
import { PaymentRequest } from '../entities/payment-request.entity';
import { BroadcastRecipient } from '../entities/broadcast.entity';
import { User, UserRole } from '../entities/user.entity';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { AccessLevel } from '../common/access/access-policy';
import { nextCode } from '../common/codes';
import { list, ListQuery, search } from '../common/dto/paging';
import { PeopleService } from '../users/people.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateDataRequestDto, HandleDataRequestDto } from './dto/privacy.dto';

/** Days the church gives itself to answer; confirm the legal deadline with the Data Protection Officer. */
const ANSWER_WITHIN_DAYS = Number(process.env.DATA_REQUEST_DAYS) || 30;
/** Parish offices told about a new request. */
const HANDLERS = [UserRole.PARISH_PASTOR, UserRole.PARISH_VICE_PASTOR, UserRole.PARISH_SECRETARY];

@Injectable()
export class PrivacyService {
  constructor(
    @InjectRepository(DataRequest) private readonly requests: Repository<DataRequest>,
    @InjectRepository(Member) private readonly members: Repository<Member>,
    @InjectRepository(Sacrament) private readonly sacraments: Repository<Sacrament>,
    @InjectRepository(Contribution) private readonly gifts: Repository<Contribution>,
    @InjectRepository(PaymentRequest) private readonly payments: Repository<PaymentRequest>,
    @InjectRepository(BroadcastRecipient) private readonly texts: Repository<BroadcastRecipient>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly scopes: AccessScopeService,
    private readonly people: PeopleService,
    private readonly notifications: NotificationsService,
  ) {}

  private async me(user: User) {
    const u = await this.users.findOne({ where: { id: user.id } });
    if (!u) throw new NotFoundException('User not found');
    const member = u.memberId ? await this.members.findOne({ where: { id: u.memberId }, relations: ['parish'] }) : null;
    return { u, member };
  }

  /** Everything the church holds about the signed-in person, as one file (right of access and portability). */
  async export(user: User) {
    const { u, member } = await this.me(user);
    const { password: _p, resetToken: _r, resetTokenExpires: _e, ...account } = u as any;
    const mid = member?.id;
    const [sacraments, gifts, payments, requests, texts] = await Promise.all([
      mid ? this.sacraments.find({ where: { memberId: mid }, order: { date: 'ASC' } }) : [],
      mid ? this.gifts.find({ where: { memberId: mid }, order: { date: 'ASC' } }) : [],
      mid ? this.payments.find({ where: { memberId: mid }, order: { createdAt: 'ASC' } }) : [],
      this.requests.find({ where: { userId: u.id }, order: { createdAt: 'ASC' } }),
      mid ? this.texts.find({ where: { memberId: mid }, relations: ['broadcast'], order: { id: 'ASC' } }) : [],
    ]);
    return {
      exportedAt: new Date().toISOString(),
      about: 'Personal data held by the Église Presbytérienne au Rwanda about you (Law No. 058/2021).',
      account,
      member: member ? { ...member, parish: member.parish ? { id: member.parish.id, name: member.parish.name } : null } : null,
      sacraments,
      gifts,
      mobileMoneyPayments: payments,
      textMessages: texts.map((t) => ({ phone: t.phone, status: t.status, sentAt: t.broadcast?.createdAt, text: t.broadcast?.text })),
      dataRequests: requests,
    };
  }

  async create(dto: CreateDataRequestDto, user: User) {
    const { u, member } = await this.me(user);
    const open = await this.requests.count({ where: { userId: u.id, type: dto.type, status: In([DataRequestStatus.RECEIVED, DataRequestStatus.IN_PROGRESS]) } });
    if (open) throw new BadRequestException('You already have an open request of this kind');
    const due = new Date(Date.now() + ANSWER_WITHIN_DAYS * 86_400_000).toISOString().slice(0, 10);
    const parishId = member?.parishId ?? u.parishId ?? null;
    const presbyteryId = (member as any)?.parish?.presbyteryId ?? u.presbyteryId ?? null;
    const saved = await this.requests.save(
      this.requests.create({
        code: await nextCode(this.requests, 'code', `DPR-${new Date().getFullYear()}-`, 5),
        type: dto.type,
        details: dto.details.trim(),
        memberId: member?.id ?? null,
        userId: u.id,
        requesterName: `${u.firstName} ${u.lastName}`,
        parishId,
        presbyteryId,
        dueDate: due,
      }),
    );
    // Tell the parish office; without a parish, nobody below the Synod is told and the Synod list shows it.
    if (parishId) {
      const office = (await this.people.find({ all: true, level: AccessLevel.SYSTEM, parishIds: [] }, { parishId })).filter((p) => HANDLERS.includes(p.role));
      for (const p of office) {
        await this.notifications
          .notifyUser(
            p.id,
            { en: 'New data-protection request', fr: 'Nouvelle demande sur les données personnelles', rw: 'Icyifuzo gishya ku makuru bwite' },
            {
              en: `${saved.requesterName} (${saved.code}). Answer by ${due}.`,
              fr: `${saved.requesterName} (${saved.code}). Répondre avant le ${due}.`,
              rw: `${saved.requesterName} (${saved.code}). Gisubizwe bitarenze ${due}.`,
            },
            'WARNING',
          )
          .catch(() => undefined);
      }
    }
    return saved;
  }

  mine(user: User) {
    return this.requests.find({ where: { userId: user.id }, order: { createdAt: 'DESC' } });
  }

  private where(scope: AccessScope) {
    if (scope.all) return null;
    if (scope.level === AccessLevel.PRESBYTERY && scope.presbyteryId) return { clause: 'r.presbyteryId = :pr', params: { pr: scope.presbyteryId } };
    return { clause: 'r.parishId IN (:...ids)', params: { ids: scope.parishIds.length ? scope.parishIds : ['00000000-0000-0000-0000-000000000000'] } };
  }

  async findAll(scope: AccessScope, q: ListQuery & { status?: string }) {
    const qb = this.requests
      .createQueryBuilder('r')
      .leftJoin('r.parish', 'parish')
      .addSelect(['parish.id', 'parish.name'])
      // The enum is declared open-first, so this puts requests awaiting an answer on top.
      .orderBy('r.status', 'ASC')
      .addOrderBy('r.dueDate', 'ASC');
    const w = this.where(scope);
    if (w) qb.andWhere(w.clause, w.params);
    if (q.status === 'open') qb.andWhere("r.status IN ('received','in_progress')");
    else if (q.status) qb.andWhere('r.status = :st', { st: q.status });
    search(qb, q.q, ['r.code', 'r.requesterName', 'r.details']);
    return list(qb, q);
  }

  async handle(id: string, dto: HandleDataRequestDto, user: User, scope: AccessScope) {
    const qb = this.requests.createQueryBuilder('r').where('r.id = :id', { id });
    const w = this.where(scope);
    if (w) qb.andWhere(w.clause, w.params);
    const r = await qb.getOne();
    if (!r) throw new NotFoundException('Request not found');
    const closing = dto.status === DataRequestStatus.COMPLETED || dto.status === DataRequestStatus.REFUSED;
    if (closing && !(dto.response ?? r.response)?.trim()) throw new BadRequestException('Write the answer given to the person before closing the request');
    Object.assign(r, {
      status: dto.status,
      response: dto.response?.trim() || r.response,
      handledById: user.id,
      handledByName: `${user.firstName} ${user.lastName}`,
      closedAt: closing ? new Date() : null,
    });
    await this.requests.save(r);
    if (r.userId && closing) {
      await this.notifications
        .notifyUser(
          r.userId,
          { en: 'Your data request was answered', fr: 'Votre demande sur vos données a reçu une réponse', rw: 'Icyifuzo cyawe ku makuru bwite cyasubijwe' },
          `${r.code}: ${r.response}`,
          'INFO',
        )
        .catch(() => undefined);
    }
    return r;
  }
}
