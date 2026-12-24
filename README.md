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
- Agent Skills for reusable code review, deep research, and technical writing instructions
- Agent mode with bounded multi-step research, parallel research workers, source verification, and current official AI SDK documentation lookup when relevant
- Personalized prompt suggestions generated with Gemini from recent chats and the currently enabled chat mode and tools
- Optional Parallel web search and sandboxed Python code execution
- GitHub App repository browsing with expandable file previews, issue search, and pull request summaries
- Notion MCP integration with per-user OAuth, dynamic tool discovery, and approval for non-read-only actions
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

## Checks and production build

Run the available checks before deploying:

```bash
pnpm lint
pnpm typecheck
pnpm build
```

After a successful build, serve it locally with:

```bash
pnpm start
```

## Configuration

| Env var                  | Required               | Description                                                                                            |
| ------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`           | Yes                    | Neon Postgres connection string.                                                                       |
| `BETTER_AUTH_SECRET`     | Yes                    | Random server-only Better Auth secret; also protects the GitHub installation state and tool approvals. |
| `BETTER_AUTH_URL`        | Yes                    | Canonical app URL, such as `http://localhost:3000` in development.                                     |
| `SERVER_ACTION_ALLOWED_ORIGINS` | Proxy deployments | Optional comma-separated hostnames trusted for Server Actions when proxy headers do not match the browser origin. |
| `BLOB_READ_WRITE_TOKEN`  | For uploads            | Vercel Blob token used for chat attachments.                                                           |
| `AI_GATEWAY_API_KEY`     | Local dev only         | AI Gateway API key. Not needed on Vercel deployments using OIDC.                                       |
| `OPENROUTER_API_KEY`     | OpenRouter models and Agent mode | API key used by the OpenRouter model choices and free-model research worker. |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Agent mode | Google AI Studio API key for the Gemini orchestrator and research worker. |
| `PARALLEL_API_KEY`       | Parallel web search    | Optional server-only key; enables the Parallel search toggle in the chat composer.                     |
| `VERCEL_OIDC_TOKEN`      | Python code execution  | Server-only Vercel OIDC token used to create isolated Vercel Sandboxes.                                |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe checkout | Public Stripe publishable key used by Embedded Checkout. |
| `STRIPE_SECRET_KEY`     | Stripe billing         | Server-only Stripe secret key.                                                                         |
| `STRIPE_WEBHOOK_SECRET` | Optional billing sync  | Server-only signing secret for `/api/stripe/webhook`; checkout itself does not require it.               |
| `UPSTASH_REDIS_REST_URL` | Rate limiting          | REST URL for the Upstash Redis database used by request limits.                                        |
| `UPSTASH_REDIS_REST_TOKEN` | Rate limiting        | Server-only REST token for Upstash Redis.                                                               |
| `GITHUB_APP_ID`          | GitHub integration     | Numeric GitHub App ID; used to verify the app's installation.                                          |
| `GITHUB_APP_SLUG`        | GitHub integration     | GitHub App slug used by the installation flow (for example, `vertexagentoop`).                         |
| `GITHUB_APP_PRIVATE_KEY` | GitHub integration     | GitHub App RSA private key from **Private keys**. Server-only; escaped `\n` sequences are supported.   |
| `GOOGLE_CLIENT_ID`       | Google Docs/Sheets     | OAuth 2.0 Web application client ID; server-only.                                                      |
| `GOOGLE_CLIENT_SECRET`   | Google Docs/Sheets     | OAuth 2.0 Web application client secret; server-only.                                                  |

### Subscriptions and rate limits

The app offers a free tier and two monthly Stripe subscriptions. Pro is $10
USD/month; Max is $50 USD/month. Paid plans unlock Agent mode and connected
plugins. Checkout creates the monthly recurring Prices inline from the plan
catalog; Stripe Dashboard Products and Price IDs are not required. After
checkout, the return page verifies the Stripe session and activates the
subscription. A webhook signing secret is optional for checkout, but a webhook
at `/api/stripe/webhook` is recommended to synchronize renewals, cancellations,
and other later subscription changes. Redis uses `Redis.fromEnv()`, which reads
`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` and falls back to Vercel's
`KV_REST_API_URL` / `KV_REST_API_TOKEN`.

