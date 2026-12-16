import { Injectable, Logger } from '@nestjs/common';
import { Request } from 'express';
import * as crypto from 'crypto';
import { MobileMoneyProvider, PaymentAsk, ProviderResult } from './mobile-money.provider';

/**
 * Stand-in for a real operator, for development and training. No money moves.
 * The payer "approves" a few seconds after the request. Phone numbers ending
 * in 9 are declined (as if the balance were too low), so both outcomes can be tried.
 */
@Injectable()
export class TestMobileMoneyProvider implements MobileMoneyProvider {
  readonly name = 'test';
  private readonly logger = new Logger('TestMobileMoney');
  private readonly asked = new Map<string, { at: number; phone: string }>();
  private readonly approveAfterMs = Number(process.env.TEST_MOMO_DELAY_MS ?? 4000);

  async requestPayment(ask: PaymentAsk): Promise<ProviderResult> {
    const providerRef = `TEST-${crypto.randomUUID()}`;
    this.asked.set(providerRef, { at: Date.now(), phone: ask.phone });
    this.logger.log(`Approval prompt for ${ask.amount} ${ask.currency} sent to ${ask.phone} (${ask.code})`);
    return { state: 'pending', providerRef };
  }

  async checkPayment(providerRef: string): Promise<ProviderResult> {
    const a = this.asked.get(providerRef);
    if (!a) return { state: 'failed', providerRef, reason: 'The payment was not found at the operator' };
    if (Date.now() - a.at < this.approveAfterMs) return { state: 'pending', providerRef };
    this.asked.delete(providerRef);
    return a.phone.endsWith('9')
      ? { state: 'failed', providerRef, reason: 'The payer’s balance is too low' }
      : { state: 'succeeded', providerRef, operatorRef: `TX${Date.now()}` };
  }

  /** Test callbacks carry the shared secret in X-Callback-Secret. */
  parseCallback(req: Request): ProviderResult | null {
    const secret = process.env.PAYMENTS_CALLBACK_SECRET;
    const given = String(req.headers['x-callback-secret'] ?? '');
    if (!secret || given.length !== secret.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(secret))) return null;
    const b = req.body ?? {};
    if (typeof b.providerRef !== 'string') return null;
    return b.status === 'succeeded'
      ? { state: 'succeeded', providerRef: b.providerRef, operatorRef: b.operatorRef }
      : { state: 'failed', providerRef: b.providerRef, reason: String(b.reason ?? 'Declined') };
  }
}
