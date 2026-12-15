import { Repository } from 'typeorm';

/**
 * Next free code of the form <prefix><number>, e.g. KIG001-C04 or EPR-CL-2026-007.
 * Counts what already uses the prefix, then steps forward until a code is free,
 * so codes stay unique even after deletions. The column also has a unique index.
 */
export async function nextCode<T extends object>(
  repo: Repository<T>,
  column: keyof T & string,
  prefix: string,
  width = 3,
): Promise<string> {
  const used = await repo
    .createQueryBuilder('x')
    .where(`x.${column} LIKE :p`, { p: `${prefix.replace(/[\\%_]/g, '\\$&')}%` })
    .getCount();
  for (let n = used + 1; ; n++) {
    const code = `${prefix}${String(n).padStart(width, '0')}`;
    if (!(await repo.exists({ where: { [column]: code } as any }))) return code;
  }
}
