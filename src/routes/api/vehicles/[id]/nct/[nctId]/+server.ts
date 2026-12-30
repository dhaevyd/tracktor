import { error, json } from '@sveltejs/kit';

import * as nctService from '$server/services/nctService';
import { withRouteErrorHandling } from '$server/utils/route-handler';

import type { RequestHandler } from './$types';

function requireIds(params: Partial<Record<'id' | 'nctId', string>>) {
  if (!params.id || !params.nctId) {
    throw error(400, 'Vehicle ID and NCT ID are required');
  }
  return { vehicleId: params.id, nctId: params.nctId };
}

export const GET: RequestHandler = async (event) =>
  withRouteErrorHandling('NCT GET error:', async () => {
    const { vehicleId, nctId } = requireIds(event.params);
    return json(await nctService.getNctById(vehicleId, nctId));
  });

export const PUT: RequestHandler = async (event) =>
  withRouteErrorHandling('NCT PUT error:', async () => {
    const { vehicleId, nctId } = requireIds(event.params);
    const body = event.locals.requestBody || (await event.request.json());
    return json(await nctService.updateNct(vehicleId, nctId, body));
  });

export const DELETE: RequestHandler = async (event) =>
  withRouteErrorHandling('NCT DELETE error:', async () => {
    const { vehicleId, nctId } = requireIds(event.params);
    return json(await nctService.deleteNct(vehicleId, nctId));
  });
