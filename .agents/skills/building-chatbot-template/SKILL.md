---
name: building-chatbot-template
description: Guidance for building, extending, and validating this chatbot template. Use when adding features, changing chat or AI tool behavior, modifying the app architecture, or preparing a production build.
---

# Building chatbot-template

## Stack and structure

- Next.js 16 App Router and React 19, with TypeScript and Tailwind CSS 4.
- The chat interface is in `components/`; tool-result renderers live in
  `components/parts/`.
- Chat request orchestration is in `app/api/chat/route.ts`; tool definitions
  are in `tools/` and are registered in `tools/index.ts`.
- Shared server-side integrations and application logic live in `lib/`.
- The Drizzle schema is `db/schema.ts`; SQL migrations are in `drizzle/`.
- Follow the repository's root and directory-level `AGENTS.md` instructions.

## Working on a feature

1. Trace the existing flow and types before editing. For a new AI tool, check
   the tool definition, `tools/index.ts`, the chat route's enablement, message
   part types, and UI renderers as applicable.
2. Read the relevant guide under `node_modules/next/dist/docs/` before making
   Next.js-specific changes. Do not rely on conventions from older Next.js
   releases.
3. Keep input validation, user authorization, error handling, and secret
   handling explicit. Reuse existing helpers and avoid widening permissions.
4. If the Drizzle schema changes, generate and review a migration with
   `pnpm db:generate`. Do not hand-edit generated migrations.
5. Update the README or `.env.example` when the feature changes developer
   setup, build steps, or configuration.

## Install and validate

Use pnpm, as indicated by the repository lockfile:

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm build
```

`pnpm dev` starts local development and `pnpm start` serves a production
build. Review `.env.example` and `README.md` for required configuration; never
replace missing credentials with invented values. The package currently has
no test script, so do not report tests as run unless a test runner has been
added and invoked.

