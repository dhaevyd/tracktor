import { describe, expect, it } from 'vitest';

import { nctSchema } from '../lib/domain/nct';
import { roadTaxSchema } from '../lib/domain/road-tax';
import {
  CAR_TYRE_POSITIONS,
  MOTORCYCLE_TYRE_POSITIONS,
  getTyrePositions,
  isTyrePositionForLayout,
  tyreSchema
} from '../lib/domain/tyre';
import { vehicleSchema } from '../lib/domain/vehicle';

const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e172';

describe('Road Tax validation', () => {
  it('accepts a valid renewal and defaults optional fields to null', () => {
    const result = roadTaxSchema.parse({
      id: null,
      vehicleId,
      renewalDate: '2026-07-01',
      expiryDate: '2027-06-30',
      amountPaid: 190
    });

    expect(result).toMatchObject({
      referenceNumber: null,
      paymentMethod: null,
      notes: null,
      attachmentPath: null
    });
  });

  it.each([
    ['invalid date', { renewalDate: '2026-02-30' }],
    ['negative amount', { amountPaid: -1 }],
    ['invalid vehicle id', { vehicleId: 'vehicle-1' }]
  ])('rejects %s', (_, override) => {
    const result = roadTaxSchema.safeParse({
      id: null,
      vehicleId,
      renewalDate: '2026-07-01',
      expiryDate: '2027-06-30',
      amountPaid: 190,
      ...override
    });

    expect(result.success).toBe(false);
  });
});

describe('NCT validation', () => {
  it('accepts all supported inspection results', () => {
    for (const result of ['pass', 'fail', 'conditional', 'not_recorded'] as const) {
      expect(
        nctSchema.safeParse({
          id: null,
          vehicleId,
          testDate: '2026-07-01',
          expiryDate: '2028-07-01',
          result
        }).success
      ).toBe(true);
    }
  });

  it.each([
    ['unsupported result', { result: 'pending' }],
    ['negative odometer', { odometer: -1 }],
    ['negative cost', { cost: -0.01 }],
    ['invalid expiry date', { expiryDate: 'not-a-date' }]
  ])('rejects %s', (_, override) => {
    const result = nctSchema.safeParse({
      id: null,
      vehicleId,
      testDate: '2026-07-01',
      expiryDate: '2028-07-01',
      result: 'pass',
      ...override
    });

    expect(result.success).toBe(false);
  });
});

describe('vehicle wheel layout validation', () => {
  const baseVehicle = {
    id: null,
    make: 'Honda',
    model: 'Civic',
    year: 2026,
    licensePlate: null,
    vin: null,
    color: null,
    odometer: null,
    image: null,
    fuelType: 'petrol' as const
  };

  it('defaults existing vehicles to a car wheel layout and default tyre image', () => {
    expect(vehicleSchema.parse(baseVehicle)).toMatchObject({
      wheelLayout: 'car',
      tyreHealthImage: null
    });
  });

  it('accepts motorcycle and rejects unknown wheel layouts', () => {
    expect(vehicleSchema.safeParse({ ...baseVehicle, wheelLayout: 'motorcycle' }).success).toBe(
      true
    );
    expect(vehicleSchema.safeParse({ ...baseVehicle, wheelLayout: 'truck' }).success).toBe(false);
  });
});

describe('Tyre validation', () => {
  const validTyre = {
    id: null,
    vehicleId,
    position: 'front_left' as const,
    manufacturer: 'Michelin',
    fittedDate: '2026-07-01'
  };

  it('applies safe lifecycle defaults', () => {
    expect(tyreSchema.parse(validTyre)).toMatchObject({
      pressureUnit: 'psi',
      condition: 'good',
      status: 'active',
      model: null,
      replacementDate: null
    });
  });

  it.each([
    ['unknown position', { position: 'middle' }],
    ['empty manufacturer', { manufacturer: '' }],
    ['zero tread depth', { treadDepthMm: 0 }],
    ['negative pressure', { pressureValue: -1 }],
    ['unsupported pressure unit', { pressureUnit: 'kpa' }],
    ['invalid fitted date', { fittedDate: '2026-13-01' }]
  ])('rejects %s', (_, override) => {
    expect(tyreSchema.safeParse({ ...validTyre, ...override }).success).toBe(false);
  });
});

describe('tyre position helpers', () => {
  it('returns car positions', () => {
    expect(getTyrePositions('car')).toEqual([...CAR_TYRE_POSITIONS, 'spare']);
  });

  it('returns motorcycle positions', () => {
    expect(getTyrePositions('motorcycle')).toEqual(MOTORCYCLE_TYRE_POSITIONS);
  });

  it('checks positions against the selected wheel layout', () => {
    expect(isTyrePositionForLayout('front_left', 'car')).toBe(true);
    expect(isTyrePositionForLayout('front', 'car')).toBe(false);
    expect(isTyrePositionForLayout('rear', 'motorcycle')).toBe(true);
    expect(isTyrePositionForLayout('rear_right', 'motorcycle')).toBe(false);
    expect(isTyrePositionForLayout('spare', 'car')).toBe(true);
    expect(isTyrePositionForLayout('spare', 'motorcycle')).toBe(false);
  });
});
