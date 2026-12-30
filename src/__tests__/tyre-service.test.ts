import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Tyre } from '../lib/domain/tyre';
import { Status } from '../server/exceptions/AppError';

const { dbMock, txMock } = vi.hoisted(() => {
  const tx = {
    query: {
      vehicleTable: { findFirst: vi.fn() },
      tyreTable: { findFirst: vi.fn(), findMany: vi.fn() }
    },
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn()
  };

  return {
    txMock: tx,
    dbMock: {
      query: {
        vehicleTable: { findFirst: vi.fn() },
        tyreTable: { findFirst: vi.fn(), findMany: vi.fn() }
      },
      insert: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      transaction: vi.fn(async (callback: (transaction: unknown) => unknown) => callback(tx))
    }
  };
});

vi.mock('../server/db/index', () => ({ db: dbMock }));

import { addTyre, replaceTyre, updateTyre } from '../server/services/tyreService';

const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e172';
const tyreId = 'tyre-1';
const baseTyre: Tyre = {
  id: tyreId,
  vehicleId,
  position: 'front_left' as const,
  manufacturer: 'Michelin',
  model: null,
  size: null,
  dotCode: null,
  manufacturedDate: null,
  fittedDate: '2026-07-01',
  fittedOdometer: 20_000,
  treadDepthMm: 7,
  pressureValue: 32,
  pressureUnit: 'psi' as const,
  condition: 'good' as const,
  status: 'active' as const,
  replacementDate: null,
  replacementOdometer: null,
  replacementReason: null,
  cost: null,
  notes: null
};

function mockInsert(result = { ...baseTyre, id: 'tyre-new' }) {
  const returning = vi.fn().mockResolvedValue([result]);
  const values = vi.fn(() => ({ returning }));
  txMock.insert.mockReturnValue({ values });
  return { values, returning };
}

function mockUpdate(result = baseTyre) {
  const returning = vi.fn().mockResolvedValue([result]);
  const where = vi.fn(() => ({ returning }));
  const set = vi.fn(() => ({ where }));
  txMock.update.mockReturnValue({ set });
  return { set, where, returning };
}

beforeEach(() => {
  vi.clearAllMocks();
  dbMock.transaction.mockImplementation(async (callback: (transaction: unknown) => unknown) =>
    callback(txMock)
  );
});

describe('tyre service invariants', () => {
  it('rejects positions that are incompatible with the vehicle wheel layout', async () => {
    txMock.query.vehicleTable.findFirst.mockResolvedValue({ id: vehicleId, wheelLayout: 'car' });

    await expect(
      addTyre(vehicleId, {
        position: 'front',
        manufacturer: 'Michelin',
        fittedDate: '2026-07-01'
      })
    ).rejects.toMatchObject({ status: Status.BAD_REQUEST });

    expect(txMock.insert).not.toHaveBeenCalled();
  });

  it('rejects non-positive tread depth and pressure before writing', async () => {
    txMock.query.vehicleTable.findFirst.mockResolvedValue({ id: vehicleId, wheelLayout: 'car' });

    await expect(
      addTyre(vehicleId, {
        position: 'front_left',
        manufacturer: 'Michelin',
        fittedDate: '2026-07-01',
        treadDepthMm: 0,
        pressureValue: -1
      })
    ).rejects.toThrow();

    expect(txMock.insert).not.toHaveBeenCalled();
  });

  it('returns conflict when an active tyre already occupies the position', async () => {
    txMock.query.vehicleTable.findFirst.mockResolvedValue({ id: vehicleId, wheelLayout: 'car' });
    txMock.query.tyreTable.findFirst.mockResolvedValue(baseTyre);

    await expect(
      addTyre(vehicleId, {
        position: 'front_left',
        manufacturer: 'Michelin',
        fittedDate: '2026-07-01'
      })
    ).rejects.toEqual(
      expect.objectContaining({
        status: Status.CONFLICT,
        message: 'Position already has an active tyre'
      })
    );
  });

  it('validates an active tyre position move and detects occupancy inside one transaction', async () => {
    txMock.query.vehicleTable.findFirst.mockResolvedValue({ id: vehicleId, wheelLayout: 'car' });
    txMock.query.tyreTable.findFirst
      .mockResolvedValueOnce(baseTyre)
      .mockResolvedValueOnce({ ...baseTyre, id: 'tyre-2', position: 'front_right' });

    await expect(updateTyre(vehicleId, tyreId, { position: 'front_right' })).rejects.toMatchObject({
      status: Status.CONFLICT
    });

    expect(dbMock.transaction).toHaveBeenCalledOnce();
    expect(txMock.update).not.toHaveBeenCalled();
  });
});

