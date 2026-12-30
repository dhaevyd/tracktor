import type { Response } from '$lib/domain';
import type { Tyre } from '$lib/domain/tyre';
import { apiClient } from '$lib/helper/api.helper';
import type { ApiResponse } from '$lib/response';

export type TyreReplacement = {
  replacementDate: string;
  replacementOdometer: number;
  replacementReason: string;
  newTyre: Omit<
    Tyre,
    'id' | 'vehicleId' | 'status' | 'replacementDate' | 'replacementOdometer' | 'replacementReason'
  > & {
    id?: null;
    vehicleId?: string;
    position?: Tyre['position'];
  };
};

export type TyreReplacementResult = {
  replaced: Tyre;
  active: Tyre;
};

function errorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return fallback;
}

export const getTyres = async (vehicleId: string): Promise<Response<Tyre[]>> => {
  try {
    const response = await apiClient.get<ApiResponse<Tyre[]>>(`/vehicles/${vehicleId}/tyres`);
    return { status: 'OK', data: response.data.data ?? [] };
  } catch (err) {
    return { status: 'ERROR', error: errorMessage(err, 'Failed to fetch tyres.') };
  }
};

export const saveTyre = async (tyre: Tyre): Promise<Response<Tyre>> => {
  try {
    const url = tyre.id
      ? `/vehicles/${tyre.vehicleId}/tyres/${tyre.id}`
      : `/vehicles/${tyre.vehicleId}/tyres`;
    const response = tyre.id
      ? await apiClient.put<ApiResponse<Tyre>>(url, tyre)
      : await apiClient.post<ApiResponse<Tyre>>(url, tyre);
    return { status: 'OK', data: response.data.data };
  } catch (err) {
    return { status: 'ERROR', error: errorMessage(err, 'Failed to save tyre.') };
  }
};

export const deleteTyre = async (tyre: Tyre): Promise<Response<string>> => {
  try {
    await apiClient.delete<ApiResponse<{ id: string }>>(
      `/vehicles/${tyre.vehicleId}/tyres/${tyre.id}`
    );
    return { status: 'OK', data: tyre.id ?? undefined };
  } catch (err) {
    return { status: 'ERROR', error: errorMessage(err, 'Failed to delete tyre.') };
  }
};

export const replaceTyre = async (
  vehicleId: string,
  tyreId: string,
  replacement: TyreReplacement
): Promise<Response<TyreReplacementResult>> => {
  try {
    const response = await apiClient.post<ApiResponse<TyreReplacementResult>>(
      `/vehicles/${vehicleId}/tyres/${tyreId}/replace`,
      replacement
    );
    return { status: 'OK', data: response.data.data };
  } catch (err) {
    return { status: 'ERROR', error: errorMessage(err, 'Failed to replace tyre.') };
  }
};
