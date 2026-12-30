import { DatabaseSync } from 'node:sqlite';
import { setExecutor } from '$lib/mobile/backend/database';
import { setFileStore } from '$lib/mobile/backend/files';
import { runMigrations } from '$lib/mobile/backend/migrate';
import { migrations } from '$lib/mobile/backend/migrations';
import { handleApiRequest } from '$lib/mobile/backend/router';
import { seedData } from '$server/db/seeders';

export let sqlite: DatabaseSync;
export const files = new Map<string, Uint8Array>();
let writesLeft = Infinity;
/** Stands in for a phone with no room left. */
export const failWritesAfter = (count: number) => (writesLeft = count);

export async function freshPhone(path = ':memory:', upTo = migrations.length) {
  sqlite = new DatabaseSync(path, { enableForeignKeyConstraints: false });
  setExecutor(async (sql, params, method) => {
    const statement = sqlite.prepare(sql);
    statement.setReturnArrays(true);
    const values = params as never[];
    if (method === 'run') {
      statement.run(...values);
      return { rows: [] };
    }
    if (method === 'get') return { rows: statement.get(...values) };
    return { rows: statement.all(...values) };
  });
  files.clear();
  writesLeft = Infinity;
  setFileStore({
    write: async (name, bytes) => {
      if (writesLeft-- <= 0) throw new Error('No space left on device');
      files.set(name, bytes);
    },
    read: async (name) => {
      const bytes = files.get(name);
      if (!bytes) throw new Error('missing');
      return bytes;
    },
    remove: async (name) => void files.delete(name),
    list: async () => [...files.keys()]
  });
  await runMigrations(migrations.slice(0, upTo));
  await seedData();
}

export async function call(method: string, path: string, body?: unknown) {
  const form = body instanceof FormData;
  const response = await handleApiRequest(
    new Request(`https://localhost/api${path}`, {
      method,
      headers: body && !form ? { 'Content-Type': 'application/json' } : {},
      body: body ? (form ? (body as FormData) : JSON.stringify(body)) : undefined
    })
  );
  const text = await response.text();
  let data: any = text;
  try {
    data = JSON.parse(text);
  } catch {
    /* binary or plain text */
  }
  return { status: response.status, data };
}

export async function addVehicle(extra: Record<string, unknown> = {}) {
  const res = await call('POST', '/vehicles', {
    make: 'Toyota',
    model: 'Yaris',
    year: 2018,
    licensePlate: '181-D-12345',
    odometer: 1000,
    ...extra
  });
  if (res.status !== 201) throw new Error(JSON.stringify(res.data));
  return res.data.data.id as string;
}
