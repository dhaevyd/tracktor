import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { AppError, Status } from '$server/exceptions/AppError';

import {
  resetVehicleTyreHealthImage,
  setVehicleTyreHealthImage
} from '$server/services/vehicleTyreImageService';
import { withRouteErrorHandling } from '$server/utils/route-handler';

export const POST: RequestHandler = async (event) => {
  return withRouteErrorHandling('Vehicle tyre image upload error:', async () => {
    const { id } = event.params;
    if (!id) throw new AppError('Vehicle ID is required', Status.BAD_REQUEST);

    const contentType = event.request.headers.get('content-type');
    if (!contentType?.includes('multipart/form-data')) {
      throw new AppError('Request must be multipart/form-data', Status.BAD_REQUEST);
    }

    const formData = await event.request.formData();
    const value = formData.get('file');
    if (!(value instanceof File)) {
      throw new AppError('Image file is required', Status.BAD_REQUEST);
    }

    return json(await setVehicleTyreHealthImage(id, value));
  });
};

export const DELETE: RequestHandler = async (event) => {
  return withRouteErrorHandling('Vehicle tyre image reset error:', async () => {
    const { id } = event.params;
    if (!id) throw new AppError('Vehicle ID is required', Status.BAD_REQUEST);

    return json(await resetVehicleTyreHealthImage(id));
  });
};
