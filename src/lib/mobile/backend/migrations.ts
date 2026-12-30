import journal from '../../../../migrations/meta/_journal.json';
import type { Migration } from './migrate';

const files = import.meta.glob('../../../../migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>;

export const migrations: Migration[] = journal.entries.map(({ tag }) => {
  const sql = files[`../../../../migrations/${tag}.sql`];
  if (sql === undefined) throw new Error(`Missing migration ${tag}`);
  return { tag, sql };
});
