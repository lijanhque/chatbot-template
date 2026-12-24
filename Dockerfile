FROM node:24-alpine AS base

FROM base AS dependencies
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack enable && corepack prepare pnpm@latest --activate && pnpm install --frozen-lockfile

FROM dependencies AS build
ARG DATABASE_URL=postgresql://build:build@127.0.0.1/build
ENV NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN DATABASE_URL="$DATABASE_URL" \
    BETTER_AUTH_SECRET="build-only-placeholder-secret-not-for-runtime" \
    BETTER_AUTH_URL="http://127.0.0.1:3000" \
    pnpm build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server.js"]
