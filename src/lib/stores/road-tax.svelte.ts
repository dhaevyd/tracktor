import type { RoadTax } from '$lib/domain/road-tax';
import { apiClient } from '$lib/helper/api.helper';
import type { ApiResponse } from '$lib/response';

import { untrack } from 'svelte';
import { vehicleStore } from './vehicle.svelte';

class RoadTaxStore {
  roadTaxes = $state<RoadTax[]>([]);
  processing = $state(false);
  error = $state<string>();
  loadedFor = $state<string>();

  refreshRoadTaxes = async () => {
    const vehicleId = vehicleStore.selectedId;
    if (!vehicleId) return;
    if (untrack(() => this.loadedFor) !== vehicleId) {
      this.roadTaxes = [];
      this.loadedFor = undefined;
      this.error = undefined;
    }

    this.processing = true;
    try {
      const { data: response } = await apiClient.get<ApiResponse<RoadTax[]>>(
        `/vehicles/${vehicleId}/road-tax`
      );
      if (vehicleStore.selectedId !== vehicleId) return;
      this.roadTaxes = response.data ?? [];
      this.loadedFor = vehicleId;
      this.error = undefined;
    } catch {
      if (vehicleStore.selectedId === vehicleId) this.error = 'Failed to fetch road tax history';
    } finally {
      this.processing = false;
    }
  };
}

export const roadTaxStore = new RoadTaxStore();
