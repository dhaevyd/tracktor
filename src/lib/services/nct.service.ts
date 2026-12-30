import type { Nct, NctBooking, NctRenewalStatus } from '$lib/domain/nct';
import type { Response } from '$lib/domain';
import { apiClient } from '$lib/helper/api.helper';
import type { ApiResponse } from '$lib/response';

import { uploadFile } from './file.service';

type ErrorWithResponse = {
  response?: { data?: { message?: string } };
};

function failure<T>(error: unknown, fallback: string): Response<T> {
  const message = (error as ErrorWithResponse)?.response?.data?.message;
  return { status: 'ERROR', error: message || fallback };
}

function success<T>(response: ApiResponse<T>): Response<T> {
  return { status: 'OK', data: response.data };
}

export const getNcts = async (vehicleId: string): Promise<Response<Nct[]>> => {
  try {
    const response = await apiClient.get<ApiResponse<Nct[]>>(`/vehicles/${vehicleId}/nct`);
    return success(response.data);
  } catch (error) {
    return failure(error, 'Failed to fetch inspection records.');
  }
};

export const getCurrentNct = async (vehicleId: string): Promise<Response<Nct | null>> => {
  try {
    const response = await apiClient.get<ApiResponse<Nct | null>>(
      `/vehicles/${vehicleId}/nct?current=true`
    );
    return success(response.data);
  } catch (error) {
    return failure(error, 'Failed to fetch current inspection record.');
  }
};

export const saveNct = async (record: Nct): Promise<Response<Nct>> => {
  try {
    const url = `/vehicles/${record.vehicleId}/nct${record.id ? `/${record.id}` : ''}`;
    const response = record.id
      ? await apiClient.put<ApiResponse<Nct>>(url, record)
      : await apiClient.post<ApiResponse<Nct>>(url, record);
    return success(response.data);
  } catch (error) {
    return failure(error, 'Failed to save inspection record.');
  }
};

export const saveNctWithAttachment = async (
  record: Nct,
  attachment?: File,
  removeExisting = false
): Promise<Response<Nct>> => {
  let payload: Nct | Omit<Nct, 'attachmentPath'> = { ...record };

  if (attachment) {
    const upload = await uploadFile(attachment);
    const filename = upload.data?.filename;
    if (upload.status === 'ERROR' || !filename) {
      return { status: 'ERROR', error: upload.error || 'Failed to upload attachment' };
    }
    payload = { ...record, attachmentPath: filename };
  } else if (removeExisting) {
    payload = { ...record, attachmentPath: null };
  } else if (record.id) {
    const { attachmentPath: _, ...withoutAttachment } = record;
    payload = withoutAttachment;
  }

  return saveNct(payload as Nct);
};

export const setNctRenewalStatus = async (
  record: Nct,
  renewalStatus: NctRenewalStatus,
  booking?: NctBooking
): Promise<Response<Nct>> => {
  try {
    const response = await apiClient.put<ApiResponse<Nct>>(
      `/vehicles/${record.vehicleId}/nct/${record.id}`,
      { renewalStatus, ...booking }
    );
    return success(response.data);
  } catch (error) {
    return failure(error, '');
  }
};

export const deleteNct = async (record: Nct): Promise<Response<{ id: string }>> => {
  if (!record.id) return { status: 'ERROR', error: 'Inspection ID is required.' };

  try {
    const response = await apiClient.delete<ApiResponse<{ id: string }>>(
      `/vehicles/${record.vehicleId}/nct/${record.id}`
    );
    return success(response.data);
  } catch (error) {
    return failure(error, 'Failed to delete inspection record.');
  }
};
