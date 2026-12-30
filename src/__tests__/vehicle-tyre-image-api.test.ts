import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  setImage: vi.fn(),
  resetImage: vi.fn()
}));

vi.mock('../server/services/vehicleTyreImageService', () => ({
  setVehicleTyreHealthImage: mocks.setImage,
  resetVehicleTyreHealthImage: mocks.resetImage
}));

import { DELETE, POST } from '../routes/api/vehicles/[id]/tyre-health-image/+server';

function event(request: Request, id = 'vehicle-1') {
  return { params: { id }, request } as any;
}

describe('vehicle tyre health image API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uploads an image for the route vehicle', async () => {
    mocks.setImage.mockResolvedValue({
      success: true,
      data: { tyreHealthImage: 'tyre-health-vehicle-1.png' }
    });
    const body = new FormData();
    body.set('file', new File([Uint8Array.from([0x89, 0x50])], 'car.png', { type: 'image/png' }));

    const response = (await POST(
      event(
        new Request('http://tracktor/api/vehicles/vehicle-1/tyre-health-image', {
          method: 'POST',
          body
        })
      )
    )) as Response;

    expect(response.status).toBe(200);
    expect(mocks.setImage).toHaveBeenCalledWith('vehicle-1', expect.any(File));
  });

  it('rejects a request without a file', async () => {
    const body = new FormData();
    await expect(
      POST(
        event(
          new Request('http://tracktor/api/vehicles/vehicle-1/tyre-health-image', {
            method: 'POST',
            body
          })
        )
      )
    ).rejects.toMatchObject({ status: 400 });
    expect(mocks.setImage).not.toHaveBeenCalled();
  });

  it('restores the default image for the route vehicle', async () => {
    mocks.resetImage.mockResolvedValue({ success: true, data: { tyreHealthImage: null } });

    const response = (await DELETE(
      event(
        new Request('http://tracktor/api/vehicles/vehicle-1/tyre-health-image', {
          method: 'DELETE'
        })
      )
    )) as Response;

    expect(response.status).toBe(200);
    expect(mocks.resetImage).toHaveBeenCalledWith('vehicle-1');
  });
});
