import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { beforeEach, describe, expect, it } from 'vitest';
import { runMigrations } from '$lib/mobile/backend/migrate';
import { addVehicle, call, files, freshPhone, sqlite } from './harness';

beforeEach(() => freshPhone());

const schemaQuery =
  "SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND name != '_migrations' ORDER BY type, name";

describe('phone database', () => {
  it('has exactly the schema the server builds', async () => {
    const client = createClient({ url: ':memory:' });
    await migrate(drizzle(client), {
      migrationsFolder: 'migrations',
      migrationsTable: '_migrations'
    });
    const server = (await client.execute(schemaQuery)).rows.map((r) => [r.type, r.name, r.sql]);
    const phone = sqlite
      .prepare(schemaQuery)
      .all()
      .map((r: any) => [r.type, r.name, r.sql]);
    expect(phone).toEqual(server);
  });

  it('runs migrations only once', async () => {
    await addVehicle();
    const { migrations } = await import('$lib/mobile/backend/migrations');
    await runMigrations(migrations);
    expect((await call('GET', '/vehicles')).data.data).toHaveLength(1);
  });

  it('keeps the records of someone updating from app 1.0.0', async () => {
    const v = '11111111-1111-4111-8111-111111111111';
    await freshPhone(':memory:', 27);
    sqlite.exec(`
      INSERT INTO vehicles (id, make, model, year, created_at, updated_at)
        VALUES ('${v}', 'Toyota', 'Yaris', 2018, 1, 1);
      INSERT INTO fuel_logs
        (id, vehicle_id, date, odometer, fuel_amount, cost, filled, missed_last, created_at, updated_at)
        VALUES ('f', '${v}', '2026-05-01', 1500, 30, 50, 1, 0, 1, 1);
      INSERT INTO tyres
        (id, vehicle_id, position, manufacturer, fitted_date, created_at, updated_at)
        VALUES ('t', '${v}', 'front_left', 'Michelin', '2026-01-01', 1, 1);
    `);
    const { migrations } = await import('$lib/mobile/backend/migrations');
    await runMigrations(migrations);

    expect((await call('GET', `/vehicles/${v}/fuel-logs`)).data.data).toMatchObject([{ id: 'f' }]);
    expect((await call('GET', `/vehicles/${v}/tyres`)).data.data).toMatchObject([
      { id: 't', manufacturer: 'Michelin' }
    ]);
    const spare = { position: 'spare', manufacturer: 'Michelin', fittedDate: '2026-05-01' };
    expect(
      (await call('POST', `/vehicles/${v}/tyres`, { id: null, vehicleId: v, ...spare })).status
    ).toBe(201);
  });

  it('does not half apply a migration that fails', async () => {
    await expect(
      runMigrations([
        {
          tag: 'broken',
          sql: 'CREATE TABLE half (id TEXT);--> statement-breakpoint\nNOT SQL AT ALL'
        }
      ])
    ).rejects.toThrow();
    expect(sqlite.prepare("SELECT 1 FROM sqlite_master WHERE name='half'").get()).toBeUndefined();
    expect(sqlite.prepare("SELECT 1 FROM _migrations WHERE tag='broken'").get()).toBeUndefined();
  });
});

