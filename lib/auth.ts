import "server-only"

import { drizzleAdapter } from "@better-auth/drizzle-adapter"
import { betterAuth } from "better-auth"

import { db } from "@/db"
import { account, session, user, verification } from "@/db/schema"

const secret = process.env.BETTER_AUTH_SECRET
const configuredBaseURL = process.env.BETTER_AUTH_URL?.trim()
let configuredOrigin: string | undefined

if (configuredBaseURL) {
  try {
    configuredOrigin = new URL(configuredBaseURL).origin
  } catch {
    throw new Error(
      "BETTER_AUTH_URL must be an absolute URL, for example https://app.example.com."
    )
  }
}

const baseURL = configuredOrigin ?? {
  allowedHosts: [
    "*.app.github.dev",
    "chatbot-template-ebon-zeta.vercel.app",
    "chatbot-template-beryl-three.vercel.app",
    "localhost:3000",
    "127.0.0.1:3000",
  ],
  protocol: "auto" as const,
}

if (!secret) {
  throw new Error(
    "BETTER_AUTH_SECRET is required to initialize authentication."
  )
}

export const auth = betterAuth({
  appName: "Vertix",
  baseURL,
  trustedOrigins: [
    ...(configuredOrigin ? [configuredOrigin] : []),
    "https://chatbot-template-ebon-zeta.vercel.app",
    "https://chatbot-template-beryl-three.vercel.app",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
  ],
  secret,
  advanced: {
    trustedProxyHeaders: true,
  },
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
})
