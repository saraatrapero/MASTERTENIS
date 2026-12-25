import { NextResponse } from "next/server"
import { env } from "@/server/env"
import { userClient } from "@/server/supabase"

export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code")
  const db = await userClient()
  if (code && db) {
    const { error } = await db.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(`${env.siteUrl}/app`)
  }
  return NextResponse.redirect(`${env.siteUrl}/cuenta?error=enlace`)
}
