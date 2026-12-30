import type { Nct } from '$lib/domain/nct';
import { apiClient } from '$lib/helper/api.helper';
import type { ApiResponse } from '$lib/response';

import { untrack } from 'svelte';
import { vehicleStore } from './vehicle.svelte';

export class NctStore {
  ncts = $state<Nct[]>([]);
  processing = $state(false);
  error = $state<string>();
  loadedFor = $state<string>();

  refreshNcts = async (): Promise<void> => {
    const vehicleId = vehicleStore.selectedId;
    if (!vehicleId) {
      this.ncts = [];
      this.error = undefined;
      this.loadedFor = undefined;
      return;
    }
    if (untrack(() => this.loadedFor) !== vehicleId) {
      this.ncts = [];
      this.loadedFor = undefined;
      this.error = undefined;
    }

    this.processing = true;
    try {
      const response = await apiClient.get<ApiResponse<Nct[]>>(`/vehicles/${vehicleId}/nct`);
      if (vehicleStore.selectedId !== vehicleId) return;
      this.loadedFor = vehicleId;
      this.ncts = response.data.data ?? [];
      this.error = undefined;
    } catch {
      if (vehicleStore.selectedId === vehicleId) this.error = 'Failed to fetch inspection records';
    } finally {
      this.processing = false;
    }
  };
}

export const nctStore = new NctStore();
