import { BadRequestException, Inject, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { PaymentRequest, PaymentStatus } from '../entities/payment-request.entity';
import { Contribution, PaymentMethod } from '../entities/contribution.entity';
import { Member } from '../entities/member.entity';
import { User } from '../entities/user.entity';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { ContributionsService } from '../contributions/contributions.service';
import { NotificationsService } from '../notifications/notifications.service';
import { list, ListQuery, search } from '../common/dto/paging';
import { nextCode } from '../common/codes';
import { MOBILE_MONEY_PROVIDER, MobileMoneyProvider, ProviderResult } from './providers/mobile-money.provider';
import { GiveDto, RequestPaymentDto, toE164 } from './dto/payment.dto';

/** A prompt the payer has not answered in this time is given up. */
const EXPIRE_AFTER_MS = 15 * 60 * 1000;

@Injectable()
export class PaymentsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Payments');
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(PaymentRequest) private readonly requests: Repository<PaymentRequest>,
    @InjectRepository(Contribution) private readonly contributions: Repository<Contribution>,
    @InjectRepository(Member) private readonly members: Repository<Member>,
    @Inject(MOBILE_MONEY_PROVIDER) private readonly provider: MobileMoneyProvider,
    private readonly gifts: ContributionsService,
    private readonly scopes: AccessScopeService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Operators do not always call back: ask about waiting payments every few seconds. */
  onModuleInit() {
    this.timer = setInterval(() => this.sweep().catch((e) => this.logger.warn(e.message)), 5000);
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  get providerName() {
    return this.provider.name;
  }

  private async sweep() {
    await this.requests.update({ status: PaymentStatus.PENDING, createdAt: LessThan(new Date(Date.now() - EXPIRE_AFTER_MS)) }, {
      status: PaymentStatus.EXPIRED,
      failureReason: 'The payer did not approve in time',
      completedAt: new Date(),
    });
    const waiting = await this.requests.find({ where: { status: PaymentStatus.PENDING }, take: 50, order: { createdAt: 'ASC' } });
    for (const r of waiting) if (r.providerRef) await this.apply(r, await this.provider.checkPayment(r.providerRef));
  }

  private async start(data: Partial<PaymentRequest>) {
    const year = new Date().getFullYear();
    const saved = await this.requests.save(
      this.requests.create({ ...data, provider: this.provider.name, code: await nextCode(this.requests, 'code', `PAY-${year}-`, 5) }),
    );
    let result: ProviderResult;
    try {
      result = await this.provider.requestPayment({
        id: saved.id,
        code: saved.code,
        phone: saved.phone,
        amount: Number(saved.amount),
        currency: saved.currency,
        note: `EPR ${saved.code}`,
      });
    } catch (e) {
      this.logger.error(`Provider refused ${saved.code}: ${(e as Error).message}`);
      await this.requests.update(saved.id, { status: PaymentStatus.FAILED, failureReason: 'The mobile money service did not answer', completedAt: new Date() });
      throw new BadRequestException('The mobile money service did not answer. Try again in a few minutes.');
    }
    await this.requests.update(saved.id, { providerRef: result.providerRef });
    saved.providerRef = result.providerRef;
    await this.apply(saved, result);
    return this.requests.findOneOrFail({ where: { id: saved.id } });
  }

  /** Records the operator's answer once; a paid request becomes a contribution with a receipt. */
  private async apply(r: PaymentRequest, result: ProviderResult) {
    if (result.state === 'pending') return;
    const status = result.state === 'succeeded' ? PaymentStatus.SUCCEEDED : PaymentStatus.FAILED;
    // Claim the request so a callback and the sweep cannot both record it.
    const claimed = await this.requests
      .createQueryBuilder()
      .update()
      .set({ status, completedAt: new Date(), failureReason: result.state === 'failed' ? result.reason : null })
      .where('id = :id AND status = :pending', { id: r.id, pending: PaymentStatus.PENDING })
      .execute();
    if (!claimed.affected) return;
    if (status === PaymentStatus.FAILED) return this.tell(r, false, result.state === 'failed' ? result.reason : '');
    const today = new Date();
    const gift = await this.contributions.save(
      this.contributions.create({
        receiptNumber: await this.gifts.generateReceiptNumber(today),
        type: r.type,
        fund: r.fund,
        amount: r.amount,
        currency: r.currency,
        date: today,
        parishId: r.parishId ?? undefined,
        presbyteryId: r.presbyteryId ?? undefined,
        memberId: r.memberId ?? undefined,
        contributorName: r.payerName ?? undefined,
        contributorPhone: r.phone,
        paymentMethod: PaymentMethod.MOBILE_MONEY,
        transactionReference: (result.state === 'succeeded' && result.operatorRef) || r.providerRef || r.code,
        purpose: r.purpose ?? undefined,
        collectedBy: r.requestedById ?? undefined,
        collectorName: 'Mobile money',
        receiptIssued: true,
      }),
    );
    await this.requests.update(r.id, { contributionId: gift.id });
    await this.tell(r, true, gift.receiptNumber);
  }

  private async tell(r: PaymentRequest, ok: boolean, detail: string) {
    if (!r.requestedById) return;
    const amount = `${Number(r.amount).toLocaleString('en')} ${r.currency}`;
    await this.notifications
      .notifyUser(
        r.requestedById,
        ok ? { en: 'Gift received', fr: 'Don reçu', rw: 'Ituro ryakiriwe' } : { en: 'Payment not completed', fr: 'Paiement non abouti', rw: 'Kwishyura ntibyarangiye' },
        ok
          ? { en: `${amount} received. Receipt ${detail}. Thank you.`, fr: `${amount} reçus. Reçu ${detail}. Merci.`, rw: `${amount} byakiriwe. Inyemezabwishyu ${detail}. Murakoze.` }
          : { en: `${amount} from ${r.phone} was not paid: ${detail}.`, fr: `${amount} de ${r.phone} n’a pas été payé : ${detail}.`, rw: `${amount} bya ${r.phone} ntibyishyuwe: ${detail}.` },
        ok ? 'SUCCESS' : 'WARNING',
        { skipEmail: true },
      )
      .catch(() => undefined);
  }

  /** A member gives to their own parish from their phone. */
  async give(dto: GiveDto, user: User) {
    if (!user.memberId) throw new BadRequestException('Your account is not linked to a church member');
    const m = await this.members.findOne({ where: { id: user.memberId }, relations: ['parish'] });
    if (!m) throw new BadRequestException('Your account is not linked to a church member');
    return this.view(
      await this.start({
        ...dto,
        phone: toE164(dto.phone),
        parishId: m.parishId,
        presbyteryId: (m as any).parish?.presbyteryId ?? null,
        memberId: m.id,
        payerName: `${m.firstName} ${m.lastName}`,
        requestedById: user.id,
      }),
    );
  }

  /** A treasurer sends a payment prompt to a giver's phone. */
  async request(dto: RequestPaymentDto, user: User, scope: AccessScope) {
    let payerName = dto.payerName ?? null;
    if (dto.memberId) {
      const m = await this.members.findOne({ where: { id: dto.memberId } });
      if (!m) throw new BadRequestException('Member not found');
      this.scopes.assertCovers(scope, { parishId: m.parishId }, 'member');
      dto.parishId ??= m.parishId;
      payerName = `${m.firstName} ${m.lastName}`;
    }
    const place = await this.scopes.prepareWrite(scope, { parishId: dto.parishId, presbyteryId: dto.presbyteryId }, 'gift');
    return this.view(
      await this.start({
        amount: dto.amount,
        type: dto.type,
        fund: dto.fund ?? 'general',
        purpose: dto.purpose ?? null,
        phone: toE164(dto.phone),
        parishId: place.parishId ?? null,
        presbyteryId: place.presbyteryId ?? null,
        memberId: dto.memberId ?? null,
        payerName,
        requestedById: user.id,
      }),
    );
  }

  /** Where a payment stands, asking the operator if it is still waiting. */
  async status(id: string, check: (r: PaymentRequest) => boolean) {
    let r = await this.requests.findOne({ where: { id } });
    if (!r || !check(r)) throw new NotFoundException('Payment not found');
    if (r.status === PaymentStatus.PENDING && r.providerRef) {
      await this.apply(r, await this.provider.checkPayment(r.providerRef));
      r = (await this.requests.findOne({ where: { id } }))!;
    }
    return this.view(r);
  }

  async callback(result: ProviderResult | null) {
    if (!result) throw new BadRequestException('Invalid callback');
    const r = await this.requests.findOne({ where: { provider: this.provider.name, providerRef: result.providerRef } });
    if (r) await this.apply(r, result);
    return { ok: true };
  }

  async findAll(scope: AccessScope, q: ListQuery & { status?: string; from?: string; to?: string }) {
    const qb = this.requests
      .createQueryBuilder('p')
      .leftJoin('p.parish', 'parish')
      .addSelect(['parish.id', 'parish.name'])
      .leftJoin('p.presbytery', 'presbytery')
      .addSelect(['presbytery.id', 'presbytery.name'])
      .orderBy('p.createdAt', 'DESC');
    const s = this.scopes.sql(scope, 'p', { presbytery: true });
    if (s) qb.andWhere(s.clause, s.params);
    if (q.status) qb.andWhere('p.status = :status', { status: q.status });
    if (q.from) qb.andWhere('p.createdAt >= :from', { from: q.from });
    if (q.to) qb.andWhere("p.createdAt < (:to::date + interval '1 day')", { to: q.to });
    search(qb, q.q, ['p.code', 'p.phone', 'p.payerName', 'p.providerRef']);
    return list(qb, q);
  }

  private async view(r: PaymentRequest) {
    const receipt = r.contributionId ? await this.contributions.findOne({ where: { id: r.contributionId }, select: ['id', 'receiptNumber'] }) : null;
    return { ...r, amount: Number(r.amount), receiptNumber: receipt?.receiptNumber ?? null };
  }
}
