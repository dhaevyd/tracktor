/**
 * Phone start-up. `/api` calls are answered inside the app; they wait until the phone database
 * has been opened, which only happens when the user is running without a server.
 */
import { Buffer } from 'buffer';
import { native, fromBase64, toBase64 } from './native';
import { phoneSettings } from './settings';

let markReady: () => void;
const ready = new Promise<void>((resolve) => (markReady = resolve));
let opening: Promise<void> | undefined;
let changed: () => void = () => {};

export const onDataChanged = (listener: () => void) => (changed = listener);

export function installApi(): void {
  Object.assign(globalThis, { Buffer });
  const network = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const href = input instanceof Request ? input.url : String(input);
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) {
      return network(input, init);
    }
    // A screen loading its data may run before the app has mounted (after a reload, say), so it
    // cannot wait for the shell to open the database.
    if (phoneSettings.mode === 'local') await openLocalData();
    else await ready;
    const { handleApiRequest } = await import('./backend/router');
    // The signal is left out on purpose: a phone query is not cancelled by a network timeout.
    const { signal: _signal, ...options } = init ?? {};
    const request = new Request(input instanceof Request ? input : url, options);
    const response = await handleApiRequest(request);
    if (request.method !== 'GET' && response.ok) changed();
    return response;
  };
}

async function open(): Promise<void> {
  const [{ setExecutor }, { setFileStore }, { runMigrations }, { migrations }, { seedData }] =
    await Promise.all([
      import('./backend/database'),
      import('./backend/files'),
      import('./backend/migrate'),
      import('./backend/migrations'),
      import('$server/db/seeders')
    ]);

  setExecutor(async (sql, params, method) => {
    const options = { sql, params: params ?? [] };
    if (method === 'run') {
      await native.dbRun(options);
      return { rows: [] };
    }
    const { rows } = await native.dbQuery(options);
    return { rows: method === 'get' ? rows[0] : rows };
  });
  setFileStore({
    write: (name, bytes) => native.fileWrite({ name, data: toBase64(bytes) }),
    read: async (name) => fromBase64((await native.fileRead({ name })).data),
    remove: (name) => native.fileRemove({ name }),
    list: async () => (await native.fileList()).names
  });

  await native.dbReset();
  await runMigrations(migrations);
  await seedData();
  markReady();
}

export function openLocalData(): Promise<void> {
  opening ??= open().catch((error) => {
    opening = undefined;
    throw error;
  });
  return opening;
}
