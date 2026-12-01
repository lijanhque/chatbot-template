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
        maximumSizeInBytes: 25 * 1024 * 1024,
        addRandomSuffix: true,
        tokenPayload: session.user.id,
      }
    },
  })

  return Response.json(result)
}
