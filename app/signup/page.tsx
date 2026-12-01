import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { AuthForm } from "@/components/auth-form"
import { getSession } from "@/lib/session"

export default async function SignupPage() {
  const session = await getSession(await headers())
  if (session) redirect("/")

  return <AuthForm mode="signup" />
}
