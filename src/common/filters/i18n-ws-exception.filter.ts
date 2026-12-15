import { ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import { BaseWsExceptionFilter, WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { pickLang } from '../i18n/lang';
import { translate } from '../i18n/translate';

/** Socket errors, translated for the connected user (their saved language, else the browser's). */
@Catch()
export class I18nWsExceptionFilter extends BaseWsExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const client = host.switchToWs().getClient<Socket>();
    const lang = pickLang(client.data?.user?.preferredLanguage, client.handshake?.headers?.['accept-language'] as string);
    let message = 'Internal server error';
    if (exception instanceof WsException) {
      const e = exception.getError();
      message = typeof e === 'string' ? e : ((e as any)?.message ?? message);
    } else if (exception instanceof HttpException) {
      const body = exception.getResponse() as any;
      message = typeof body === 'string' ? body : (body?.message ?? exception.message);
    }
    client.emit('exception', { status: 'error', message: translate(String(message), lang) });
  }
}
