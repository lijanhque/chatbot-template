import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { headers } from "next/headers"

import { ExtensionsWorkspace } from "@/components/extensions-workspace"
import { getSession } from "@/lib/session"
import { listCustomExtensions } from "@/lib/custom-extensions"

export const metadata: Metadata = {
  title: "Skills & Plugins | Vertix",
  description: "Manage reusable assistant skills and custom MCP plugins.",
}

export default async function ExtensionsPage() {
  const session = await getSession(await headers())
  if (!session) redirect("/login")
  const extensions = await listCustomExtensions(session.user.id)
  return (
    <ExtensionsWorkspace
      initialSkills={extensions.skills.map((skill) => ({
        ...skill,
        updatedAt: skill.updatedAt.toISOString(),
      }))}
      initialPlugins={extensions.plugins.map((plugin) => ({
        ...plugin,
        createdAt: plugin.createdAt.toISOString(),
      }))}
    />
  )
}
