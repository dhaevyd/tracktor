import type { Response } from '$lib/domain';
import { apiClient } from '$lib/helper/api.helper';

export async function uploadVehicleTyreHealthImage(
  vehicleId: string,
  file: File
): Promise<Response<{ tyreHealthImage: string }>> {
  const result: Response<{ tyreHealthImage: string }> = { status: 'OK' };
  try {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post(`/vehicles/${vehicleId}/tyre-health-image`, formData);
    result.data = response.data.data;
  } catch (error: any) {
    result.status = 'ERROR';
    result.error = error.response?.data?.message || 'Failed to upload tyre health image.';
  }
  return result;
}

export async function resetVehicleTyreHealthImage(
  vehicleId: string
): Promise<Response<{ tyreHealthImage: null }>> {
  const result: Response<{ tyreHealthImage: null }> = { status: 'OK' };
  try {
    const response = await apiClient.delete(`/vehicles/${vehicleId}/tyre-health-image`);
    result.data = response.data.data;
  } catch (error: any) {
    result.status = 'ERROR';
    result.error = error.response?.data?.message || 'Failed to restore the default image.';
  }
  return result;
}
