import { NextResponse } from "next/server"
import { stripe } from "@/server/billing"
import { billingReady, env } from "@/server/env"
import { currentUser } from "@/server/supabase"

export async function POST() {
  if (!billingReady) return NextResponse.redirect(`${env.siteUrl}/cuenta?error=pagos`, 303)
  const user = await currentUser()
  if (!user) return NextResponse.redirect(`${env.siteUrl}/cuenta`, 303)
  try {
    const api = stripe()
    // Quien ya tiene una suscripción viva va a gestionarla: así no se cobra dos veces.
    if (user.customerId) {
      const subs = await api.subscriptions.list({ customer: user.customerId, status: "all", limit: 10 })
      if (subs.data.some((s) => !["canceled", "incomplete_expired"].includes(s.status))) {
        const portal = await api.billingPortal.sessions.create({ customer: user.customerId, return_url: `${env.siteUrl}/cuenta` })
        return NextResponse.redirect(portal.url, 303)
      }
    }
    const session = await api.checkout.sessions.create({
      mode: "subscription",
      locale: "es",
      line_items: [{ price: env.priceId!, quantity: 1 }],
      ...(user.customerId ? { customer: user.customerId } : { customer_email: user.email }),
      client_reference_id: user.id,
      subscription_data: { metadata: { user_id: user.id } },
      success_url: `${env.siteUrl}/cuenta?pago=ok`,
      cancel_url: `${env.siteUrl}/cuenta`,
    })
    return NextResponse.redirect(session.url!, 303)
  } catch (e) {
    console.error("checkout", e instanceof Error ? e.message : e)
    return NextResponse.redirect(`${env.siteUrl}/cuenta?error=pagos`, 303)
  }
}
