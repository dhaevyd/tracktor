import { strToU8, zipSync } from 'fflate';
import { beforeEach, describe, expect, it } from 'vitest';
import { planAlerts } from '$lib/mobile/alerts';
import {
  BackupError,
  createBackup,
  importWebExport,
  restoreBackup
} from '$lib/mobile/backend/backup';
import { collectDue } from '$lib/mobile/backend/due';
import { addVehicle, call, failWritesAfter, files, freshPhone } from './harness';

beforeEach(() => freshPhone());

async function filledPhone() {
  const form = new FormData();
  form.append('file', new File(['receipt'], 'r.txt'));
  const attachment = (await call('POST', '/files', form)).data.data.filename;
  const vehicleId = await addVehicle();
  const post = (route: string, body: object) =>
    call('POST', `/vehicles/${vehicleId}/${route}`, { id: null, vehicleId, ...body });
  await post('fuel-logs', {
    date: '2026-05-01',
    odometer: 1500,
    fuelAmount: 30,
    cost: 55,
    filled: true,
    missedLast: false,
    notes: null,
    attachment
  });
  await post('road-tax', { renewalDate: '2026-05-01', expiryDate: '2027-05-01', amountPaid: 2 });
  return { vehicleId, attachment };
}

const snapshot = async (vehicleId: string) => ({
  vehicles: (await call('GET', '/vehicles')).data.data.map((v: any) => v.id),
  fuel: (await call('GET', `/vehicles/${vehicleId}/fuel-logs`)).data.data,
  files: [...files.keys()]
});

const problem = (p: Promise<unknown>) =>
  p.then(
    () => 'no error',
    (e) => (e instanceof BackupError ? e.problem : String(e))
  );

/** A backup with a correct checksum for every entry, as `createBackup` writes it. */
async function pack(entries: Record<string, Uint8Array>) {
  const sums: Record<string, string> = {};
  for (const [path, content] of Object.entries(entries)) {
    const digest = await crypto.subtle.digest('SHA-256', content as BufferSource);
    sums[path] = Buffer.from(digest).toString('hex');
  }
  const manifest = JSON.stringify({ app: 'glovebox', format: 1, sums });
  return zipSync({ 'manifest.json': strToU8(manifest), ...entries });
}

describe('backup', () => {
  it.each([undefined, 'secret'])(
    'brings back records and files (password %s)',
    async (password) => {
      const { vehicleId } = await filledPhone();
      const before = await snapshot(vehicleId);
      const backup = await createBackup(password);

      await freshPhone();
      await addVehicle({ make: 'Other' });
      await restoreBackup(backup, password);

      expect(await snapshot(vehicleId)).toEqual(before);
    }
  );

  it('changes nothing when the file is wrong', async () => {
    const { vehicleId } = await filledPhone();
    const before = await snapshot(vehicleId);
    const sealed = await createBackup('secret');
    const manifest = strToU8('{"app":"glovebox","format":1}');
    const tables = (extra: object) =>
      strToU8(
        JSON.stringify({
          vehicles: [],
          fuelLogs: [],
          maintenanceLogs: [],
          insurances: [],
          puccs: [],
          reminders: [],
          notifications: [],
          roadTaxes: [],
          ncts: [],
          tyres: [],
          configs: [],
          ...extra
        })
      );

    expect(await problem(restoreBackup(strToU8('not a zip')))).toBe('not-a-backup');
    expect(await problem(restoreBackup(sealed))).toBe('needs-password');
    expect(await problem(restoreBackup(sealed, 'nope'))).toBe('wrong-password');
    expect(
      await problem(
        restoreBackup(zipSync({ 'manifest.json': strToU8('{"app":"glovebox","format":9}') }))
      )
    ).toBe('newer-version');
    expect(await problem(restoreBackup(zipSync({ 'manifest.json': manifest })))).toBe('damaged');
    // Readable, but the rows cannot be written: must roll back, files included.
    const bad = await pack({
      'data.json': tables({
        fuelLogs: [
          { id: 'x', vehicleId: 'nobody', date: 'd', cost: 1, filled: true, missedLast: false }
        ]
      }),
      'files/new.txt': strToU8('new')
    });
    expect(await problem(restoreBackup(bad))).toBe('damaged');
    const escaping = await pack({
      'data.json': tables({}),
      'files/../../evil': strToU8('x')
    });
    expect(await problem(restoreBackup(escaping))).toBe('damaged');

    expect(await snapshot(vehicleId)).toEqual(before);
  });

  it('refuses a backup with a single changed byte', async () => {
    const { vehicleId } = await filledPhone();
    const before = await snapshot(vehicleId);
    const backup = await createBackup();
    const at = Buffer.from(backup).indexOf('receipt');
    expect(at).toBeGreaterThan(0);
    backup[at] ^= 1;
    expect(await problem(restoreBackup(backup))).toBe('damaged');
    expect(await snapshot(vehicleId)).toEqual(before);
  });

  it('changes nothing when the phone fills up half way', async () => {
    const { vehicleId } = await filledPhone();
    const form = new FormData();
    form.append('file', new File(['second'], 's.txt'));
    await call('POST', '/files', form);
    const backup = await createBackup();

    await freshPhone();
    await addVehicle({ make: 'Kept' });
    failWritesAfter(1);
    expect(await problem(restoreBackup(backup))).not.toBe('no error');
    expect([...files.keys()]).toEqual([]);
    expect((await call('GET', '/vehicles')).data.data).toHaveLength(1);
    expect((await call('GET', `/vehicles/${vehicleId}/fuel-logs`)).data.data ?? []).toEqual([]);
  });

  it.each([false, true])('imports the web app’s export (encrypted %s)', async (encrypted) => {
    const { vehicleId } = await filledPhone();
    const attached = [...files.keys()];
    const exported = (await call('POST', '/data/export', { encrypt: encrypted, password: 'pw' }))
      .data.data;
    exported.data = encrypted
      ? exported.data
      : { ...exported.data, users: [{ id: 'u', username: 'x', passwordHash: 'y' }] };

    await freshPhone();
    await importWebExport(JSON.stringify(exported), encrypted ? 'pw' : undefined);

    expect([...files.keys()]).toEqual(attached);
    expect((await call('GET', `/vehicles/${vehicleId}/fuel-logs`)).data.data).toHaveLength(1);
    expect((await call('GET', `/vehicles/${vehicleId}/road-tax`)).data.data).toHaveLength(1);
  });

  it('rejects something that is not an export', async () => {
    expect(await problem(importWebExport('hello'))).toBe('not-a-backup');
    expect(await problem(importWebExport('{"data":{}}'))).toBe('not-a-backup');
  });
});

