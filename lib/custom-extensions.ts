import "server-only"

import { and, asc, eq } from "drizzle-orm"
import { createGuardedFetch } from "guarded-fetch"
import { createMCPClient, type MCPClient } from "@ai-sdk/mcp"

import { db } from "@/db"
import { customSkills, mcpIntegrations } from "@/db/schema"

export async function listCustomExtensions(userId: string) {
  const [skills, plugins] = await Promise.all([
    db
      .select({
        id: customSkills.id,
        name: customSkills.name,
        description: customSkills.description,
        instructions: customSkills.instructions,
        enabled: customSkills.enabled,
        updatedAt: customSkills.updatedAt,
      })
      .from(customSkills)
      .where(eq(customSkills.userId, userId))
      .orderBy(asc(customSkills.name)),
    db
      .select({
        id: mcpIntegrations.id,
        name: mcpIntegrations.name,
        endpoint: mcpIntegrations.endpoint,
        status: mcpIntegrations.status,
        createdAt: mcpIntegrations.createdAt,
      })
      .from(mcpIntegrations)
      .where(eq(mcpIntegrations.userId, userId))
      .orderBy(asc(mcpIntegrations.name)),
  ])
  return { skills, plugins }
}

export async function getEnabledSkillInstructions(userId: string) {
  const skills = await db
    .select({ name: customSkills.name, description: customSkills.description, instructions: customSkills.instructions })
    .from(customSkills)
    .where(and(eq(customSkills.userId, userId), eq(customSkills.enabled, true)))
    .orderBy(asc(customSkills.name))
  return skills
    .map(({ name, description, instructions }) =>
      `## ${name}${description ? ` — ${description}` : ""}\n${instructions}`
    )
    .join("\n\n")
    .slice(0, 24_000)
}

export async function createCustomMcpTools(userId: string) {
  const plugins = await db
    .select({ id: mcpIntegrations.id, name: mcpIntegrations.name, endpoint: mcpIntegrations.endpoint })
    .from(mcpIntegrations)
    .where(and(eq(mcpIntegrations.userId, userId), eq(mcpIntegrations.status, "active")))
    .orderBy(asc(mcpIntegrations.name))
    .limit(5)

  const clients: Array<{ client: MCPClient; closeFetch: () => Promise<void> }> = []
  const tools: Record<string, unknown> = {}
  try {
    for (const plugin of plugins) {
      const guardedFetch = createGuardedFetch()
      try {
        const client = await createMCPClient({
          clientName: "Vertix custom plugin",
          transport: {
            type: "http",
            url: plugin.endpoint,
            fetch: guardedFetch,
            redirect: "error",
          },
        })
        clients.push({ client, closeFetch: () => guardedFetch.close() })
        const remoteTools = await client.tools()
        const prefix = `custom_${plugin.id.replaceAll("-", "").slice(0, 8)}_`
        for (const [name, remoteTool] of Object.entries(remoteTools)) {
          const safeName = name.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 40)
          if (!safeName) continue
          tools[`${prefix}${safeName}`] = remoteTool
        }
      } catch (error) {
        await guardedFetch.close()
        console.error(`Unable to connect custom MCP plugin ${plugin.id}.`, error)
      }
    }
  } catch (error) {
    await closeCustomMcpClients(clients)
    throw error
  }

  return { tools, clients, close: () => closeCustomMcpClients(clients) }
}

async function closeCustomMcpClients(
  clients: Array<{ client: MCPClient; closeFetch: () => Promise<void> }>
) {
  await Promise.all(
    clients.map(async ({ client, closeFetch }) => {
      try {
        await client.close()
      } finally {
        await closeFetch()
      }
    })
  )
}
