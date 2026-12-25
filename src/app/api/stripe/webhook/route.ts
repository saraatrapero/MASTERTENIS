import type Stripe from "stripe"
import { stripe, syncFromEvent } from "@/server/billing"
import { billingReady, env } from "@/server/env"
import { adminClient } from "@/server/supabase"

export async function POST(req: Request) {
  if (!billingReady) return new Response("Pagos sin configurar", { status: 503 })
  const api = stripe()
  let event: Stripe.Event
  try {
    event = await api.webhooks.constructEventAsync(await req.text(), req.headers.get("stripe-signature") ?? "", env.webhookSecret!)
  } catch {
    return new Response("Firma no válida", { status: 400 })
  }
  try {
    const db = adminClient()
    const result = await syncFromEvent(event, { subscription: (id) => api.subscriptions.retrieve(id) }, async (userId, patch) => {
      const { error } = await db.from("profiles").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", userId)
      if (error) throw new Error(error.message)
    })
    return Response.json({ result })
  } catch (e) {
    console.error("webhook", e instanceof Error ? e.message : e)
    // Un 500 hace que Stripe lo reintente.
    return new Response("Error al guardar", { status: 500 })
  }
}
