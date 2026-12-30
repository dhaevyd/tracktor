import { describe, expect, it } from 'vitest';

import {
  MAX_TYRE_HEALTH_IMAGE_BYTES,
  createTyreHealthImageFilename,
  validateTyreHealthImage
} from '../server/utils/tyre-image';

function imageFile(type: string, bytes: number[], size = bytes.length): File {
  return {
    type,
    size,
    name: 'car.png',
    arrayBuffer: async () => Uint8Array.from(bytes).buffer
  } as File;
}

describe('vehicle tyre health image validation', () => {
  it.each([
    ['image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
    ['image/jpeg', [0xff, 0xd8, 0xff, 0xdb]],
    ['image/webp', [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]]
  ])('accepts a valid %s signature', async (type, bytes) => {
    const result = await validateTyreHealthImage(imageFile(type, bytes));
    expect(result.mimeType).toBe(type);
    expect(result.buffer.byteLength).toBe(bytes.length);
  });

  it('rejects a MIME type that does not match the file signature', async () => {
    await expect(
      validateTyreHealthImage(imageFile('image/png', [0xff, 0xd8, 0xff]))
    ).rejects.toThrow('content does not match');
  });

  it('rejects unsupported and oversized files', async () => {
    await expect(validateTyreHealthImage(imageFile('image/gif', [0x47, 0x49]))).rejects.toThrow(
      'PNG, JPEG, or WebP'
    );
    await expect(
      validateTyreHealthImage(
        imageFile('image/png', [0x89, 0x50, 0x4e, 0x47], MAX_TYRE_HEALTH_IMAGE_BYTES + 1)
      )
    ).rejects.toThrow('5 MiB');
  });

  it('creates unique managed filenames without trusting client names', () => {
    const first = createTyreHealthImageFilename('../vehicle/one', 'image/png');
    const second = createTyreHealthImageFilename('../vehicle/one', 'image/png');

    expect(first).toMatch(/^tyre-health-vehicle_one-[0-9a-f-]+\.png$/);
    expect(second).not.toBe(first);
  });
});
