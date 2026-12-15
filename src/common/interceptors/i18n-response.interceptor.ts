import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { langOfRequest } from '../i18n/lang';
import { translate } from '../i18n/translate';

/** Translates the `message` of confirmation replies such as { message: 'Password changed' }. */
@Injectable()
export class I18nResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() !== 'http') return next.handle();
    const lang = langOfRequest(context.switchToHttp().getRequest());
    return next.handle().pipe(
      map((body) => {
        if (body && typeof body === 'object' && !Array.isArray(body) && typeof body.message === 'string' && Object.keys(body).length <= 3) {
          return { ...body, message: translate(body.message, lang) };
        }
        return body;
      }),
    );
  }
}
