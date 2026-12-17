import "server-only"

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto"
import { and, eq } from "drizzle-orm"
import { createGuardedFetch } from "guarded-fetch"
import {
  auth,
  createMCPClient,
  type MCPClient,
  type OAuthAuthorizationServerInformation,
  type OAuthClientInformation,
  type OAuthClientProvider,
  type OAuthTokens,
} from "@ai-sdk/mcp"

import { db } from "@/db"
import { notionConnections } from "@/db/schema"

export const notionStateCookieName = "notion_connect_state"
export const notionStateMaxAgeSeconds = 600
export const notionMcpUrl = "https://mcp.notion.com/mcp"

type NotionOAuthConfig = {
  callbackUrl: string
  appUrl: URL
  secret: string
}

type NotionConnectionPatch = Partial<
  Pick<
    typeof notionConnections.$inferInsert,
    | "encryptedTokens"
    | "tokensFingerprint"
    | "encryptedClientInformation"
    | "clientInformationDynamicallyRegistered"
    | "encryptedAuthorizationServerInformation"
    | "encryptedCodeVerifier"
    | "oauthState"
    | "connectedAt"
  >
>

export function getNotionOAuthConfig(
  requestUrl?: string
): NotionOAuthConfig | null {
  const secret = process.env.BETTER_AUTH_SECRET?.trim()
  const configuredUrl = process.env.BETTER_AUTH_URL?.trim()
  const appUrlValue = configuredUrl || requestUrl
  if (!secret || !appUrlValue) return null

  try {
    const appUrl = new URL(appUrlValue)
    if (
      appUrl.protocol !== "https:" &&
      !(
        appUrl.protocol === "http:" &&
        (appUrl.hostname === "localhost" || appUrl.hostname === "127.0.0.1")
      )
    ) {
      return null
    }
    if (
      !configuredUrl &&
      !isTrustedRequestHost(appUrl.hostname)
    ) {
      return null
    }

    return {
      appUrl,
      callbackUrl: new URL(
        "/api/integrations/notion/callback",
        appUrl
      ).toString(),
      secret,
    }
  } catch {
    return null
  }
}

function isTrustedRequestHost(hostname: string) {
  return (
    hostname.endsWith(".app.github.dev") ||
    hostname === "chatbot-template-ebon-zeta.vercel.app" ||
    hostname === "chatbot-template-beryl-three.vercel.app" ||
    hostname === "localhost" ||
    hostname === "127.0.0.1"
  )
}

export function createNotionConnectState(userId: string, secret: string) {
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      expiresAt: Math.floor(Date.now() / 1000) + notionStateMaxAgeSeconds,
      nonce: randomBytes(32).toString("base64url"),
    })
  ).toString("base64url")
  const signature = createHmac("sha256", secret)
    .update(payload)
    .digest("base64url")
  return `${payload}.${signature}`
}

export function verifyNotionConnectState(
  state: string | null,
  cookieState: string | undefined,
  userId: string,
  secret: string
) {
  if (
    !state ||
    !cookieState ||
    state.length > 2048 ||
    cookieState.length > 2048
  ) {
    return false
  }

  const [payload, signature, extra] = cookieState.split(".")
  if (!payload || !signature || extra) return false

  const expectedSignature = createHmac("sha256", secret)
    .update(payload)
    .digest("base64url")
  if (!safeEqual(signature, expectedSignature)) return false

  try {
    const decoded: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    )
    if (!isRecord(decoded)) return false
    const now = Math.floor(Date.now() / 1000)
    return (
      decoded.userId === userId &&
      typeof decoded.expiresAt === "number" &&
      decoded.expiresAt > now &&
      decoded.expiresAt <= now + notionStateMaxAgeSeconds &&
      typeof decoded.nonce === "string" &&
      decoded.nonce.length >= 32
    )
  } catch {
    return false
  }
}

export async function getNotionConnectionStatus(userId: string) {
  const [connection] = await db
    .select({
      encryptedTokens: notionConnections.encryptedTokens,
      connectedAt: notionConnections.connectedAt,
    })
    .from(notionConnections)
    .where(eq(notionConnections.userId, userId))
    .limit(1)

  return connection?.encryptedTokens
    ? { connectedAt: connection.connectedAt }
    : null
}

export async function isNotionConnected(userId: string) {
  return (await getNotionConnectionStatus(userId)) !== null
}

export async function disconnectNotion(userId: string) {
  await db.delete(notionConnections).where(eq(notionConnections.userId, userId))
}

