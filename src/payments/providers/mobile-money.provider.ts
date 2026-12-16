import { Request } from 'express';

/** What a mobile money operator answers about one payment. */
export type ProviderResult =
  | { state: 'pending'; providerRef: string }
  | { state: 'succeeded'; providerRef: string; operatorRef?: string }
  | { state: 'failed'; providerRef: string; reason: string };

export interface PaymentAsk {
  id: string;
  code: string;
  phone: string;
  amount: number;
  currency: string;
  note: string;
}

/**
 * One mobile money operator or aggregator (MTN MoMo Collections, Airtel Money,
 * or a gateway that covers both). The church's code never talks to an operator
 * directly: it asks the provider chosen by MOBILE_MONEY_PROVIDER.
 */
export interface MobileMoneyProvider {
  readonly name: string;
  /** Sends the approval prompt to the payer's phone. */
  requestPayment(ask: PaymentAsk): Promise<ProviderResult>;
  /** Asks the operator where a payment stands (used when no callback arrived). */
  checkPayment(providerRef: string): Promise<ProviderResult>;
  /** Reads and verifies an operator callback; returns null when it is not genuine. */
  parseCallback(req: Request): ProviderResult | null;
}

export const MOBILE_MONEY_PROVIDER = Symbol('MOBILE_MONEY_PROVIDER');
