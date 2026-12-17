import { count, eq } from "drizzle-orm"
import { createGuardedFetch } from "guarded-fetch"
import { createMCPClient } from "@ai-sdk/mcp"
import { z } from "zod"

import { db } from "@/db"
import { customSkills, mcpIntegrations } from "@/db/schema"
import { listCustomExtensions } from "@/lib/custom-extensions"
import { getSession } from "@/lib/session"

const skillSchema = z.object({
  type: z.literal("skill"),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(240).default(""),
  instructions: z.string().trim().min(1).max(8_000),
})
const pluginSchema = z.object({
  type: z.literal("plugin"),
  name: z.string().trim().min(1).max(80),
  endpoint: z.string().trim().url().max(2_048),
})

export async function GET(request: Request) {
  const session = await getSession(request.headers)
  if (!session) return Response.json({ error: "Authentication required." }, { status: 401 })
  return Response.json(await listCustomExtensions(session.user.id))
}

export async function POST(request: Request) {
  const session = await getSession(request.headers)
  if (!session) return Response.json({ error: "Authentication required." }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 })
  }

  const skill = skillSchema.safeParse(body)
  if (skill.success) {
    const [created] = await db.insert(customSkills).values({
      userId: session.user.id,
      ...skill.data,
    }).returning({ id: customSkills.id })
    return Response.json({ id: created.id }, { status: 201 })
  }

  const plugin = pluginSchema.safeParse(body)
  if (!plugin.success) {
    return Response.json({ error: "Provide a valid skill or plugin definition." }, { status: 400 })
  }

  let endpoint: URL
  try {
    endpoint = new URL(plugin.data.endpoint)
  } catch {
    return Response.json({ error: "Plugin endpoint must be a public HTTPS URL." }, { status: 400 })
  }
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.port && endpoint.port !== "443") {
    return Response.json({ error: "Plugin endpoint must use HTTPS without embedded credentials or a custom port." }, { status: 400 })
  }

  const [{ value: pluginCount }] = await db
    .select({ value: count() })
    .from(mcpIntegrations)
    .where(eq(mcpIntegrations.userId, session.user.id))
  if (pluginCount >= 5) return Response.json({ error: "You can add up to five custom plugins." }, { status: 409 })

  const guardedFetch = createGuardedFetch()
  let client: Awaited<ReturnType<typeof createMCPClient>> | undefined
  try {
    client = await createMCPClient({
      clientName: "Vertix custom plugin setup",
      transport: { type: "http", url: endpoint.toString(), fetch: guardedFetch, redirect: "error" },
    })
    const tools = await client.tools()
    if (!Object.keys(tools).length) throw new Error("This MCP server did not expose any tools.")
  } catch {
    return Response.json({ error: "Could not connect to that MCP server or it exposed no tools. Check the public HTTPS endpoint." }, { status: 422 })
  } finally {
    await client?.close().catch(() => undefined)
    await guardedFetch.close()
  }

  const [created] = await db.insert(mcpIntegrations).values({
    userId: session.user.id,
    name: plugin.data.name,
    endpoint: endpoint.toString(),
    transport: "http",
    status: "active",
  }).returning({ id: mcpIntegrations.id })
  return Response.json({ id: created.id }, { status: 201 })
}
