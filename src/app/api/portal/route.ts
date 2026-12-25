import { NextResponse } from "next/server"
import { stripe } from "@/server/billing"
import { billingReady, env } from "@/server/env"
import { currentUser } from "@/server/supabase"

export async function POST() {
  const user = billingReady ? await currentUser() : null
  if (!user?.customerId) return NextResponse.redirect(`${env.siteUrl}/cuenta`, 303)
  try {
    const portal = await stripe().billingPortal.sessions.create({ customer: user.customerId, return_url: `${env.siteUrl}/cuenta` })
    return NextResponse.redirect(portal.url, 303)
  } catch (e) {
    console.error("portal", e instanceof Error ? e.message : e)
    return NextResponse.redirect(`${env.siteUrl}/cuenta?error=pagos`, 303)
  }
}
