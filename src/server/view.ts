import "server-only"
import { analyze } from "./analysis"
import { billingReady } from "./env"
import { viewFor } from "./gate"
import { currentUser } from "./supabase"

export async function currentView() {
  const [a, user] = await Promise.all([analyze(), currentUser()])
  // Sin pagos configurados no hay nada que vender: se enseña todo.
  const plan = billingReady ? (user?.plan ?? "free") : "pro"
  return { ...viewFor(plan, a), mode: a.mode, now: a.now, plan }
}
