import { NextResponse } from "next/server"
import { z } from "zod"
import { env, paperReady } from "@/server/env"
import { adminClient, currentUser } from "@/server/supabase"

const Body = z.object({ id: z.uuid(), result: z.enum(["ganada", "perdida", "nula"]) })

/** Cierra a mano un resultado que la API no da. Solo la dueña, y solo una vez. */
export async function POST(req: Request) {
  const user = paperReady ? await currentUser() : null
  if (!user || !env.owners.includes(user.email.toLowerCase())) return new Response("No autorizado", { status: 403 })
  const body = Body.safeParse(Object.fromEntries(await req.formData()))
  if (!body.success) return new Response("Datos no válidos", { status: 400 })
  const { error } = await adminClient().from("paper_bets")
    .update({ result: body.data.result, settled_at: new Date().toISOString() })
    .eq("id", body.data.id).eq("result", "pendiente").lt("starts_at", new Date().toISOString())
  if (error) return new Response("No se ha guardado", { status: 500 })
  return NextResponse.redirect(`${env.siteUrl}/app/pruebas`, 303)
}
