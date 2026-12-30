import { execute } from './database';

export interface Migration {
  tag: string;
  sql: string;
}

async function transaction(work: () => Promise<void>): Promise<void> {
  await execute('BEGIN');
  try {
    await work();
    await execute('COMMIT');
  } catch (error) {
    await execute('ROLLBACK');
    throw error;
  }
}

/**
 * Applies the server's own migration files, each one all-or-nothing.
 * Foreign keys are off meanwhile because several migrations rebuild tables.
 */
export async function runMigrations(migrations: Migration[]): Promise<void> {
  await execute('PRAGMA foreign_keys=OFF');
  try {
    await execute('CREATE TABLE IF NOT EXISTS _migrations (tag TEXT PRIMARY KEY)');
    const { rows } = await execute('SELECT tag FROM _migrations', [], 'all');
    const applied = new Set((rows as string[][]).map((row) => row[0]));

    for (const migration of migrations) {
      if (applied.has(migration.tag)) continue;
      await transaction(async () => {
        for (const statement of migration.sql.split('--> statement-breakpoint')) {
          const sql = statement.trim();
          // Turning keys back on inside a file must not take effect mid-run.
          if (!sql || /^PRAGMA\s+foreign_keys/i.test(sql)) continue;
          await execute(sql);
        }
        await execute('INSERT INTO _migrations (tag) VALUES (?)', [migration.tag]);
      });
    }
  } finally {
    await execute('PRAGMA foreign_keys=ON');
  }
}
