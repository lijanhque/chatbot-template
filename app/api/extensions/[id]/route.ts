import { and, eq } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/db"
import { customSkills, mcpIntegrations } from "@/db/schema"
import { getSession } from "@/lib/session"

const idSchema = z.string().uuid()
const updateSchema = z.object({
  enabled: z.boolean().optional(),
  active: z.boolean().optional(),
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().max(240).optional(),
  instructions: z.string().trim().min(1).max(8_000).optional(),
}).refine((value) => Object.keys(value).length > 0)

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession(request.headers)
  if (!session) return Response.json({ error: "Authentication required." }, { status: 401 })
  const { id } = await params
  if (!idSchema.safeParse(id).success) return Response.json({ error: "Extension not found." }, { status: 404 })

  let body: unknown
  try { body = await request.json() } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 })
  }
  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) return Response.json({ error: "Invalid extension update." }, { status: 400 })

  const { active, ...skillUpdates } = parsed.data
  const [skill] = await db.update(customSkills)
    .set({ ...skillUpdates, updatedAt: new Date() })
    .where(and(eq(customSkills.id, id), eq(customSkills.userId, session.user.id)))
    .returning({ id: customSkills.id })
  if (skill) return Response.json({ ok: true })

  if (active !== undefined && Object.keys(parsed.data).every((key) => key === "active")) {
    const [plugin] = await db.update(mcpIntegrations)
      .set({ status: active ? "active" : "disabled", updatedAt: new Date() })
      .where(and(eq(mcpIntegrations.id, id), eq(mcpIntegrations.userId, session.user.id)))
      .returning({ id: mcpIntegrations.id })
    if (plugin) return Response.json({ ok: true })
  }
  return Response.json({ error: "Extension not found." }, { status: 404 })
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession(request.headers)
  if (!session) return Response.json({ error: "Authentication required." }, { status: 401 })
  const { id } = await params
  if (!idSchema.safeParse(id).success) return Response.json({ error: "Extension not found." }, { status: 404 })

  const [skill] = await db.delete(customSkills)
    .where(and(eq(customSkills.id, id), eq(customSkills.userId, session.user.id)))
    .returning({ id: customSkills.id })
  if (skill) return Response.json({ ok: true })

  const [plugin] = await db.delete(mcpIntegrations)
    .where(and(eq(mcpIntegrations.id, id), eq(mcpIntegrations.userId, session.user.id)))
    .returning({ id: mcpIntegrations.id })
  return plugin
    ? Response.json({ ok: true })
    : Response.json({ error: "Extension not found." }, { status: 404 })
}