export async function startNotionAuthorization(
  userId: string,
  requestUrl?: string
) {
  const config = getNotionOAuthConfig(requestUrl)
  if (!config) throw new Error("Notion MCP OAuth is not configured.")

  const guardedFetch = createGuardedFetch()
  let authorizationUrl: URL | undefined
  try {
    const result = await auth(
      createNotionOAuthProvider(userId, config, (url) => {
        authorizationUrl = url
      }),
      {
        serverUrl: notionMcpUrl,
        fetchFn: guardedFetch,
      }
    )

    if (result === "AUTHORIZED") return null
    if (!authorizationUrl) {
      throw new Error("Notion did not return an authorization URL.")
    }
    return authorizationUrl
  } finally {
    await guardedFetch.close()
  }
}

export async function finishNotionAuthorization(
  userId: string,
  code: string,
  state: string,
  issuer: string | undefined,
  requestUrl?: string
) {
  const config = getNotionOAuthConfig(requestUrl)
  if (!config) throw new Error("Notion MCP OAuth is not configured.")

  const guardedFetch = createGuardedFetch()
  try {
    return await auth(createNotionOAuthProvider(userId, config), {
      serverUrl: notionMcpUrl,
      authorizationCode: code,
      callbackState: state,
      callbackIssuer: issuer,
      fetchFn: guardedFetch,
    })
  } finally {
    await guardedFetch.close()
  }
}

export async function createNotionMcpSession(
  userId: string,
  requestUrl?: string
) {
  const config = getNotionOAuthConfig(requestUrl)
  if (!config) throw new Error("Notion MCP OAuth is not configured.")

  const guardedFetch = createGuardedFetch()
  let client: MCPClient
  try {
    client = await createMCPClient({
      clientName: "chatbot-template",
      transport: {
        type: "http",
        url: notionMcpUrl,
        authProvider: createNotionOAuthProvider(userId, config),
        fetch: guardedFetch,
        redirect: "error",
      },
    })
  } catch (error) {
    await guardedFetch.close()
    throw error
  }

  return {
    client,
    async close() {
      try {
        await client.close()
      } finally {
        await guardedFetch.close()
      }
    },
  }
}