| Plan | Daily token budget | New chats per UTC day | Chat requests per 5 hours |
| ---- | -----------------: | --------------------: | ------------------------: |
| Free | 100,000 | 20 | 15 |
| Pro  | 300,000 | 75 | 45 |
| Max  | 1,500,000 | 300 | 225 |

Chat also has per-minute burst limits (6/20/40 requests by tier); prompt
suggestions have separate per-minute limits (5/10/20). Daily token and new-chat
counters reset at midnight UTC. Upstash sliding-window counters enforce the
request limits. If Upstash is unavailable or not configured, protected AI
endpoints fail with `503` rather than bypassing the limits. These controls do
not guarantee a fixed third-party model-provider spend.

Create a Redis database in the Upstash Console, then copy its REST URL and token
to `.env.local`. Keep both values server-only and do not commit them.

Configure Stripe's customer portal in the Stripe Dashboard if users should
change plans or cancel without contacting support. For automatic lifecycle
updates, register a webhook at `/api/stripe/webhook` for `checkout.session.completed`,
`checkout.session.async_payment_succeeded`, and the
`customer.subscription.created`, `.updated`, `.deleted`, `.paused`, and
`.resumed` events. For local development, forward Stripe test events with:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

Set the printed `whsec_...` value as `STRIPE_WEBHOOK_SECRET`. After changing
`db/schema.ts`, generate and apply the database migration:

```bash
pnpm db:generate
pnpm db:migrate
```

Do not run migrations against production until the generated SQL has been
reviewed and a backup/rollout plan is in place.

The model list lives in [lib/models.ts](lib/models.ts) — the first entry is the default model.

