import "server-only"

import { auth } from "@/lib/auth"

export async function getSession(headers: Headers) {
  return auth.api.getSession({ headers })
}
