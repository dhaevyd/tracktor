import { and, eq, lte } from 'drizzle-orm';

import { nctRecordSchema, nctSchema, NO_BOOKING, type Nct } from '$lib/domain/nct';
import type { ApiResponse } from '$lib/response';
import { db } from '$server/db/index';
import { nctTable } from '$server/db/schema/nct';
import { AppError, Status } from '$server/exceptions/AppError';
import { validateVehicleExists } from '$server/utils/serviceUtils';

import { createSuccessResponse, requireRecord } from './service-response.helper';

type NctRecord = typeof nctTable.$inferSelect;

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
  return typeof value === 'object' && value !== null ? (value as UnknownRecord) : {};
}

function withoutUndefined(value: UnknownRecord): UnknownRecord {
  return Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined));
}

function toMutation(record: Nct) {
  const { id: _, vehicleId: __, ...mutation } = record;
  return mutation.renewalStatus === 'booked' ? mutation : { ...mutation, ...NO_BOOKING };
}

function newestFirst(records: NctRecord[]): NctRecord[] {
  return [...records].sort((left, right) => right.testDate.localeCompare(left.testDate));
}

async function findVehicleNct(vehicleId: string, id: string): Promise<NctRecord> {
  return requireRecord(
    await db.query.nctTable.findFirst({
      where: (records, { and, eq }) => and(eq(records.vehicleId, vehicleId), eq(records.id, id))
    }),
    `No NCT found for id: ${id}`
  );
}

export const addNct = async (
  vehicleId: string,
  data: unknown,
  createdBy: string | null = null
): Promise<ApiResponse<NctRecord>> => {
  await validateVehicleExists(vehicleId);
  const parsed = nctSchema.parse({ ...asRecord(data), id: null, vehicleId });
  const [created] = await db
    .insert(nctTable)
    .values({ ...toMutation(parsed), vehicleId, createdBy })
    .returning();

  // A fail uses up the booking it came from, and the certificate still needs a new test.
  if (parsed.result === 'fail') {
    await db
      .update(nctTable)
      .set({ renewalStatus: 'pending', ...NO_BOOKING })
      .where(
        and(
          eq(nctTable.vehicleId, vehicleId),
          eq(nctTable.renewalStatus, 'booked'),
          lte(nctTable.bookedDate, parsed.testDate)
        )
      );
  }

  return createSuccessResponse(created, 'NCT record added successfully.');
};

export const getNcts = async (vehicleId: string): Promise<ApiResponse<NctRecord[]>> => {
  await validateVehicleExists(vehicleId);
  const records = await db.query.nctTable.findMany({
    where: (records, { eq }) => eq(records.vehicleId, vehicleId),
    orderBy: (records, { desc }) => [desc(records.testDate)]
  });

  return createSuccessResponse(newestFirst(records));
};

export const getCurrentNct = async (
  vehicleId: string,
  today = new Date()
): Promise<ApiResponse<NctRecord | null>> => {
  const history = (await getNcts(vehicleId)).data ?? [];
  const todayDate = today.toISOString().slice(0, 10);
  const current = history.find(
    (record) =>
      record.renewalStatus !== 'completed' &&
      (record.result === 'pass' || record.result === 'conditional') &&
      record.expiryDate >= todayDate
  );

  return createSuccessResponse(current ?? null);
};

export const getNctById = async (
  vehicleId: string,
  id: string
): Promise<ApiResponse<NctRecord>> => {
  await validateVehicleExists(vehicleId);
  return createSuccessResponse(await findVehicleNct(vehicleId, id));
};

export const updateNct = async (
  vehicleId: string,
  id: string,
  data: unknown
): Promise<ApiResponse<NctRecord>> => {
  await validateVehicleExists(vehicleId);
  const existing = await findVehicleNct(vehicleId, id);
  const changes = withoutUndefined(asRecord(data));
  const dated = (['testDate', 'expiryDate', 'result'] as const).some(
    (key) => key in changes && changes[key] !== existing[key]
  );
  const parsed = (dated ? nctSchema : nctRecordSchema).parse({
    ...existing,
    ...changes,
    id,
    vehicleId
  });
  const [updated] = await db
    .update(nctTable)
    .set(toMutation(parsed))
    .where(and(eq(nctTable.vehicleId, vehicleId), eq(nctTable.id, id)))
    .returning();

  return createSuccessResponse(updated, 'NCT record updated successfully.');
};

export const deleteNct = async (
  vehicleId: string,
  id: string
): Promise<ApiResponse<{ id: string }>> => {
  await validateVehicleExists(vehicleId);
  await findVehicleNct(vehicleId, id);
  const result = await db
    .delete(nctTable)
    .where(and(eq(nctTable.vehicleId, vehicleId), eq(nctTable.id, id)))
    .execute();

  if (result.rowsAffected === 0) {
    throw new AppError(`No NCT found for id: ${id}`, Status.NOT_FOUND);
  }

  return createSuccessResponse({ id }, 'NCT record deleted successfully.');
};
