import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { AuditService } from '../../audit/audit.service';

const ACTIONS: Record<string, string> = { POST: 'CREATE', PUT: 'UPDATE', PATCH: 'UPDATE', DELETE: 'DELETE' };
/** Routes audited elsewhere (auth logs its own outcomes) or that carry only secrets. */
const SKIP = [/^\/?(api\/)?auth\//, /^\/?(api\/)?notifications\/push\//];

/**
 * Records every successful change (POST/PUT/PATCH/DELETE): who, what, which record,
 * the unit it belongs to, and the request body with secrets masked.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly audit: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest();
    const action = ACTIONS[req.method];
    const path: string = (req.originalUrl || req.url || '').split('?')[0];
    if (!action || SKIP.some((r) => r.test(path))) return next.handle();

    const user = req.user;
    const segments = path.replace(/^\/(api\/)?/, '').split('/').filter(Boolean);
    const module = segments[0] ?? 'unknown';
    const verb = segments.length > 2 && !/^[0-9a-f-]{36}$/i.test(segments[segments.length - 1]) ? segments[segments.length - 1] : null;

    return next.handle().pipe(
      tap((result) => {
        const record = result && typeof result === 'object' && !Array.isArray(result) ? result : {};
        const isFile = !!req.file;
        void this.audit.log({
          action: verb ? verb.toUpperCase() : action,
          module,
          description: `${req.method} ${path}`,
          actorId: user?.id ?? null,
          actorName: user ? `${user.firstName} ${user.lastName}` : null,
          recordId: req.params?.id ?? record.id ?? null,
          parishId: record.parishId ?? req.body?.parishId ?? user?.parishId ?? null,
          presbyteryId: record.presbyteryId ?? req.body?.presbyteryId ?? user?.presbyteryId ?? null,
          payload: isFile ? { file: req.file.originalname, size: req.file.size } : req.body,
          ipAddress: req.ip,
          userAgent: req.headers?.['user-agent'],
        });
      }),
    );
  }
}
