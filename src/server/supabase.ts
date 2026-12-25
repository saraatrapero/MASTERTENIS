import "server-only"
import { createServerClient } from "@supabase/ssr"
import { createClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { authReady, env } from "./env"

export async function userClient() {
  if (!authReady) return null
  const jar = await cookies()
  return createServerClient(env.supabaseUrl!, env.supabaseAnon!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        // En un componente de servidor no se pueden escribir cookies; lo hace proxy.ts.
        try { list.forEach(({ name, value, options }) => jar.set(name, value, options)) } catch {}
      },
    },
  })
}

export const adminClient = () =>
  createClient(env.supabaseUrl!, env.serviceRole!, { auth: { persistSession: false, autoRefreshToken: false } })

export async function currentUser() {
  const db = await userClient()
  if (!db) return null
  const { data } = await db.auth.getUser()
  if (!data.user) return null
  const { data: profile } = await db.from("profiles").select("plan, stripe_customer_id").eq("id", data.user.id).maybeSingle()
  return {
    id: data.user.id,
    email: data.user.email ?? "",
    plan: (profile?.plan === "pro" ? "pro" : "free") as "free" | "pro",
    customerId: (profile?.stripe_customer_id as string | null) ?? null,
  }
}