describe('transactional tyre replacement', () => {
  const replacement = {
    replacementDate: '2026-07-22',
    replacementOdometer: 25_000,
    replacementReason: 'Low tread',
    newTyre: {
      position: 'front_left',
      manufacturer: 'Continental',
      fittedDate: '2026-07-22',
      fittedOdometer: 25_000,
      treadDepthMm: 8,
      pressureValue: 32
    }
  };

  it('retires the old tyre and creates a new active tyre at the same position atomically', async () => {
    txMock.query.vehicleTable.findFirst.mockResolvedValue({ id: vehicleId, wheelLayout: 'car' });
    txMock.query.tyreTable.findFirst.mockResolvedValue(baseTyre);
    const update = mockUpdate({
      ...baseTyre,
      status: 'replaced',
      replacementDate: replacement.replacementDate,
      replacementOdometer: replacement.replacementOdometer,
      replacementReason: replacement.replacementReason
    });
    const insert = mockInsert({
      ...baseTyre,
      id: 'tyre-new',
      manufacturer: 'Continental',
      fittedDate: replacement.replacementDate
    });

    const result = await replaceTyre(vehicleId, tyreId, replacement);

    expect(dbMock.transaction).toHaveBeenCalledOnce();
    expect(update.set).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'replaced',
        replacementDate: '2026-07-22',
        replacementOdometer: 25_000,
        replacementReason: 'Low tread'
      })
    );
    expect(insert.values).toHaveBeenCalledWith(
      expect.objectContaining({
        vehicleId,
        position: 'front_left',
        status: 'active',
        manufacturer: 'Continental'
      })
    );
    expect(result.data).toEqual(
      expect.objectContaining({
        replaced: expect.objectContaining({ status: 'replaced' }),
        active: expect.objectContaining({ id: 'tyre-new', status: 'active' })
      })
    );
  });

  it('rejects replacing an inactive tyre before any write', async () => {
    txMock.query.vehicleTable.findFirst.mockResolvedValue({ id: vehicleId, wheelLayout: 'car' });
    txMock.query.tyreTable.findFirst.mockResolvedValue({ ...baseTyre, status: 'replaced' });

    await expect(replaceTyre(vehicleId, tyreId, replacement)).rejects.toMatchObject({
      status: Status.CONFLICT
    });

    expect(txMock.update).not.toHaveBeenCalled();
    expect(txMock.insert).not.toHaveBeenCalled();
  });

  it('rejects a replacement whose requested position differs from the active tyre', async () => {
    txMock.query.vehicleTable.findFirst.mockResolvedValue({ id: vehicleId, wheelLayout: 'car' });
    txMock.query.tyreTable.findFirst.mockResolvedValue(baseTyre);

    await expect(
      replaceTyre(vehicleId, tyreId, {
        ...replacement,
        newTyre: { ...replacement.newTyre, position: 'rear_left' }
      })
    ).rejects.toMatchObject({ status: Status.BAD_REQUEST });

    expect(txMock.update).not.toHaveBeenCalled();
    expect(txMock.insert).not.toHaveBeenCalled();
  });

  it('propagates an insert failure from the transaction instead of reporting partial success', async () => {
    txMock.query.vehicleTable.findFirst.mockResolvedValue({ id: vehicleId, wheelLayout: 'car' });
    txMock.query.tyreTable.findFirst.mockResolvedValue(baseTyre);
    mockUpdate({ ...baseTyre, status: 'replaced' });
    const values = vi.fn(() => ({
      returning: vi.fn().mockRejectedValue(new Error('insert failed'))
    }));
    txMock.insert.mockReturnValue({ values });

    await expect(replaceTyre(vehicleId, tyreId, replacement)).rejects.toThrow('insert failed');
    expect(dbMock.transaction).toHaveBeenCalledOnce();
  });
});

