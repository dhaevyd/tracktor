import { describe, expect, it } from 'vitest';

import {
  CAR_TYRE_BOARD_SLOTS,
  TYRE_HEALTH_CAR_IMAGE,
  getTyreBoardSlot,
  resolveTyreHealthCarImage
} from '../lib/domain/tyre-board';

describe('tyre health board contract', () => {
  it('maps all four car positions to their physical board slots', () => {
    expect(CAR_TYRE_BOARD_SLOTS).toEqual([
      { position: 'front_left', area: 'front-left', label: 'Front left' },
      { position: 'front_right', area: 'front-right', label: 'Front right' },
      { position: 'rear_left', area: 'rear-left', label: 'Rear left' },
      { position: 'rear_right', area: 'rear-right', label: 'Rear right' }
    ]);
    expect(getTyreBoardSlot('rear_right')?.area).toBe('rear-right');
    expect(getTyreBoardSlot('front')).toBeUndefined();
  });

  it('uses the approved transparent navy RHD sedan asset as fallback', () => {
    expect(TYRE_HEALTH_CAR_IMAGE).toBe('/images/tyre-health/passat-b8-navy-rhd.png');
    expect(resolveTyreHealthCarImage(null)).toBe(TYRE_HEALTH_CAR_IMAGE);
  });

  it('resolves a selected vehicle custom image through the preview endpoint', () => {
    expect(resolveTyreHealthCarImage('tyre-health-car one.png')).toBe(
      '/api/files/tyre-health-car%20one.png?preview=true'
    );
  });
});
