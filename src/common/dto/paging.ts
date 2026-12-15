import { applyDecorators, createParamDecorator, ExecutionContext } from '@nestjs/common';
import { ApiQuery } from '@nestjs/swagger';
import { Brackets, ObjectLiteral, SelectQueryBuilder } from 'typeorm';

/**
 * List endpoints page in two ways:
 * - ?page=&pageSize= (the web app's tables): the answer is a Page with the total count;
 * - no page: a plain array (dropdowns), never more than MAX_LIMIT rows; ?limit=&offset= still work.
 * ?q= searches the endpoint's text columns, case-insensitively, on the server.
 */
export const DEFAULT_LIMIT = 500;
export const MAX_LIMIT = 2000;
export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export interface ListQuery {
  page?: string;
  pageSize?: string;
  limit?: string;
  offset?: string;
  q?: string;
}

/** Reads page, pageSize, limit, offset and q from the query string. */
export const List = createParamDecorator((_: unknown, ctx: ExecutionContext): ListQuery => {
  const q = ctx.switchToHttp().getRequest().query ?? {};
  const one = (v: unknown) => (Array.isArray(v) ? String(v[0]) : v == null ? undefined : String(v));
  return { page: one(q.page), pageSize: one(q.pageSize), limit: one(q.limit), offset: one(q.offset), q: one(q.q)?.trim() || undefined };
});

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined;
};

export function paging(limit?: string | number, offset?: string | number): { take: number; skip: number } {
  return {
    take: Math.min(num(limit) ?? DEFAULT_LIMIT, MAX_LIMIT),
    skip: num(offset) ?? 0,
  };
}

interface Window {
  paged: boolean;
  page: number;
  pageSize: number;
  take: number;
  skip: number;
}

export function windowOf(q: ListQuery = {}, defaultLimit = DEFAULT_LIMIT): Window {
  if (q.page !== undefined) {
    const page = num(q.page) ?? 1;
    const pageSize = Math.min(num(q.pageSize) ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
    return { paged: true, page, pageSize, take: pageSize, skip: (page - 1) * pageSize };
  }
  const { take, skip } = paging(q.limit ?? defaultLimit, q.offset);
  return { paged: false, page: 1, pageSize: take, take, skip };
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => '\\' + c);

/** Adds "any of these columns contains q" (case-insensitive) to a query. */
export function search<T extends ObjectLiteral>(qb: SelectQueryBuilder<T>, q: string | undefined, columns: string[]) {
  if (!q || !columns.length) return qb;
  const words = q.split(/\s+/).filter(Boolean).slice(0, 5);
  words.forEach((word, i) => {
    const key = `q${i}`;
    qb.andWhere(
      new Brackets((w) => columns.forEach((col) => w.orWhere(`${col} ILIKE :${key}`, { [key]: `%${escapeLike(word)}%` }))),
    );
  });
  return qb;
}

/** Runs a list query: a Page when ?page= was given, otherwise a plain array. */
export async function list<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  q: ListQuery = {},
  defaultLimit = DEFAULT_LIMIT,
): Promise<T[] | Page<T>> {
  const w = windowOf(q, defaultLimit);
  qb.take(w.take).skip(w.skip);
  if (!w.paged) return qb.getMany();
  const [items, total] = await qb.getManyAndCount();
  return { items, total, page: w.page, pageSize: w.pageSize, pages: Math.max(1, Math.ceil(total / w.pageSize)) };
}

/** The same for rows already in memory (small lists filtered in code). */
export function listArray<T>(rows: T[], q: ListQuery = {}): T[] | Page<T> {
  const w = windowOf(q);
  const items = rows.slice(w.skip, w.skip + w.take);
  if (!w.paged) return items;
  return { items, total: rows.length, page: w.page, pageSize: w.pageSize, pages: Math.max(1, Math.ceil(rows.length / w.pageSize)) };
}

/** Documents page, pageSize and q in Swagger. */
export function ApiList() {
  return applyDecorators(
    ApiQuery({ name: 'page', required: false, description: 'Page number (from 1). With it, the answer is { items, total, page, pageSize, pages }.' }),
    ApiQuery({ name: 'pageSize', required: false, description: `Rows per page (default ${DEFAULT_PAGE_SIZE}, at most ${MAX_PAGE_SIZE}).` }),
    ApiQuery({ name: 'q', required: false, description: 'Search text.' }),
  );
}

/** Applies fn to the rows of a list answer (Page or array) and returns the same shape. */
export async function mapRows<T>(result: T[] | Page<T>, fn: (rows: T[]) => Promise<void>): Promise<T[] | Page<T>> {
  await fn(Array.isArray(result) ? result : result.items);
  return result;
}

/** Counts rows of a table grouped by a column, for the given ids: { id: count }. */
export async function countBy(
  repo: { createQueryBuilder: (alias: string) => SelectQueryBuilder<any> },
  column: string,
  ids: string[],
  where?: { sql: string; params: Record<string, unknown> },
): Promise<Record<string, number>> {
  if (!ids.length) return {};
  const qb = repo
    .createQueryBuilder('x')
    .select(`x.${column}`, 'key')
    .addSelect('COUNT(*)', 'count')
    .where(`x.${column} IN (:...ids)`, { ids })
    .groupBy(`x.${column}`);
  if (where) qb.andWhere(where.sql, where.params);
  const rows = await qb.getRawMany();
  return Object.fromEntries(rows.map((r) => [r.key, Number(r.count)]));
}
