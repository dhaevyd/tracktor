import { error, json } from '@sveltejs/kit';

import * as roadTaxService from '$server/services/roadTaxService';
import { withRouteErrorHandling } from '$server/utils/route-handler';

import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
  return withRouteErrorHandling('Road tax record GET error:', async () => {
    const { id, roadTaxId } = event.params;

    if (!id || !roadTaxId) {
      throw error(400, 'Vehicle ID and road tax ID are required');
    }

    return json(await roadTaxService.getRoadTaxById(id, roadTaxId));
  });
};

export const PUT: RequestHandler = async (event) => {
  return withRouteErrorHandling('Road tax record PUT error:', async () => {
    const { id, roadTaxId } = event.params;

    if (!id || !roadTaxId) {
      throw error(400, 'Vehicle ID and road tax ID are required');
    }

    const body = event.locals.requestBody || (await event.request.json());
    return json(await roadTaxService.updateRoadTax(id, roadTaxId, body));
  });
};

export const DELETE: RequestHandler = async (event) => {
  return withRouteErrorHandling('Road tax record DELETE error:', async () => {
    const { id, roadTaxId } = event.params;

    if (!id || !roadTaxId) {
      throw error(400, 'Vehicle ID and road tax ID are required');
    }

    return json(await roadTaxService.deleteRoadTax(id, roadTaxId));
  });
};
