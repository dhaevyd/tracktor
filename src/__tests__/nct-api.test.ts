import { beforeEach, describe, expect, it, vi } from 'vitest';

const service = vi.hoisted(() => ({
  addNct: vi.fn(),
  deleteNct: vi.fn(),
  getCurrentNct: vi.fn(),
  getNctById: vi.fn(),
  getNcts: vi.fn(),
  updateNct: vi.fn()
}));

vi.mock('../server/services/nctService', () => service);

import { GET as getCollection, POST } from '../routes/api/vehicles/[id]/nct/+server';
import { DELETE, GET as getItem, PUT } from '../routes/api/vehicles/[id]/nct/[nctId]/+server';

const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e172';
const nctId = 'nct-1';
const body = {
  id: null,
  vehicleId,
  testDate: '2026-06-01',
  expiryDate: '2028-06-01',
  result: 'pass'
};

function event(method: string, url: string, params: Record<string, string>, data?: unknown) {
  return {
    params,
    locals: {},
    request: new Request(url, {
      method,
      headers: data ? { 'content-type': 'application/json' } : undefined,
      body: data ? JSON.stringify(data) : undefined
    }),
    url: new URL(url)
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('vehicle-scoped NCT API', () => {
  it('returns history or the current eligible record from the collection route', async () => {
    service.getNcts.mockResolvedValue({ success: true, data: [body] });
    service.getCurrentNct.mockResolvedValue({ success: true, data: body });

    const historyResponse = (await getCollection(
      event('GET', 'http://localhost/api/vehicles/v1/nct', { id: vehicleId }) as never
    )) as Response;
    const currentResponse = (await getCollection(
      event('GET', 'http://localhost/api/vehicles/v1/nct?current=true', { id: vehicleId }) as never
    )) as Response;

    expect(historyResponse.status).toBe(200);
    expect(currentResponse.status).toBe(200);
    expect(service.getNcts).toHaveBeenCalledWith(vehicleId);
    expect(service.getCurrentNct).toHaveBeenCalledWith(vehicleId);
  });

  it('creates using the path vehicle id', async () => {
    service.addNct.mockResolvedValue({ success: true, data: { ...body, id: nctId } });

    const response = (await POST(
      event('POST', 'http://localhost/api/vehicles/v1/nct', { id: vehicleId }, body) as never
    )) as Response;

    expect(response.status).toBe(201);
    expect(service.addNct).toHaveBeenCalledWith(vehicleId, body, undefined);
  });

  it('scopes item read, update, and delete to both path ids', async () => {
    service.getNctById.mockResolvedValue({ success: true, data: { ...body, id: nctId } });
    service.updateNct.mockResolvedValue({ success: true, data: { ...body, id: nctId } });
    service.deleteNct.mockResolvedValue({ success: true, data: { id: nctId } });
    const params = { id: vehicleId, nctId };

    await getItem(event('GET', 'http://localhost/item', params) as never);
    await PUT(event('PUT', 'http://localhost/item', params, body) as never);
    await DELETE(event('DELETE', 'http://localhost/item', params) as never);

    expect(service.getNctById).toHaveBeenCalledWith(vehicleId, nctId);
    expect(service.updateNct).toHaveBeenCalledWith(vehicleId, nctId, body);
    expect(service.deleteNct).toHaveBeenCalledWith(vehicleId, nctId);
  });
});