Agent mode requires `GOOGLE_GENERATIVE_AI_API_KEY` and `OPENROUTER_API_KEY`.
The Gemini 3.5 Flash main agent can delegate independent research tasks in
parallel to Gemini 4 Helium and the single OpenRouter free-model router. It
synthesizes their findings into a structured report and visual canvas.
Using separate providers diversifies requests but does not bypass provider
quotas or guarantee availability.
For current web research, configure
`PARALLEL_API_KEY`; without it, the
agent can still read specific URLs but will state that it could not search or
verify current web sources. Agent mode keeps the existing token budget and
bounded step limits, and caps research delegation at six worker tasks per
Agent run.
When a question involves the AI SDK, configured research workers prioritize
the current official documentation at [ai-sdk.dev](https://ai-sdk.dev).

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

## Connect Google Docs and Sheets

1. In Google Cloud Console, select a project, enable the **Google Docs API** and **Google Sheets API**, and configure the OAuth consent screen. Add test users if the consent screen is in testing mode.
2. Create an OAuth client ID with application type **Web application**. Add this exact URI under **Authorized redirect URIs**:
   - Local development: `http://localhost:3000/api/integrations/google/callback`
   - Deployment: `https://<your-app-domain>/api/integrations/google/callback`

   Use the same origin as `BETTER_AUTH_URL`. An authorized JavaScript origin is not required for this server-side OAuth flow.

3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the server environment. `BETTER_AUTH_SECRET` and a valid `BETTER_AUTH_URL` are also required. Do not expose any of these as a `NEXT_PUBLIC_*` variable; restart the app after changing environment variables.
4. Sign in, open **Browse plugins**, choose **Google Docs** or **Google Sheets**, then select **Connect**. The app requests access to Google Docs and Sheets; document creation and edits require explicit approval in chat. Disconnecting revokes the saved Google authorization.

The Google tools read Docs and Sheets by their IDs (the ID is in the file URL), create new documents or spreadsheets, and append text or rows. Sheets tools can also read a cell range in A1 notation or replace a range. The app encrypts the stored OAuth refresh token using `BETTER_AUTH_SECRET`; changing that secret requires users to reconnect Google.

## Connect Notion

1. Set `BETTER_AUTH_SECRET` on the server. Set `BETTER_AUTH_URL` to the canonical app origin when possible; trusted GitHub Codespaces and local origins can also be detected from the request. No Notion OAuth client ID or client secret is needed; the integration uses AI SDK MCP OAuth discovery and dynamic client registration with PKCE.
2. Set `BETTER_AUTH_URL` to the app's public origin. The callback URL is derived from it (`/api/integrations/notion/callback`) and is supplied during MCP's dynamic client registration; no separate Notion client or manual callback registration is needed.
3. Sign in, open **Browse plugins**, choose **Notion**, and select **Connect**. Sign in to Notion and approve the requested workspace access.
4. Select **Notion workspace** to enable its tools in standard chat. The app discovers tool schemas from `https://mcp.notion.com/mcp` for each selected request. Tools that Notion does not explicitly mark read-only require approval in chat.

The MCP OAuth tokens, client registration, PKCE verifier, and authorization state are encrypted in the database with `BETTER_AUTH_SECRET`. Changing that secret requires reconnecting Notion. Disconnecting removes the saved credentials from this app; to revoke the grant itself, remove the connected client in Notion settings. Notion MCP and OAuth details are documented in the [Notion MCP setup guide](https://developers.notion.com/guides/mcp/get-started-with-mcp) and [AI SDK MCP guide](https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools).

## Security

The `/api/chat` route requires a signed-in user and applies per-user token and conversation limits. Before putting it in front of real traffic you should still:

- **Rate limit it.** Add [Vercel Firewall / WAF](https://vercel.com/docs/security/vercel-waf) rules or [`@upstash/ratelimit`](https://github.com/upstash/ratelimit-js) so a single client can't drain your credits (denial-of-wallet).
- **Cap spend.** Set an [AI Gateway spend limit](https://vercel.com/docs/ai-gateway/observability-and-spend/budgets) as a backstop.
- **Add auth** if the chatbot isn't meant to be public.

The route already validates the request body, restricts models to [lib/models.ts](lib/models.ts), caps output tokens and step count, and aborts generation on client disconnect — but those bound a single request, not overall volume.

## How it works

- [app/api/chat/route.ts](app/api/chat/route.ts) streams responses with `streamText`
- [components/chat.tsx](components/chat.tsx) renders the conversation with `useChat` and shadcn chat primitives.
- [tools/](tools) defines the tools — one file per tool (the filename is the model-facing tool name), composed in [tools/index.ts](tools/index.ts): public GitHub repository stats, the interactive `ask_user` questionnaire, selectable GitHub App and Google Docs/Sheets plugins, dynamically discovered Notion MCP tools, Parallel web search, and opt-in sandboxed Python execution.

## Tool parts

Assistant messages are a list of typed parts. [components/chat-message.tsx](components/chat-message.tsx) switches on `part.type` and delegates each one to a component in [components/parts/](components/parts):

| Part type                                        | Component                                                         | Renders                                                                                                                                      |
| ------------------------------------------------ | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `text`                                           | [text-part.tsx](components/parts/text-part.tsx)                   | Markdown via react-markdown and shadcn/typeset.                                                                                              |
| `tool-github_repo`                               | [github-repo-part.tsx](components/parts/github-repo-part.tsx)     | A spinner while the lookup runs, then a linked stat line (stars, forks, language).                                                           |
| GitHub App tools                                 | [github-plugin-part.tsx](components/parts/github-plugin-part.tsx) | Issue and pull request results, repository paths, and expandable source-file previews.                                                       |
| `tool-parallel_search` / `tool-parallel_extract` | [parallel-web-part.tsx](components/parts/parallel-web-part.tsx)   | Parallel search results and page extraction, including source links and excerpts.                                                            |
| `tool-ask_user`                                  | [ask-user-part.tsx](components/parts/ask-user-part.tsx)           | The answered questions inline. Pending questions render in [question-card.tsx](components/question-card.tsx), pinned to the scroller bottom. |
| `source-url`                                     | [sources-part.tsx](components/parts/sources-part.tsx)             | Web search citations, deduped into a "Searched N websites" drawer once the message finishes streaming.                                       |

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