describe('phone notifications', () => {
  const item = { key: 'nct:1', title: 'NCT', vehicle: '181-D-1', due: '2027-03-31' };

  it('come 30 days before, 7 days before and on the day, at 9', () => {
    const alerts = planAlerts([item], new Date(2027, 0, 1));
    expect(
      alerts.map((a) => [a.daysBefore, a.at.getMonth() + 1, a.at.getDate(), a.at.getHours()])
    ).toEqual([
      [30, 3, 1, 9],
      [7, 3, 24, 9],
      [0, 3, 31, 9]
    ]);
    expect(new Set(alerts.map((a) => a.id)).size).toBe(3);
    expect(alerts.every((a) => a.id > 0 && a.id < 2 ** 31)).toBe(true);
  });

  it('skip moments already past and unreadable dates', () => {
    expect(planAlerts([item], new Date(2027, 2, 24, 10))).toHaveLength(1);
    expect(planAlerts([item], new Date(2027, 3, 2))).toEqual([]);
    expect(planAlerts([{ ...item, due: 'soon' }], new Date(2027, 0, 1))).toEqual([]);
  });

  it('cover what is still open on the phone', async () => {
    const { vehicleId } = await filledPhone();
    const labels = {
      insurance: 'I',
      roadTax: 'Road tax',
      pollution: 'P',
      reminder: 'R',
      nctTest: (name: string, details: string) => `${name} test ${details}`
    };
    expect(await collectDue(labels)).toMatchObject([
      { title: 'Road tax', vehicle: '181-D-12345', due: '2027-05-01' }
    ]);
    const [record] = (await call('GET', `/vehicles/${vehicleId}/road-tax`)).data.data;
    await call('PUT', `/vehicles/${vehicleId}/road-tax/${record.id}`, {
      ...record,
      isCompleted: true
    });
    expect(await collectDue(labels)).toEqual([]);

    await call('POST', `/vehicles/${vehicleId}/nct`, {
      testDate: '2026-04-01',
      expiryDate: '2027-04-01',
      result: 'pass'
    });
    expect(await collectDue(labels)).toMatchObject([{ title: 'NCT' }]);
    await call('PUT', '/config', [{ key: 'inspectionName', value: 'MOT' }]);
    expect(await collectDue(labels)).toMatchObject([{ title: 'MOT' }]);

    const [nct] = (await call('GET', `/vehicles/${vehicleId}/nct`)).data.data;
    await call('PUT', `/vehicles/${vehicleId}/nct/${nct.id}`, {
      renewalStatus: 'booked',
      bookedDate: '2027-03-20',
      bookedTime: '10:30'
    });
    const due = await collectDue(labels);
    expect(due).toMatchObject([{ title: 'MOT' }, { title: 'MOT test 10:30', due: '2027-03-20' }]);
    const test = planAlerts(due.slice(1), new Date(2027, 0, 1));
    expect(test.map((alert) => [alert.daysBefore, alert.at.getDate()])).toEqual([
      [1, 19],
      [0, 20]
    ]);
  });
});
