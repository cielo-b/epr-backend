/**
 * List endpoints return plain arrays (what the web app expects) but never more
 * than MAX_LIMIT rows; pass ?limit=&offset= to page through larger registers.
 */
export const DEFAULT_LIMIT = 500;
export const MAX_LIMIT = 2000;

export function paging(limit?: string | number, offset?: string | number): { take: number; skip: number } {
  const l = Number(limit);
  const o = Number(offset);
  return {
    take: Number.isFinite(l) && l > 0 ? Math.min(Math.floor(l), MAX_LIMIT) : DEFAULT_LIMIT,
    skip: Number.isFinite(o) && o > 0 ? Math.floor(o) : 0,
  };
}
