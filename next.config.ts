import type { NextConfig } from "next"

function getHost(value?: string): string | undefined {
  if (!value) return undefined

  try {
    const normalized = value.includes("://") ? value : `https://${value}`
    return new URL(normalized).host
  } catch {
    return undefined
  }
}

function getServerActionAllowedOrigins(): string[] {
  const origins = new Set<string>()

  if (process.env.NODE_ENV !== "production") {
    origins.add("localhost:3000")
    origins.add("127.0.0.1:3000")
  }

  const codespaceName = process.env.CODESPACE_NAME
  const forwardingDomain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
  if (codespaceName && forwardingDomain) {
    origins.add(
      `${codespaceName}-${process.env.PORT || "3000"}.${forwardingDomain}`
    )
  }

  const environmentOrigins = [
    process.env.BETTER_AUTH_URL,
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
  for (const origin of environmentOrigins) {
    const host = getHost(origin)
    if (host) origins.add(host)
  }

  const customOrigins =
    process.env.SERVER_ACTION_ALLOWED_ORIGINS?.split(",") ?? []
  for (const origin of customOrigins) {
    const host = getHost(origin.trim())
    if (host) origins.add(host)
  }

  return [...origins]
}

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  experimental: {
    serverActions: {
      allowedOrigins: getServerActionAllowedOrigins(),
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ]
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
  turbopack: {
    resolveAlias: {
      clsx: "cn",
      "tailwind-merge": "cn",
    },
  },
}

export default nextConfig
