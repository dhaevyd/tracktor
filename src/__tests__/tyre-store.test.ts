import { describe, expect, it, vi } from 'vitest';

import type { Tyre } from '../lib/domain/tyre';
import { TyreStore } from '../lib/stores/tyre.svelte';

const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e172';
const tyre = {
  id: 'tyre-1',
  vehicleId,
  position: 'front_left',
  manufacturer: 'Michelin',
  model: null,
  size: null,
  dotCode: null,
  manufacturedDate: null,
  fittedDate: '2026-07-01',
  fittedOdometer: null,
  treadDepthMm: 7,
  pressureValue: 32,
  pressureUnit: 'psi',
  condition: 'good',
  status: 'active',
  replacementDate: null,
  replacementOdometer: null,
  replacementReason: null,
  cost: null,
  notes: null
} satisfies Tyre;

describe('TyreStore', () => {
  it('does not request tyres without a selected vehicle', async () => {
    const loader = vi.fn();
    const store = new TyreStore(() => undefined, loader);

    await store.refreshTyres();

    expect(loader).not.toHaveBeenCalled();
    expect(store.processing).toBe(false);
  });

  it('loads tyre history and exposes active tyres by position', async () => {
    const replaced = { ...tyre, id: 'tyre-old', status: 'replaced' as const };
    const loader = vi.fn().mockResolvedValue({ status: 'OK', data: [replaced, tyre] });
    const store = new TyreStore(() => vehicleId, loader);

    await store.refreshTyres();

    expect(loader).toHaveBeenCalledWith(vehicleId);
    expect(store.tyres).toEqual([replaced, tyre]);
    expect(store.activeTyres).toEqual([tyre]);
    expect(store.activeByPosition.front_left).toEqual(tyre);
    expect(store.processing).toBe(false);
    expect(store.error).toBeUndefined();
  });

  it('clears stale data and reports client failures', async () => {
    const loader = vi.fn().mockResolvedValue({ status: 'ERROR', error: 'Network down' });
    const store = new TyreStore(() => vehicleId, loader);
    store.tyres = [tyre];

    await store.refreshTyres();

    expect(store.tyres).toEqual([]);
    expect(store.error).toBe('Network down');
    expect(store.processing).toBe(false);
  });
});
