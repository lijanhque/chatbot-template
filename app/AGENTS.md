# App Router guidance

- Use the current Next.js documentation in `node_modules/next/dist/docs/` for
  route, rendering, caching, and metadata behavior before changing this
  directory.
- Keep server-only work in server components, route handlers, or `lib/`.
  Introduce `"use client"` only where browser state or event handlers require
  it.
- API handlers should follow the existing route patterns: authenticate where
  required, validate untrusted input with the established Zod conventions,
  return explicit status codes and error messages, and avoid exposing secrets.
- Preserve the existing separation between chat UI in `components/` and
  server-side orchestration in `app/api/` and `lib/`.
- If a change affects chat message or tool-part shapes, keep the corresponding
  definitions and renderers in `tools/index.ts` and `components/parts/`
  consistent.
