<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Repository guide

## Project

This is a pnpm-managed chatbot template using Next.js 16 App Router, React 19,
TypeScript, Tailwind CSS 4, shadcn components, the AI SDK, Better Auth, and
Drizzle with Neon Postgres.

## Before changing code

- This Next.js version can differ from older conventions. Read the relevant
  guide under `node_modules/next/dist/docs/` before changing Next.js code, and
  follow any deprecation notices. Install dependencies with `pnpm install` if
  those guides are not present.
- Follow existing patterns and keep changes focused. Prefer typed schemas,
  explicit errors, and the existing authentication and data-access helpers.
- Never put credentials in source code or `NEXT_PUBLIC_*` variables unless
  they are intentionally public. Keep local secrets in `.env.local`; update
  `.env.example` only with empty or clearly fake values.
- Do not edit generated database migration files by hand. Update
  `db/schema.ts`, run `pnpm db:generate`, and review the generated migration.

## Project map

- `app/`: App Router pages, layouts, error boundary, and API routes.
- `components/`: chat UI and reusable UI components; message tool rendering is
  under `components/parts/`.
- `tools/`: AI SDK tool implementations and their shared registration in
  `tools/index.ts`.
- `lib/`: authentication, model configuration, chat persistence, integrations,
  and server-side helpers.
- `db/schema.ts`: Drizzle schema. `drizzle/`: generated SQL migrations.
- `.agents/skills/`: repository-specific agent skills.

## Common commands

- `pnpm dev`: start the development server.
- `pnpm lint`: run ESLint.
- `pnpm typecheck`: run the TypeScript compiler without emitting files.
- `pnpm build`: create the production build.
- `pnpm start`: serve a production build.
- `pnpm db:generate`: generate a Drizzle migration from schema changes.
- `pnpm db:migrate`: apply migrations to the configured database.

There is no test script in `package.json`. For code changes, run the relevant
lint, type-check, and build commands; report any command that cannot run because
its required environment or service is unavailable.

## Build and configuration

Use the environment-variable names and descriptions in `.env.example` and the
Local development section of `README.md`. Do not invent credentials or claim
that a configured external service works without verifying it. Database
migrations require a reachable `DATABASE_URL`; local chat and integrations may
also require the documented auth and provider configuration.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
