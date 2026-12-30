// @vitest-environment node
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, expect, it } from 'vitest';

import * as schema from '$server/db/schema';

const dir = mkdtempSync(path.join(tmpdir(), 'glovebox-spare-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const journal: { entries: { tag: string }[] } = JSON.parse(
  readFileSync('migrations/meta/_journal.json', 'utf8')
);

it('lets a spare be stored after the upgrade, and keeps the tyres already there', async () => {
  const old = path.join(dir, 'old');
  cpSync('migrations', old, { recursive: true });
  const upTo = journal.entries.findIndex(({ tag }) => tag.includes('allow_spare_tyre'));
  writeFileSync(
    path.join(old, 'meta/_journal.json'),
    JSON.stringify({ ...journal, entries: journal.entries.slice(0, upTo) })
  );
  const db = drizzle({
    connection: { url: `file:${path.join(dir, 't.db')}` },
    casing: 'snake_case',
    schema
  });
  await migrate(db, { migrationsFolder: old });
  await db.insert(schema.vehicleTable).values({ id: 'v', make: 'A', model: 'B', year: 2020 });
  const tyre = { vehicleId: 'v', manufacturer: 'Michelin', fittedDate: '2026-01-01' };
  const front = { ...tyre, position: 'front_left' as const, createdBy: 'someone', cost: 90.5 };
  await db.insert(schema.tyreTable).values(front);
  const before = await db.select().from(schema.tyreTable);
  const spare = { ...tyre, position: 'spare' as const };
  await expect(db.insert(schema.tyreTable).values(spare)).rejects.toThrow();

  await migrate(db, { migrationsFolder: 'migrations' });
  expect(await db.select().from(schema.tyreTable)).toEqual(before);
  await db.insert(schema.tyreTable).values(spare);
  // still only one active tyre at each wheel
  await expect(db.insert(schema.tyreTable).values(spare)).rejects.toThrow();
});

it('runs every statement of every migration', () => {
  // The driver runs one statement between breakpoints and silently drops the rest. This file is the
  // one that got away; `allow_spare_tyre` does its work.
  const known = '20260727135500_add_spare_tyre_position';
  for (const { tag } of journal.entries.filter((entry) => entry.tag !== known)) {
    const sql = readFileSync(`migrations/${tag}.sql`, 'utf8').replace(/--(?!>).*/g, '');
    for (const part of sql.split('--> statement-breakpoint')) {
      expect(part.split(';').filter((text) => text.trim()).length, tag).toBeLessThanOrEqual(1);
    }
  }
});
