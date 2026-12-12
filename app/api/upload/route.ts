import { put } from "@vercel/blob"
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client"

import { getSession } from "@/lib/session"

const allowedContentTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]

const MAX_FILE_SIZE_BYTES = 25 *1024* 1024

// Some browsers/OSes send an empty or generic type for office/text files,
// so fall back to the extension when the reported type is not allowed.
const contentTypeByExtension: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  json: "application/json",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
}

function resolveContentType(file: File) {
  if (file.type && allowedContentTypes.includes(file.type)) {
    return file.type
  }
  const extension = file.name.split(".").pop()?.toLowerCase()
  return extension ? contentTypeByExtension[extension] : undefined
}

function sanitizeFilename(name: string) {
  const base = name.split(/[\\/]/).pop() ?? ""
  const safe = base.replace(/[^a-zA-Z0-9._-]/g, "_")
  return safe && safe !== "." && safe !== ".." ? safe : "upload"
}

export async function POST(request: Request) {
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

  const contentType = request.headers.get("content-type") ?? ""

  // Server-side upload: the browser POSTs the file to this route (same
  // origin, so no CORS issues) and we store it with `put()` and return the
  // public blob URL in the JSON response. This is the path the prompt
  // input uses, because the direct browser-to-blob PUT used by client
  // token uploads is blocked by CORS in some environments (e.g. localhost).
  if (contentType.includes("multipart/form-data")) {
    let file: FormDataEntryValue | null
    try {
      const formData = await request.formData()
      file = formData.get("file")
    } catch {
      return Response.json({ error: "Invalid upload request." }, { status: 400 })
    }

    if (!(file instanceof File)) {
      return Response.json({ error: "No file was provided." }, { status: 400 })
    }
    if (file.size === 0) {
      return Response.json({ error: "The selected file is empty." }, { status: 400 })
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return Response.json(
        { error: "File is larger than the 25 MB upload limit." },
        { status: 413 }
      )
    }

    const resolvedContentType = resolveContentType(file)
    if (!resolvedContentType) {
      return Response.json(
        { error: `Unsupported file type: ${file.type || file.name}` },
        { status: 415 }
      )
    }

    try {
      const blob = await put(
        `${session.user.id}/${crypto.randomUUID()}-${sanitizeFilename(file.name)}`,
        file,
        {
          access: "public",
          contentType: resolvedContentType,
          addRandomSuffix: true,
        }
      )
      return Response.json({
        url: blob.url,
        downloadUrl: blob.downloadUrl,
        pathname: blob.pathname,
        contentType: blob.contentType,
        filename: file.name,
      })
    } catch (error) {
      console.error("Vercel Blob upload failed:", error)
      return Response.json(
        { error: "Unable to upload the file. Please try again." },
        { status: 502 }
      )
    }
  }

  // Client-token flow (kept for direct browser uploads of large files):
  // returns a short-lived token the browser uses to PUT straight to Blob.
  let body: HandleUploadBody
  try {
    body = (await request.json()) as HandleUploadBody
  } catch {
    return Response.json({ error: "Invalid upload request." }, { status: 400 })
  }

  const result = await handleUpload({
    body,
    request,
    onBeforeGenerateToken: async (pathname, clientPayload) => {
      const userPrefix = `${session.user.id}/`
      if (
        clientPayload !== session.user.id ||
        !pathname.startsWith(userPrefix) ||
        pathname.length <= userPrefix.length
      ) {
        throw new Error("Invalid upload destination.")
      }

      return {
        allowedContentTypes,
        maximumSizeInBytes: MAX_FILE_SIZE_BYTES,
        addRandomSuffix: true,
        tokenPayload: session.user.id,
      }
    },
  })

  return Response.json(result)
}