describe('automatic tread-health condition enforcement', () => {
  it('forces unsafe when creating a tyre below 1.6 mm', async () => {
    txMock.query.vehicleTable.findFirst.mockResolvedValue({ id: vehicleId, wheelLayout: 'car' });
    txMock.query.tyreTable.findFirst.mockResolvedValue(undefined);
    const insert = mockInsert({
      ...baseTyre,
      id: 'tyre-new',
      treadDepthMm: 1.5,
      condition: 'unsafe'
    });

    await addTyre(vehicleId, {
      position: 'front_left',
      manufacturer: 'Michelin',
      fittedDate: '2026-07-01',
      treadDepthMm: 1.5,
      condition: 'good'
    });

    expect(insert.values).toHaveBeenCalledWith(
      expect.objectContaining({ treadDepthMm: 1.5, condition: 'unsafe' })
    );
  });

  it('forces unsafe when updating a tyre below 1.6 mm', async () => {
    txMock.query.vehicleTable.findFirst.mockResolvedValue({ id: vehicleId, wheelLayout: 'car' });
    txMock.query.tyreTable.findFirst.mockResolvedValue(baseTyre);
    const update = mockUpdate({ ...baseTyre, treadDepthMm: 1.5, condition: 'unsafe' });

    await updateTyre(vehicleId, tyreId, { treadDepthMm: 1.5, condition: 'good' });

    expect(update.set).toHaveBeenCalledWith(
      expect.objectContaining({ treadDepthMm: 1.5, condition: 'unsafe' })
    );
  });

  it('preserves unsafe when tread is below 1.6 mm', async () => {
    txMock.query.vehicleTable.findFirst.mockResolvedValue({ id: vehicleId, wheelLayout: 'car' });
    txMock.query.tyreTable.findFirst.mockResolvedValue(baseTyre);
    const update = mockUpdate({ ...baseTyre, treadDepthMm: 1.2, condition: 'unsafe' });

    await updateTyre(vehicleId, tyreId, { treadDepthMm: 1.2, condition: 'unsafe' });

    expect(update.set).toHaveBeenCalledWith(
      expect.objectContaining({ treadDepthMm: 1.2, condition: 'unsafe' })
    );
  });

  it('forces unsafe on a replacement tyre below 1.6 mm', async () => {
    txMock.query.vehicleTable.findFirst.mockResolvedValue({ id: vehicleId, wheelLayout: 'car' });
    txMock.query.tyreTable.findFirst.mockResolvedValue(baseTyre);
    mockUpdate({ ...baseTyre, status: 'replaced' });
    const insert = mockInsert({
      ...baseTyre,
      id: 'tyre-new',
      treadDepthMm: 1.5,
      condition: 'unsafe'
    });

    await replaceTyre(vehicleId, tyreId, {
      replacementDate: '2026-07-22',
      replacementOdometer: 25_000,
      replacementReason: 'Damage',
      newTyre: {
        position: 'front_left',
        manufacturer: 'Continental',
        fittedDate: '2026-07-22',
        treadDepthMm: 1.5,
        condition: 'good'
      }
    });

    expect(insert.values).toHaveBeenCalledWith(
      expect.objectContaining({ treadDepthMm: 1.5, condition: 'unsafe' })
    );
  });
});
