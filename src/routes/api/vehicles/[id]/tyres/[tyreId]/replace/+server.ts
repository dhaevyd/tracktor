import { error, json } from '@sveltejs/kit';

import * as tyreService from '$server/services/tyreService';
import { withRouteErrorHandling } from '$server/utils/route-handler';

import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
  return withRouteErrorHandling('Tyre replacement POST error:', async () => {
    const { id, tyreId } = event.params;
    if (!id || !tyreId) {
      throw error(400, 'Vehicle ID and tyre ID are required');
    }

    const body = event.locals.requestBody || (await event.request.json());
    return json(await tyreService.replaceTyre(id, tyreId, body, event.locals.user?.id), {
      status: 201
    });
  });
};