describe('the routes the screens use', () => {
  const day = '2026-05-01';
  const cases = (vehicleId: string) =>
    [
      [
        'fuel-logs',
        {
          id: null,
          vehicleId,
          date: day,
          odometer: 1500,
          fuelAmount: 30,
          cost: 55,
          filled: true,
          missedLast: false,
          notes: null,
          attachment: null
        }
      ],
      [
        'maintenance-logs',
        {
          id: null,
          vehicleId,
          date: day,
          odometer: 1600,
          serviceCenter: 'Joe',
          cost: 80,
          notes: null,
          attachment: null
        }
      ],
      [
        'insurance',
        {
          id: null,
          vehicleId,
          provider: 'AXA',
          policyNumber: 'P1',
          startDate: day,
          endDate: '2027-05-01',
          recurrenceType: 'none',
          recurrenceInterval: 1,
          cost: 400,
          notes: null,
          attachment: null
        }
      ],
      [
        'pucc',
        {
          id: null,
          vehicleId,
          certificateNumber: 'C1',
          issueDate: day,
          expiryDate: '2027-05-01',
          recurrenceType: 'none',
          recurrenceInterval: 1,
          testingCenter: 'T',
          notes: null,
          attachment: null
        }
      ],
      [
        'reminders',
        {
          id: null,
          vehicleId,
          type: 'maintenance',
          dueDate: '2027-05-01',
          remindSchedule: 'one_week_before',
          recurrenceType: 'none',
          recurrenceInterval: 1,
          note: 'oil',
          isCompleted: false
        }
      ],
      [
        'road-tax',
        { id: null, vehicleId, renewalDate: day, expiryDate: '2027-05-01', amountPaid: 200 }
      ],
      ['nct', { id: null, vehicleId, testDate: day, expiryDate: '2027-05-01', result: 'pass' }],
      [
        'tyres',
        {
          id: null,
          vehicleId,
          position: 'front_left',
          manufacturer: 'Torque',
          fittedDate: day,
          treadDepthMm: 7
        }
      ]
    ] as const;

  it('creates, lists and deletes every kind of record', async () => {
    const vehicleId = await addVehicle();
    for (const [route, body] of cases(vehicleId)) {
      const base = `/vehicles/${vehicleId}/${route}`;
      const created = await call('POST', base, body);
      expect(created.status, `${route} ${JSON.stringify(created.data)}`).toBeLessThan(300);
      const list = await call('GET', base);
      expect(list.status, route).toBe(200);
      expect(list.data.data ?? list.data, route).toHaveLength(1);
      const id = (list.data.data ?? list.data)[0].id;
      expect(
        (await call('PUT', `${base}/${id}`, { ...body, id })).status,
        `${route} update`
      ).toBeLessThan(300);
      expect((await call('DELETE', `${base}/${id}`)).status, `${route} delete`).toBeLessThan(300);
      const after = await call('GET', base);
      expect(after.data.data ?? after.data, `${route} after delete`).toHaveLength(0);
    }
  });

  it('reads a single record that is not there as 404, not a crash', async () => {
    const vehicleId = await addVehicle();
    expect((await call('GET', `/vehicles/${vehicleId}/fuel-logs/nope`)).status).toBe(404);
    expect((await call('GET', '/vehicles/nope')).status).toBe(404);
  });

  it('removes a vehicle’s records with it', async () => {
    const vehicleId = await addVehicle();
    for (const [route, body] of cases(vehicleId))
      await call('POST', `/vehicles/${vehicleId}/${route}`, body);
    expect((await call('DELETE', `/vehicles/${vehicleId}`)).status).toBeLessThan(300);
    for (const table of [
      'fuel_logs',
      'maintenance_logs',
      'insurances',
      'reminders',
      'road_tax_records',
      'nct_records',
      'tyres',
      'pollution_certificates'
    ]) {
      expect(sqlite.prepare(`SELECT count(*) n FROM ${table}`).get(), table).toEqual({ n: 0 });
    }
  });

  it('replaces a tyre inside a transaction and rejects a second one in the same place', async () => {
    const vehicleId = await addVehicle();
    const tyre = { vehicleId, position: 'front_left', manufacturer: 'A', fittedDate: day };
    const created = await call('POST', `/vehicles/${vehicleId}/tyres`, tyre);
    expect((await call('POST', `/vehicles/${vehicleId}/tyres`, tyre)).status).toBe(409);
    const id = created.data.data.id;
    const replaced = await call('POST', `/vehicles/${vehicleId}/tyres/${id}/replace`, {
      replacementDate: '2026-06-01',
      replacementOdometer: 2000,
      replacementReason: 'worn',
      newTyre: { manufacturer: 'B', fittedDate: '2026-06-01' }
    });
    expect(replaced.status, JSON.stringify(replaced.data)).toBeLessThan(300);
    const all = (await call('GET', `/vehicles/${vehicleId}/tyres`)).data.data;
    expect(all.map((t: any) => t.status).sort()).toEqual(['active', 'replaced']);
  });

  it('answers bad input with the server’s own message', async () => {
    const vehicleId = await addVehicle();
    const res = await call('POST', `/vehicles/${vehicleId}/fuel-logs`, { date: day });
    expect(res.status).toBe(400);
    expect(res.data.message).toBe('Date and cost are required');
  });

  it('serves config, autocomplete, notifications and accounts-off', async () => {
    const vehicleId = await addVehicle();
    await call('POST', `/vehicles/${vehicleId}/road-tax`, {
      vehicleId,
      renewalDate: '2020-01-01',
      expiryDate: '2021-01-01',
      amountPaid: 1
    });
    expect((await call('GET', '/config')).status).toBe(200);
    expect((await call('GET', '/config/branding')).status).toBeLessThan(500);
    expect((await call('GET', '/autocomplete?field=vehicleMake')).status).toBeLessThan(500);
    const notes = await call('GET', `/vehicles/${vehicleId}/notifications`);
    expect(notes.data.data.some((n: any) => n.type === 'roadTax')).toBe(true);
    expect((await call('GET', '/auth')).data.data.isAuthDisabled).toBe(true);
  });

  it('keeps uploads and refuses names that leave the folder', async () => {
    const form = new FormData();
    form.append('file', new File(['hello'], 'my receipt.txt', { type: 'text/plain' }));
    const up = await call('POST', '/files', form);
    expect(up.status).toBe(200);
    const name = up.data.data.filename;
    expect(name).not.toContain('/');
    expect((await call('GET', `/files/${name}`)).data).toBe('hello');
    expect((await call('GET', '/files/..%2F..%2Fglovebox.db')).status).toBe(400);
    expect((await call('GET', '/files/absent.png')).status).toBe(404);
    expect(files.size).toBe(1);
  });

  it('stores a tyre diagram image', async () => {
    const vehicleId = await addVehicle();
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const form = new FormData();
    form.append('file', new File([png], 'car.png', { type: 'image/png' }));
    const res = await call('POST', `/vehicles/${vehicleId}/tyre-health-image`, form);
    expect(res.status, JSON.stringify(res.data)).toBeLessThan(300);
    expect(files.size).toBe(1);
  });
});
