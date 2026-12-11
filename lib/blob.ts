import { get, put, type PutBlobResult } from "@vercel/blob"

export type BlobAccess = "public" | "private"

function isPrivateStoreError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return /private/i.test(message)
}

/**
 * Stores a file in Vercel Blob under `<userId>/...`.
 *
 * Tries a public blob first. If the configured blob store is a private
 * store, Vercel rejects public uploads ("access must be private"), so we
 * retry with private access and report which access level succeeded. The
 * caller decides how to expose the file (direct URL for public stores, or
 * the authenticated /api/files proxy for private ones).
 */
export async function putUserFile(
  userId: string,
  pathnameSuffix: string,
  body: File,
  contentType: string
): Promise<{ blob: PutBlobResult; access: BlobAccess }> {
  const pathname = `${userId}/${pathnameSuffix}`

  try {
    const blob = await put(pathname, body, {
      access: "public",
      contentType,
      addRandomSuffix: true,
    })
    return { blob, access: "public" }
  } catch (error) {
    if (!isPrivateStoreError(error)) throw error
    const blob = await put(pathname, body, {
      access: "private",
      contentType,
      addRandomSuffix: true,
    })
    return { blob, access: "private" }
  }
}

const FILES_ROUTE_PREFIX = "/api/files/"

/** Same-origin path that streams a private blob to its authenticated owner. */
export function fileProxyPath(pathname: string) {
  return `${FILES_ROUTE_PREFIX}${pathname
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`
}

/** Extracts the blob pathname from a /api/files/... URL, or null. */
export function pathnameFromFileProxyUrl(url: string) {
  try {
    const parsed = new URL(url)
    if (!parsed.pathname.startsWith(FILES_ROUTE_PREFIX)) return null
    const rest = parsed.pathname.slice(FILES_ROUTE_PREFIX.length)
    if (!rest) return null
    return rest
      .split("/")
      .map((segment) => decodeURIComponent(segment))
      .join("/")
  } catch {
    return null
  }
}

export function isFileProxyUrl(url: string) {
  return pathnameFromFileProxyUrl(url) !== null
}

/**
 * Reads a blob's bytes server-side, trying private access first (for blobs
 * served through the proxy) and then public. Returns null when not found.
 */
export async function readBlob(
  pathname: string
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  for (const access of ["private", "public"] as const) {
    const result = await get(pathname, { access })
    if (!result || result.statusCode !== 200) continue
    const bytes = new Uint8Array(await new Response(result.stream).arrayBuffer())
    return { bytes, contentType: result.blob.contentType }
  }
  return null
}
