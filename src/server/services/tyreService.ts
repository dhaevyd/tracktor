import { and, eq } from 'drizzle-orm';
import { z } from 'zod';

import { applyTyreTreadCondition, isTyrePositionForLayout, tyreSchema } from '$lib/domain/tyre';
import type { Tyre, TyrePosition } from '$lib/domain/tyre';
import type { ApiResponse } from '$lib/response';
import { db } from '$server/db/index';
import { tyreTable } from '$server/db/schema/tyre';
import { AppError, Status } from '$server/exceptions/AppError';

import { createSuccessResponse, requireRecord } from './service-response.helper';

const replacementSchema = z.object({
  replacementDate: z.iso.date(),
  replacementOdometer: z.number().finite().nonnegative(),
  replacementReason: z.string().trim().min(1),
  newTyre: z.record(z.string(), z.unknown())
});

export type TyreReplacementPayload = z.infer<typeof replacementSchema>;

type DatabaseExecutor = Pick<typeof db, 'query' | 'insert' | 'update' | 'delete'>;

function isUniquePositionError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.message.includes('UNIQUE constraint failed') ||
      err.message.includes('tyres_vehicle_position_active_unique'))
  );
}

async function mapPositionConflict<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (err) {
    if (isUniquePositionError(err)) {
      throw new AppError('Position already has an active tyre', Status.CONFLICT);
    }
    throw err;
  }
}

async function getVehicle(executor: DatabaseExecutor, vehicleId: string) {
  return requireRecord(
    await executor.query.vehicleTable.findFirst({
      where: (vehicle, { eq }) => eq(vehicle.id, vehicleId)
    }),
    `No vehicle found for id: ${vehicleId}`
  );
}

function assertPositionForLayout(position: string, wheelLayout: 'car' | 'motorcycle'): void {
  if (!isTyrePositionForLayout(position, wheelLayout)) {
    throw new AppError(
      `Tyre position ${position} is not valid for ${wheelLayout} wheel layout`,
      Status.BAD_REQUEST
    );
  }
}

async function findActiveAtPosition(
  executor: DatabaseExecutor,
  vehicleId: string,
  position: TyrePosition
) {
  return executor.query.tyreTable.findFirst({
    where: (tyre, { and, eq }) =>
      and(eq(tyre.vehicleId, vehicleId), eq(tyre.position, position), eq(tyre.status, 'active'))
  });
}

function enforceTreadCondition(tyre: Tyre): Tyre {
  return {
    ...tyre,
    condition: applyTyreTreadCondition(tyre.treadDepthMm, tyre.condition)
  };
}

function parseActiveTyre(vehicleId: string, input: unknown, position?: TyrePosition): Tyre {
  const source = typeof input === 'object' && input !== null ? input : {};
  return enforceTreadCondition(
    tyreSchema.parse({
      ...source,
      id: null,
      vehicleId,
      ...(position ? { position } : {}),
      status: 'active',
      replacementDate: null,
      replacementOdometer: null,
      replacementReason: null
    })
  );
}

function tyreValues(tyre: Tyre) {
  const { id: _id, ...values } = tyre;
  return values;
}

export const getTyres = async (vehicleId: string): Promise<ApiResponse> => {
  await getVehicle(db, vehicleId);
  const tyres = await db.query.tyreTable.findMany({
    where: (tyre, { eq }) => eq(tyre.vehicleId, vehicleId),
    orderBy: (tyre, { desc }) => [desc(tyre.fittedDate), desc(tyre.created_at)]
  });
  return createSuccessResponse(tyres);
};

export const getTyreById = async (vehicleId: string, tyreId: string): Promise<ApiResponse> => {
  const tyre = requireRecord(
    await db.query.tyreTable.findFirst({
      where: (tyre, { and, eq }) => and(eq(tyre.vehicleId, vehicleId), eq(tyre.id, tyreId))
    }),
    `No tyre found for id: ${tyreId}`
  );
  return createSuccessResponse(tyre);
};

export const addTyre = async (
  vehicleId: string,
  input: unknown,
  createdBy: string | null = null
): Promise<ApiResponse> => {
  return mapPositionConflict(() =>
    db.transaction(async (tx) => {
      const vehicle = await getVehicle(tx, vehicleId);
      const tyre = parseActiveTyre(vehicleId, input);
      assertPositionForLayout(tyre.position, vehicle.wheelLayout);

      if (await findActiveAtPosition(tx, vehicleId, tyre.position)) {
        throw new AppError('Position already has an active tyre', Status.CONFLICT);
      }

      const [created] = await tx
        .insert(tyreTable)
        .values({ ...tyreValues(tyre), createdBy })
        .returning();
      return createSuccessResponse(created, 'Tyre added successfully.');
    })
  );
};

