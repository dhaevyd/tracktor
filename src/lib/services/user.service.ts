import type { AssignableRole, Role } from '$lib/domain/roles';
import { apiClient } from '$lib/helper/api.helper';
import type { ApiResponse } from '$lib/response';

export type ManagedUser = { id: string; username: string; role: Role; vehicleIds: string[] };

const failure = (error: unknown) => {
  const reply = error as { response?: { data?: { message?: string } }; message?: string };
  return reply.response?.data?.message || reply.message || String(error);
};

export const listUsers = async (): Promise<ManagedUser[]> => {
  const { data } = await apiClient.get<ApiResponse>('/users');
  return data.data;
};

/** Each returns an error message, or null when it worked. */
const attempt = async (request: () => Promise<unknown>): Promise<string | null> => {
  try {
    await request();
    return null;
  } catch (error) {
    return failure(error);
  }
};

export const addUser = (user: {
  username: string;
  password: string;
  role: AssignableRole;
  vehicleIds: string[];
}) => attempt(() => apiClient.post('/users', user));

export const updateUser = (
  id: string,
  changes: { role?: AssignableRole; vehicleIds?: string[]; password?: string }
) => attempt(() => apiClient.put(`/users/${id}`, changes));

export const deleteUser = (id: string) => attempt(() => apiClient.delete(`/users/${id}`));
