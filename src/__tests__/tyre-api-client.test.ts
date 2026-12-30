import { beforeEach, describe, expect, it, vi } from 'vitest';

const { tyreServiceMock, apiClientMock } = vi.hoisted(() => ({
  tyreServiceMock: {
    getTyres: vi.fn(),
    getTyreById: vi.fn(),
    addTyre: vi.fn(),
    updateTyre: vi.fn(),
    deleteTyre: vi.fn(),
    replaceTyre: vi.fn()
  },
  apiClientMock: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  }
}));

vi.mock('../server/services/tyreService', () => tyreServiceMock);
vi.mock('../lib/helper/api.helper', () => ({ apiClient: apiClientMock }));

import { GET as GET_TYRES, POST as POST_TYRE } from '../routes/api/vehicles/[id]/tyres/+server';
import {
  DELETE as DELETE_TYRE,
  GET as GET_TYRE,
  PUT as PUT_TYRE
} from '../routes/api/vehicles/[id]/tyres/[tyreId]/+server';
import { POST as REPLACE_TYRE } from '../routes/api/vehicles/[id]/tyres/[tyreId]/replace/+server';
import { deleteTyre, getTyres, replaceTyre, saveTyre } from '../lib/services/tyre.service';

const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e172';
const tyre = {
  id: 'tyre-1',
  vehicleId,
  position: 'front_left' as const,
  manufacturer: 'Michelin',
  model: null,
  size: null,
  dotCode: null,
  manufacturedDate: null,
  fittedDate: '2026-07-01',
  fittedOdometer: 20_000,
  treadDepthMm: 7,
  pressureValue: 32,
  pressureUnit: 'psi' as const,
  condition: 'good' as const,
  status: 'active' as const,
  replacementDate: null,
  replacementOdometer: null,
  replacementReason: null,
  cost: null,
  notes: null
};
const replacement = {
  replacementDate: '2026-07-22',
  replacementOdometer: 25_000,
  replacementReason: 'Low tread',
  newTyre: { ...tyre, id: null, manufacturer: 'Continental', fittedDate: '2026-07-22' }
};

function event(params: Record<string, string>, method = 'GET', body?: unknown): any {
  return {
    params,
    locals: {},
    request: new Request('http://localhost/api/test', {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    })
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const mock of Object.values(tyreServiceMock)) {
    mock.mockResolvedValue({ success: true, data: tyre });
  }
});

describe('tyre API routes', () => {
  it('lists and creates tyres through the vehicle-scoped collection', async () => {
    tyreServiceMock.getTyres.mockResolvedValue({ success: true, data: [tyre] });

    const listResponse = await GET_TYRES(event({ id: vehicleId }));
    const createResponse = await POST_TYRE(event({ id: vehicleId }, 'POST', tyre));

    expect(listResponse.status).toBe(200);
    expect(createResponse.status).toBe(201);
    expect(tyreServiceMock.getTyres).toHaveBeenCalledWith(vehicleId);
    expect(tyreServiceMock.addTyre).toHaveBeenCalledWith(
      vehicleId,
      expect.objectContaining({ position: 'front_left', manufacturer: 'Michelin' }),
      undefined
    );
  });

  it('rejects non-positive health values before calling the service', async () => {
    await expect(
      POST_TYRE(event({ id: vehicleId }, 'POST', { ...tyre, id: null, pressureValue: 0 }))
    ).rejects.toMatchObject({ status: 400 });

    expect(tyreServiceMock.addTyre).not.toHaveBeenCalled();
  });

  it('gets, updates, and deletes only through the vehicle and tyre ids', async () => {
    await GET_TYRE(event({ id: vehicleId, tyreId: tyre.id }));
    await PUT_TYRE(event({ id: vehicleId, tyreId: tyre.id }, 'PUT', { treadDepthMm: 5 }));
    await DELETE_TYRE(event({ id: vehicleId, tyreId: tyre.id }, 'DELETE'));

    expect(tyreServiceMock.getTyreById).toHaveBeenCalledWith(vehicleId, tyre.id);
    expect(tyreServiceMock.updateTyre).toHaveBeenCalledWith(vehicleId, tyre.id, {
      treadDepthMm: 5
    });
    expect(tyreServiceMock.deleteTyre).toHaveBeenCalledWith(vehicleId, tyre.id);
  });

  it('uses the dedicated transactional replacement endpoint', async () => {
    const response = await REPLACE_TYRE(
      event({ id: vehicleId, tyreId: tyre.id }, 'POST', replacement)
    );

    expect(response.status).toBe(201);
    expect(tyreServiceMock.replaceTyre).toHaveBeenCalledWith(
      vehicleId,
      tyre.id,
      replacement,
      undefined
    );
  });
});

describe('tyre client service', () => {
  it('unwraps tyre history from the API response', async () => {
    apiClientMock.get.mockResolvedValue({ data: { success: true, data: [tyre] } });

    await expect(getTyres(vehicleId)).resolves.toEqual({ status: 'OK', data: [tyre] });
    expect(apiClientMock.get).toHaveBeenCalledWith(`/vehicles/${vehicleId}/tyres`);
  });

  it('uses POST for new tyres and PUT for existing tyres', async () => {
    apiClientMock.post.mockResolvedValue({ data: { success: true, data: tyre } });
    apiClientMock.put.mockResolvedValue({ data: { success: true, data: tyre } });

    await saveTyre({ ...tyre, id: null });
    await saveTyre(tyre);

    expect(apiClientMock.post).toHaveBeenCalledWith(`/vehicles/${vehicleId}/tyres`, {
      ...tyre,
      id: null
    });
    expect(apiClientMock.put).toHaveBeenCalledWith(`/vehicles/${vehicleId}/tyres/${tyre.id}`, tyre);
  });

  it('calls replacement and delete endpoints and surfaces API messages', async () => {
    apiClientMock.post.mockResolvedValue({
      data: { success: true, data: { replaced: tyre, active: { ...tyre, id: 'tyre-2' } } }
    });
    apiClientMock.delete.mockRejectedValue({
      response: { data: { message: 'Cannot delete tyre' } }
    });

    const replaced = await replaceTyre(vehicleId, tyre.id, replacement);
    const deleted = await deleteTyre(tyre);

    expect(replaced.status).toBe('OK');
    expect(apiClientMock.post).toHaveBeenCalledWith(
      `/vehicles/${vehicleId}/tyres/${tyre.id}/replace`,
      replacement
    );
    expect(deleted).toEqual({ status: 'ERROR', error: 'Cannot delete tyre' });
  });
});
