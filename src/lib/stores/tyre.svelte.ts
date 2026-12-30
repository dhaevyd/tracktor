import type { Tyre, TyrePosition } from '$lib/domain/tyre';
import type { Response } from '$lib/domain';
import { getTyres } from '$lib/services/tyre.service';

import { untrack } from 'svelte';
import { vehicleStore } from './vehicle.svelte';

type TyreLoader = (vehicleId: string) => Promise<Response<Tyre[]>>;

export class TyreStore {
  tyres = $state<Tyre[]>([]);
  processing = $state(false);
  error = $state<string>();
  loadedFor = $state<string>();

  activeTyres = $derived(this.tyres.filter((tyre) => tyre.status === 'active'));
  activeByPosition = $derived(
    Object.fromEntries(this.activeTyres.map((tyre) => [tyre.position, tyre])) as Partial<
      Record<TyrePosition, Tyre>
    >
  );

  constructor(
    private readonly selectedVehicleId: () => string | undefined = () => vehicleStore.selectedId,
    private readonly loadTyres: TyreLoader = getTyres
  ) {}

  refreshTyres = async (): Promise<void> => {
    const vehicleId = this.selectedVehicleId();
    if (!vehicleId) return;
    if (untrack(() => this.loadedFor) !== vehicleId) {
      this.tyres = [];
      this.loadedFor = undefined;
      this.error = undefined;
    }

    this.processing = true;
    try {
      const result = await this.loadTyres(vehicleId);
      if (this.selectedVehicleId() !== vehicleId) return;
      if (result.status === 'ERROR') {
        this.tyres = [];
        this.error = result.error || 'Failed to fetch tyres';
        return;
      }

      this.tyres = result.data ?? [];
      this.loadedFor = vehicleId;
      this.error = undefined;
    } catch {
      if (this.selectedVehicleId() !== vehicleId) return;
      this.tyres = [];
      this.error = 'Failed to fetch tyres';
    } finally {
      this.processing = false;
    }
  };
}

export const tyreStore = new TyreStore();
