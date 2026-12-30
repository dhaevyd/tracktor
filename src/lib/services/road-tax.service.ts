import type { Response } from '$lib/domain';
import type { RoadTax } from '$lib/domain/road-tax';
import { apiClient } from '$lib/helper/api.helper';

import { uploadFile } from './file.service';

export async function saveRoadTax(roadTax: RoadTax): Promise<Response<RoadTax>> {
  const response: Response<RoadTax> = { status: 'OK' };

  try {
    const path = `/vehicles/${roadTax.vehicleId}/road-tax${roadTax.id ? `/${roadTax.id}` : ''}`;
    const result = roadTax.id
      ? await apiClient.put(path, roadTax)
      : await apiClient.post(path, roadTax);
    response.data = result.data;
  } catch (error: any) {
    response.status = 'ERROR';
    response.error = error.response?.data?.message || 'Failed to save road tax record.';
  }

  return response;
}

export async function saveRoadTaxWithAttachment(
  roadTax: RoadTax,
  attachment?: File,
  removeExisting = false
): Promise<Response<RoadTax>> {
  if (attachment) {
    try {
      const upload = await uploadFile(attachment);
      roadTax.attachmentPath = upload.data.filename || null;
    } catch (error: any) {
      return {
        status: 'ERROR',
        error: error.response?.data?.message || 'Failed to upload attachment'
      };
    }
  } else if (removeExisting) {
    roadTax.attachmentPath = null;
  } else if (roadTax.id) {
    const { attachmentPath: _, ...withoutAttachment } = roadTax;
    return saveRoadTax(withoutAttachment as RoadTax);
  }

  return saveRoadTax(roadTax);
}

export async function setRoadTaxCompleted(
  roadTax: RoadTax,
  isCompleted: boolean
): Promise<Response<RoadTax>> {
  try {
    const result = await apiClient.put(`/vehicles/${roadTax.vehicleId}/road-tax/${roadTax.id}`, {
      isCompleted
    });
    return { status: 'OK', data: result.data };
  } catch (error: any) {
    return { status: 'ERROR', error: error.response?.data?.message };
  }
}

export async function deleteRoadTax(roadTax: RoadTax): Promise<Response<{ id: string }>> {
  const response: Response<{ id: string }> = { status: 'OK' };

  try {
    const result = await apiClient.delete(`/vehicles/${roadTax.vehicleId}/road-tax/${roadTax.id}`);
    response.data = result.data;
  } catch (error: any) {
    response.status = 'ERROR';
    response.error = error.response?.data?.message || 'Failed to delete road tax record.';
  }

  return response;
}
