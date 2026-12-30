import { paraglideVitePlugin } from '@inlang/paraglide-js';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig(() => {
  return {
    define: { __GLOVEBOX_MOBILE__: 'false' },
    // The phone backend's tests need its own swaps: vitest.mobile.config.js runs them.
    test: { exclude: [...configDefaults.exclude, 'src/__tests__/mobile/**'] },
    plugins: [
      tailwindcss(),
      sveltekit({
        preprocess: vitePreprocess(),
        adapter: adapter({
          // Configure the adapter with environment-specific settings
          out: 'build',
          precompress: process.env.NODE_ENV === 'production',
          envPrefix: ''
        }),
        paths: {
          base: /** @type {'' | `/${string}`} */ (process.env.BASE_URL || '')
        },
        csrf: {
          trustedOrigins: ['*']
        },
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
      }),
      paraglideVitePlugin({
        project: './project.inlang',
        outdir: './src/lib/paraglide'
      })
    ]
  };
});
