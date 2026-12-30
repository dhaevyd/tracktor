import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findVehicle: vi.fn(),
  findRoadTaxes: vi.fn(),
  findRoadTax: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  delete: vi.fn()
}));

vi.mock('$server/db/index', () => ({
  db: {
    query: {
      vehicleTable: { findFirst: mocks.findVehicle },
      roadTaxTable: {
        findMany: mocks.findRoadTaxes,
        findFirst: mocks.findRoadTax
      }
    },
    insert: mocks.insert,
    update: mocks.update,
    delete: mocks.delete
  }
}));

import {
  addRoadTax,
  deleteRoadTax,
  getRoadTaxById,
  getRoadTaxes,
  updateRoadTax
} from '$server/services/roadTaxService';

const vehicleId = '11111111-1111-4111-8111-111111111111';
const roadTaxId = 'road-tax-1';
const existingRoadTax = {
  id: roadTaxId,
  vehicleId,
  renewalDate: '2026-01-10',
  expiryDate: '2027-01-10',
  amountPaid: 190,
  referenceNumber: 'REF-1',
  paymentMethod: 'card',
  notes: 'original',
  attachmentPath: 'uploads/tax.pdf'
};

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    renewalDate: '2026-02-10',
    expiryDate: '2027-02-10',
    amountPaid: 200,
    referenceNumber: 'REF-2',
    paymentMethod: 'card',
    notes: 'renewed',
    attachmentPath: null,
    ...overrides
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.findVehicle.mockResolvedValue({ id: vehicleId });
});

describe('roadTaxService', () => {
  it('validates the vehicle and returns history newest renewal date first', async () => {
    mocks.findRoadTaxes.mockResolvedValue([
      { ...existingRoadTax, id: 'older', renewalDate: '2024-01-01' },
      { ...existingRoadTax, id: 'newest', renewalDate: '2026-01-01' },
      { ...existingRoadTax, id: 'middle', renewalDate: '2025-01-01' }
    ]);

    const result = await getRoadTaxes(vehicleId);

    expect(mocks.findVehicle).toHaveBeenCalledOnce();
    expect(result.data).toEqual([
      expect.objectContaining({ id: 'newest' }),
      expect.objectContaining({ id: 'middle' }),
      expect.objectContaining({ id: 'older' })
    ]);
  });

  it('rejects an invalid create payload through roadTaxSchema without writing', async () => {
    await expect(addRoadTax(vehicleId, validPayload({ amountPaid: -1 }))).rejects.toMatchObject({
      name: 'ZodError'
    });

    expect(mocks.findVehicle).toHaveBeenCalledOnce();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it('creates a validated road tax record for an existing vehicle', async () => {
    const returning = vi.fn().mockResolvedValue([{ ...existingRoadTax, ...validPayload() }]);
    const values = vi.fn().mockReturnValue({ returning });
    mocks.insert.mockReturnValue({ values });

    const result = await addRoadTax(vehicleId, validPayload());

    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({ vehicleId, amountPaid: 200, id: undefined })
    );
    expect(result.success).toBe(true);
  });

  it('gets a road tax record only within its vehicle scope', async () => {
    mocks.findRoadTax.mockResolvedValue(existingRoadTax);

    const result = await getRoadTaxById(vehicleId, roadTaxId);

    expect(mocks.findVehicle).toHaveBeenCalledOnce();
    expect(mocks.findRoadTax).toHaveBeenCalledOnce();
    expect(result.data).toEqual(existingRoadTax);
  });

  it('preserves the existing attachment when an update omits attachmentPath', async () => {
    mocks.findRoadTax.mockResolvedValue(existingRoadTax);
    const returning = vi
      .fn()
      .mockResolvedValue([
        { ...existingRoadTax, ...validPayload(), attachmentPath: existingRoadTax.attachmentPath }
      ]);
    const where = vi.fn().mockReturnValue({ returning });
    const set = vi.fn().mockReturnValue({ where });
    mocks.update.mockReturnValue({ set });
    const { attachmentPath: _, ...payloadWithoutAttachment } = validPayload();

    const result = await updateRoadTax(vehicleId, roadTaxId, payloadWithoutAttachment);

    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({
        attachmentPath: existingRoadTax.attachmentPath,
        renewalDate: payloadWithoutAttachment.renewalDate
      })
    );
    expect(result.success).toBe(true);
  });

  it('rejects an invalid update payload through roadTaxSchema without writing', async () => {
    mocks.findRoadTax.mockResolvedValue(existingRoadTax);

    await expect(
      updateRoadTax(vehicleId, roadTaxId, { expiryDate: 'not-a-date' })
    ).rejects.toMatchObject({ name: 'ZodError' });

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('deletes only a road tax record belonging to an existing vehicle', async () => {
    mocks.findRoadTax.mockResolvedValue(existingRoadTax);
    const returning = vi.fn().mockResolvedValue([{ id: roadTaxId }]);
    const where = vi.fn().mockReturnValue({ returning });
    mocks.delete.mockReturnValue({ where });

    const result = await deleteRoadTax(vehicleId, roadTaxId);

    expect(mocks.findVehicle).toHaveBeenCalledOnce();
    expect(result.data).toEqual({ id: roadTaxId });
  });

  it('rejects every operation when the vehicle does not exist', async () => {
    mocks.findVehicle.mockResolvedValue(undefined);

    await expect(getRoadTaxes(vehicleId)).rejects.toMatchObject({ status: 404 });
    await expect(getRoadTaxById(vehicleId, roadTaxId)).rejects.toMatchObject({ status: 404 });
    await expect(addRoadTax(vehicleId, validPayload())).rejects.toMatchObject({ status: 404 });
    await expect(updateRoadTax(vehicleId, roadTaxId, validPayload())).rejects.toMatchObject({
      status: 404
    });
    await expect(deleteRoadTax(vehicleId, roadTaxId)).rejects.toMatchObject({ status: 404 });
  });
});
