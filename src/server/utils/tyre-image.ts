import { AppError, Status } from '$server/exceptions/AppError';

export const MAX_TYRE_HEALTH_IMAGE_BYTES = 5 * 1024 * 1024;

export type TyreHealthImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

const EXTENSION_BY_MIME: Record<TyreHealthImageMime, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp'
};

function hasSignature(buffer: Buffer, mimeType: TyreHealthImageMime): boolean {
  if (mimeType === 'image/png') {
    return buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  return (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

export async function validateTyreHealthImage(
  file: File
): Promise<{ buffer: Buffer; mimeType: TyreHealthImageMime }> {
  if (!file || file.size <= 0) {
    throw new AppError('Choose a non-empty image file.', Status.BAD_REQUEST);
  }
  if (file.size > MAX_TYRE_HEALTH_IMAGE_BYTES) {
    throw new AppError('Tyre health images must be 5 MiB or smaller.', Status.PAYLOAD_TOO_LARGE);
  }
  if (!(file.type in EXTENSION_BY_MIME)) {
    throw new AppError('Tyre health images must be PNG, JPEG, or WebP.', Status.BAD_REQUEST);
  }

  const mimeType = file.type as TyreHealthImageMime;
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasSignature(buffer, mimeType)) {
    throw new AppError('Image content does not match its declared file type.', Status.BAD_REQUEST);
  }

  return { buffer, mimeType };
}

export function createTyreHealthImageFilename(
  vehicleId: string,
  mimeType: TyreHealthImageMime
): string {
  const safeVehicleId = vehicleId.replace(/[^a-zA-Z0-9-]/g, '_').replace(/^_+|_+$/g, '');
  return `tyre-health-${safeVehicleId}-${crypto.randomUUID()}.${EXTENSION_BY_MIME[mimeType]}`;
}

export function isManagedTyreHealthImage(filename: string | null | undefined): filename is string {
  return Boolean(filename?.startsWith('tyre-health-'));
}
