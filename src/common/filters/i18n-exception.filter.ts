import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { langOfRequest } from '../i18n/lang';
import { translate } from '../i18n/translate';

/**
 * Sends every error in the reader's language (Accept-Language / ?lang / saved preference)
 * and never leaks internal details: unexpected errors are logged and answered with a generic message.
 */
@Catch()
export class I18nExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost) {
    if (host.getType() !== 'http') throw exception;
    const ctx = host.switchToHttp();
    const req = ctx.getRequest();
    const res = ctx.getResponse();
    const lang = langOfRequest(req);

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let error = 'Internal Server Error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as any;
      message = typeof body === 'string' ? body : (body?.message ?? exception.message);
      error = typeof body === 'object' && body?.error ? body.error : exception.name;
    } else if ((exception as any)?.code === 'LIMIT_FILE_SIZE') {
      status = HttpStatus.PAYLOAD_TOO_LARGE;
      message = 'File too large';
      error = 'Payload Too Large';
    } else {
      this.logger.error(`${req.method} ${req.originalUrl}: ${(exception as Error)?.stack ?? exception}`);
    }

    const translated = Array.isArray(message) ? message.map((m) => translate(String(m), lang)) : translate(String(message), lang);
    res.status(status).json({ statusCode: status, error, message: translated });
  }
}
