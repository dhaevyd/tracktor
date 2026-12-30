import { and, desc, eq } from 'drizzle-orm';

import { roadTaxFields, roadTaxSchema, type RoadTax } from '$lib/domain/road-tax';
import type { ApiResponse } from '$lib/response';
import { roadTaxTable } from '$server/db/schema/road-tax';
import { db } from '$server/db/index';
import { validateVehicleExists } from '$server/utils/serviceUtils';

import { createSuccessResponse, requireRecord } from './service-response.helper';

type RoadTaxUpdate = Partial<Omit<RoadTax, 'id' | 'vehicleId'>>;

async function requireVehicleRoadTax(vehicleId: string, roadTaxId: string) {
  await validateVehicleExists(vehicleId);

  return requireRecord(
    await db.query.roadTaxTable.findFirst({
      where: (records, { and, eq }) =>
        and(eq(records.vehicleId, vehicleId), eq(records.id, roadTaxId))
    }),
    `No road tax record found for id: ${roadTaxId}`
  );
}

export async function addRoadTax(
  vehicleId: string,
  payload: unknown,
  createdBy: string | null = null
): Promise<ApiResponse<RoadTax>> {
  await validateVehicleExists(vehicleId);
  const parsed = roadTaxSchema.parse({ ...(payload as object), id: null, vehicleId });
  const { id: _, ...values } = parsed;
  const [created] = await db
    .insert(roadTaxTable)
    .values({ ...values, createdBy, id: undefined })
    .returning();

  return createSuccessResponse(created, 'Road tax record added successfully.');
}

export async function getRoadTaxes(vehicleId: string): Promise<ApiResponse<RoadTax[]>> {
  await validateVehicleExists(vehicleId);
  const records = await db.query.roadTaxTable.findMany({
    where: (roadTaxes, { eq }) => eq(roadTaxes.vehicleId, vehicleId),
    orderBy: (roadTaxes) => [desc(roadTaxes.renewalDate)]
  });
  const newestFirst = [...records].sort((a, b) => b.renewalDate.localeCompare(a.renewalDate));

  return createSuccessResponse(newestFirst);
}

export async function getRoadTaxById(
  vehicleId: string,
  roadTaxId: string
): Promise<ApiResponse<RoadTax>> {
  const record = await requireVehicleRoadTax(vehicleId, roadTaxId);
  return createSuccessResponse(record);
}

export async function updateRoadTax(
  vehicleId: string,
  roadTaxId: string,
  payload: RoadTaxUpdate
): Promise<ApiResponse<RoadTax>> {
  const existing = await requireVehicleRoadTax(vehicleId, roadTaxId);
  const dated = (['renewalDate', 'expiryDate'] as const).some(
    (key) => payload[key] !== undefined && payload[key] !== existing[key]
  );
  const parsed = (dated ? roadTaxSchema : roadTaxFields).parse({
    ...existing,
    ...payload,
    id: roadTaxId,
    vehicleId
  });
  const { id: _, vehicleId: __, ...changes } = parsed;
  const [updated] = await db
    .update(roadTaxTable)
    .set(changes)
    .where(and(eq(roadTaxTable.vehicleId, vehicleId), eq(roadTaxTable.id, roadTaxId)))
    .returning();

  return createSuccessResponse(updated, 'Road tax record updated successfully.');
}

export async function deleteRoadTax(
  vehicleId: string,
  roadTaxId: string
): Promise<ApiResponse<{ id: string }>> {
  await requireVehicleRoadTax(vehicleId, roadTaxId);
  const [deleted] = await db
    .delete(roadTaxTable)
    .where(and(eq(roadTaxTable.vehicleId, vehicleId), eq(roadTaxTable.id, roadTaxId)))
    .returning({ id: roadTaxTable.id });

  requireRecord(deleted, `No road tax record found for id: ${roadTaxId}`);
  return createSuccessResponse({ id: deleted.id }, 'Road tax record deleted successfully.');
}
