import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findReminders: vi.fn(),
  findInsurances: vi.fn(),
  findPucc: vi.fn(),
  findRoadTaxes: vi.fn(),
  findNct: vi.fn(),
  findNotifications: vi.fn(),
  findNotification: vi.fn(),
  insert: vi.fn(),
  insertValues: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  getConfig: vi.fn()
}));

vi.mock('$server/db', () => ({
  db: {
    query: {
      vehicleTable: { findFirst: async () => ({ hiddenFeatures: [] }) },
      reminderTable: { findMany: mocks.findReminders },
      insuranceTable: { findMany: mocks.findInsurances },
      pollutionCertificateTable: { findMany: mocks.findPucc },
      roadTaxTable: { findMany: mocks.findRoadTaxes },
      nctTable: { findMany: mocks.findNct },
      notificationTable: {
        findMany: mocks.findNotifications,
        findFirst: mocks.findNotification
      }
    },
    insert: mocks.insert,
    update: mocks.update,
    delete: mocks.delete
  }
}));

vi.mock('$server/services/configService', () => ({
  getAppConfigByKey: mocks.getConfig
}));

import { syncVehicleNotifications } from '$server/services/notificationService';

const vehicleId = '11111111-1111-4111-8111-111111111111';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-07-22T12:00:00Z'));
  vi.clearAllMocks();

  mocks.findReminders.mockResolvedValue([]);
  mocks.findInsurances.mockResolvedValue([]);
  mocks.findPucc.mockResolvedValue([]);
  mocks.findRoadTaxes.mockResolvedValue([]);
  mocks.findNct.mockResolvedValue([]);
  mocks.findNotifications.mockResolvedValue([]);
  mocks.findNotification.mockResolvedValue(undefined);
  mocks.getConfig.mockResolvedValue({ success: true, data: { value: 'true' } });
  mocks.insertValues.mockResolvedValue(undefined);
  mocks.insert.mockReturnValue({ values: mocks.insertValues });
  mocks.update.mockReturnValue({ set: vi.fn(() => ({ where: vi.fn() })) });
  mocks.delete.mockReturnValue({ where: vi.fn() });
});

describe('expiry notification coverage', () => {
  it('generates alert notifications for every supported vehicle record with an expiry date', async () => {
    mocks.findInsurances.mockResolvedValue([
      {
        id: 'insurance-1',
        vehicleId,
        policyNumber: 'POL-1',
        endDate: '2026-08-01',
        isCompleted: false
      }
    ]);
    mocks.findPucc.mockResolvedValue([
      {
        id: 'pucc-1',
        vehicleId,
        certificateNumber: 'PUCC-1',
        expiryDate: '2026-08-02'
      }
    ]);
    mocks.findRoadTaxes.mockResolvedValue([
      {
        id: 'road-tax-old',
        vehicleId,
        renewalDate: '2025-01-01',
        referenceNumber: 'OLD-TAX',
        expiryDate: '2025-12-31'
      },
      {
        id: 'road-tax-current',
        vehicleId,
        renewalDate: '2026-01-01',
        referenceNumber: 'TAX-1',
        expiryDate: '2026-08-03'
      }
    ]);
    mocks.findNct.mockResolvedValue([
      {
        id: 'nct-old',
        vehicleId,
        testDate: '2025-01-01',
        certificateNumber: 'OLD-NCT',
        expiryDate: '2025-12-31'
      },
      {
        id: 'nct-current',
        vehicleId,
        testDate: '2026-01-01',
        certificateNumber: 'NCT-1',
        expiryDate: '2026-08-04'
      }
    ]);

    await syncVehicleNotifications(vehicleId);

    const inserted = mocks.insertValues.mock.calls.map(([value]) => value);
    expect(inserted).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'insurance',
          channel: 'alert',
          notificationKey: 'insurance:insurance-1:2026-08-01'
        }),
        expect.objectContaining({
          type: 'pollution',
          channel: 'alert',
          notificationKey: 'pollution:pucc-1:2026-08-02'
        }),
        expect.objectContaining({
          type: 'roadTax',
          channel: 'alert',
          notificationKey: 'road-tax:road-tax-current:2026-08-03'
        }),
        expect.objectContaining({
          type: 'nct',
          channel: 'alert',
          notificationKey: 'nct:nct-current:2026-08-04'
        })
      ])
    );
    expect(inserted).toHaveLength(4);
    expect(inserted.some((notification) => notification.notificationKey.includes('old'))).toBe(
      false
    );
  });

  it('does not generate expiry alerts more than 30 days before they are due', async () => {
    mocks.findRoadTaxes.mockResolvedValue([
      {
        id: 'road-tax-future',
        vehicleId,
        renewalDate: '2026-01-01',
        referenceNumber: null,
        expiryDate: '2026-09-01'
      }
    ]);
    mocks.findNct.mockResolvedValue([
      {
        id: 'nct-future',
        vehicleId,
        testDate: '2026-01-01',
        certificateNumber: null,
        expiryDate: '2026-09-02'
      }
    ]);

    await syncVehicleNotifications(vehicleId);

    expect(mocks.insertValues).not.toHaveBeenCalled();
  });
});
