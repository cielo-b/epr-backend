import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { SmsProvider, SmsResult } from './sms.provider';

/** Development stand-in: logs the message instead of sending it. Numbers ending in 9 "fail". */
export class TestSmsProvider implements SmsProvider {
  readonly name = 'test';
  private readonly logger = new Logger('TestSms');
  async send(to: string[], text: string): Promise<SmsResult[]> {
    this.logger.log(`Would send to ${to.length} phone(s): ${text.slice(0, 60)}${text.length > 60 ? '…' : ''}`);
    return to.map((p) => (p.endsWith('9') ? { to: p, ok: false as const, error: 'Unreachable (test)' } : { to: p, ok: true as const, ref: `TEST-${Date.now()}` }));
  }
}

/** Production without a gateway: text messages are switched off; in-app messages still work. */
export class DisabledSmsProvider implements SmsProvider {
  readonly name = 'off';
  async send(): Promise<SmsResult[]> {
    throw new ServiceUnavailableException('Text messages are not set up yet');
  }
}
