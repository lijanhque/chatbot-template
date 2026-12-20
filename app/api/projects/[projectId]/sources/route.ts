import { del } from "@vercel/blob"
import { putUserFile } from "@/lib/blob"
import { getProject, listProjectSources, saveProjectSource } from "@/lib/projects"
import { extractProjectSourceText } from "@/lib/project-source-extraction"
import { getSession } from "@/lib/session"
import { z } from "zod"

const MAX_SOURCE_SIZE_BYTES = 25 * 1024 * 1024
const projectIdSchema = z.string().uuid()
const sourceTypes: Record<string, string> = {
  txt: "text/plain",
  md: "text/markdown",
  markdown: "text/markdown",
  csv: "text/csv",
  json: "application/json",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
}

function safeFilename(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "source.txt"
  return base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "source.txt"
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }

  const { projectId } = await params
  if (!projectIdSchema.safeParse(projectId).success) {
    return Response.json({ error: "Invalid project ID." }, { status: 400 })
  }
  const project = await getProject(session.user.id, projectId)
  if (!project) {
    return Response.json({ error: "Project not found." }, { status: 404 })
  }

  return Response.json({ sources: await listProjectSources(session.user.id, projectId) })
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const session = await getSession(request.headers)
  if (!session) {
    return Response.json({ error: "Authentication required." }, { status: 401 })
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return Response.json(
      { error: "Vercel Blob is not configured on this server." },
      { status: 503 }
    )
  }

  const { projectId } = await params
  if (!projectIdSchema.safeParse(projectId).success) {
    return Response.json({ error: "Invalid project ID." }, { status: 400 })
  }
  const project = await getProject(session.user.id, projectId)
  if (!project) {
    return Response.json({ error: "Project not found." }, { status: 404 })
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return Response.json({ error: "Invalid upload request." }, { status: 400 })
  }

  const file = formData.get("file")
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ error: "Choose a non-empty source file." }, { status: 400 })
  }
  if (file.size > MAX_SOURCE_SIZE_BYTES) {
    return Response.json({ error: "Source files must be 25 MB or smaller." }, { status: 413 })
  }

  const filename = safeFilename(file.name)
  const extension = filename.split(".").pop()?.toLowerCase() ?? ""
  const contentType = sourceTypes[extension]
  if (!contentType) {
    return Response.json(
      { error: "Project sources support TXT, Markdown, CSV, JSON, PDF, DOCX, XLSX, and PPTX files." },
      { status: 415 }
    )
  }

  let extractedText: string
  try {
    extractedText = await extractProjectSourceText(file, extension)
  } catch {
    return Response.json(
      { error: "We couldn't read text from this file. Scanned-image PDFs are not supported yet." },
      { status: 422 }
    )
  }
  if (!extractedText.trim()) {
    return Response.json(
      { error: "This source contains no searchable text. Try a text-based file or PDF." },
      { status: 422 }
    )
  }

  let blob: Awaited<ReturnType<typeof putUserFile>>
  try {
    blob = await putUserFile(
      session.user.id,
      `projects/${projectId}/${crypto.randomUUID()}-${filename}`,
      file,
      contentType
    )
  } catch {
    return Response.json({ error: "Unable to store the source file." }, { status: 502 })
  }

  try {
    const source = await saveProjectSource({
      userId: session.user.id,
      projectId,
      name: filename,
      url: blob.access === "private" ? "" : blob.blob.url,
      pathname: blob.blob.pathname,
      contentType,
      extractedText,
    })
    return Response.json({ source }, { status: 201 })
  } catch {
    await del(blob.blob.url).catch(() => undefined)
    return Response.json({ error: "Unable to register the project source." }, { status: 500 })
  }
}