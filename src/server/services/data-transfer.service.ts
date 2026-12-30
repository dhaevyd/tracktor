import { db } from '$server/db';
import * as schema from '$server/db/schema';
import { decrypt, encrypt } from '$server/services/crypto.service';
import { rowsToRestore } from '$server/services/data-restore.helper';
import {
  assertUploadFiles,
  countUploads,
  readUploads,
  restoreUploads,
  type UploadFiles
} from '$server/services/upload-backup.helper';
import { AppError, Status } from '$server/exceptions/AppError';
import { count } from 'drizzle-orm';

type DataImportPayload = {
  encrypted?: boolean;
  timestamp?: string;
  data?: unknown;
};

type ImportableDataSet = {
  users?: (typeof schema.usersTable.$inferInsert)[];
  vehicleAccess?: (typeof schema.vehicleAccessTable.$inferInsert)[];
  vehicles?: (typeof schema.vehicleTable.$inferInsert)[];
  fuelLogs?: (typeof schema.fuelLogTable.$inferInsert)[];
  maintenanceLogs?: (typeof schema.maintenanceLogTable.$inferInsert)[];
  insurances?: (typeof schema.insuranceTable.$inferInsert)[];
  puccs?: (typeof schema.pollutionCertificateTable.$inferInsert)[];
  configs?: (typeof schema.configTable.$inferInsert)[];
  reminders?: (typeof schema.reminderTable.$inferInsert)[];
  notifications?: (typeof schema.notificationTable.$inferInsert)[];
  notificationProviders?: (typeof schema.notificationProviderTable.$inferInsert)[];
  roadTaxes?: (typeof schema.roadTaxTable.$inferInsert)[];
  ncts?: (typeof schema.nctTable.$inferInsert)[];
  tyres?: (typeof schema.tyreTable.$inferInsert)[];
  /** Missing from backups made before 1.9.3. */
  files?: UploadFiles;
};

/** How much a backup holds, or how much is here now. */
export type DataSummary = { vehicles: number; records: number; files: number; accounts: number };

const RECORDS = {
  fuelLogs: schema.fuelLogTable,
  maintenanceLogs: schema.maintenanceLogTable,
  insurances: schema.insuranceTable,
  puccs: schema.pollutionCertificateTable,
  roadTaxes: schema.roadTaxTable,
  ncts: schema.nctTable,
  tyres: schema.tyreTable,
  reminders: schema.reminderTable
} as const;

export function summariseBackup(data: ImportableDataSet): DataSummary {
  const names = Object.keys(RECORDS) as (keyof typeof RECORDS)[];
  return {
    vehicles: data.vehicles?.length ?? 0,
    records: names.reduce((sum, name) => sum + (data[name]?.length ?? 0), 0),
    files: Object.keys(data.files ?? {}).length,
    accounts: data.users?.length ?? 0
  };
}

export async function summariseCurrent(): Promise<DataSummary> {
  const rows = async (table: (typeof RECORDS)[keyof typeof RECORDS] | typeof schema.vehicleTable) =>
    (await db.select({ rows: count() }).from(table))[0]!.rows;
  let records = 0;
  for (const table of Object.values(RECORDS)) records += await rows(table);
  return {
    vehicles: await rows(schema.vehicleTable),
    records,
    files: await countUploads(),
    accounts: (await db.select({ rows: count() }).from(schema.usersTable))[0]!.rows
  };
}

export async function buildExportData(shouldEncrypt: unknown, password?: string) {
  if (shouldEncrypt && !password) {
    throw new AppError('Enter a password to protect the file with.', Status.BAD_REQUEST);
  }
  const exportData = {
    version: '1.2',
    timestamp: new Date().toISOString(),
    encrypted: shouldEncrypt,
    data: {
      vehicles: await db.select().from(schema.vehicleTable),
      fuelLogs: await db.select().from(schema.fuelLogTable),
      maintenanceLogs: await db.select().from(schema.maintenanceLogTable),
      insurances: await db.select().from(schema.insuranceTable),
      puccs: await db.select().from(schema.pollutionCertificateTable),
      configs: await db.select().from(schema.configTable),
      users: await db.select().from(schema.usersTable),
      vehicleAccess: await db.select().from(schema.vehicleAccessTable),
      // Never the sign-in sessions: each one lets whoever holds it in without a password.
      reminders: await db.select().from(schema.reminderTable),
      notifications: await db.select().from(schema.notificationTable),
      notificationProviders: await db.select().from(schema.notificationProviderTable),
      roadTaxes: await db.select().from(schema.roadTaxTable),
      ncts: await db.select().from(schema.nctTable),
      tyres: await db.select().from(schema.tyreTable),
      files: await readUploads()
    }
  };

  type ExportData = typeof exportData;
  type EncryptedExportData = Omit<ExportData, 'data'> & {
    data: string;
  };

  let finalData: ExportData | EncryptedExportData = exportData;

  if (shouldEncrypt && password) {
    const encryptedData = await encrypt(JSON.stringify(exportData.data), password);
    finalData = {
      ...exportData,
      data: encryptedData
    };
  }

  return finalData;
}

export async function resolveImportData(
  importData: DataImportPayload,
  password?: string
): Promise<
  { success: true; data: ImportableDataSet } | { success: false; message: string; status: number }
