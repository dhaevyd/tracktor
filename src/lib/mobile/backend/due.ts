/** Everything with a date that is still open, for scheduling phone notifications. */
import * as schema from '$server/db/schema/index';
import type { OptionalFeature } from '$lib/domain/features';
import { DEFAULT_INSPECTION_NAME } from '$lib/domain/config';
import { latestNct } from '$lib/domain/nct';
import type { DueItem } from '../alerts';
import { db } from './database';
import { exclusive } from './router';

export function collectDue(kinds: {
  insurance: string;
  roadTax: string;
  pollution: string;
  reminder: string;
  /** The title for a booked test, from the inspection's name and any time and place. */
  nctTest: (name: string, details: string) => string;
}): Promise<DueItem[]> {
  return exclusive(async () => {
    const vehicles = await db.select().from(schema.vehicleTable);
    const names = new Map(
      vehicles.map((v) => [v.id, v.licensePlate || `${v.make} ${v.model}`.trim()])
    );
    const configs = await db.select().from(schema.configTable);
    const labels = {
      insurance: kinds.insurance,
      roadTax: kinds.roadTax,
      pollution: kinds.pollution,
      reminder: kinds.reminder,
      nct:
        configs.find((config) => config.key === 'inspectionName')?.value || DEFAULT_INSPECTION_NAME
    };
    const off = new Set(
      configs.filter((config) => config.value === 'false').map((config) => config.key)
    );
    /** The rows of a tab, without vehicles it is switched off for. */
    const shown = <T extends { vehicleId: string }>(feature: OptionalFeature, rows: T[]) => {
      if (off.has(feature)) return [];
      const hiding = new Set(
        vehicles.filter((v) => v.hiddenFeatures.includes(feature)).map((v) => v.id)
      );
      return rows.filter((row) => !hiding.has(row.vehicleId));
    };
    const items: DueItem[] = [];
    const add = (
      kind: keyof typeof labels,
      row: { id: string; vehicleId: string },
      due: string | null | undefined,
      note?: string | null
    ) => {
      const vehicle = names.get(row.vehicleId);
      if (!due || vehicle === undefined) return;
      const title = note ? `${labels[kind]}: ${note}` : labels[kind];
      items.push({ key: `${kind}:${row.id}`, title, vehicle, due });
    };
    /** Only the newest record of its kind counts for each vehicle. */
    const newest = <T extends { vehicleId: string }>(rows: T[], by: (row: T) => string) => [
      ...new Map(
        rows.toSorted((a, b) => by(a).localeCompare(by(b))).map((row) => [row.vehicleId, row])
      ).values()
    ];

    for (const row of shown('featureInsurance', await db.select().from(schema.insuranceTable))) {
      if (!row.isCompleted) add('insurance', row, row.endDate);
    }
    const roadTaxes = shown('featureRoadTax', await db.select().from(schema.roadTaxTable));
    for (const row of newest(roadTaxes, (r) => r.expiryDate)) {
      if (!row.isCompleted) add('roadTax', row, row.expiryDate);
    }
    const ncts = shown('featureNct', await db.select().from(schema.nctTable));
    for (const id of names.keys()) {
      const row = latestNct(ncts.filter((record) => record.vehicleId === id));
      if (!row || row.renewalStatus === 'completed') continue;
      add('nct', row, row.expiryDate);
      if (!row.bookedDate) continue;
      items.push({
        key: `nct-test:${row.id}`,
        title: kinds.nctTest(
          labels.nct,
          [row.bookedTime, row.bookedCentre].filter(Boolean).join(', ')
        ),
        vehicle: names.get(id)!,
        due: row.bookedDate,
        daysBefore: [1, 0]
      });
    }
    const puccs = await db.select().from(schema.pollutionCertificateTable);
    for (const row of shown('featurePucc', puccs)) {
      if (!row.isCompleted) add('pollution', row, row.expiryDate);
    }
    for (const row of await db.select().from(schema.reminderTable)) {
      if (!row.isCompleted) add('reminder', row, row.dueDate, row.customReason || row.note);
    }
    return items;
  });
}
