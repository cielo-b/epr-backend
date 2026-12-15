/**
 * Allowed browser origins, from CORS_ORIGINS (comma separated) or FRONTEND_URL.
 * Defaults to the local dev frontend only.
 */
export function corsOrigins(): string[] {
  const raw = process.env.CORS_ORIGINS || process.env.FRONTEND_URL || 'http://localhost:4001';
  return raw.split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);
}
