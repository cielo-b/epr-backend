/** One text message to one phone, and what the operator answered. */
export type SmsResult = { to: string; ok: true; ref?: string } | { to: string; ok: false; error: string };

/**
 * An SMS gateway (Africa's Talking, Pindo, MTN Bulk SMS, …). The church's code
 * only calls this; SMS_PROVIDER chooses the gateway.
 */
export interface SmsProvider {
  readonly name: string;
  /** Sender name shown on phones, if the gateway registered one. */
  readonly senderId?: string;
  send(to: string[], text: string): Promise<SmsResult[]>;
}

export const SMS_PROVIDER = Symbol('SMS_PROVIDER');

/** GSM-7 messages fit 160 characters (153 when split); anything else, 70 (67). */
const GSM = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/;
export function segments(text: string) {
  const gsm = GSM.test(text);
  const single = gsm ? 160 : 70;
  const multi = gsm ? 153 : 67;
  return text.length <= single ? 1 : Math.ceil(text.length / multi);
}
