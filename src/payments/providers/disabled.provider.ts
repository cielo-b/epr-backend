import { ServiceUnavailableException } from '@nestjs/common';
import { MobileMoneyProvider } from './mobile-money.provider';

/** Used in production until a real operator is connected: giving by phone is switched off. */
export class DisabledMobileMoneyProvider implements MobileMoneyProvider {
  readonly name = 'off';
  async requestPayment(): Promise<never> {
    throw new ServiceUnavailableException('Giving by mobile money is not set up yet');
  }
  async checkPayment(providerRef: string) {
    return { state: 'pending' as const, providerRef };
  }
  parseCallback() {
    return null;
  }
}
