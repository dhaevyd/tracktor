import type { Insurance } from '$lib/domain';
import { apiClient } from '$lib/helper/api.helper';
import type { ApiResponse } from '$lib/response';
import { untrack } from 'svelte';
import { vehicleStore } from './vehicle.svelte';

class InsuranceStore {
  insurances = $state<Insurance[]>();
  processing = $state(false);
  error = $state<string>();
  /** Vehicle the current data belongs to. */
  loadedFor = $state<string>();

  refreshInsurances = () => {
    const vehicleId = vehicleStore.selectedId;
    if (!vehicleId) return;
    if (untrack(() => this.loadedFor) !== vehicleId) {
      this.insurances = undefined;
      this.loadedFor = undefined;
      this.error = undefined;
    }
    const isStale = () => vehicleStore.selectedId !== vehicleId;
    this.processing = true;
    apiClient
      .get<ApiResponse>(`/vehicles/${vehicleId}/insurance`)
      .then(({ data: res }) => {
        if (isStale()) return;
        this.loadedFor = vehicleId;
        this.insurances = res.data;
        this.error = undefined;
      })
      .catch(() => {
        if (!isStale()) this.error = 'Failed to fetch Insurances';
      })
      .finally(() => (this.processing = false));
  };
}

export const insuranceStore = new InsuranceStore();
