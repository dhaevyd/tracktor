// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { latestNct } from '$lib/domain/nct';
import * as schema from '$server/db/schema';

const dir = mkdtempSync(path.join(tmpdir(), 'glovebox-booking-'));
const db = drizzle({
  connection: { url: `file:${path.join(dir, 't.db')}` },
  casing: 'snake_case',
  schema
});

vi.mock('$server/db', () => ({ db }));
vi.mock('$server/db/index', () => ({ db }));

const nct = await import('$server/services/nctService');
const { updateAppConfig } = await import('$server/services/configService');
const { getNotifications } = await import('$server/services/notificationService');

const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e174';
const booking = {
  renewalStatus: 'booked',
  bookedDate: '2027-01-14',
  bookedTime: '10:30',
  bookedCentre: 'Deansgrange'
};
const noBooking = { bookedDate: null, bookedTime: null, bookedCentre: null };
let id = '';

const alerts = async () =>
  ((await getNotifications(vehicleId)).data as { message: string; type: string }[]).map(
    (item) => item.message
  );
const on = (day: string) => vi.setSystemTime(new Date(`${day}T12:00:00`));

afterAll(() => rmSync(dir, { recursive: true, force: true }));
beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'migrations' });
  await db
    .insert(schema.vehicleTable)
    .values({ id: vehicleId, make: 'Test', model: 'Car', year: 2020 });
  await updateAppConfig([{ key: 'dateFormat', value: 'dd/MM/yyyy' }]);
});
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  on('2026-12-30');
  await db.delete(schema.nctTable);
  const added = await nct.addNct(vehicleId, {
    testDate: '2024-11-11',
    expiryDate: '2026-12-22',
    result: 'pass'
  });
  id = added.data!.id;
});
afterEach(() => void vi.useRealTimers());

describe('booking a test', () => {
  it('keeps the date, time and centre, and leaves the rest of the record alone', async () => {
    const { data } = await nct.updateNct(vehicleId, id, booking);
    expect(data).toMatchObject({ ...booking, testDate: '2024-11-11', result: 'pass' });
  });

  it('needs a date, but not a time or centre', async () => {
    await expect(nct.updateNct(vehicleId, id, { renewalStatus: 'booked' })).rejects.toThrow(
      /date of the test/
    );
    const { data } = await nct.updateNct(vehicleId, id, {
      renewalStatus: 'booked',
      bookedDate: '2027-01-14'
    });
    expect(data).toMatchObject({ bookedTime: null, bookedCentre: null });
  });

  it('refuses a time that is not one', async () => {
    await expect(
      nct.updateNct(vehicleId, id, { ...booking, bookedTime: 'half ten' })
    ).rejects.toThrow();
  });

  it.each(['active', 'pending', 'completed'])('forgets the booking when set to %s', async (to) => {
    await nct.updateNct(vehicleId, id, booking);
    const { data } = await nct.updateNct(vehicleId, id, { renewalStatus: to });
    expect(data).toMatchObject({ renewalStatus: to, ...noBooking });
  });
});

it('saves a record after an optional box has been emptied again', async () => {
  await nct.updateNct(vehicleId, id, { testCentre: 'Deansgrange', notes: 'New tyres' });
  const { data } = await nct.updateNct(vehicleId, id, { testCentre: '', notes: '  ' });
  expect(data).toMatchObject({ testCentre: null, notes: null });
});

describe('recording the result', () => {
  const record = (result: string, testDate = '2027-01-14') => {
    on(testDate);
    return nct.addNct(vehicleId, { testDate, expiryDate: '2028-12-22', result });
  };
  const old = async () => (await nct.getNctById(vehicleId, id)).data;

  it('makes the new NCT the current one after a pass', async () => {
    await nct.updateNct(vehicleId, id, booking);
    const { data: passed } = await record('pass');
    expect(latestNct((await nct.getNcts(vehicleId)).data!)!.id).toBe(passed!.id);
  });

  it('puts the old NCT back to pending after a fail, and keeps it current', async () => {
    await nct.updateNct(vehicleId, id, booking);
    await record('fail');
    expect(await old()).toMatchObject({ renewalStatus: 'pending', ...noBooking });
    expect(latestNct((await nct.getNcts(vehicleId)).data!)!.id).toBe(id);
  });

  it('keeps a later retest booking when an earlier fail is logged', async () => {
    await nct.updateNct(vehicleId, id, booking);
    await record('fail', '2027-01-02');
    expect(await old()).toMatchObject(booking);
  });

  it('shows a fail when there is nothing else', async () => {
    await db.delete(schema.nctTable);
    const { data: failed } = await record('fail');
    expect(latestNct((await nct.getNcts(vehicleId)).data!)!.id).toBe(failed!.id);
  });
});

describe('alerts about a booking', () => {
  beforeEach(() => nct.updateNct(vehicleId, id, booking));

  it('say the test is booked, in the date format from settings', async () => {
    expect(await alerts()).toEqual([
      'NCT certificate record expired 8 days ago, test booked for 14/01/2027'
    ]);
    await updateAppConfig([{ key: 'dateFormat', value: 'MM/dd/yyyy' }]);
    expect((await alerts())[0]).toContain('01/14/2027');
    await updateAppConfig([{ key: 'dateFormat', value: 'dd/MM/yyyy' }]);
  });

  it('remind the day before and on the day', async () => {
    on('2027-01-12');
    expect(await alerts()).toHaveLength(1);
    on('2027-01-13');
    expect(await alerts()).toContain('NCT test tomorrow at 10:30, Deansgrange');
    on('2027-01-14');
    expect(await alerts()).toContain('NCT test today at 10:30, Deansgrange');
  });

  it('ask for the result once the day has passed', async () => {
    on('2027-01-15');
    expect(await alerts()).toEqual([
      'NCT certificate record expired 24 days ago, test on 14/01/2027 has no result yet'
    ]);
  });

  it('remind about the test when the certificate is far from expiring', async () => {
    await nct.updateNct(vehicleId, id, { expiryDate: '2027-12-22', bookedTime: null });
    on('2027-01-13');
    expect(await alerts()).toEqual(['NCT test tomorrow, Deansgrange']);
  });
});
