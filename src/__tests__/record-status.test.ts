// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { Configs } from '$lib/domain/config';
import { rawConfigToFormData } from '$lib/helper/config.helper';
import { createSettingsConfigSchema } from '$lib/helper/settings-form.helper';
import * as schema from '$server/db/schema';

const dir = mkdtempSync(path.join(tmpdir(), 'tracktor-status-'));
const db = drizzle({
  connection: { url: `file:${path.join(dir, 't.db')}` },
  casing: 'snake_case',
  schema
});

vi.mock('$server/db', () => ({ db }));
vi.mock('$server/db/index', () => ({ db }));

const roadTax = await import('$server/services/roadTaxService');
const nct = await import('$server/services/nctService');
const pucc = await import('$server/services/pollutionCertificateService');
const insurance = await import('$server/services/insuranceService');
const vehicles = await import('$server/services/vehicleService');
const { updateAppConfig } = await import('$server/services/configService');
const { getNotifications } = await import('$server/services/notificationService');

const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e172';

afterAll(() => rmSync(dir, { recursive: true, force: true }));
beforeAll(() => migrate(db, { migrationsFolder: 'migrations' }));

describe('completed and pending records', () => {
  beforeAll(async () => {
    await db
      .insert(schema.vehicleTable)
      .values({ id: vehicleId, make: 'Test', model: 'Car', year: 2020 });
  });

  it('marks road tax completed without changing the rest of the record', async () => {
    const added = await roadTax.addRoadTax(vehicleId, {
      renewalDate: '2026-01-01',
      expiryDate: '2026-12-31',
      amountPaid: 390,
      attachmentPath: 'disc.pdf'
    });
    expect(added.data!.isCompleted).toBe(false);
    const updated = await roadTax.updateRoadTax(vehicleId, added.data!.id!, { isCompleted: true });
    expect(updated.data).toMatchObject({
      isCompleted: true,
      amountPaid: 390,
      attachmentPath: 'disc.pdf'
    });
  });

  it('keeps an NCT booking as pending, and drops a completed NCT from current', async () => {
    const added = await nct.addNct(vehicleId, {
      testDate: '2026-01-01',
      expiryDate: '2099-01-01',
      result: 'pass'
    });
    const id = added.data!.id;
    const pending = await nct.updateNct(vehicleId, id, { renewalStatus: 'pending' });
    expect(pending.data).toMatchObject({ renewalStatus: 'pending', result: 'pass' });
    expect((await nct.getCurrentNct(vehicleId)).data?.id).toBe(id);

    await nct.updateNct(vehicleId, id, { renewalStatus: 'completed' });
    expect((await nct.getCurrentNct(vehicleId)).data).toBeNull();
  });
});

describe('alerts for certificates', () => {
  const id = '41a76900-9018-4d15-8b98-17c9dbf6e173';
  const types = async () =>
    ((await getNotifications(id)).data as { type: string }[]).map((item) => item.type).sort();
  const dates = { issued: '2020-01-01', expired: '2021-01-01' };
  const ids = { insurance: '', nct: '', pucc: '', roadTax: '' };

  beforeAll(async () => {
    await db
      .insert(schema.vehicleTable)
      .values({ id, make: 'Test', model: 'Tractor', year: 2020, customFields: '{"a":"b"}' });
    const recurring = { recurrenceType: 'none' as const, recurrenceInterval: 1 };
    const rest = { ...recurring, notes: null, attachment: null };
    ids.pucc = (
      await pucc.addPollutionCertificate(id, {
        ...rest,
        certificateNumber: 'P1',
        issueDate: dates.issued,
        expiryDate: dates.expired,
        testingCenter: 'Centre'
      })
    ).data.id;
    ids.insurance = (
      await insurance.addInsurance(id, {
        ...rest,
        provider: 'Provider',
        policyNumber: 'I1',
        startDate: dates.issued,
        endDate: dates.expired,
        cost: 1
      })
    ).data.id;
    ids.nct = (
      await nct.addNct(id, { testDate: dates.issued, expiryDate: dates.expired, result: 'pass' })
    ).data!.id!;
    ids.roadTax = (
      await roadTax.addRoadTax(id, {
        renewalDate: dates.issued,
        expiryDate: dates.expired,
        amountPaid: 1
      })
    ).data!.id!;
  });

  it('are sent while the records are open', async () => {
    expect(await types()).toEqual(['insurance', 'nct', 'pollution', 'roadTax']);
  });

  it('call the inspection what the owner calls it, and NCT when left blank', async () => {
    const message = async () =>
      ((await getNotifications(id)).data as { type: string; message: string }[]).find(
        (item) => item.type === 'nct'
      )?.message;
    expect(await message()).toContain('NCT certificate');
    await updateAppConfig([{ key: 'inspectionName', value: 'MOT' }]);
    expect(await message()).toContain('MOT certificate');
    await updateAppConfig([{ key: 'inspectionName', value: '' }]);
    expect(await message()).toContain('NCT certificate');
  });

  it('stop for tabs the vehicle does not have, and for tabs switched off for everyone', async () => {
    await vehicles.setHiddenFeatures(id, ['featureNct', 'featureInsurance']);
    expect(await types()).toEqual(['pollution', 'roadTax']);
    await updateAppConfig([{ key: 'featurePucc', value: 'false' }]);
    expect(await types()).toEqual(['roadTax']);

    await updateAppConfig([{ key: 'featurePucc', value: 'true' }]);
    await vehicles.setHiddenFeatures(id, []);
    expect(await types()).toHaveLength(4);
  });

  it('stop when a record is marked completed', async () => {
    await pucc.markPollutionCertificateCompleted(ids.pucc, true);
    expect(await types()).toEqual(['insurance', 'nct', 'roadTax']);
    await insurance.markInsuranceCompleted(ids.insurance, true);
    await nct.updateNct(id, ids.nct, { renewalStatus: 'completed' });
    await roadTax.updateRoadTax(id, ids.roadTax, { isCompleted: true });
    expect(await types()).toEqual([]);
  });

  it('editing a vehicle leaves its tabs alone, and choosing tabs leaves the vehicle alone', async () => {
    await vehicles.setHiddenFeatures(id, ['featureNct']);
    const { data: vehicle } = await vehicles.getVehicleById(id);
    await vehicles.updateVehicle(id, { ...vehicle, model: 'Digger', hiddenFeatures: [] });
    const { data: after } = await vehicles.getVehicleById(id);
    expect(after).toMatchObject({
      model: 'Digger',
      hiddenFeatures: ['featureNct'],
      customFields: { a: 'b' }
    });
  });
});

it('gives a new install settings that its own settings form accepts', async () => {
  const stored = await db.select().from(schema.configTable);
  const configs = stored.map(({ key, value }) => ({ key, value: value ?? '' }));
  const parsed = createSettingsConfigSchema(
    () => ({ valid: true }),
    () => true
  ).safeParse(rawConfigToFormData(configs, {} as Configs));
  expect(parsed.error?.issues ?? []).toEqual([]);
});

it('keeps the inspection name short enough for a tab', () => {
  const { inspectionName } = createSettingsConfigSchema(
    () => ({ valid: true }),
    () => true
  ).shape;
  expect(inspectionName.parse(' TÜV ')).toBe('TÜV');
  expect(inspectionName.safeParse('x'.repeat(21)).success).toBe(false);
});
