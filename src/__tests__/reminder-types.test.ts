import { describe, expect, it } from 'vitest';

import { availableReminderTypes } from '$lib/domain/reminder';

describe('reminder types on offer', () => {
  it('drops the types whose tab is switched off', () => {
    expect(availableReminderTypes({ featurePucc: false, featureInsurance: false })).toEqual([
      'maintenance',
      'registration',
      'inspection',
      'custom'
    ]);
  });

  it('offers everything when nothing is switched off', () => {
    expect(availableReminderTypes({})).toContain('pollution');
  });

  it('keeps the type a reminder already has, so editing it does not lose it', () => {
    expect(availableReminderTypes({ featurePucc: false }, 'pollution')).toContain('pollution');
  });
});
