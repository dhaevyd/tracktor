/** Stands in for `$lib/config/env.server`: there is no server environment on the phone. */
export const serverEnv = {
  NODE_ENV: 'production',
  DB_PATH: 'glovebox.db',
  UPLOADS_DIR: 'uploads',
  CORS_ORIGINS: [] as string[],
  FORCE_DATA_SEED: false,
  LOG_REQUESTS: false,
  LOG_LEVEL: 'warn',
  LOG_DIR: 'logs',
  HTTP_MODE: 'https',
  APP_VERSION: '1.0.0',
  BASE_URL: '',
  APP_SECRET: '',
  DISCORD_WEBHOOK_URL: ''
} as const;
export const clientEnv = { DEMO_MODE: false, DISABLE_AUTH: true } as const;
export const env = { ...clientEnv, ...serverEnv } as const;
export const isDevelopment = false;
export const isProduction = true;
export const isTest = false;
