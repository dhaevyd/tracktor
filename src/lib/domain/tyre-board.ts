import type { TyrePosition } from './tyre';

export const TYRE_HEALTH_CAR_IMAGE = '/images/tyre-health/passat-b8-navy-rhd.png';

export function resolveTyreHealthCarImage(filename?: string | null): string {
  return filename
    ? `/api/files/${encodeURIComponent(filename)}?preview=true`
    : TYRE_HEALTH_CAR_IMAGE;
}

export const CAR_TYRE_BOARD_SLOTS = [
  { position: 'front_left', area: 'front-left', label: 'Front left' },
  { position: 'front_right', area: 'front-right', label: 'Front right' },
  { position: 'rear_left', area: 'rear-left', label: 'Rear left' },
  { position: 'rear_right', area: 'rear-right', label: 'Rear right' }
] as const;

export type CarTyreBoardSlot = (typeof CAR_TYRE_BOARD_SLOTS)[number];

export function getTyreBoardSlot(position: TyrePosition): CarTyreBoardSlot | undefined {
  return CAR_TYRE_BOARD_SLOTS.find((slot) => slot.position === position);
}

export const SPARE_TYRE_BOARD_SLOT = {
  position: 'spare',
  area: 'spare',
  label: 'Spare'
} as const;
