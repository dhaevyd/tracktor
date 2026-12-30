import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';

const sqlite = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
const run = (sql: string, params: unknown[]) => {
  const statement = sqlite.prepare(sql);
  statement.setReturnArrays(true);
  return statement.all(...(params as never[]));
};
vi.mock('$lib/mobile/native', () => ({
  native: {
    dbReset: async () => {},
    dbRun: async ({ sql, params }: { sql: string; params: unknown[] }) => void run(sql, params),
    dbQuery: async ({ sql, params }: { sql: string; params: unknown[] }) => ({
      rows: run(sql, params)
    }),
    fileList: async () => ({ names: [] })
  },
  toBase64: () => '',
  fromBase64: () => new Uint8Array()
}));

const stored = new Map([['glovebox.mode', 'local']]);
vi.stubGlobal('localStorage', {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => stored.set(key, value),
  removeItem: (key: string) => stored.delete(key)
});
const page = {
  fetch: async () => new Response('network'),
  location: { href: 'https://localhost/dashboard/overview', origin: 'https://localhost' }
};
vi.stubGlobal('window', page);

describe('phone start-up', () => {
  it('answers a screen that asks for data before anything has mounted', async () => {
    const { installApi } = await import('$lib/mobile/boot');
    installApi();
    // installApi() has replaced window.fetch with the phone's own router.
    const response = await (page.fetch as typeof fetch).call(page, '/api/config');
    expect(response.status).toBe(200);
    // Long enough for a slow machine; the deadlock this guards against never finishes.
  }, 30_000);
});
