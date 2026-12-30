import type { FuelLog } from '$lib/domain';
import { apiClient } from '$lib/helper/api.helper';
import type { ApiResponse } from '$lib/response';
import { compareDesc } from 'date-fns';
import { untrack } from 'svelte';
import { vehicleStore } from './vehicle.svelte';

class FuelLogStore {
  fuelLogs = $state<FuelLog[]>();
  processing = $state(false);
  error = $state<string>();
  /** Vehicle the current data belongs to. */
  loadedFor = $state<string>();

  refreshFuelLogs = () => {
    const vehicleId = vehicleStore.selectedId;
    if (!vehicleId) return;
    if (untrack(() => this.loadedFor) !== vehicleId) {
      this.fuelLogs = undefined;
      this.loadedFor = undefined;
      this.error = undefined;
    }
    const isStale = () => vehicleStore.selectedId !== vehicleId;
    this.processing = true;
    apiClient
      .get<ApiResponse>(`/vehicles/${vehicleId}/fuel-logs`)
      .then(({ data: res }) => {
        if (isStale()) return;
        this.loadedFor = vehicleId;
        const logs: FuelLog[] = res.data;
        logs.sort((a, b) => {
          const dateDiff = compareDesc(a.date, b.date);
          if (dateDiff !== 0) return dateDiff;
          return (b.odometer ?? 0) - (a.odometer ?? 0);
        });
        this.fuelLogs = logs;
        this.error = undefined;
      })
      .catch(() => {
        if (!isStale()) this.error = 'Failed to fetch Fuel Logs';
      })
      .finally(() => (this.processing = false));
  };
}

export const fuelLogStore = new FuelLogStore();