> {
  if (!importData || typeof importData !== 'object') {
    return {
      success: false,
      message: 'Invalid import data format',
      status: 400
    };
  }

  let dataToImport = importData.data;

  if (importData.encrypted) {
    if (!password) {
      return {
        success: false,
        message: 'Password required for encrypted data',
        status: 400
      };
    }

    if (typeof dataToImport !== 'string') {
      return {
        success: false,
        message: 'Invalid encrypted data format',
        status: 400
      };
    }

    try {
      const decryptedData = await decrypt(dataToImport, password);
      dataToImport = JSON.parse(decryptedData);
    } catch {
      return {
        success: false,
        message: 'Failed to decrypt data. Check your password.',
        status: 400
      };
    }
  }

  if (
    !dataToImport ||
    typeof dataToImport !== 'object' ||
    !Array.isArray((dataToImport as ImportableDataSet).vehicles)
  ) {
    return {
      success: false,
      message: 'Invalid data structure',
      status: 400
    };
  }

  const { files } = dataToImport as ImportableDataSet;
  if (files !== undefined) assertUploadFiles(files);

  return {
    success: true,
    data: dataToImport as ImportableDataSet
  };
}

export async function importDataSet(dataToImport: ImportableDataSet): Promise<void> {
  // The files go in first, so that no record is ever left pointing at a missing one.
  const undoFiles = await restoreUploads(dataToImport.files ?? {});
  try {
    await importRows(dataToImport);
  } catch (error) {
    await undoFiles();
    throw error;
  }
}

async function importRows(dataToImport: ImportableDataSet): Promise<void> {
  await db.transaction(async (tx) => {
    // Read before deleting: removing vehicles cascades to all of these.
    const current = {
      reminders: await tx.select().from(schema.reminderTable),
      notifications: await tx.select().from(schema.notificationTable),
      roadTaxes: await tx.select().from(schema.roadTaxTable),
      ncts: await tx.select().from(schema.nctTable),
      tyres: await tx.select().from(schema.tyreTable),
      vehicleAccess: await tx.select().from(schema.vehicleAccessTable),
      sessions: await tx.select().from(schema.sessionsTable)
    };
    const vehicleIds = new Set((dataToImport.vehicles ?? []).map((vehicle) => vehicle.id!));

    await tx.delete(schema.sessionsTable);
    await tx.delete(schema.pollutionCertificateTable);
    await tx.delete(schema.insuranceTable);
    await tx.delete(schema.maintenanceLogTable);
    await tx.delete(schema.fuelLogTable);
    await tx.delete(schema.vehicleTable);

    // Never leave the app without an account, which would reopen sign-up.
    if (dataToImport.users?.length) {
      await tx.delete(schema.usersTable);
      // A backup from before roles has none: treat its accounts as the upgrade does.
      await tx.insert(schema.usersTable).values(
        dataToImport.users.map((user, index) =>
          user.role
            ? user
            : {
                ...user,
                role: index === 0 ? ('owner' as const) : ('admin' as const),
                onboarded: true
              }
        )
      );
    }

    if (dataToImport.vehicles?.length) {
      await tx.insert(schema.vehicleTable).values(dataToImport.vehicles);
    }

    const userIds = new Set(
      (await tx.select({ id: schema.usersTable.id }).from(schema.usersTable)).map((u) => u.id)
    );
    const access = (dataToImport.vehicleAccess ?? current.vehicleAccess).filter(
      (row) => userIds.has(row.userId) && vehicleIds.has(row.vehicleId)
    );
    if (access.length) {
      await tx.insert(schema.vehicleAccessTable).values(access).onConflictDoNothing();
    }

    if (dataToImport.fuelLogs?.length) {
      await tx.insert(schema.fuelLogTable).values(dataToImport.fuelLogs);
    }

    if (dataToImport.maintenanceLogs?.length) {
      await tx.insert(schema.maintenanceLogTable).values(dataToImport.maintenanceLogs);
    }

    if (dataToImport.insurances?.length) {
      await tx.insert(schema.insuranceTable).values(dataToImport.insurances);
    }

    if (dataToImport.puccs?.length) {
      await tx.insert(schema.pollutionCertificateTable).values(dataToImport.puccs);
    }

    const reminders = rowsToRestore(dataToImport.reminders, current.reminders, vehicleIds);
    if (reminders.length) await tx.insert(schema.reminderTable).values(reminders);

    const notifications = rowsToRestore(
      dataToImport.notifications,
      current.notifications,
      vehicleIds
    );
    if (notifications.length) await tx.insert(schema.notificationTable).values(notifications);

    const roadTaxes = rowsToRestore(dataToImport.roadTaxes, current.roadTaxes, vehicleIds);
    if (roadTaxes.length) await tx.insert(schema.roadTaxTable).values(roadTaxes);

    const ncts = rowsToRestore(dataToImport.ncts, current.ncts, vehicleIds);
    if (ncts.length) await tx.insert(schema.nctTable).values(ncts);

    const tyres = rowsToRestore(dataToImport.tyres, current.tyres, vehicleIds);
    if (tyres.length) await tx.insert(schema.tyreTable).values(tyres);

    if (dataToImport.notificationProviders) {
      await tx.delete(schema.notificationProviderTable);
      if (dataToImport.notificationProviders.length) {
        await tx
          .insert(schema.notificationProviderTable)
          .values(dataToImport.notificationProviders);
      }
    }

    // People whose account is still here stay signed in.
    const sessions = current.sessions.filter((session) => userIds.has(session.userId));
    if (sessions.length) await tx.insert(schema.sessionsTable).values(sessions);

    // Configs are deliberately left as they are.
  });
}
