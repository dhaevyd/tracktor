import type { RequestHandler } from './$types';
import { json, error } from '@sveltejs/kit';
import { isOptionalFeature } from '$lib/domain/features';
import * as vehicleService from '$server/services/vehicleService';
import { withRouteErrorHandling } from '$server/utils/route-handler';

export const GET: RequestHandler = async (event) => {
  return withRouteErrorHandling('Vehicle GET error:', async () => {
    const { id } = event.params;

    if (!id) {
      throw error(400, 'Vehicle ID is required');
    }

    const result = await vehicleService.getVehicleById(id);
    return json(result);
  });
};

/** Admins only (see accessService): which tabs this vehicle has. */
export const PATCH: RequestHandler = async (event) => {
  return withRouteErrorHandling('Vehicle PATCH error:', async () => {
    const { hiddenFeatures } = event.locals.requestBody || (await event.request.json());

    if (!Array.isArray(hiddenFeatures) || !hiddenFeatures.every(isOptionalFeature)) {
      throw error(400, 'hiddenFeatures must be a list of tabs that can be switched off');
    }

    return json(await vehicleService.setHiddenFeatures(event.params.id, hiddenFeatures));
  });
};

export const DELETE: RequestHandler = async (event) => {
  return withRouteErrorHandling('Vehicle DELETE error:', async () => {
    const { id } = event.params;

    if (!id) {
      throw error(400, 'Vehicle ID is required');
    }

    const result = await vehicleService.deleteVehicle(id);
    return json(result);
  });
};
