/** Backup and restore of everything on the phone: every record plus every uploaded file. */
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import * as schema from '$server/db/schema/index';
import { importDataSet, resolveImportData } from '$server/services/data-transfer.service';
import { assertSafeUploadFilename } from '$server/utils/file-route';
import { db } from './database';
import { fileStore } from './files';
import { exclusive } from './router';
import { openBytes, sealBytes } from './shims/crypto-service';

// Parents come before the tables that point at them.
const TABLES = {
  vehicles: schema.vehicleTable,
  fuelLogs: schema.fuelLogTable,
  maintenanceLogs: schema.maintenanceLogTable,
  insurances: schema.insuranceTable,
  puccs: schema.pollutionCertificateTable,
  reminders: schema.reminderTable,
  notifications: schema.notificationTable,
  roadTaxes: schema.roadTaxTable,
  ncts: schema.nctTable,
  tyres: schema.tyreTable,
  configs: schema.configTable
};
type TableName = keyof typeof TABLES;
type Rows = Record<TableName, Record<string, unknown>[]>;

const FORMAT = 1;

export type BackupProblem =
  'not-a-backup' | 'newer-version' | 'needs-password' | 'wrong-password' | 'damaged';

export class BackupError extends Error {
  constructor(readonly problem: BackupProblem) {
    super(problem);
  }
}

async function checksum(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createBackup(password?: string): Promise<Uint8Array> {
  return exclusive(async () => {
    const data = {} as Rows;
    for (const [name, table] of Object.entries(TABLES)) {
      data[name as TableName] = await db.select().from(table);
    }
    const entries: Record<string, Uint8Array> = { 'data.json': strToU8(JSON.stringify(data)) };
    for (const name of await fileStore().list()) {
      entries[`files/${name}`] = await fileStore().read(name);
    }
    // The zip format's own checks are not verified on reading, so each entry is checksummed.
    const sums: Record<string, string> = {};
    const zipped: Zippable = {};
    for (const [path, content] of Object.entries(entries)) {
      sums[path] = await checksum(content);
      // Photos and PDFs are already compressed: storing them is much quicker.
      zipped[path] = [content, { level: path.startsWith('files/') ? 0 : 6 }];
    }
    zipped['manifest.json'] = strToU8(JSON.stringify({ app: 'glovebox', format: FORMAT, sums }));
    const plain = zipSync(zipped);
    if (!password) return plain;

    return zipSync(
      {
        'manifest.json': strToU8(
          JSON.stringify({ app: 'glovebox', format: FORMAT, encrypted: true })
        ),
        'sealed.bin': await sealBytes(plain, password)
      },
      { level: 0 }
    );
  });
}

function unpack(bytes: Uint8Array) {
  let entries: Record<string, Uint8Array>;
  let manifest: {
    app?: string;
    format?: number;
    encrypted?: boolean;
    sums?: Record<string, string>;
  };
  try {
    entries = unzipSync(bytes);
    manifest = JSON.parse(strFromU8(entries['manifest.json']!));
  } catch {
    throw new BackupError('not-a-backup');
  }
  if (manifest.app !== 'glovebox') throw new BackupError('not-a-backup');
  if ((manifest.format ?? 0) > FORMAT) throw new BackupError('newer-version');
  return { entries, manifest };
}

/** Reads and checks a backup completely, without changing anything. */
export async function readBackup(bytes: Uint8Array, password?: string) {
  let { entries, manifest } = unpack(bytes);
  if (manifest.encrypted) {
    if (!password) throw new BackupError('needs-password');
    let inner: Uint8Array;
    try {
      inner = await openBytes(entries['sealed.bin']!, password);
    } catch {
      throw new BackupError('wrong-password');
    }
    ({ entries, manifest } = unpack(inner));
  }

  let data: Rows;
  const files: [string, Uint8Array][] = [];
  try {
    const paths = Object.keys(entries).filter((path) => path !== 'manifest.json');
    if (paths.length !== Object.keys(manifest.sums ?? {}).length) throw new Error('entry count');
    for (const path of paths) {
      if ((await checksum(entries[path]!)) !== manifest.sums![path]) throw new Error(path);
    }
    data = JSON.parse(strFromU8(entries['data.json']!));
    if (!Object.keys(TABLES).every((name) => Array.isArray(data[name as TableName]))) {
      throw new Error('table missing');
    }
    for (const [path, content] of Object.entries(entries)) {
      if (!path.startsWith('files/')) continue;
      const name = path.slice('files/'.length);
      assertSafeUploadFilename(name);
      files.push([name, content]);
    }
  } catch {
    throw new BackupError('damaged');
  }
  return { data, files };
}

/** Replaces what is on the phone with the backup, or changes nothing. */
export async function restoreBackup(bytes: Uint8Array, password?: string): Promise<void> {
  const { data, files } = await readBackup(bytes, password);

  await exclusive(async () => {
    const before = new Set(await fileStore().list());
    const added = files.filter(([name]) => !before.has(name));
    try {
      // New files go in first. Files that already exist are only rewritten once the records
      // are in, so a failure up to then leaves the phone exactly as it was.
      for (const [name, content] of added) await fileStore().write(name, content);
      await db.transaction(async (tx) => {
        for (const table of Object.values(TABLES).toReversed()) await tx.delete(table);
        for (const [name, table] of Object.entries(TABLES)) {
          const rows = data[name as TableName];
          for (let i = 0; i < rows.length; i += 50) {
            await tx.insert(table).values(rows.slice(i, i + 50) as never);
          }
        }
      });
    } catch (error) {
      for (const [name] of added) await fileStore().remove(name);
      console.error('Restore failed', error);
      throw new BackupError('damaged');
    }
    for (const [name, content] of files) {
      if (before.has(name)) await fileStore().write(name, content);
    }
    const kept = new Set(files.map(([name]) => name));
    for (const name of before) if (!kept.has(name)) await fileStore().remove(name);
  });
}

/** Takes the web app's export file. Those made before 1.9.3 have no receipts or photos. */
export async function importWebExport(text: string, password?: string): Promise<void> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupError('not-a-backup');
  }
  const result = await resolveImportData(parsed as never, password).catch(() => {
    throw new BackupError('damaged');
  });
  if (!result.success) {
    const encrypted = (parsed as { encrypted?: unknown })?.encrypted;
    if (encrypted) throw new BackupError(password ? 'wrong-password' : 'needs-password');
    throw new BackupError('not-a-backup');
  }
  const {
    users: _users,
    vehicleAccess: _access,
    notificationProviders: _providers,
    ...records
  } = result.data;
  await exclusive(async () => {
    try {
      await importDataSet(records);
    } catch (error) {
      console.error('Import failed', error);
      throw new BackupError('damaged');
    }
  });
}
