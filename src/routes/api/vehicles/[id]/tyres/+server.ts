import { error, json } from '@sveltejs/kit';

import { tyreSchema } from '$lib/domain/tyre';
import * as tyreService from '$server/services/tyreService';
import { withRouteErrorHandling } from '$server/utils/route-handler';

import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
  return withRouteErrorHandling('Tyres GET error:', async () => {
    const { id } = event.params;
    if (!id) throw error(400, 'Vehicle ID is required');

    return json(await tyreService.getTyres(id));
  });
};

export const POST: RequestHandler = async (event) => {
  return withRouteErrorHandling('Tyres POST error:', async () => {
    const { id } = event.params;
    if (!id) throw error(400, 'Vehicle ID is required');

    const body = event.locals.requestBody || (await event.request.json());
    const tyre = tyreSchema.parse({
      ...body,
      id: null,
      vehicleId: id,
      status: 'active',
      replacementDate: null,
      replacementOdometer: null,
      replacementReason: null
    });

    return json(await tyreService.addTyre(id, tyre, event.locals.user?.id), { status: 201 });
  });
};
