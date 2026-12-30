import { defineEnvVars } from '@sveltejs/kit/env';

const optionalString = (value: string | undefined): string | undefined => value;

export const variables = defineEnvVars({
  TRACKTOR_DEMO_MODE: { public: true, schema: optionalString },
  TRACKTOR_DISABLE_AUTH: { public: true, schema: optionalString },
  TRACKTOR_API_BASE_URL: { public: true, schema: optionalString },
  NODE_ENV: { schema: optionalString },
  DB_PATH: { schema: optionalString },
  UPLOADS_DIR: { schema: optionalString },
  CORS_ORIGINS: { schema: optionalString },
  FORCE_DATA_SEED: { schema: optionalString },
  LOG_REQUESTS: { schema: optionalString },
  LOG_LEVEL: { schema: optionalString },
  LOG_DIR: { schema: optionalString },
  HTTP_MODE: { schema: optionalString },
  APP_VERSION: { schema: optionalString },
  BASE_URL: { schema: optionalString },
  APP_SECRET: { schema: optionalString },
  DISCORD_WEBHOOK_URL: { schema: optionalString }
});
