import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
  uploadFile: vi.fn(),
  vehicleStore: { selectedId: undefined as string | undefined }
}));

vi.mock('../lib/helper/api.helper', () => ({
  apiClient: {
    get: mocks.get,
    post: mocks.post,
    put: mocks.put,
    delete: mocks.delete
  }
}));
vi.mock('../lib/services/file.service', () => ({ uploadFile: mocks.uploadFile }));
vi.mock('../lib/stores/vehicle.svelte', () => ({ vehicleStore: mocks.vehicleStore }));

import {
  deleteNct,
  getCurrentNct,
  getNcts,
  saveNct,
  saveNctWithAttachment
} from '../lib/services/nct.service';
import { NctStore } from '../lib/stores/nct.svelte';

const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e172';
const record = {
  id: 'nct-1',
  vehicleId,
  testDate: '2026-06-01',
  expiryDate: '2028-06-01',
  result: 'pass' as const,
  testCentre: null,
  certificateNumber: null,
  odometer: null,
  cost: null,
  notes: null,
  attachmentPath: 'nct.pdf',
  renewalStatus: 'active' as const,
  bookedDate: null,
  bookedTime: null,
  bookedCentre: null
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.vehicleStore.selectedId = undefined;
});

describe('NCT client service', () => {
  it('uses vehicle-scoped history and current endpoints', async () => {
    mocks.get.mockResolvedValueOnce({ data: { success: true, data: [record] } });
    mocks.get.mockResolvedValueOnce({ data: { success: true, data: record } });

    await getNcts(vehicleId);
    await getCurrentNct(vehicleId);

    expect(mocks.get).toHaveBeenNthCalledWith(1, `/vehicles/${vehicleId}/nct`);
    expect(mocks.get).toHaveBeenNthCalledWith(2, `/vehicles/${vehicleId}/nct?current=true`);
  });

  it('posts new records and puts existing records', async () => {
    mocks.post.mockResolvedValue({ data: { success: true, data: { ...record, id: 'new' } } });
    mocks.put.mockResolvedValue({ data: { success: true, data: record } });

    await saveNct({ ...record, id: null });
    await saveNct(record);

    expect(mocks.post).toHaveBeenCalledWith(`/vehicles/${vehicleId}/nct`, {
      ...record,
      id: null
    });
    expect(mocks.put).toHaveBeenCalledWith(`/vehicles/${vehicleId}/nct/nct-1`, record);
  });

  it('omits attachmentPath when an update has no replacement attachment', async () => {
    mocks.put.mockResolvedValue({ data: { success: true, data: record } });

    await saveNctWithAttachment(record, undefined);

    const payload = mocks.put.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(payload).not.toHaveProperty('attachmentPath');
  });

  it('uploads a replacement attachment and deletes through the vehicle route', async () => {
    mocks.uploadFile.mockResolvedValue({ data: { filename: 'replacement.pdf' } });
    mocks.put.mockResolvedValue({ data: { success: true, data: record } });
    mocks.delete.mockResolvedValue({ data: { success: true, data: { id: 'nct-1' } } });

    await saveNctWithAttachment(record, new File(['pdf'], 'nct.pdf'));
    await deleteNct(record);

    expect(mocks.put).toHaveBeenCalledWith(
      `/vehicles/${vehicleId}/nct/nct-1`,
      expect.objectContaining({ attachmentPath: 'replacement.pdf' })
    );
    expect(mocks.delete).toHaveBeenCalledWith(`/vehicles/${vehicleId}/nct/nct-1`);
  });
});

describe('NCT store', () => {
  it('refreshes history for the selected vehicle', async () => {
    mocks.vehicleStore.selectedId = vehicleId;
    mocks.get.mockResolvedValueOnce({ data: { success: true, data: [record] } });
    const store = new NctStore();

    await store.refreshNcts();

    expect(store.ncts).toEqual([record]);
    expect(store.processing).toBe(false);
    expect(store.error).toBeUndefined();
  });

  it('clears state without making requests when no vehicle is selected', async () => {
    const store = new NctStore();

    await store.refreshNcts();

    expect(store.ncts).toEqual([]);
    expect(mocks.get).not.toHaveBeenCalled();
  });
});
