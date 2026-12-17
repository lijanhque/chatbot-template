# AI tool guidance

- Implement tools in their own `tools/<name>.ts` module and register them in
  `tools/index.ts`. Keep the tool's input schema, description, execution, and
  return type explicit and strongly typed.
- Use the established auth, GitHub integration, provider, and persistence
  helpers rather than accessing credentials or external services ad hoc.
- Treat model-provided input as untrusted. Validate it, scope user data to the
  authenticated user, and make consequential actions require the same explicit
  approval used by existing tools.
- When a tool adds a new UI message part, update its inferred types and add or
  update the matching renderer under `components/parts/` and its dispatch in
  `components/chat-message.tsx`.
- Keep tool behavior opt-in when it can incur provider costs or execute code;
  honor the existing configuration and per-request enablement patterns.
