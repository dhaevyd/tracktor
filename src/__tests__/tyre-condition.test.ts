import { describe, expect, it } from 'vitest';

import {
  applyTyreTreadCondition,
  GOOD_TYRE_TREAD_DEPTH_MM,
  MINIMUM_TYRE_TREAD_DEPTH_MM,
  MONITOR_TYRE_TREAD_DEPTH_MM
} from '../lib/domain/tyre';

describe('tyre tread safety condition', () => {
  it('exposes the approved tread-depth boundaries', () => {
    expect(MINIMUM_TYRE_TREAD_DEPTH_MM).toBe(1.6);
    expect(MONITOR_TYRE_TREAD_DEPTH_MM).toBe(2);
    expect(GOOD_TYRE_TREAD_DEPTH_MM).toBe(3);
  });

  it.each([
    [3, 'good'],
    [2.9, 'monitor'],
    [2, 'monitor'],
    [1.9, 'replace_soon'],
    [1.6, 'replace_soon'],
    [1.5, 'unsafe']
  ] as const)('classifies %s mm as %s', (treadDepthMm, expected) => {
    expect(applyTyreTreadCondition(treadDepthMm, 'good')).toBe(expected);
  });

  it('does not alter a blank tread depth', () => {
    expect(applyTyreTreadCondition(null, 'monitor')).toBe('monitor');
  });

  it('preserves a manually selected condition when it is stricter than the tread result', () => {
    expect(applyTyreTreadCondition(3.5, 'unsafe')).toBe('unsafe');
    expect(applyTyreTreadCondition(2.5, 'replace_soon')).toBe('replace_soon');
  });

  it('upgrades a manually selected condition when tread depth is more severe', () => {
    expect(applyTyreTreadCondition(1.5, 'replace_soon')).toBe('unsafe');
    expect(applyTyreTreadCondition(1.8, 'monitor')).toBe('replace_soon');
  });
});
