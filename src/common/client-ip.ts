import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/**
 * Makes req.ip the visitor's address, which rate limits and the audit log rely on.
 *
 * Behind a host whose proxy does not use X-Forwarded-For (Express's `trust proxy`), every
 * request would otherwise come from the proxy's own address, and every visitor would share
 * one rate limit. CLIENT_IP_HEADER names the header the host's proxy sets, e.g. x-real-ip.
 * Only use a header that the proxy always sets or overwrites: a header the proxy passes
 * through unchanged can be written by the visitor. For a list (a, b, c), the last entry is
 * the one the nearest proxy added, so that is the one used.
 *
 * DEBUG_PROXY_HEADERS=1 logs, for calls to /api/health, which forwarding headers arrive, so
 * the right one can be chosen. Leave it off otherwise.
 */
const FORWARDING = /forward|real-ip|client-ip|connecting-ip|^via$/i;
const logger = new Logger('ClientIp');

export function clientIpMiddleware() {
  const header = (process.env.CLIENT_IP_HEADER || '').trim().toLowerCase();
  const debug = process.env.DEBUG_PROXY_HEADERS === '1';
  if (header) logger.log(`Visitor address taken from the ${header} header`);

  return (req: Request, _res: Response, next: NextFunction) => {
    if (debug && req.path.endsWith('/health')) {
      const seen = Object.entries(req.headers)
        .filter(([name]) => FORWARDING.test(name))
        .map(([name, value]) => `${name}=${Array.isArray(value) ? value.join(' | ') : value}`);
      logger.log(`peer=${req.socket.remoteAddress} req.ip=${req.ip} forwarding headers: ${seen.join('; ') || 'none'}`);
    }
    if (header) {
      const raw = req.headers[header];
      const value = (Array.isArray(raw) ? raw[raw.length - 1] : raw)?.split(',').pop()?.trim();
      if (value && /^[0-9a-fA-F:.]{3,45}$/.test(value)) {
        Object.defineProperty(req, 'ip', { value, configurable: true });
      }
    }
    next();
  };
}
