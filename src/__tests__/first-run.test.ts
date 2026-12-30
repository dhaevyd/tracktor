import { describe, expect, it } from 'vitest';

import { emptyVehicle, readMileage, readVehicle } from '$lib/helper/first-run';

describe('the first vehicle', () => {
  it.each([
    ['214500', 214500],
    ['214,500', 214500],
    ['214.500', 214500],
    ['214 500 km', 214500],
    ['1,214,500', 1214500],
    ['133,000 miles', 133000],
    ['88', 88],
    ['214500.6', 214501],
    ['  ', null]
  ])('reads a mileage of "%s"', (text, mileage) => expect(readMileage(text)).toBe(mileage));

  it.each(['about 200k', '1,2,3', '-5', '1e5'])('does not guess at "%s"', (text) =>
    expect(readMileage(text)).toBeUndefined()
  );

  const golf = { ...emptyVehicle(), make: 'VW', model: 'Golf', year: '2015' };

  it('says so instead of saving nothing when the mileage makes no sense', () => {
    expect(readVehicle({ ...golf, odometer: 'lots' }).problem).toMatch(/mileage/i);
    expect(readVehicle({ ...golf, odometer: '214,500' }).payload?.odometer).toBe(214500);
    expect(readVehicle({ ...golf, odometer: '' }).payload?.odometer).toBeNull();
    expect(readVehicle({ ...golf, year: '1800' }).problem).toMatch(/year/i);
  });
});
