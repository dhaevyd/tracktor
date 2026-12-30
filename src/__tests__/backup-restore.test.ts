// @vitest-environment node
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import * as schema from '$server/db/schema';

const dir = mkdtempSync(path.join(tmpdir(), 'tracktor-restore-'));
const db = drizzle({
  connection: { url: `file:${path.join(dir, 't.db')}` },
  casing: 'snake_case',
  schema
});

vi.mock('$server/db', () => ({ db }));
vi.mock('$server/services/crypto.service', () => ({ encrypt: vi.fn(), decrypt: vi.fn() }));

const uploads = path.join(dir, 'uploads');
vi.mock('$server/utils/file-route', async (original) => ({
  ...(await original<object>()),
  resolveUploadFilePath: (name: string) => path.join(uploads, name)
}));

const { buildExportData, importDataSet, resolveImportData, summariseBackup, summariseCurrent } =
  await import('$server/services/data-transfer.service');

const count = async () => ({
  users: (await db.select().from(schema.usersTable)).length,
  vehicles: (await db.select().from(schema.vehicleTable)).length,
  roadTaxes: (await db.select().from(schema.roadTaxTable)).length,
  reminders: (await db.select().from(schema.reminderTable)).length,
  providers: (await db.select().from(schema.notificationProviderTable)).length
});

const full = { users: 1, vehicles: 1, roadTaxes: 1, reminders: 1, providers: 1 };

describe('backup and restore', () => {
  beforeAll(async () => {
    await migrate(db, { migrationsFolder: 'migrations' });
    const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e172';
    await db.insert(schema.usersTable).values({ id: 'u1', username: 'owner', passwordHash: 'x' });
    await db
      .insert(schema.vehicleTable)
      .values({ id: vehicleId, make: 'Test', model: 'Car', year: 2020 });
    await db
      .insert(schema.roadTaxTable)
      .values({ vehicleId, renewalDate: '2026-06-01', expiryDate: '2027-05-31', amountPaid: 1 });
    await db.insert(schema.reminderTable).values({
      vehicleId,
      type: 'custom',
      dueDate: '2027-01-01',
      remindSchedule: 'same_day'
    });
    await db
      .insert(schema.notificationProviderTable)
      .values({ name: 'n', type: 'email', config: '{}' });
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  const roundTrip = async (edit: (data: Record<string, unknown>) => void) => {
    const file = JSON.parse(JSON.stringify(await buildExportData(false)));
    edit(file.data);
    const resolved = await resolveImportData(file);
    if (!resolved.success) throw new Error(resolved.message);
    await importDataSet(resolved.data);
  };

  it('brings every table back', async () => {
    await roundTrip(() => {});
    expect(await count()).toEqual(full);
  });

  it('keeps newer tables when restoring an older backup', async () => {
    await roundTrip((data) => {
      for (const key of ['roadTaxes', 'reminders', 'notificationProviders', 'ncts', 'tyres']) {
        delete data[key];
      }
    });
    expect(await count()).toEqual(full);
  });

  it('never restores to a state with no account', async () => {
    await roundTrip((data) => {
      data.users = [];
      data.sessions = [];
    });
    expect((await count()).users).toBe(1);
  });

  it('leaves sign-in sessions out, and keeps people signed in whose account is still there', async () => {
    const session = { id: 's1', userId: 'u1', expiresAt: 2_000_000_000 };
    await db.insert(schema.sessionsTable).values(session);
    expect(JSON.stringify(await buildExportData(false))).not.toContain('"s1"');
    await roundTrip((data) => {
      data.sessions = [{ ...session, id: 'stolen' }];
    });
    expect(await db.select().from(schema.sessionsTable)).toMatchObject([{ id: 's1' }]);
    await roundTrip((data) => {
      data.users = [{ id: 'u2', username: 'other', passwordHash: 'x', role: 'admin' }];
    });
    expect(await db.select().from(schema.sessionsTable)).toEqual([]);
  });

  it('carries the attached files, and puts back the ones that are missing', async () => {
    mkdirSync(path.join(uploads, '.cache'), { recursive: true });
    const photo = Buffer.from([0, 255, 13, 10, 128]);
    writeFileSync(path.join(uploads, 'gone.png'), photo);
    writeFileSync(path.join(uploads, 'kept.txt'), 'here');
    const file = JSON.parse(JSON.stringify(await buildExportData(false)));
    expect(Object.keys(file.data.files)).toEqual(['gone.png', 'kept.txt']);
    expect(summariseBackup(file.data)).toEqual({ vehicles: 1, records: 2, files: 2, accounts: 1 });

    rmSync(path.join(uploads, 'gone.png'));
    expect(await summariseCurrent()).toEqual({ vehicles: 1, records: 2, files: 1, accounts: 1 });
    await importDataSet(file.data);
    expect(readFileSync(path.join(uploads, 'gone.png'))).toEqual(photo);
  });

  it('refuses file names that lead elsewhere, and takes files out again when it fails', async () => {
    const file = JSON.parse(JSON.stringify(await buildExportData(false)));
    for (const name of ['../out.txt', 'a/b.txt', '.cache']) {
      file.data.files = { [name]: 'eA==' };
      await expect(resolveImportData(file), name).rejects.toThrow(/filename/i);
    }
    const before = readdirSync(uploads);
    file.data.files = { 'new.txt': 'eA==' };
    file.data.fuelLogs = [{ id: 'broken' }];
    await expect(importDataSet(file.data)).rejects.toThrow();
    expect(readdirSync(uploads)).toEqual(before);
    expect(await count()).toEqual(full);
  });

  it('does not write a file marked as protected without a password', async () => {
    await expect(buildExportData(true, '')).rejects.toThrow(/password/i);
  });

  it('rejects a file with no vehicle list instead of wiping the data', async () => {
    const resolved = await resolveImportData({ data: {} });
    expect(resolved.success).toBe(false);
    expect(await count()).toEqual(full);
  });
});
