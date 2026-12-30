import { error, json } from '@sveltejs/kit';

import { tyreSchema } from '$lib/domain/tyre';
import * as tyreService from '$server/services/tyreService';
import { withRouteErrorHandling } from '$server/utils/route-handler';

import type { RequestHandler } from './$types';

const updateTyreSchema = tyreSchema
  .pick({
    position: true,
    manufacturer: true,
    model: true,
    size: true,
    dotCode: true,
    manufacturedDate: true,
    fittedDate: true,
    fittedOdometer: true,
    treadDepthMm: true,
    pressureValue: true,
    pressureUnit: true,
    condition: true,
    cost: true,
    notes: true
  })
  .partial()
  .transform((changes) =>
    Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined))
  );

function requireIds(params: { id?: string; tyreId?: string }): { id: string; tyreId: string } {
  if (!params.id || !params.tyreId) {
    throw error(400, 'Vehicle ID and tyre ID are required');
  }
  return { id: params.id, tyreId: params.tyreId };
}

export const GET: RequestHandler = async (event) => {
  return withRouteErrorHandling('Tyre GET error:', async () => {
    const { id, tyreId } = requireIds(event.params);
    return json(await tyreService.getTyreById(id, tyreId));
  });
};

export const PUT: RequestHandler = async (event) => {
  return withRouteErrorHandling('Tyre PUT error:', async () => {
    const { id, tyreId } = requireIds(event.params);
    const body = event.locals.requestBody || (await event.request.json());
    updateTyreSchema.parse(body);
    return json(await tyreService.updateTyre(id, tyreId, body));
  });
};

export const DELETE: RequestHandler = async (event) => {
  return withRouteErrorHandling('Tyre DELETE error:', async () => {
    const { id, tyreId } = requireIds(event.params);
    return json(await tyreService.deleteTyre(id, tyreId));
  });
};
