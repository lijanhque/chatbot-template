import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { ProjectsPage } from "@/components/projects-page"
import { getSession } from "@/lib/session"
import { listProjects } from "@/lib/projects"

export default async function Page() {
  const session = await getSession(await headers())
  if (!session) redirect("/login")

  const projects = await listProjects(session.user.id)
  return <ProjectsPage initialProjects={projects} />
}