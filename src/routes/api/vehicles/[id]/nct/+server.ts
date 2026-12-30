import { error, json } from '@sveltejs/kit';

import * as nctService from '$server/services/nctService';
import { withRouteErrorHandling } from '$server/utils/route-handler';

import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) =>
  withRouteErrorHandling('NCT GET error:', async () => {
    const { id } = event.params;
    if (!id) throw error(400, 'Vehicle ID is required');

    const result =
      event.url.searchParams.get('current') === 'true'
        ? await nctService.getCurrentNct(id)
        : await nctService.getNcts(id);
    return json(result);
  });

export const POST: RequestHandler = async (event) =>
  withRouteErrorHandling('NCT POST error:', async () => {
    const { id } = event.params;
    if (!id) throw error(400, 'Vehicle ID is required');

    const body = event.locals.requestBody || (await event.request.json());
    const result = await nctService.addNct(id, body, event.locals.user?.id);
    return json(result, { status: 201 });
  });
