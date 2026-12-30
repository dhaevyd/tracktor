import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const vehicleFindFirst = vi.fn();
  const nctFindMany = vi.fn();
  const nctFindFirst = vi.fn();
  const insertReturning = vi.fn();
  const insertValues = vi.fn(() => ({ returning: insertReturning }));
  const updateReturning = vi.fn();
  const updateWhere = vi.fn(() => ({ returning: updateReturning }));
  const updateSet = vi.fn(() => ({ where: updateWhere }));
  const deleteExecute = vi.fn();
  const deleteWhere = vi.fn(() => ({ execute: deleteExecute }));

  return {
    vehicleFindFirst,
    nctFindMany,
    nctFindFirst,
    insertReturning,
    insertValues,
    updateReturning,
    updateWhere,
    updateSet,
    deleteExecute,
    deleteWhere
  };
});

vi.mock('../server/db/index', () => ({
  db: {
    query: {
      vehicleTable: { findFirst: mocks.vehicleFindFirst },
      nctTable: { findMany: mocks.nctFindMany, findFirst: mocks.nctFindFirst }
    },
    insert: vi.fn(() => ({ values: mocks.insertValues })),
    update: vi.fn(() => ({ set: mocks.updateSet })),
    delete: vi.fn(() => ({ where: mocks.deleteWhere }))
  }
}));

const {
  vehicleFindFirst,
  nctFindMany,
  nctFindFirst,
  insertReturning,
  insertValues,
  updateReturning,
  updateSet,
  deleteExecute,
  deleteWhere
} = mocks;

import {
  addNct,
  deleteNct,
  getCurrentNct,
  getNctById,
  getNcts,
  updateNct
} from '../server/services/nctService';

const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e172';
const otherVehicleId = '9c0141dc-c369-459d-82a7-6b43f5f36da8';

const baseNct = {
  id: 'nct-1',
  vehicleId,
  testDate: '2026-06-01',
  expiryDate: '2028-06-01',
  result: 'pass' as const,
  testCentre: 'Dublin',
  certificateNumber: 'CERT-1',
  odometer: 12_000,
  cost: 55,
  notes: null,
  attachmentPath: 'nct.pdf'
};

beforeEach(() => {
  vi.clearAllMocks();
  vehicleFindFirst.mockResolvedValue({ id: vehicleId });
});

describe('NCT service', () => {
  it('validates the vehicle and NCT schema before creating a record', async () => {
    insertReturning.mockResolvedValue([baseNct]);

    const response = await addNct(vehicleId, { ...baseNct, id: null });

    expect(vehicleFindFirst).toHaveBeenCalledOnce();
    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ vehicleId, testDate: '2026-06-01', result: 'pass' })
    );
    expect(response.data).toEqual(baseNct);

    await expect(addNct(vehicleId, { ...baseNct, id: null, result: 'pending' })).rejects.toThrow();
    expect(insertValues).toHaveBeenCalledTimes(1);
  });

  it('rejects CRUD when the vehicle does not exist', async () => {
    vehicleFindFirst.mockResolvedValue(undefined);

    await expect(getNcts(otherVehicleId)).rejects.toMatchObject({ status: 404 });
    expect(nctFindMany).not.toHaveBeenCalled();
  });

  it('returns vehicle history newest test date first', async () => {
    nctFindMany.mockResolvedValue([
      { ...baseNct, id: 'older', testDate: '2025-01-01' },
      { ...baseNct, id: 'newer', testDate: '2026-06-01' }
    ]);

    const response = await getNcts(vehicleId);

    expect((response.data as (typeof baseNct)[]).map((record) => record.id)).toEqual([
      'newer',
      'older'
    ]);
  });

  it('selects the newest non-expired pass or conditional record as current', async () => {
    nctFindMany.mockResolvedValue([
      { ...baseNct, id: 'newest-fail', testDate: '2026-07-01', result: 'fail' },
      {
        ...baseNct,
        id: 'expired-pass',
        testDate: '2026-06-15',
        expiryDate: '2026-07-21'
      },
      {
        ...baseNct,
        id: 'current-conditional',
        testDate: '2026-06-01',
        expiryDate: '2026-12-01',
        result: 'conditional'
      },
      {
        ...baseNct,
        id: 'older-pass',
        testDate: '2025-01-01',
        expiryDate: '2027-01-01'
      }
    ]);

    const response = await getCurrentNct(vehicleId, new Date('2026-07-22T12:00:00Z'));

    expect(response.data).toMatchObject({ id: 'current-conditional' });
  });

  it('returns null when no current eligible NCT exists', async () => {
    nctFindMany.mockResolvedValue([
      { ...baseNct, result: 'fail' },
      { ...baseNct, id: 'expired', expiryDate: '2026-07-21' }
    ]);

    const response = await getCurrentNct(vehicleId, new Date('2026-07-22T12:00:00Z'));

    expect(response.data).toBeNull();
  });

  it('scopes item lookup to both vehicle and record', async () => {
    nctFindFirst.mockResolvedValue(baseNct);

    const response = await getNctById(vehicleId, 'nct-1');

    expect(nctFindFirst).toHaveBeenCalledOnce();
    expect(response.data).toEqual(baseNct);
  });

  it('preserves the existing attachment when an update omits attachmentPath', async () => {
    nctFindFirst.mockResolvedValue(baseNct);
    updateReturning.mockResolvedValue([{ ...baseNct, notes: 'updated' }]);

    await updateNct(vehicleId, 'nct-1', {
      ...baseNct,
      id: 'nct-1',
      notes: 'updated',
      attachmentPath: undefined
    });

    expect(updateSet).toHaveBeenCalledWith(expect.objectContaining({ attachmentPath: 'nct.pdf' }));
  });

  it('validates updates and deletes only a vehicle-scoped record', async () => {
    nctFindFirst.mockResolvedValue(baseNct);
    deleteExecute.mockResolvedValue({ rowsAffected: 1 });

    await expect(
      updateNct(vehicleId, 'nct-1', { ...baseNct, expiryDate: 'invalid' })
    ).rejects.toThrow();
    expect(updateSet).not.toHaveBeenCalled();

    const response = await deleteNct(vehicleId, 'nct-1');
    expect(deleteWhere).toHaveBeenCalledOnce();
    expect(response.data).toEqual({ id: 'nct-1' });
  });
});
