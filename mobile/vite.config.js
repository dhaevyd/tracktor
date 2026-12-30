// Builds the app as static files for the Android shell. Run with `pnpm build:mobile`.
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { mobileSwaps } from './swaps.js';

/**
 * The phone build runs the server's route handlers in the app on purpose, so SvelteKit's
 * "no server code in the browser" guard is removed here (never for the web build). Server
 * secrets cannot leak: there is no server environment, and `env.server` is swapped out.
 */
const withoutServerGuard = async (plugins) =>
  (await Promise.all([plugins]))
    .flat(Infinity)
    .filter((plugin) => plugin && plugin.name !== 'vite-plugin-sveltekit-guard');

export default defineConfig({
  define: { __GLOVEBOX_MOBILE__: 'true' },
  plugins: [
    mobileSwaps(),
    tailwindcss(),
    withoutServerGuard(
      sveltekit({
        preprocess: vitePreprocess(),
        outDir: '.svelte-kit-mobile',
        adapter: adapter({
          pages: 'mobile/www',
          assets: 'mobile/www',
          fallback: 'index.html',
          strict: false
        }),
        // The app's files are inside the APK: nothing to cache.
        serviceWorker: { register: false },
        alias: {
          $lib: './src/lib',
          $ui: './src/lib/components/ui',
          $appui: './src/lib/components/app',
          $layout: './src/lib/components/layout',
          $feature: './src/lib/components/feature',
          $stores: './src/lib/stores',
          $services: './src/lib/services',
          $helper: './src/lib/helper',
          $server: './src/server'
        }
      })
    ),
    paraglideVitePlugin({ project: './project.inlang', outdir: './src/lib/paraglide' })
  ]
});
