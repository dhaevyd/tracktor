import { eq } from 'drizzle-orm';
import { unlink, writeFile } from 'fs/promises';

import * as schema from '$server/db/schema';
import { db } from '$server/db';
import { createSuccessResponse, requireRecord } from '$server/services/service-response.helper';
import { assertSafeUploadFilename, resolveUploadFilePath } from '$server/utils/file-route';
import {
  createTyreHealthImageFilename,
  isManagedTyreHealthImage,
  validateTyreHealthImage
} from '$server/utils/tyre-image';

async function getVehicle(vehicleId: string) {
  return requireRecord(
    await db.query.vehicleTable.findFirst({
      where: (vehicles, { eq }) => eq(vehicles.id, vehicleId)
    }),
    `No vehicle found for id : ${vehicleId}`
  );
}

async function removeManagedImage(filename: string | null | undefined): Promise<void> {
  if (!isManagedTyreHealthImage(filename)) return;
  assertSafeUploadFilename(filename);
  try {
    await unlink(resolveUploadFilePath(filename));
  } catch (error) {
    if ((error as { code?: string }).code !== 'ENOENT') throw error;
  }
}

export async function setVehicleTyreHealthImage(vehicleId: string, file: File) {
  const vehicle = await getVehicle(vehicleId);
  const { buffer, mimeType } = await validateTyreHealthImage(file);
  const filename = createTyreHealthImageFilename(vehicleId, mimeType);
  const targetPath = resolveUploadFilePath(filename);

  await writeFile(targetPath, buffer, { flag: 'wx' });

  try {
    await db
      .update(schema.vehicleTable)
      .set({ tyreHealthImage: filename })
      .where(eq(schema.vehicleTable.id, vehicleId));
  } catch (error) {
    await removeManagedImage(filename);
    throw error;
  }

  try {
    await removeManagedImage(vehicle.tyreHealthImage);
  } catch (error) {
    console.warn('Failed to remove superseded tyre health image:', error);
  }
  return createSuccessResponse(
    { tyreHealthImage: filename },
    'Tyre health image updated successfully.'
  );
}

export async function resetVehicleTyreHealthImage(vehicleId: string) {
  const vehicle = await getVehicle(vehicleId);

  if (vehicle.tyreHealthImage) {
    await db
      .update(schema.vehicleTable)
      .set({ tyreHealthImage: null })
      .where(eq(schema.vehicleTable.id, vehicleId));
    try {
      await removeManagedImage(vehicle.tyreHealthImage);
    } catch (error) {
      console.warn('Failed to remove restored tyre health image:', error);
    }
  }

  return createSuccessResponse({ tyreHealthImage: null }, 'Default tyre health image restored.');
}
