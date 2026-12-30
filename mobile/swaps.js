// Vite plugin: swaps server-only modules for phone versions. Used by the app build and its tests.
import { fileURLToPath } from 'node:url';

const at = (/** @type {string} */ file) =>
  fileURLToPath(new URL(`../src/lib/mobile/backend/${file}`, import.meta.url));

const source = (/** @type {string} */ file) =>
  fileURLToPath(new URL(`../src/${file}`, import.meta.url));

// Matched on the resolved file, so it does not matter how the import was written.
/** @type {Record<string, string>} */
const FILES = {
  [source('server/db/index.ts')]: at('database.ts'),
  [source('server/config/index.ts')]: at('shims/logger.ts'),
  [source('server/config/logger.ts')]: at('shims/logger.ts'),
  [source('server/services/authService.ts')]: at('shims/auth-service.ts'),
  [source('server/services/crypto.service.ts')]: at('shims/crypto-service.ts'),
  [source('lib/config/env.server.ts')]: at('shims/env.ts'),
  [source('hooks.server.ts')]: at('shims/hooks-server.ts')
};

const BUILTINS = {
  'fs/promises': at('shims/fs-promises.ts'),
  'node:fs/promises': at('shims/fs-promises.ts'),
  path: at('shims/path.ts'),
  'node:path': at('shims/path.ts')
};

/** @type {Record<string, string>} */
const PACKAGES = { '@faker-js/faker': at('shims/faker.ts') };

/**
 * Only the app's own source is swapped; libraries keep their normal imports.
 * @returns {import('vite').Plugin}
 */
export function mobileSwaps() {
  return {
    name: 'glovebox-mobile-swaps',
    enforce: /** @type {const} */ ('pre'),
    // Node built-ins never reach resolveId, so they are aliased.
    config() {
      return {
        resolve: {
          alias: Object.entries(BUILTINS).map(([name, replacement]) => ({
            find: new RegExp(`^${name}$`),
            replacement
          }))
        }
      };
    },
    async resolveId(id, importer, options) {
      if (!importer || importer.includes('node_modules')) return null;
      if (PACKAGES[id]) return PACKAGES[id];
      const resolved = await this.resolve(id, importer, { ...options, skipSelf: true });
      return (resolved && FILES[resolved.id]) ?? null;
    }
  };
}
