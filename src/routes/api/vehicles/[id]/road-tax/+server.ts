import { error, json } from '@sveltejs/kit';

import * as roadTaxService from '$server/services/roadTaxService';
import { withRouteErrorHandling } from '$server/utils/route-handler';

import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
  return withRouteErrorHandling('Road tax GET error:', async () => {
    const { id } = event.params;

    if (!id) {
      throw error(400, 'Vehicle ID is required');
    }

    return json(await roadTaxService.getRoadTaxes(id));
  });
};

export const POST: RequestHandler = async (event) => {
  return withRouteErrorHandling('Road tax POST error:', async () => {
    const { id } = event.params;

    if (!id) {
      throw error(400, 'Vehicle ID is required');
    }

    const body = event.locals.requestBody || (await event.request.json());
    const result = await roadTaxService.addRoadTax(id, body, event.locals.user?.id);
    return json(result, { status: 201 });
  });
};
