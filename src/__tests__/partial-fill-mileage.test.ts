// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import * as schema from '$server/db/schema';

const dir = mkdtempSync(path.join(tmpdir(), 'tracktor-partial-'));
const db = drizzle({
  connection: { url: `file:${path.join(dir, 't.db')}` },
  casing: 'snake_case',
  schema
});

vi.mock('$server/db', () => ({ db }));
vi.mock('$server/db/index', () => ({ db }));

const { getFuelLogs } = await import('$server/services/fuelLogService');

type Row = { odometer: number | null; mileage: number | null; mileageEstimated?: boolean };
/** One vehicle per case; each entry is [odometer, litres, filled, missedLast]. */
async function rows(vehicleId: string, logs: [number | null, number, boolean, boolean?][]) {
  await db
    .insert(schema.vehicleTable)
    .values({ id: vehicleId, make: 'Test', model: 'Car', year: 2020 });
  await db.insert(schema.fuelLogTable).values(
    logs.map(([odometer, fuelAmount, filled, missedLast], day) => ({
      vehicleId,
      date: `2026-01-${String(day + 1).padStart(2, '0')}`,
      odometer,
      fuelAmount,
      filled,
      missedLast: missedLast ?? false,
      cost: 1
    }))
  );
  return (await getFuelLogs(vehicleId)).data as Row[];
}

describe('mileage on a fill that was not a full tank', () => {
  beforeAll(() => migrate(db, { migrationsFolder: 'migrations' }));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('estimates it from the fills before it, and says it is an estimate', async () => {
    const result = await rows('00000000-0000-4000-8000-000000000001', [
      [1000, 99, true], // too old: only the last five fills count
      [1100, 10, true],
      [1200, 10, true],
      [1300, 10, true],
      [1400, 10, true],
      [1500, 10, true],
      [1650, 25, false]
    ]);
    // 550 distance on the 50 litres bought at the five fills before this one
    expect(result.at(-1)).toMatchObject({ mileage: 11, mileageEstimated: true });
    expect(result.at(-2)).toMatchObject({ mileage: 10 });
    expect(result.at(-2)!.mileageEstimated).toBeUndefined();
  });

  it('gives no estimate from fewer than three earlier fills', async () => {
    const result = await rows('00000000-0000-4000-8000-000000000002', [
      [1000, 10, true],
      [1100, 10, true],
      [1200, 10, false]
    ]);
    expect(result.at(-1)!.mileage).toBeNull();
  });

  it('never reaches back past a missed entry, or estimates one', async () => {
    const result = await rows('00000000-0000-4000-8000-000000000003', [
      [1000, 10, true],
      [1100, 10, true],
      [1900, 10, true, true],
      [2000, 10, true],
      [2100, 10, false],
      [2200, 10, false],
      [2900, 10, false, true]
    ]);
    expect(result[4]!.mileage).toBeNull(); // only two fills since the gap
    expect(result[5]).toMatchObject({ mileage: 10, mileageEstimated: true });
    expect(result[6]!.mileage).toBeNull();
  });
});
