# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm install          # Install dependencies
pnpm dev              # Start dev server (port 5173)
pnpm build            # Production build
pnpm preview          # Preview production build
pnpm check            # SvelteKit sync + type check
pnpm lint             # ESLint + Prettier check
pnpm format           # Auto-fix lint and formatting
pnpm test             # Run all tests once
pnpm test:watch       # Tests in watch mode
pnpm test:coverage    # Generate coverage report
pnpm clean            # Remove build artifacts, db, uploads, logs
```

**Single test commands:**

```bash
pnpm test -- path/to/file.test.ts        # Run one file
pnpm vitest --run path/to/file.test.ts   # Run one file directly
pnpm test -- -t "test name"              # Run by name
pnpm vitest --run src/__tests__/feature  # Run a folder
```

**Database:**

```bash
pnpm db:generate   # Generate Drizzle migrations from schema changes
pnpm db:migrate    # Run pending migrations
pnpm db:seed       # Seed with demo data
```

Always run `pnpm check` and `pnpm lint` before finishing any change.

## Architecture

Tracktor is a self-hosted vehicle management app (fuel, maintenance, insurance, PUCC) built with SvelteKit + Svelte 5, SQLite via Drizzle ORM, Tailwind CSS, and inlang Paraglide for i18n.

### Layer Boundaries

```
src/lib/domain/        # Business rules, Zod schemas, type definitions (vehicle.ts, fuel.ts, etc.)
src/lib/services/      # Client-side data access/orchestration
src/lib/components/    # UI: ui/ (shadcn-svelte base), app/, feature/, layout/
src/lib/stores/        # Svelte reactive state
src/lib/config/        # App config, env vars, feature toggle helpers
src/lib/helper/        # Shared helper functions
src/server/            # Server-only code
  ├── db/schema/       # Drizzle ORM table definitions
  ├── services/        # Server-side business logic with DB access
  ├── middlewares/     # SvelteKit hooks/middleware
  └── exceptions/      # Custom exception classes
src/routes/
  ├── (auth)/          # Login/register pages
  ├── dashboard/       # Main app UI
  ├── settings/        # Settings UI
  └── api/             # REST endpoints (vehicles/, fuel/, maintenance/, etc.)
messages/              # i18n translation files (en.json, etc.)
migrations/            # SQL migration files (Drizzle-managed)
```

### Path Aliases (from svelte.config.js)

| Alias       | Path                         |
| ----------- | ---------------------------- |
| `$lib`      | `src/lib`                    |
| `$ui`       | `src/lib/components/ui`      |
| `$appui`    | `src/lib/components/app`     |
| `$layout`   | `src/lib/components/layout`  |
| `$feature`  | `src/lib/components/feature` |
| `$stores`   | `src/lib/stores`             |
| `$services` | `src/lib/services`           |
| `$helper`   | `src/lib/helper`             |
| `$server`   | `src/server`                 |

Prefer aliases over long relative paths. Group imports: external → aliases → local.

### Database

- SQLite via libsql, Drizzle ORM, configured in `drizzle.config.js`
- Schema defined in `src/server/db/schema/`; snake_case in DB, camelCase in code
- For schema changes: edit schema → `pnpm db:generate` → commit the generated SQL in `migrations/`
- Never hand-edit migration files after they're generated

### Feature Toggles

Six toggleable features (fuelLog, maintenance, pucc, reminders, insurance, overview) stored in the `configs` DB table. Use the helpers in `src/lib/config/` and the `FeatureGate` component. See `docs/feature-toggles.md`.

### i18n

All user-visible strings go through inlang Paraglide. Add keys to `messages/en.json` (and other locale files). Generated code lives in `src/lib/paraglide/` — do not edit it directly. See `docs/i18n.md`.

### Authentication

Session-based auth with bcrypt, 30-day HTTP-only cookies. Auth can be disabled via `TRACKTOR_DISABLE_AUTH=true`. See `docs/authentication.md` and `src/server/services/authService.ts`.

## Code Style

- **ESM only** — repo is `type: module`
- **TypeScript strict** — no `any` unless surrounding code already uses it; use `unknown` for untrusted data and narrow before accessing
- **Naming:** `camelCase` for values/functions, `PascalCase` for components/types, `SCREAMING_SNAKE_CASE` for constants
- Unused imports are ESLint errors — remove them
- **Svelte 5 runes** (`$state`, `$derived`, `$effect`) where the file already uses them
- Prefer `derived` values and small composable functions over complex template logic
- Annotate public APIs and shared helpers; prefer inference for obvious locals

## Testing

Tests live in `src/__tests__/`. Name tests clearly (used for `-t` filtering). Add regression tests for bug fixes. Prefer deterministic tests with minimal external dependencies.

## Environment

Key env vars (see `docs/environment.md` and `.env.example`):

- `DB_PATH` — SQLite file path (default: `./tracktor.db`)
- `APP_SECRET` — required in production (`openssl rand -hex 32`)
- `TRACKTOR_DISABLE_AUTH` — disables auth (default: false)
- `TRACKTOR_DEMO_MODE` + `FORCE_DATA_SEED` — demo/seeding
- `BASE_URL` — base path when behind a reverse proxy
