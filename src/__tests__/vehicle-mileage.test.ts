// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import * as schema from '$server/db/schema';

const dir = mkdtempSync(path.join(tmpdir(), 'tracktor-mileage-'));
const db = drizzle({
  connection: { url: `file:${path.join(dir, 't.db')}` },
  casing: 'snake_case',
  schema
});

vi.mock('$server/db', () => ({ db }));
vi.mock('$server/db/index', () => ({ db }));

const { getAllVehicles } = await import('$server/services/vehicleService');

describe('vehicle average mileage', () => {
  beforeAll(async () => {
    await migrate(db, { migrationsFolder: 'migrations' });
    const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e172';
    await db
      .insert(schema.vehicleTable)
      .values({ id: vehicleId, make: 'Test', model: 'Car', year: 2020 });
    const log = { vehicleId, cost: 1, missedLast: false };
    await db.insert(schema.fuelLogTable).values([
      // full tank without a reading: cannot be a starting point
      { ...log, date: '2026-01-01', odometer: null, fuelAmount: 40, filled: true },
      { ...log, date: '2026-01-02', odometer: 100000, fuelAmount: 40, filled: true },
      // partial fill: its fuel belongs to the next full tank
      { ...log, date: '2026-01-03', odometer: 100200, fuelAmount: 10, filled: false },
      { ...log, date: '2026-01-04', odometer: 100500, fuelAmount: 15, filled: true }
    ]);
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('counts partial fills and skips full tanks that have no odometer reading', async () => {
    const [vehicle] = (await getAllVehicles()).data as { overallMileage: number }[];
    expect(vehicle!.overallMileage).toBe(20);
  });
});
