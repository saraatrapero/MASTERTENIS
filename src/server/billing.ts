import "server-only"
import Stripe from "stripe"
import { env } from "./env"

export const stripe = () => new Stripe(env.stripeKey!)

const PAID = new Set(["active", "trialing"])

export interface ProfilePatch {
  plan: "free" | "pro"
  stripe_customer_id: string
  stripe_subscription_id: string
  subscription_status: string
}

/**
 * Los avisos de Stripe pueden llegar repetidos o desordenados. Por eso el aviso
 * solo dice «mira esta suscripción», y el estado se lee siempre de Stripe.
 */
export async function syncFromEvent(
  event: Stripe.Event,
  api: { subscription(id: string): Promise<Pick<Stripe.Subscription, "id" | "status" | "customer" | "metadata">> },
  save: (userId: string, patch: ProfilePatch) => Promise<void>,
): Promise<"guardado" | "ignorado"> {
  let id: string | null = null
  if (event.type === "checkout.session.completed") {
    const s = event.data.object.subscription
    id = typeof s === "string" ? s : (s?.id ?? null)
  } else if (event.type.startsWith("customer.subscription.")) {
    id = (event.data.object as Stripe.Subscription).id
  }
  if (!id) return "ignorado"
  const sub = await api.subscription(id)
  const userId = sub.metadata.user_id
  if (!userId) return "ignorado"
  await save(userId, {
    plan: PAID.has(sub.status) ? "pro" : "free",
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    stripe_subscription_id: sub.id,
    subscription_status: sub.status,
  })
  return "guardado"
}
