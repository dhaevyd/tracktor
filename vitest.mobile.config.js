import { fileURLToPath } from 'node:url';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';
import { mobileSwaps } from './mobile/swaps.js';

const dir = (/** @type {string} */ path) => fileURLToPath(new URL(path, import.meta.url));

// The in-app backend, tested the way it is bundled for the phone.
export default defineConfig({
  plugins: [
    mobileSwaps(),
    svelte({ configFile: false }),
    // Regenerates the translations: a production build leaves them in a form tests cannot load.
    paraglideVitePlugin({ project: './project.inlang', outdir: './src/lib/paraglide' })
  ],
  resolve: {
    // Applied together with the built-in swaps from the plugin.
    alias: {
      $lib: dir('./src/lib'),
      $server: dir('./src/server'),
      $stores: dir('./src/lib/stores'),
      $services: dir('./src/lib/services'),
      $helper: dir('./src/lib/helper'),
      '$app/paths': dir('./src/__tests__/mobile/app-paths.ts')
    }
  },
  test: { include: ['src/__tests__/mobile/**/*.test.ts'], environment: 'node', testTimeout: 20000 }
});
