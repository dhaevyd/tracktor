import type { PollutionCertificate } from '$lib/domain';
import { apiClient } from '$lib/helper/api.helper';
import type { ApiResponse } from '$lib/response';
import { vehicleStore } from './vehicle.svelte';
import { untrack } from 'svelte';

class PuccStore {
  pollutionCerts = $state<PollutionCertificate[]>();
  vehicleId = $derived<string | undefined>(vehicleStore.selectedId);
  selectedId = $state<string>();
  processing = $state(false);
  openSheet = $state(false);
  editMode = $state(false);
  error = $state<string>();

  loadedFor = $state<string>();

  refreshPuccs = async () => {
    const vehicleId = vehicleStore.selectedId;
    if (!vehicleId) return;
    if (untrack(() => this.loadedFor) !== vehicleId) {
      this.pollutionCerts = undefined;
      this.loadedFor = undefined;
      this.error = undefined;
    }

    this.processing = true;
    try {
      const { data: res } = await apiClient.get<ApiResponse>(`/vehicles/${vehicleId}/pucc`);
      if (vehicleStore.selectedId !== vehicleId) return;
      this.pollutionCerts = res.data;
      this.loadedFor = vehicleId;
      this.error = undefined;
    } catch {
      if (vehicleStore.selectedId === vehicleId) this.error = 'Failed to fetch PUCCs';
    } finally {
      this.processing = false;
    }
  };

  openForm = (state: boolean, id?: string | null, vehicleId?: string) => {
    this.openSheet = state;
    if (id) {
      this.selectedId = id;
      this.vehicleId = vehicleId;
      this.editMode = true;
    }
  };
}

export const puccStore = new PuccStore();
