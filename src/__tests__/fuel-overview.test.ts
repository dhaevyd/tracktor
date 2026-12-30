import { describe, expect, it } from 'vitest';

import {
  calculateFuelOverview,
  getFuelOverviewPeriodBounds,
  type FuelOverviewPeriod
} from '../lib/domain/fuel-overview';
import type { FuelLog } from '../lib/domain/fuel';

const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e172';

function log(
  date: string,
  odometer: number | null,
  fuelAmount: number | null,
  cost: number,
  filled: boolean,
  missedLast = false
): FuelLog {
  return {
    id: date,
    vehicleId,
    date: new Date(`${date}T12:00:00Z`),
    odometer,
    fuelAmount,
    cost,
    filled,
    missedLast,
    notes: null,
    attachment: null
  };
}

const now = new Date('2026-07-22T12:00:00Z');

describe('fuel overview periods', () => {
  it.each([1, 3, 6, 9, 12] satisfies FuelOverviewPeriod[])(
    'supports a %s-month period',
    (months) => {
      const bounds = getFuelOverviewPeriodBounds(months, now);
      expect(bounds.end).toEqual(now);
      expect(bounds.start.getUTCMonth()).toBe((now.getUTCMonth() - (months - 1) + 12) % 12);
      expect(bounds.start.getUTCDate()).toBe(1);
    }
  );
});

describe('fuel overview calculations', () => {
  it('uses a pre-period full tank as baseline and includes partial-fill cost and fuel', () => {
    const result = calculateFuelOverview(
      [
        log('2026-01-10', 1_000, 30, 50, true),
        log('2026-02-10', 1_100, 10, 20, false),
        log('2026-03-10', 1_300, 20, 40, true),
        log('2026-05-10', 1_600, 30, 60, true)
      ],
      { months: 6, now, mileageFormat: 'distance-per-fuel' }
    );

    expect(result.fuelSpend).toBe(120);
    expect(result.distance).toBe(600);
    expect(result.averageEconomy).toBe(10);
    expect(result.costPer100Distance).toBe(20);
    expect(result.fuelAdded).toBe(60);
    expect(result.averageFuelPrice).toBe(2);
    expect(result.monthlyActivity).toHaveLength(6);
    expect(result.monthlyActivity[0]).toEqual(
      expect.objectContaining({ label: 'Feb', spend: 20, fuelAdded: 10, distance: 100 })
    );
    expect(result.monthlyActivity[2]).toEqual(
      expect.objectContaining({ label: 'Apr', spend: 0, fuelAdded: 0, distance: null })
    );
    expect(result.points).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ filled: false, cost: 20, economy: null }),
        expect.objectContaining({ filled: true, cost: 40, economy: 10 })
      ])
    );
  });

  it('still averages a history with no full tanks at all', () => {
    const result = calculateFuelOverview(
      [
        log('2026-03-01', 1_000, 10, 20, false),
        log('2026-03-10', 1_100, 20, 40, false),
        log('2026-03-20', 1_300, 30, 60, false),
        log('2026-04-01', 1_600, 40, 80, false),
        log('2026-05-01', 1_900, 10, 20, false)
      ],
      { months: 6, now, mileageFormat: 'distance-per-fuel' }
    );

    // 900 driven on the 100 bought at every fill but the latest
    expect(result.averageEconomy).toBe(9);
    // the newest points carry the same estimate the fuel log table shows
    expect(result.points.map((point) => point.economy)).toEqual([null, null, null, 10, 9]);
  });

  it('breaks economy calculation after a missed fill', () => {
    const result = calculateFuelOverview(
      [
        log('2026-02-01', 1_000, 30, 50, true),
        log('2026-03-01', 1_200, 20, 40, false, true),
        log('2026-04-01', 1_400, 20, 40, true)
      ],
      { months: 6, now, mileageFormat: 'distance-per-fuel' }
    );

    expect(result.averageEconomy).toBeNull();
  });

  it('returns unavailable metrics instead of zero when readings are insufficient', () => {
    const result = calculateFuelOverview([log('2026-06-01', null, 20, 35, false)], {
      months: 3,
      now,
      mileageFormat: 'distance-per-fuel'
    });

    expect(result.fuelSpend).toBe(35);
    expect(result.distance).toBeNull();
    expect(result.averageEconomy).toBeNull();
    expect(result.costPer100Distance).toBeNull();
  });

  it('uses lower-is-better trend semantics for fuel per distance', () => {
    const result = calculateFuelOverview(
      [
        log('2025-11-01', 1_000, 20, 30, true),
        log('2026-01-01', 1_200, 20, 30, true),
        log('2026-04-01', 1_500, 20, 30, true),
        log('2026-07-01', 1_900, 20, 30, true)
      ],
      { months: 6, now, mileageFormat: 'fuel-per-distance' }
    );

    expect(result.averageEconomy).toBe(5.71);
    expect(result.trend?.direction).toBe('improved');
  });
});
