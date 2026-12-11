import { and, desc, eq } from "drizzle-orm"
import { z } from "zod"

import { db } from "@/db"
import { githubInstallations } from "@/db/schema"
import { getGitHubAppConfig, getPublicAppBaseUrl } from "@/lib/github-app"
import { getSession } from "@/lib/session"

const disconnectSchema = z.object({
  installationId: z.string().regex(/^\d{1,20}$/),
})

export async function GET(request: Request) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  const installations = await db
    .select({
      installationId: githubInstallations.installationId,
      accountLogin: githubInstallations.accountLogin,
      accountType: githubInstallations.accountType,
      repositorySelection: githubInstallations.repositorySelection,
      connectedAt: githubInstallations.connectedAt,
    })
    .from(githubInstallations)
    .where(eq(githubInstallations.userId, session.user.id))
    .orderBy(desc(githubInstallations.connectedAt))

  return Response.json({
    configured: Boolean(getGitHubAppConfig()),
    installations,
  })
}

export async function DELETE(request: Request) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  const origin = request.headers.get("origin")
  const baseUrl = getPublicAppBaseUrl()
  const requestOrigin = new URL(request.url).origin
  if (
    !origin ||
    (origin !== requestOrigin && origin !== baseUrl?.origin)
  ) {
    return Response.json({ error: "Invalid request origin." }, { status: 403 })
  }

  const body: unknown = await request.json().catch(() => null)
  const parsedBody = disconnectSchema.safeParse(body)
  if (!parsedBody.success) {
    return Response.json({ error: "Invalid installation ID." }, { status: 400 })
  }

  await db
    .delete(githubInstallations)
    .where(
      and(
        eq(githubInstallations.userId, session.user.id),
        eq(githubInstallations.installationId, parsedBody.data.installationId)
      )
    )

  return Response.json({ disconnected: true })
}
