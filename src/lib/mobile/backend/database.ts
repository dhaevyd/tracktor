/** Stands in for `$server/db` on the phone: same schema, SQL runs through an injected executor. */
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import * as schema from '$server/db/schema/index';

export type SqlMethod = 'run' | 'all' | 'get' | 'values';
/** Rows come back as arrays of column values; for `get`, one array or undefined. */
export type SqlExecutor = (
  sql: string,
  params: unknown[],
  method: SqlMethod
) => Promise<{ rows: unknown }>;

let executor: SqlExecutor | undefined;

export function setExecutor(next: SqlExecutor): void {
  executor = next;
}

export function execute(sql: string, params: unknown[] = [], method: SqlMethod = 'run') {
  if (!executor) throw new Error('Database is not open yet');
  return executor(sql, params, method);
}

const options = { schema: { ...schema }, casing: 'snake_case' as const };

export const db = drizzle(
  async (sql, params, method) => (await execute(sql, params, method)) as { rows: unknown[] },
  options as never,
  // The proxy driver reads `casing` from its third argument, `schema` from its second. The
  // typings only know the second as a batch callback, hence the cast.
  options
);