function createNotionOAuthProvider(
  userId: string,
  config: NotionOAuthConfig,
  onAuthorizationUrl?: (url: URL) => void
): OAuthClientProvider {
  async function loadConnection() {
    const [connection] = await db
      .select()
      .from(notionConnections)
      .where(eq(notionConnections.userId, userId))
      .limit(1)
    return connection ?? null
  }

  async function savePatch(patch: NotionConnectionPatch) {
    await db
      .insert(notionConnections)
      .values({ userId, ...patch })
      .onConflictDoUpdate({
        target: notionConnections.userId,
        set: { ...patch, updatedAt: new Date() },
      })
  }

  function decryptJson<T>(value: string | null): T | undefined {
    if (!value) return undefined
    const parsed: unknown = JSON.parse(
      decryptNotionSecret(value, config.secret)
    )
    return parsed as T
  }

  return {
    get redirectUrl() {
      return config.callbackUrl
    },
    get clientMetadata() {
      return {
        redirect_uris: [config.callbackUrl],
        application_type: "web" as const,
        token_endpoint_auth_method: "none",
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        client_name: "Chatbot Template",
      }
    },
    async tokens() {
      const connection = await loadConnection()
      return decryptJson<OAuthTokens>(connection?.encryptedTokens ?? null)
    },
    async saveTokens(tokens) {
      const serialized = JSON.stringify(tokens)
      await savePatch({
        encryptedTokens: encryptNotionSecret(serialized, config.secret),
        tokensFingerprint: fingerprintTokens(tokens),
        connectedAt: new Date(),
      })
    },
    async clientInformation() {
      const connection = await loadConnection()
      return decryptJson<OAuthClientInformation>(
        connection?.encryptedClientInformation ?? null
      )
    },
    async saveClientInformation(clientInformation) {
      await savePatch({
        encryptedClientInformation: encryptNotionSecret(
          JSON.stringify(clientInformation),
          config.secret
        ),
        clientInformationDynamicallyRegistered: true,
      })
    },
    async isClientInformationDynamicallyRegistered() {
      const connection = await loadConnection()
      return connection?.clientInformationDynamicallyRegistered ?? false
    },
    async authorizationServerInformation() {
      const connection = await loadConnection()
      return decryptJson<OAuthAuthorizationServerInformation>(
        connection?.encryptedAuthorizationServerInformation ?? null
      )
    },
    async saveAuthorizationServerInformation(information) {
      await savePatch({
        encryptedAuthorizationServerInformation: encryptNotionSecret(
          JSON.stringify(information),
          config.secret
        ),
      })
    },
    async saveCodeVerifier(codeVerifier) {
      await savePatch({
        encryptedCodeVerifier: encryptNotionSecret(codeVerifier, config.secret),
      })
    },
    async codeVerifier() {
      const connection = await loadConnection()
      const verifier = connection?.encryptedCodeVerifier
      if (!verifier) {
        throw new Error("The Notion authorization verifier is missing.")
      }
      return decryptNotionSecret(verifier, config.secret)
    },
    async state() {
      return randomBytes(32).toString("base64url")
    },
    async saveState(state) {
      await savePatch({ oauthState: state })
    },
    async storedState() {
      const connection = await loadConnection()
      return connection?.oauthState ?? undefined
    },
    redirectToAuthorization(authorizationUrl) {
      if (onAuthorizationUrl) {
        onAuthorizationUrl(authorizationUrl)
        return
      }
      throw new Error(
        "Notion authorization is required. Reconnect Notion in the Plugins panel."
      )
    },
    validateAuthorizationServerURL(serverUrl, authorizationServerUrl) {
      const server = new URL(serverUrl)
      const authorizationServer = new URL(authorizationServerUrl)
      if (
        server.origin !== "https://mcp.notion.com" ||
        authorizationServer.origin !== server.origin
      ) {
        throw new Error("Notion returned an unexpected OAuth authorization server.")
      }
    },
    async validateResourceURL(serverUrl, resource) {
      const server = new URL(serverUrl)
      const selectedResource = new URL(resource ?? server)
      if (
        server.origin !== "https://mcp.notion.com" ||
        selectedResource.origin !== server.origin ||
        selectedResource.username ||
        selectedResource.password
      ) {
        throw new Error("Notion returned an unexpected OAuth resource URL.")
      }
      return selectedResource
    },
    async invalidateCredentials(scope, context) {
      if (scope === "all") {
        await db
          .delete(notionConnections)
          .where(eq(notionConnections.userId, userId))
        return
      }

      if (scope === "tokens") {
        const conditions = [
          eq(notionConnections.userId, userId),
          ...(context
            ? [eq(notionConnections.tokensFingerprint, fingerprintTokens(context.tokens))]
            : []),
        ]
        await db
          .update(notionConnections)
          .set({
            encryptedTokens: null,
            tokensFingerprint: null,
            connectedAt: null,
            updatedAt: new Date(),
          })
          .where(and(...conditions))
        return
      }

      if (scope === "client") {
        await db
          .update(notionConnections)
          .set({
            encryptedClientInformation: null,
            clientInformationDynamicallyRegistered: false,
            encryptedAuthorizationServerInformation: null,
            updatedAt: new Date(),
          })
          .where(eq(notionConnections.userId, userId))
        return
      }

      await db
        .update(notionConnections)
        .set({
          encryptedCodeVerifier: null,
          oauthState: null,
          updatedAt: new Date(),
        })
        .where(eq(notionConnections.userId, userId))
    },
  }
}

function encryptNotionSecret(value: string, secret: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv(
    "aes-256-gcm",
    createHash("sha256").update(secret).digest(),
    iv
  )
  const ciphertext = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ])
  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".")
}

function decryptNotionSecret(encryptedValue: string, secret: string) {
  const [version, encodedIv, encodedTag, encodedCiphertext, extra] =
    encryptedValue.split(".")
  if (
    version !== "v1" ||
    !encodedIv ||
    !encodedTag ||
    !encodedCiphertext ||
    extra
  ) {
    throw new Error("Stored Notion connection data is invalid.")
  }

  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      createHash("sha256").update(secret).digest(),
      Buffer.from(encodedIv, "base64url")
    )
    decipher.setAuthTag(Buffer.from(encodedTag, "base64url"))
    return Buffer.concat([
      decipher.update(Buffer.from(encodedCiphertext, "base64url")),
      decipher.final(),
    ]).toString("utf8")
  } catch {
    throw new Error(
      "Unable to decrypt the stored Notion connection. Check BETTER_AUTH_SECRET."
    )
  }
}

function fingerprintTokens(tokens: OAuthTokens) {
  return createHash("sha256")
    .update(JSON.stringify(tokens))
    .digest("base64url")
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function safeEqual(first: string, second: string) {
  const firstBuffer = Buffer.from(first)
  const secondBuffer = Buffer.from(second)
  return (
    firstBuffer.length === secondBuffer.length &&
    timingSafeEqual(firstBuffer, secondBuffer)
  )
}
