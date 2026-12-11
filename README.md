# chatbot-template

A minimal chatbot template built with Next.js, the [AI SDK](https://ai-sdk.dev), [shadcn/ui](https://ui.shadcn.com), [shadcn/react](https://ui.shadcn.com/docs/react/message-scroller), [shadcn/typeset](https://ui.shadcn.com/docs/typeset) and the [Vercel AI Gateway](https://vercel.com/docs/ai-gateway).

<p>
  <a href="https://github.com/shadcn-ui/chatbot-template/stargazers"><img src="https://shieldcn.dev/github/stars/shadcn-ui/chatbot-template.svg?variant=secondary&size=xs" alt="GitHub stars" /></a>
  <a href="https://github.com/shadcn-ui/chatbot-template/forks"><img src="https://shieldcn.dev/github/forks/shadcn-ui/chatbot-template.svg?variant=secondary&size=xs" alt="GitHub forks" /></a>
  <a href="https://github.com/shadcn-ui/chatbot-template/blob/main/LICENSE"><img src="https://shieldcn.dev/github/license/shadcn-ui/chatbot-template.svg?variant=secondary&size=xs" alt="License" /></a>
</p>

## Features

- Streaming chat with markdown rendering and shadcn/typeset
- Tool calling example
- Web search via each provider's built-in search tool
- Optional Parallel web search and sandboxed Python code execution
- GitHub App repository browsing with expandable file previews, issue search, and pull request summaries
- Human-in-the-loop questionnaire. The model can ask clarifying questions, answered with the shadcn questionnaire component

## Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fshadcn-ui%2Fchatbot-template&project-name=chatbot-template&repository-name=chatbot-template)

That's it — no configuration needed. Vercel deployments authenticate to the AI Gateway automatically via OIDC, and usage runs on your team's [AI Gateway credits](https://vercel.com/docs/ai-gateway/pricing).

## Local development

```bash
pnpm install
```

Then give the app a gateway credential, either by pulling an OIDC token from your linked Vercel project:

```bash
vercel link
vercel env pull
```

or by creating an API key in the Vercel dashboard (**AI Gateway → API Keys**) and adding it to `.env.local`:

```bash
cp .env.example .env.local
# then set AI_GATEWAY_API_KEY=...
```

For local authentication, create `BETTER_AUTH_SECRET` with
`openssl rand -base64 32`. Copy the GitHub App private key into
`GITHUB_APP_PRIVATE_KEY`; multiline PEM values and escaped `\n` sequences are
supported. Never commit `.env.local`.

Set `DATABASE_URL` to a reachable Neon Postgres database, then apply the
database schema before starting the app:

```bash
pnpm db:migrate
```

Start the dev server:

```bash
pnpm dev
```

## Configuration

| Env var                  | Required               | Description                                                                                              |
| ------------------------ | ---------------------- | -------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`           | Yes                    | Neon Postgres connection string.                                                                         |
| `BETTER_AUTH_SECRET`     | Yes                    | Random server-only Better Auth secret; also protects the GitHub installation state and tool approvals. |
| `BETTER_AUTH_URL`        | Yes                    | Canonical app URL, such as `http://localhost:3000` in development.                                       |
| `BLOB_READ_WRITE_TOKEN`  | For uploads            | Vercel Blob token used for chat attachments.                                                             |
| `AI_GATEWAY_API_KEY`     | Local dev only          | AI Gateway API key. Not needed on Vercel deployments using OIDC.                                         |
| `OPENROUTER_API_KEY`     | OpenRouter models only | API key used by the OpenRouter model choices.                                                            |
| `PARALLEL_API_KEY`       | Parallel web search     | Optional server-only key; enables the Parallel search toggle in the chat composer.                       |
| `VERCEL_OIDC_TOKEN`      | Python code execution   | Server-only Vercel OIDC token used to create isolated Vercel Sandboxes.                                  |
| `GITHUB_APP_ID`          | GitHub integration     | Numeric GitHub App ID; used to verify the app's installation.                                            |
| `GITHUB_APP_SLUG`        | GitHub integration     | GitHub App slug used by the installation flow (for example, `vertexagentoop`).                          |
| `GITHUB_APP_PRIVATE_KEY` | GitHub integration     | GitHub App RSA private key from **Private keys**. Server-only; escaped `\n` sequences are supported.    |

The model list lives in [lib/models.ts](lib/models.ts) — the first entry is the default model.

### Python code execution

Link the project to Vercel and run `vercel env pull` to populate
`VERCEL_OIDC_TOKEN` in `.env.local`. In the composer, enable **Python code
execution** from the tools menu to let the model run Python in an isolated,
ephemeral Vercel Sandbox. Execution is opt-in per chat request and unavailable
until the server token is configured. The tool returns text output only and
cannot create downloadable files such as PDFs. See the [Vercel Sandbox
documentation](https://vercel.com/docs/vercel-sandbox) for account access,
limits, and pricing.

## Connect GitHub

Create a **GitHub App**, not a GitHub OAuth App. The integration uses GitHub App installations so each user can choose the repositories to grant, and it mints short-lived, permission-scoped tokens server-side. It does not use OAuth user sign-in or need an OAuth client secret.

1. In GitHub, open **Settings → Developer settings → GitHub Apps → New GitHub App**. Set the **Homepage URL** to your canonical app URL (`BETTER_AUTH_URL`).
2. Set **Setup URL** to `https://<your-app-domain>/api/integrations/github/callback` (or `http://localhost:3000/api/integrations/github/callback` for local testing) and enable **Redirect on update**. Leave **Callback URL** unset and keep **Request user authorization (OAuth) during installation** disabled; neither is used. No webhook URL or webhook events are needed.
3. Under **Repository permissions**, grant **Contents: Read-only**, **Issues: Read and write** (label changes require confirmation in chat), and **Pull requests: Read-only**. Leave other permissions at **No access**; repository metadata is granted automatically.
4. Choose **Only on this account** and keep the app private for personal/internal testing. If users on other accounts or organizations need to install it, choose **Any account** and make the app public.
5. Generate a private key under **Private keys**. Set `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, and `GITHUB_APP_PRIVATE_KEY` in the server environment. Keep the private key out of `NEXT_PUBLIC_*` variables and source control, and set `BETTER_AUTH_URL` to the exact public origin of this deployment.
6. Sign in, then choose **Browse plugins → Connect GitHub**. Install the app on the account and select the repositories to grant.

This installation-based integration does not need a GitHub OAuth client ID or secret. The RSA private key is the credential used to sign short-lived App JWTs; generate it under **Private keys** in the GitHub App settings and store it as `GITHUB_APP_PRIVATE_KEY`. The app stores installation IDs and account metadata, not installation access tokens. It mints narrowly permissioned short-lived installation tokens server-side for each tool action. Repository lookups, issue search and labeling, pull request summaries, and repository file/branch/commit lookups are available through the selected plugins. Repository file paths can be listed and file contents are shown in expandable previews in chat; previews are marked when truncated. The app can only read repositories selected for its installation. If token creation fails with HTTP 422 after changing app permissions, approve the permission update for the installation (or reconnect/reinstall the app) and try again. Issue label changes require explicit approval. **Disconnect** removes the installation link from this app; uninstall the GitHub App in GitHub settings to revoke its repository access.

If you later add GitHub OAuth sign-in, that is a separate flow: set an OAuth **Callback URL**, request only the required user scopes, and store its **Client secret** server-side in a separate variable. Never use the PEM private key as an OAuth client secret.

## Security

The `/api/chat` route requires a signed-in user and applies per-user token and conversation limits. Before putting it in front of real traffic you should still:

- **Rate limit it.** Add [Vercel Firewall / WAF](https://vercel.com/docs/security/vercel-waf) rules or [`@upstash/ratelimit`](https://github.com/upstash/ratelimit-js) so a single client can't drain your credits (denial-of-wallet).
- **Cap spend.** Set an [AI Gateway spend limit](https://vercel.com/docs/ai-gateway/observability-and-spend/budgets) as a backstop.
- **Add auth** if the chatbot isn't meant to be public.

The route already validates the request body, restricts models to [lib/models.ts](lib/models.ts), caps output tokens and step count, and aborts generation on client disconnect — but those bound a single request, not overall volume.

## How it works

- [app/api/chat/route.ts](app/api/chat/route.ts) streams responses with `streamText`
- [components/chat.tsx](components/chat.tsx) renders the conversation with `useChat` and shadcn chat primitives.
- [tools/](tools) defines the tools — one file per tool (the filename is the model-facing tool name), composed in [tools/index.ts](tools/index.ts): public GitHub repository stats, the interactive `ask_user` questionnaire, the selectable GitHub App plugins, provider-native web search, and opt-in sandboxed Python execution.

## Tool parts

Assistant messages are a list of typed parts. [components/chat-message.tsx](components/chat-message.tsx) switches on `part.type` and delegates each one to a component in [components/parts/](components/parts):

| Part type          | Component                                                     | Renders                                                                                                                                      |
| ------------------ | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `text`             | [text-part.tsx](components/parts/text-part.tsx)               | Markdown via react-markdown and shadcn/typeset.                                                                                              |
| `tool-github_repo` | [github-repo-part.tsx](components/parts/github-repo-part.tsx) | A spinner while the lookup runs, then a linked stat line (stars, forks, language).                                                           |
| GitHub App tools   | [github-plugin-part.tsx](components/parts/github-plugin-part.tsx) | Issue and pull request results, repository paths, and expandable source-file previews.                                                     |
| `tool-web_search`  | [web-search-part.tsx](components/parts/web-search-part.tsx)   | A "Searching the web…" status while the search runs, then a persistent "Searched the web" line per search.                                   |
| `tool-ask_user`    | [ask-user-part.tsx](components/parts/ask-user-part.tsx)       | The answered questions inline. Pending questions render in [question-card.tsx](components/question-card.tsx), pinned to the scroller bottom. |
| `source-url`       | [sources-part.tsx](components/parts/sources-part.tsx)         | Web search citations, deduped into a "Searched N websites" drawer once the message finishes streaming.                                       |

Tool parts move through states as the stream progresses — `input-streaming` → `input-available` → `output-available` (or `output-error`) — and each component switches on `part.state` to show progress, results, and failures.

### Adding your own tool

1. Create `tools/<name>.ts` (the filename is the model-facing tool name) exporting a `tool()` with a `description`, an `inputSchema`, and an `execute` function (omit `execute` for tools the user answers in the UI, like `ask_user`), then register it in [tools/index.ts](tools/index.ts).
2. Add a part component in [components/parts/](components/parts) and a `case "tool-<name>"` in [chat-message.tsx](components/chat-message.tsx).

Message types are inferred from the tool definitions via `InferUITools`, so `part.input` and `part.output` are fully typed in your part component — renaming a tool field is a build error, not a silent `undefined`.

## Adding components

```bash
npx shadcn@latest add button
```

## License

MIT — see [LICENSE](LICENSE).