export const updateTyre = async (
  vehicleId: string,
  tyreId: string,
  input: unknown
): Promise<ApiResponse> => {
  return mapPositionConflict(() =>
    db.transaction(async (tx) => {
      const vehicle = await getVehicle(tx, vehicleId);
      const current = requireRecord(
        await tx.query.tyreTable.findFirst({
          where: (tyre, { and, eq }) => and(eq(tyre.vehicleId, vehicleId), eq(tyre.id, tyreId))
        }),
        `No tyre found for id: ${tyreId}`
      );
      const source = typeof input === 'object' && input !== null ? input : {};
      const parsed = enforceTreadCondition(
        tyreSchema.parse({
          ...current,
          ...source,
          id: current.id,
          vehicleId,
          status: current.status,
          replacementDate: current.replacementDate,
          replacementOdometer: current.replacementOdometer,
          replacementReason: current.replacementReason
        })
      );

      assertPositionForLayout(parsed.position, vehicle.wheelLayout);

      if (current.status === 'active' && parsed.position !== current.position) {
        const occupied = await findActiveAtPosition(tx, vehicleId, parsed.position);
        if (occupied && occupied.id !== tyreId) {
          throw new AppError('Position already has an active tyre', Status.CONFLICT);
        }
      }

      const { id: _id, vehicleId: _vehicleId, ...changes } = parsed;
      const [updated] = await tx
        .update(tyreTable)
        .set(changes)
        .where(and(eq(tyreTable.id, tyreId), eq(tyreTable.vehicleId, vehicleId)))
        .returning();
      return createSuccessResponse(updated, 'Tyre updated successfully.');
    })
  );
};

export const deleteTyre = async (vehicleId: string, tyreId: string): Promise<ApiResponse> => {
  requireRecord(
    await db.query.tyreTable.findFirst({
      where: (tyre, { and, eq }) => and(eq(tyre.vehicleId, vehicleId), eq(tyre.id, tyreId))
    }),
    `No tyre found for id: ${tyreId}`
  );

  await db
    .delete(tyreTable)
    .where(and(eq(tyreTable.id, tyreId), eq(tyreTable.vehicleId, vehicleId)));
  return createSuccessResponse({ id: tyreId }, 'Tyre deleted successfully.');
};

export const replaceTyre = async (
  vehicleId: string,
  tyreId: string,
  input: unknown,
  createdBy: string | null = null
): Promise<ApiResponse> => {
  const replacement = replacementSchema.parse(input);

  return mapPositionConflict(() =>
    db.transaction(async (tx) => {
      const vehicle = await getVehicle(tx, vehicleId);
      const current = requireRecord(
        await tx.query.tyreTable.findFirst({
          where: (tyre, { and, eq }) => and(eq(tyre.vehicleId, vehicleId), eq(tyre.id, tyreId))
        }),
        `No tyre found for id: ${tyreId}`
      );

      if (current.status !== 'active') {
        throw new AppError('Only an active tyre can be replaced', Status.CONFLICT);
      }

      assertPositionForLayout(current.position, vehicle.wheelLayout);
      const requestedPosition = replacement.newTyre.position;
      if (requestedPosition !== undefined && requestedPosition !== current.position) {
        throw new AppError('A replacement tyre must use the same position', Status.BAD_REQUEST);
      }

      const newTyre = parseActiveTyre(vehicleId, replacement.newTyre, current.position);
      assertPositionForLayout(newTyre.position, vehicle.wheelLayout);

      const [replaced] = await tx
        .update(tyreTable)
        .set({
          status: 'replaced',
          replacementDate: replacement.replacementDate,
          replacementOdometer: replacement.replacementOdometer,
          replacementReason: replacement.replacementReason
        })
        .where(
          and(
            eq(tyreTable.id, tyreId),
            eq(tyreTable.vehicleId, vehicleId),
            eq(tyreTable.status, 'active')
          )
        )
        .returning();

      if (!replaced) {
        throw new AppError('Only an active tyre can be replaced', Status.CONFLICT);
      }

      const [active] = await tx
        .insert(tyreTable)
        .values({ ...tyreValues(newTyre), createdBy })
        .returning();
      return createSuccessResponse({ replaced, active }, 'Tyre replaced successfully.');
    })
  );
};
